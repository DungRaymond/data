import fs from "node:fs";
import path from "node:path";

const GAME_NAME = "LOTTO 5/35 (NN backprop - chon bo co dinh de choi lap lai nhieu ky)";
const MAIN_MIN = 1;
const MAIN_MAX = 35;
const MAIN_COUNT = 5;
const SPECIAL_MIN = 1;
const SPECIAL_MAX = 12;
const THEORETICAL_ODDS = 3_895_584;
const BASE = MAIN_MAX + 1;

const DEFAULT_WINDOW = 18;
const DEFAULT_BLOCK = 15; // muc tieu: tim 1 bo CO DINH de choi lap lai trong bao nhieu ky toi
const DEFAULT_HIDDEN = 64;
const DEFAULT_EPOCHS = 1200; // sau ~1200 epoch, MSE cai thien khong dang ke voi thuat toan hien tai
const DEFAULT_LR = 0.02;
const DEFAULT_HOLDOUT = 1; // 1 = backtest bang dung `block` ky cuoi; 0 = khong backtest
const DEFAULT_POOL_SIZE = 14;

const DEFAULT_HALF_LIFE = 50;
const DEFAULT_W_PAIR = 1;
const DEFAULT_W_TRIPLE = 8;
const DEFAULT_W_QUAD = 40;

// Pool so CHINH = ket hop diem NN + tan suat "nong" trong 1 cua so dai hon, sau
// khi loai cung cac so vua ra trong `cooldown` ky gan nhat.
const DEFAULT_HOT_WINDOW = 30;
const DEFAULT_COOLDOWN = 4;
const DEFAULT_NN_WEIGHT = 1;
const DEFAULT_HOT_WEIGHT = 1;

function readNumberOption(name, defaultValue) {
  const prefix = `--${name}=`;
  const argument = process.argv.slice(2).find((value) => value.startsWith(prefix));
  if (!argument) return defaultValue;
  const parsed = Number(argument.slice(prefix.length));
  if (!Number.isInteger(parsed) || parsed < 0) throw new Error(`--${name} phai la so nguyen >= 0.`);
  return parsed;
}
function readFloatOption(name, defaultValue) {
  const prefix = `--${name}=`;
  const argument = process.argv.slice(2).find((value) => value.startsWith(prefix));
  if (!argument) return defaultValue;
  const parsed = Number(argument.slice(prefix.length));
  if (!Number.isFinite(parsed) || parsed < 0) throw new Error(`--${name} phai la so >= 0.`);
  return parsed;
}
function readStringOption(name, defaultValue) {
  const prefix = `--${name}=`;
  const argument = process.argv.slice(2).find((value) => value.startsWith(prefix));
  return argument ? argument.slice(prefix.length) : defaultValue;
}

function normalizeDraw(rawDraw, index) {
  if (!Array.isArray(rawDraw?.jackpot) || rawDraw.jackpot.length !== MAIN_COUNT) {
    throw new Error(`Ky tai index ${index} khong co dung ${MAIN_COUNT} so jackpot.`);
  }
  const main = rawDraw.jackpot.map(Number).sort((a, b) => a - b);
  const special = Number(rawDraw.special ?? rawDraw.magicnum);
  const uniqueMain = new Set(main);
  if (
    uniqueMain.size !== MAIN_COUNT ||
    main.some((number) => !Number.isInteger(number) || number < MAIN_MIN || number > MAIN_MAX)
  ) {
    throw new Error(`Ky tai index ${index} co day so chinh khong hop le.`);
  }
  if (!Number.isInteger(special) || special < SPECIAL_MIN || special > SPECIAL_MAX) {
    throw new Error(`Ky tai index ${index} co so dac biet khong hop le.`);
  }
  return { term: String(rawDraw.term ?? ""), date: String(rawDraw.date ?? ""), main, special };
}

function resultKey(main, special) { return `${main.join("-")}|${special}`; }
function mainKey(main) { return main.join("-"); }
function idx3(a, b, c) { return (a * BASE + b) * BASE + c; }
function idx4(a, b, c, d) { return ((a * BASE + b) * BASE + c) * BASE + d; }

function formatNumber(number) { return String(number).padStart(2, "0"); }
function formatMain(main) { return main.map(formatNumber).join(" - "); }

function encodeDraw(main) {
  const vector = new Array(MAIN_MAX).fill(0);
  for (const number of main) vector[number - 1] = 1;
  return vector;
}

function sigmoid(x) { return 1 / (1 + Math.exp(-x)); }

function createNetwork(inputSize, hiddenSize, outputSize, seedScale = 0.3) {
  const randInit = () => (Math.random() * 2 - 1) * seedScale;
  return {
    inputSize, hiddenSize, outputSize,
    W1: Array.from({ length: hiddenSize }, () => Array.from({ length: inputSize }, randInit)),
    b1: Array(hiddenSize).fill(0),
    W2: Array.from({ length: outputSize }, () => Array.from({ length: hiddenSize }, randInit)),
    b2: Array(outputSize).fill(0),
  };
}

function forward(net, x) {
  const a1 = new Array(net.hiddenSize);
  for (let j = 0; j < net.hiddenSize; j += 1) {
    let z = net.b1[j];
    const row = net.W1[j];
    for (let k = 0; k < net.inputSize; k += 1) z += row[k] * x[k];
    a1[j] = sigmoid(z);
  }
  const out = new Array(net.outputSize);
  for (let i = 0; i < net.outputSize; i += 1) {
    let z = net.b2[i];
    const row = net.W2[i];
    for (let j = 0; j < net.hiddenSize; j += 1) z += row[j] * a1[j];
    out[i] = z;
  }
  return { a1, out };
}

function trainStep(net, x, y, lr) {
  const { a1, out } = forward(net, x);
  const d2 = new Array(net.outputSize);
  for (let i = 0; i < net.outputSize; i += 1) d2[i] = out[i] - y[i];
  const d1 = new Array(net.hiddenSize).fill(0);
  for (let j = 0; j < net.hiddenSize; j += 1) {
    let sum = 0;
    for (let i = 0; i < net.outputSize; i += 1) sum += d2[i] * net.W2[i][j];
    d1[j] = sum * a1[j] * (1 - a1[j]);
  }
  for (let i = 0; i < net.outputSize; i += 1) {
    const row = net.W2[i];
    for (let j = 0; j < net.hiddenSize; j += 1) row[j] -= lr * d2[i] * a1[j];
    net.b2[i] -= lr * d2[i];
  }
  for (let j = 0; j < net.hiddenSize; j += 1) {
    const row = net.W1[j];
    for (let k = 0; k < net.inputSize; k += 1) row[k] -= lr * d1[j] * x[k];
    net.b1[j] -= lr * d1[j];
  }
  let loss = 0;
  for (let i = 0; i < net.outputSize; i += 1) loss += (out[i] - y[i]) ** 2;
  return loss / net.outputSize;
}

// x = ghep `window` ky lien tiep (chi so CHINH); y = TONG so lan moi so CHINH
// xuat hien trong `block` ky ngay sau do. Chi duyet trong [0, endExclusive).
function buildExamples(draws, window, block, endExclusive) {
  const examples = [];
  for (let t = window; t + block <= endExclusive; t += 1) {
    const x = [];
    for (let w = t - window; w < t; w += 1) x.push(...encodeDraw(draws[w].main));
    const y = new Array(MAIN_MAX).fill(0);
    for (let k = 0; k < block; k += 1) for (const number of draws[t + k].main) y[number - 1] += 1;
    examples.push({ x, y });
  }
  return examples;
}

function shuffleInPlace(array) {
  for (let i = array.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [array[i], array[j]] = [array[j], array[i]];
  }
}

function topKNumbers(vector, k) {
  return vector.map((score, index) => ({ number: index + 1, score })).sort((a, b) => b.score - a.score).slice(0, k);
}

function computeHotFrequency(draws, asOfIndex, hotWindow) {
  const freq = new Array(MAIN_MAX).fill(0);
  const start = Math.max(0, asOfIndex - hotWindow);
  for (let idx = start; idx < asOfIndex; idx += 1) {
    for (const number of draws[idx].main) freq[number - 1] += 1;
  }
  return freq;
}

function computeCooldownSet(draws, asOfIndex, cooldown) {
  const excluded = new Set();
  const start = Math.max(0, asOfIndex - cooldown);
  for (let idx = start; idx < asOfIndex; idx += 1) {
    for (const number of draws[idx].main) excluded.add(number);
  }
  return excluded;
}

function minMaxNormalize(values) {
  if (values.length === 0) return [];
  const min = Math.min(...values);
  const max = Math.max(...values);
  const range = max - min;
  return values.map((v) => (range > 0 ? (v - min) / range : 0));
}

// Pool so CHINH: ket hop diem NN + tan suat nong (hotWindow ky), SAU KHI loai
// cung so da xuat hien trong `cooldown` ky gan nhat. Tinh tren draws[0, asOfIndex).
function buildPool(nnScores, draws, asOfIndex, hotWindow, cooldown, poolSize, nnWeight, hotWeight) {
  const hotFreq = computeHotFrequency(draws, asOfIndex, hotWindow);
  const excluded = computeCooldownSet(draws, asOfIndex, cooldown);

  const eligible = [];
  for (let i = 0; i < nnScores.length; i += 1) {
    const number = i + 1;
    if (!excluded.has(number)) eligible.push(i);
  }

  if (eligible.length < poolSize) {
    console.log(
      `  [canh bao] Chi con ${eligible.length} so hop le sau khi loai ${excluded.size} so vua ra trong ${cooldown} ky gan nhat` +
        ` (< poolsize=${poolSize}). Dung het so hop le hien co.`,
    );
  }

  const nnEligible = eligible.map((i) => nnScores[i]);
  const hotEligible = eligible.map((i) => hotFreq[i]);
  const nnNorm = minMaxNormalize(nnEligible);
  const hotNorm = minMaxNormalize(hotEligible);

  const scored = eligible.map((i, idx) => ({
    number: i + 1,
    nnScore: nnScores[i],
    hotFreq: hotFreq[i],
    blended: nnWeight * nnNorm[idx] + hotWeight * hotNorm[idx],
  }));

  scored.sort((a, b) => b.blended - a.blended || b.hotFreq - a.hotFreq);
  return scored.slice(0, Math.min(poolSize, scored.length));
}

function trainNetwork(draws, window, hidden, epochs, lr, block, endExclusive, label) {
  const examples = buildExamples(draws, window, block, endExclusive);
  const net = createNetwork(window * MAIN_MAX, hidden, MAIN_MAX);
  console.log(`\n[${label}] Huan luyen tren ${examples.length} vi du (du lieu ky 1..${endExclusive}), ${epochs} epoch...`);
  const order = examples.map((_, i) => i);
  for (let epoch = 0; epoch < epochs; epoch += 1) {
    shuffleInPlace(order);
    let epochLoss = 0;
    for (const idx of order) epochLoss += trainStep(net, examples[idx].x, examples[idx].y, lr);
    if (epoch === 0 || (epoch + 1) % Math.max(1, Math.floor(epochs / 4)) === 0 || epoch === epochs - 1) {
      console.log(`  [${label}] epoch ${epoch + 1}/${epochs} - MSE: ${(epochLoss / Math.max(order.length, 1)).toFixed(6)}`);
    }
  }
  return net;
}

// Thong ke cham diem cum (pair/triple/quad + mainSpecialPairs), CHI xu ly
// draws[0, endExclusive) - tranh ro ri du lieu khi backtest.
function calculateClusterStatistics(draws, halfLife, endExclusive) {
  const pairCounts = Array.from({ length: BASE }, () => new Float64Array(BASE));
  const pairRaw = Array.from({ length: BASE }, () => new Int32Array(BASE));
  const tripleCounts = new Float64Array(BASE ** 3);
  const tripleRaw = new Int32Array(BASE ** 3);
  const quadCounts = new Float64Array(BASE ** 4);
  const quadRaw = new Int32Array(BASE ** 4);
  const mainSpecialPairs = Array.from({ length: BASE }, () => new Float64Array(SPECIAL_MAX + 1));
  const mainOnlyRaw = new Map();
  const seenResults = new Set();

  const weights = new Array(endExclusive);
  for (let index = 0; index < endExclusive; index += 1) {
    const age = endExclusive - 1 - index;
    weights[index] = halfLife > 0 ? Math.pow(0.5, age / halfLife) : 1;
  }

  for (let index = 0; index < endExclusive; index += 1) {
    const weight = weights[index];
    const m = draws[index].main;
    const special = draws[index].special;
    for (let i = 0; i < MAIN_COUNT; i += 1) {
      mainSpecialPairs[m[i]][special] += weight;
      for (let j = i + 1; j < MAIN_COUNT; j += 1) {
        pairCounts[m[i]][m[j]] += weight;
        pairRaw[m[i]][m[j]] += 1;
      }
    }
    for (let i = 0; i < MAIN_COUNT; i += 1)
      for (let j = i + 1; j < MAIN_COUNT; j += 1)
        for (let k = j + 1; k < MAIN_COUNT; k += 1) {
          const key = idx3(m[i], m[j], m[k]);
          tripleCounts[key] += weight;
          tripleRaw[key] += 1;
        }
    for (let i = 0; i < MAIN_COUNT; i += 1)
      for (let j = i + 1; j < MAIN_COUNT; j += 1)
        for (let k = j + 1; k < MAIN_COUNT; k += 1)
          for (let l = k + 1; l < MAIN_COUNT; l += 1) {
            const key = idx4(m[i], m[j], m[k], m[l]);
            quadCounts[key] += weight;
            quadRaw[key] += 1;
          }
    const mk = mainKey(m);
    mainOnlyRaw.set(mk, (mainOnlyRaw.get(mk) || 0) + 1);
    seenResults.add(resultKey(m, special));
  }

  return { pairCounts, pairRaw, tripleCounts, tripleRaw, quadCounts, quadRaw, mainSpecialPairs, mainOnlyRaw, seenResults };
}

function combinations(array, k) {
  const result = [];
  const combo = [];
  function backtrack(start) {
    if (combo.length === k) { result.push(combo.slice()); return; }
    for (let i = start; i < array.length; i += 1) { combo.push(array[i]); backtrack(i + 1); combo.pop(); }
  }
  backtrack(0);
  return result;
}

function scoreMainCombo(main, stats, weightsConfig) {
  const { pairCounts, tripleCounts, quadCounts } = stats;
  const { w2, w3, w4 } = weightsConfig;
  let pairScore = 0, tripleScore = 0, quadScore = 0;
  for (let i = 0; i < main.length; i += 1)
    for (let j = i + 1; j < main.length; j += 1) pairScore += pairCounts[main[i]][main[j]];
  for (let i = 0; i < main.length; i += 1)
    for (let j = i + 1; j < main.length; j += 1)
      for (let k = j + 1; k < main.length; k += 1) tripleScore += tripleCounts[idx3(main[i], main[j], main[k])];
  for (let i = 0; i < main.length; i += 1)
    for (let j = i + 1; j < main.length; j += 1)
      for (let k = j + 1; k < main.length; k += 1)
        for (let l = k + 1; l < main.length; l += 1) quadScore += quadCounts[idx4(main[i], main[j], main[k], main[l])];
  return { pairScore, tripleScore, quadScore, mainScore: w2 * pairScore + w3 * tripleScore + w4 * quadScore };
}

function scoreSpecial(main, special, mainSpecialPairs) {
  return main.reduce((score, number) => score + mainSpecialPairs[number][special], 0);
}

// Pipeline: du doan pool so CHINH tu net, roi chon bo (5 chinh + 1 dac biet)
// diem cao nhat trong pham vi pool. Cam tai su dung nguyen bo 5-so-chinh da
// tung ra (bat ke dac biet), giong bo sung da ap dung cho pick535-cluster.js.
function pickBestCombo(net, draws, asOfIndex, window, poolSize, clusterStats, weightsConfig, poolConfig) {
  const inputWindow = [];
  for (let w = asOfIndex - window; w < asOfIndex; w += 1) inputWindow.push(...encodeDraw(draws[w].main));
  const { out } = forward(net, inputWindow);
  const { hotWindow, cooldown, nnWeight, hotWeight } = poolConfig;
  const pool = buildPool(out, draws, asOfIndex, hotWindow, cooldown, poolSize, nnWeight, hotWeight);
  const recentFreq = computeHotFrequency(draws, asOfIndex, 6);
  const hotPool = new Set([...pool]
    .sort((a, b) => recentFreq[b.number - 1] - recentFreq[a.number - 1] || a.number - b.number)
    .slice(0, Math.ceil(pool.length / 2))
    .map((p) => p.number));
  const coldPool = new Set(pool.map((p) => p.number).filter((number) => !hotPool.has(number)));
  const allMainCombos = combinations(pool.map((p) => p.number).sort((a, b) => a - b), MAIN_COUNT)
    .filter((combo) => [2, 3].some((hotCount) => combo.filter((number) => hotPool.has(number)).length === hotCount));

  let best = null;
  let skippedMainSeen = 0, skippedFullSeen = 0;
  for (const mainCombo of allMainCombos) {
    if (clusterStats.mainOnlyRaw.has(mainKey(mainCombo))) { skippedMainSeen += 1; continue; }
    const hotNumbers = mainCombo.filter((number) => hotPool.has(number)).sort((a, b) => a - b);
    const coldNumbers = mainCombo.filter((number) => coldPool.has(number)).sort((a, b) => a - b);
    const { pairScore, tripleScore, quadScore, mainScore } = scoreMainCombo(mainCombo, clusterStats, weightsConfig);
    for (let special = SPECIAL_MIN; special <= SPECIAL_MAX; special += 1) {
      if (clusterStats.seenResults.has(resultKey(mainCombo, special))) { skippedFullSeen += 1; continue; }
      const specialScore = scoreSpecial(mainCombo, special, clusterStats.mainSpecialPairs);
      const total = mainScore + specialScore;
      if (!best || total > best.total) best = { main: mainCombo, special, hotNumbers, coldNumbers, pairScore, tripleScore, quadScore, specialScore, total };
    }
  }
  return { pool, best, skippedMainSeen, skippedFullSeen, comboCount: allMainCombos.length };
}

function explainCombo(main, stats) {
  const { pairRaw, tripleRaw, quadRaw } = stats;
  const pairs = [], triples = [], quads = [];
  for (let i = 0; i < main.length; i += 1)
    for (let j = i + 1; j < main.length; j += 1)
      pairs.push({ group: [main[i], main[j]], raw: pairRaw[main[i]][main[j]] });
  for (let i = 0; i < main.length; i += 1)
    for (let j = i + 1; j < main.length; j += 1)
      for (let k = j + 1; k < main.length; k += 1)
        triples.push({ group: [main[i], main[j], main[k]], raw: tripleRaw[idx3(main[i], main[j], main[k])] });
  for (let i = 0; i < main.length; i += 1)
    for (let j = i + 1; j < main.length; j += 1)
      for (let k = j + 1; k < main.length; k += 1)
        for (let l = k + 1; l < main.length; l += 1)
          quads.push({ group: [main[i], main[j], main[k], main[l]], raw: quadRaw[idx4(main[i], main[j], main[k], main[l])] });
  pairs.sort((a, b) => b.raw - a.raw);
  triples.sort((a, b) => b.raw - a.raw);
  quads.sort((a, b) => b.raw - a.raw);
  return { pairs, triples, quads };
}

function main() {
  const window = readNumberOption("window", DEFAULT_WINDOW);
  const block = readNumberOption("block", DEFAULT_BLOCK);
  const hidden = readNumberOption("hidden", DEFAULT_HIDDEN);
  const epochs = readNumberOption("epochs", DEFAULT_EPOCHS);
  const lr = readFloatOption("lr", DEFAULT_LR);
  const holdout = readNumberOption("holdout", DEFAULT_HOLDOUT);
  const poolSize = readNumberOption("poolsize", DEFAULT_POOL_SIZE);
  const halfLife = readFloatOption("halflife", DEFAULT_HALF_LIFE);
  const w2 = readFloatOption("w2", DEFAULT_W_PAIR);
  const w3 = readFloatOption("w3", DEFAULT_W_TRIPLE);
  const w4 = readFloatOption("w4", DEFAULT_W_QUAD);
  const hotWindow = readNumberOption("hotwindow", DEFAULT_HOT_WINDOW);
  const cooldown = readNumberOption("cooldown", DEFAULT_COOLDOWN);
  const nnWeight = readFloatOption("nnweight", DEFAULT_NN_WEIGHT);
  const hotWeight = readFloatOption("hotweight", DEFAULT_HOT_WEIGHT);
  const dataArgument = readStringOption("data", "json/reverb.35.json");
  const dataFile = path.resolve(process.cwd(), dataArgument);

  const rawDraws = JSON.parse(fs.readFileSync(dataFile, "utf8"));
  if (!Array.isArray(rawDraws) || rawDraws.length === 0) throw new Error("File du lieu phai la mot mang khong rong.");
  const draws = rawDraws.map(normalizeDraw);

  if (draws.length < window + block * (holdout + 1) + 10) {
    throw new Error("Khong du du lieu: can it nhat window + block*(holdout+1) + 10 ky.");
  }
  if (poolSize < MAIN_COUNT) throw new Error(`--poolsize phai >= ${MAIN_COUNT}.`);

  console.log(`PHAN TICH & CHON BO CO DINH DE CHOI LAP LAI - ${GAME_NAME}`);
  console.log(`Nguon: ${dataArgument}`);
  console.log(`Du lieu: ${draws.length} ky, den ky ${draws.at(-1).term} ngay ${draws.at(-1).date}`);
  console.log(`Muc tieu: 1 bo CO DINH (5 chinh + 1 dac biet) de choi lap lai trong ${block} ky lien tiep.`);
  console.log(`Kien truc: input ${window}x${MAIN_MAX} -> hidden ${hidden} (sigmoid) -> output ${MAIN_MAX} (LINEAR, hoi quy 0..${block})`);

  const weightsConfig = { w2, w3, w4 };
  const poolConfig = { hotWindow, cooldown, nnWeight, hotWeight };
  console.log(
    `Pool so CHINH: ket hop diem NN (trong so ${nnWeight}) + tan suat nong trong ${hotWindow} ky (trong so ${hotWeight}),` +
      ` loai cung so da ra trong ${cooldown} ky gan nhat.`,
  );
  const randomBaselineMainPerDraw = (MAIN_COUNT * MAIN_COUNT) / MAIN_MAX;
  const randomBaselineMainTotal = randomBaselineMainPerDraw * block;
  const randomBaselineSpecialTotal = block / SPECIAL_MAX;

  if (holdout > 0) {
    const trainEnd = draws.length - block;
    console.log(`\n=== BACKTEST: giu lai ${block} ky cuoi (ky ${draws[trainEnd].term}..${draws.at(-1).term}) hoan toan KHONG duoc dung de huan luyen hay tinh thong ke ===`);

    const btNet = trainNetwork(draws, window, hidden, epochs, lr, block, trainEnd, "backtest");
    const btClusterStats = calculateClusterStatistics(draws, halfLife, trainEnd);
    const btResult = pickBestCombo(btNet, draws, trainEnd, window, poolSize, btClusterStats, weightsConfig, poolConfig);

    if (!btResult.best) {
      console.log("\n[backtest] KHONG tim duoc to hop hop le trong pool luc backtest (thu tang --poolsize).");
    } else {
      const { main: combo, special } = btResult.best;
      let totalMainMatches = 0;
      let totalSpecialMatches = 0;
      console.log(`\n[backtest] Bo duoc chon (tinh tai thoi diem TRUOC ky ${draws[trainEnd].term}): ${formatMain(combo)} | DB ${formatNumber(special)}`);
      console.log(`[backtest] Neu choi CO DINH bo nay xuyen suot ${block} ky that su ke tiep:`);
      for (let k = 0; k < block; k += 1) {
        const actualMain = draws[trainEnd + k].main;
        const actualSpecial = draws[trainEnd + k].special;
        const mainMatches = combo.filter((n) => actualMain.includes(n)).length;
        const specialMatch = actualSpecial === special;
        totalMainMatches += mainMatches;
        if (specialMatch) totalSpecialMatches += 1;
        console.log(
          `  Ky ${draws[trainEnd + k].term}: thuc te [${formatMain(actualMain)}] DB ${formatNumber(actualSpecial)}` +
            ` | trung chinh ${mainMatches}/5${specialMatch ? " | TRUNG CA DAC BIET" : ""}`,
        );
      }
      console.log(
        `\n[backtest] TONG so CHINH trung sau ${block} ky: ${totalMainMatches}` +
          ` | Baseline ngau nhien: ${randomBaselineMainTotal.toFixed(2)}`,
      );
      console.log(
        `[backtest] So lan trung DAC BIET: ${totalSpecialMatches}/${block}` +
          ` | Baseline ngau nhien: ${randomBaselineSpecialTotal.toFixed(2)}`,
      );
      console.log(
        totalMainMatches <= randomBaselineMainTotal + block * 0.4
          ? "[backtest] => KHONG vuot troi ro ret so voi choi ngau nhien, dung nhu ly thuyet du bao."
          : "[backtest] => Cao hon baseline trong lan chay nay, nhung voi 1 phep thu duy nhat, nhieu kha nang chi la may man thong ke.",
      );
    }
  } else {
    console.log("\n--holdout=0: bo qua backtest, chi tinh du doan thuc te cho tuong lai.");
  }

  console.log(`\n=== DU DOAN THUC TE cho ${block} ky tiep theo (dung toan bo ${draws.length} ky da co) ===`);
  const fullNet = trainNetwork(draws, window, hidden, epochs, lr, block, draws.length, "thuc te");
  const fullClusterStats = calculateClusterStatistics(draws, halfLife, draws.length);
  const fullResult = pickBestCombo(fullNet, draws, draws.length, window, poolSize, fullClusterStats, weightsConfig, poolConfig);

  console.log(
    `\nPool du doan so CHINH (${poolSize} so): ` +
      fullResult.pool
        .map((p) => `${formatNumber(p.number)}(blend ${p.blended.toFixed(2)}, nn=${p.nnScore.toFixed(1)}, nong=${p.hotFreq})`)
        .join(", "),
  );
  console.log(
    `(Da loai ${fullResult.skippedMainSeen} bo 5-so-chinh da tung ra, ${fullResult.skippedFullSeen} bo day du da tung trung dac biet, trong ${fullResult.comboCount} to hop chinh cua pool.)`,
  );

  if (!fullResult.best) {
    console.log("\nKHONG tim duoc to hop hop le nao trong pool (thu tang --poolsize).");
    return;
  }

  const best = fullResult.best;
  console.log(
    `\n>>> BO SO DE CHOI LAP LAI TRONG ${block} KY TOI: ${formatMain(best.main)} | DB ${formatNumber(best.special)}` +
      ` | tong diem ${best.total.toFixed(2)} (cap ${best.pairScore.toFixed(2)}, bo-ba ${best.tripleScore.toFixed(2)}, bo-tu ${best.quadScore.toFixed(2)}, DB ${best.specialScore.toFixed(2)})`,
  );
  console.log(`Phan bo: ${best.hotNumbers.length} nong [${formatMain(best.hotNumbers)}] + ${best.coldNumbers.length} lanh [${formatMain(best.coldNumbers)}] (xep pool theo tan suat 6 ky gan nhat).`);

  const explanation = explainCombo(best.main, fullClusterStats);
  console.log("\nCac bo BA (trong 5 so chinh) da tung ve chung (tho):");
  explanation.triples.forEach(({ group, raw }) => console.log(`  ${formatMain(group)} : ${raw} lan`));
  console.log("\nCac bo TU (trong 5 so chinh) da tung ve chung:");
  explanation.quads.forEach(({ group, raw }) => console.log(`  ${formatMain(group)} : ${raw} lan`));

}

try {
  main();
} catch (error) {
  console.error(`Loi: ${error.message}`);
  process.exitCode = 1;
}