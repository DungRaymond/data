import fs from "node:fs";
import path from "node:path";

const GAME_NAME = "MEGA 6/45 (NN backprop - chon bo co dinh de choi lap lai nhieu ky)";
const MAIN_MIN = 1;
const MAIN_MAX = 45;
const MAIN_COUNT = 6;
const THEORETICAL_ODDS = 8_145_060;
const BASE = MAIN_MAX + 1;

const DEFAULT_WINDOW = 18; // so ky lien tiep dung lam dau vao (khuyen nghi 12-24)
const DEFAULT_BLOCK = 15; // muc tieu: tim 1 bo CO DINH de choi lap lai trong bao nhieu ky toi
const DEFAULT_HIDDEN = 64;
const DEFAULT_EPOCHS = 1200; // sau ~1200 epoch, MSE cai thien khong dang ke voi thuat toan hien tai
const DEFAULT_LR = 0.02;
const DEFAULT_HOLDOUT = 1; // 1 = giu lai dung `block` ky cuoi de backtest trung thuc; 0 = khong backtest
const DEFAULT_POOL_SIZE = 16;

const DEFAULT_HALF_LIFE = 50;
const DEFAULT_W_PAIR = 1;
const DEFAULT_W_TRIPLE = 8;
const DEFAULT_W_QUAD = 40;
const DEFAULT_MAX_OVERLAP = 4; // cam de xuat trung >= (MAX_OVERLAP+1) so voi bat ky ky nao trong lich su

// So duoc chon vao pool = ket hop diem NN + tan suat "nong" trong 1 cua so dai
// hon, SAU KHI loai cung cac so vua xuat hien gan day (cooldown).
const DEFAULT_HOT_WINDOW = 30; // tinh tan suat "nong" trong bao nhieu ky gan day
const DEFAULT_COOLDOWN = 4; // loai cung so da xuat hien trong bao nhieu ky gan nhat (3-5 theo yeu cau)
const DEFAULT_NN_WEIGHT = 1; // trong so cua diem du doan NN khi ghep diem pool
const DEFAULT_HOT_WEIGHT = 1; // trong so cua tan suat "nong" khi ghep diem pool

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
  const uniqueMain = new Set(main);
  if (
    uniqueMain.size !== MAIN_COUNT ||
    main.some((number) => !Number.isInteger(number) || number < MAIN_MIN || number > MAIN_MAX)
  ) {
    throw new Error(`Ky tai index ${index} co day so chinh khong hop le.`);
  }
  return { term: String(rawDraw.term ?? ""), date: String(rawDraw.date ?? ""), main };
}

function resultKey(main) {
  let key = 0;
  for (const number of main) key = key * BASE + number;
  return key;
}
function idx3(a, b, c) { return (a * BASE + b) * BASE + c; }
function idx4(a, b, c, d) { return ((a * BASE + b) * BASE + c) * BASE + d; }
function idx5(a, b, c, d, e) { return (((a * BASE + b) * BASE + c) * BASE + d) * BASE + e; }

function formatNumber(number) { return String(number).padStart(2, "0"); }
function formatMain(main) { return main.map(formatNumber).join(" - "); }

function encodeDraw(main) {
  const vector = new Array(MAIN_MAX).fill(0);
  for (const number of main) vector[number - 1] = 1;
  return vector;
}

function sigmoid(x) { return 1 / (1 + Math.exp(-x)); }

// === Mang no-ron 1 lop an, tu viet tu dau ===
// input (window*MAIN_MAX) -> hidden (sigmoid) -> output MAIN_MAX (LINEAR, hoi quy
// so lan xuat hien 0..block trong `block` ky ke tiep).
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

// Vi du (x,y): x = ghep `window` ky lien tiep truoc do; y = TONG so lan moi so
// xuat hien trong `block` ky ngay sau do (0..block). Chi duyet trong pham vi
// [0, endExclusive) - dung de gioi han nghiem ngat vao "qua khu" khi backtest.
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

// Tan suat xuat hien cua tung so trong `hotWindow` ky ngay TRUOC asOfIndex.
function computeHotFrequency(draws, asOfIndex, hotWindow) {
  const freq = new Array(MAIN_MAX).fill(0);
  const start = Math.max(0, asOfIndex - hotWindow);
  for (let idx = start; idx < asOfIndex; idx += 1) {
    for (const number of draws[idx].main) freq[number - 1] += 1;
  }
  return freq;
}

// Tap cac so bi CAM CHON vi da xuat hien trong `cooldown` ky ngay TRUOC asOfIndex.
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

// Xay pool: ket hop diem NN (du doan) + tan suat "nong" (hotWindow ky gan day),
// SAU KHI loai cung cac so da xuat hien trong `cooldown` ky gan nhat. Ca hai
// cua so (hotWindow, cooldown) deu tinh tren draws[0, asOfIndex) - khong bao gio
// nhin thay du lieu sau thoi diem dang xet, giu dung nguyen tac khong ro ri.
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

// === Thong ke cham diem cum: pair/triple/quad, co decay theo thoi gian. CHI xu
// ly draws[0, endExclusive) - de khi backtest khong bi "nhin thay truoc" du lieu
// cua doan giu lai.
function calculateClusterStatistics(draws, halfLife, endExclusive) {
  const pairCounts = Array.from({ length: BASE }, () => new Float64Array(BASE));
  const pairRaw = Array.from({ length: BASE }, () => new Int32Array(BASE));
  const tripleCounts = new Float64Array(BASE ** 3);
  const tripleRaw = new Int32Array(BASE ** 3);
  const quadCounts = new Float64Array(BASE ** 4);
  const quadRaw = new Int32Array(BASE ** 4);
  const seenResults = new Set();
  const quintSeen = new Set();

  const weights = new Array(endExclusive);
  for (let index = 0; index < endExclusive; index += 1) {
    const age = endExclusive - 1 - index;
    weights[index] = halfLife > 0 ? Math.pow(0.5, age / halfLife) : 1;
  }

  for (let index = 0; index < endExclusive; index += 1) {
    const weight = weights[index];
    const m = draws[index].main;
    for (let i = 0; i < MAIN_COUNT; i += 1) {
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
    for (let i = 0; i < MAIN_COUNT; i += 1)
      for (let j = i + 1; j < MAIN_COUNT; j += 1)
        for (let k = j + 1; k < MAIN_COUNT; k += 1)
          for (let l = k + 1; l < MAIN_COUNT; l += 1)
            for (let p = l + 1; p < MAIN_COUNT; p += 1)
              quintSeen.add(idx5(m[i], m[j], m[k], m[l], m[p]));
    seenResults.add(resultKey(m));
  }

  return { pairCounts, pairRaw, tripleCounts, tripleRaw, quadCounts, quadRaw, seenResults, quintSeen };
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

function scoreCombo(main, stats, weightsConfig) {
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
  return { pairScore, tripleScore, quadScore, total: w2 * pairScore + w3 * tripleScore + w4 * quadScore };
}

function scoreHotColdCombo(combo, stats, weightsConfig, recentFreq) {
  const ranked = [...combo].sort((a, b) => recentFreq[b - 1] - recentFreq[a - 1] || a - b);
  let best = null;
  for (const hotCount of [2, 3, 4]) {
    const hot = new Set(ranked.slice(0, hotCount));
    const cold = new Set(ranked.slice(hotCount));
    const scored = scoreCombo(combo, stats, weightsConfig);
    if (!best || scored.total > best.total) {
      best = { ...scored, hotCount, hotNumbers: [...hot].sort((a, b) => a - b), coldNumbers: [...cold].sort((a, b) => a - b) };
    }
  }
  return best;
}

function hasNearDuplicate(main, quintSeen, maxOverlap) {
  if (maxOverlap >= MAIN_COUNT - 1) return false;
  return combinations(main, 5).some(([a, b, c, d, e]) => quintSeen.has(idx5(a, b, c, d, e)));
}

// Pipeline day du: du doan pool tu 1 mang net + 1 bo thong ke cum (chi dung du
// lieu truoc `asOfIndex`), roi chon ra bo 6 so diem cao nhat trong pool.
function pickBestCombo(net, draws, asOfIndex, window, poolSize, clusterStats, weightsConfig, maxOverlap, poolConfig) {
  const inputWindow = [];
  for (let w = asOfIndex - window; w < asOfIndex; w += 1) inputWindow.push(...encodeDraw(draws[w].main));
  const { out } = forward(net, inputWindow);
  const { hotWindow, cooldown, nnWeight, hotWeight } = poolConfig;
  const pool = buildPool(out, draws, asOfIndex, hotWindow, cooldown, poolSize, nnWeight, hotWeight);
  const recentFreq = computeHotFrequency(draws, asOfIndex, 6);
  const poolNumbers = pool.map((p) => p.number).sort((a, b) => a - b);
  const allCombos = combinations(poolNumbers, MAIN_COUNT);

  let best = null;
  let skippedSeen = 0, skippedNearDup = 0;
  for (const combo of allCombos) {
    if (clusterStats.seenResults.has(resultKey(combo))) { skippedSeen += 1; continue; }
    if (hasNearDuplicate(combo, clusterStats.quintSeen, maxOverlap)) { skippedNearDup += 1; continue; }
    const scored = scoreHotColdCombo(combo, clusterStats, weightsConfig, recentFreq);
    if (!best || scored.total > best.total) best = { main: combo, ...scored };
  }
  return { pool, best, skippedSeen, skippedNearDup, comboCount: allCombos.length };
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
  const holdout = readNumberOption("holdout", DEFAULT_HOLDOUT); // 0 hoac 1
  const poolSize = readNumberOption("poolsize", DEFAULT_POOL_SIZE);
  const halfLife = readFloatOption("halflife", DEFAULT_HALF_LIFE);
  const w2 = readFloatOption("w2", DEFAULT_W_PAIR);
  const w3 = readFloatOption("w3", DEFAULT_W_TRIPLE);
  const w4 = readFloatOption("w4", DEFAULT_W_QUAD);
  const maxOverlap = readNumberOption("maxoverlap", DEFAULT_MAX_OVERLAP);
  const hotWindow = readNumberOption("hotwindow", DEFAULT_HOT_WINDOW);
  const cooldown = readNumberOption("cooldown", DEFAULT_COOLDOWN);
  const nnWeight = readFloatOption("nnweight", DEFAULT_NN_WEIGHT);
  const hotWeight = readFloatOption("hotweight", DEFAULT_HOT_WEIGHT);
  const dataArgument = readStringOption("data", "json/reverb.45.json");
  const dataFile = path.resolve(process.cwd(), dataArgument);

  const rawDraws = JSON.parse(fs.readFileSync(dataFile, "utf8"));
  if (!Array.isArray(rawDraws) || rawDraws.length === 0) throw new Error("File du lieu phai la mot mang khong rong.");
  const draws = rawDraws.map(normalizeDraw);

  if (draws.length < window + block * (holdout + 1) + 10) {
    throw new Error("Khong du du lieu: can it nhat window + block*(holdout+1) + 10 ky.");
  }

  console.log(`PHAN TICH & CHON BO CO DINH DE CHOI LAP LAI - ${GAME_NAME}`);
  console.log(`Nguon: ${dataArgument}`);
  console.log(`Du lieu: ${draws.length} ky, den ky ${draws.at(-1).term} ngay ${draws.at(-1).date}`);
  console.log(`Muc tieu: 1 bo CO DINH de choi lap lai trong ${block} ky lien tiep.`);
  console.log(`Kien truc: input ${window}x${MAIN_MAX} -> hidden ${hidden} (sigmoid) -> output ${MAIN_MAX} (LINEAR, hoi quy 0..${block})`);

  const weightsConfig = { w2, w3, w4 };
  const poolConfig = { hotWindow, cooldown, nnWeight, hotWeight };
  console.log(
    `Pool: ket hop diem NN (trong so ${nnWeight}) + tan suat nong trong ${hotWindow} ky (trong so ${hotWeight}),` +
      ` loai cung so da ra trong ${cooldown} ky gan nhat.`,
  );
  const randomBaselinePerDraw = (MAIN_COUNT * MAIN_COUNT) / MAIN_MAX;
  const randomBaselineTotal = randomBaselinePerDraw * block;

  // === BACKTEST: chi thuc hien neu holdout=1. Huan luyen + tinh thong ke CUM chi
  // tren du lieu TRUOC doan giu lai, roi mang doi dau voi `block` ky THAT SU chua
  // tung duoc dung cho bat ky buoc tinh toan nao o tren. ===
  if (holdout > 0) {
    const trainEnd = draws.length - block;
    console.log(`\n=== BACKTEST: giu lai ${block} ky cuoi (ky ${draws[trainEnd].term}..${draws.at(-1).term}) hoan toan KHONG duoc dung de huan luyen hay tinh thong ke ===`);

    const btNet = trainNetwork(draws, window, hidden, epochs, lr, block, trainEnd, "backtest");
    const btClusterStats = calculateClusterStatistics(draws, halfLife, trainEnd);
    const btResult = pickBestCombo(btNet, draws, trainEnd, window, poolSize, btClusterStats, weightsConfig, maxOverlap, poolConfig);

    if (!btResult.best) {
      console.log("\n[backtest] KHONG tim duoc to hop hop le trong pool luc backtest (thu tang --poolsize).");
    } else {
      const combo = btResult.best.main;
      let totalMatches = 0;
      console.log(`\n[backtest] Bo duoc chon (tinh tai thoi diem TRUOC ky ${draws[trainEnd].term}): ${formatMain(combo)}`);
      console.log(`[backtest] Neu choi CO DINH bo nay xuyen suot ${block} ky that su ke tiep:`);
      for (let k = 0; k < block; k += 1) {
        const actual = draws[trainEnd + k].main;
        const matches = combo.filter((n) => actual.includes(n)).length;
        totalMatches += matches;
        console.log(`  Ky ${draws[trainEnd + k].term}: thuc te [${formatMain(actual)}] | trung ${matches}/6`);
      }
      console.log(
        `\n[backtest] TONG so trung sau ${block} ky: ${totalMatches}` +
          ` | Baseline neu choi 1 bo NGAU NHIEN CO DINH trong ${block} ky doc lap: ${randomBaselineTotal.toFixed(2)}`,
      );
      console.log(
        totalMatches <= randomBaselineTotal + block * 0.5
          ? "[backtest] => KHONG vuot troi ro ret so voi choi ngau nhien, dung nhu ly thuyet du bao (xo so la cac su kien doc lap)."
          : "[backtest] => Cao hon baseline trong lan chay nay, nhung voi 1 phep thu duy nhat, nhieu kha nang chi la may man thong ke.",
      );
    }
  } else {
    console.log("\n--holdout=0: bo qua backtest, chi tinh du doan thuc te cho tuong lai.");
  }

  // === DU DOAN THUC TE: dung TOAN BO du lieu hien co de chon bo choi cho `block`
  // ky tiep theo (chua biet ket qua). ===
  console.log(`\n=== DU DOAN THUC TE cho ${block} ky tiep theo (dung toan bo ${draws.length} ky da co) ===`);
  const fullNet = trainNetwork(draws, window, hidden, epochs, lr, block, draws.length, "thuc te");
  const fullClusterStats = calculateClusterStatistics(draws, halfLife, draws.length);
  const fullResult = pickBestCombo(fullNet, draws, draws.length, window, poolSize, fullClusterStats, weightsConfig, maxOverlap, poolConfig);

  console.log(
    `\nPool du doan (${poolSize} so): ` +
      fullResult.pool
        .map((p) => `${formatNumber(p.number)}(blend ${p.blended.toFixed(2)}, nn=${p.nnScore.toFixed(1)}, nong=${p.hotFreq})`)
        .join(", "),
  );
  console.log(
    `(Da loai ${fullResult.skippedSeen} bo trung lich su dung, ${fullResult.skippedNearDup} bo gan trung >=${maxOverlap + 1}/6 so voi 1 ky bat ky, trong ${fullResult.comboCount} to hop pool.)`,
  );

  if (!fullResult.best) {
    console.log("\nKHONG tim duoc to hop hop le nao trong pool (thu tang --poolsize).");
    return;
  }

  const best = fullResult.best;
  console.log(
    `\n>>> BO SO DE CHOI LAP LAI TRONG ${block} KY TOI: ${formatMain(best.main)}` +
      ` | tong diem ${best.total.toFixed(2)} (cap ${best.pairScore.toFixed(2)}, bo-ba ${best.tripleScore.toFixed(2)}, bo-tu ${best.quadScore.toFixed(2)})`,
  );
  console.log(`Phan bo diem cao nhat: ${best.hotCount} nong [${formatMain(best.hotNumbers)}] + ${MAIN_COUNT - best.hotCount} lanh [${formatMain(best.coldNumbers)}] (xep theo tan suat 6 ky gan nhat).`);

  const explanation = explainCombo(best.main, fullClusterStats);
  console.log("\nCac bo BA trong bo nay, so lan da tung ve chung (tho):");
  explanation.triples.forEach(({ group, raw }) => console.log(`  ${formatMain(group)} : ${raw} lan`));
  console.log("\nCac bo TU trong bo nay, so lan da tung ve chung:");
  explanation.quads.forEach(({ group, raw }) => console.log(`  ${formatMain(group)} : ${raw} lan`));

  // console.log(`\nNeu choi co dinh bo nay ${block} ky lien tiep, so trung KY VONG neu moi thu la ngau nhien doc lap: ${randomBaselineTotal.toFixed(2)} / ${block * MAIN_COUNT} luot so.`);
  // console.log("Luu y: day chi la con so ky vong ly thuyet cho MOI bo (bat ke chon nhu the nao) - khong phai");
  // console.log("uu the rieng cua bo nay. Xo so la cac su kien DOC LAP, ket qua ky truoc khong anh huong ky sau.");
  // console.log(
  //   `Xac suat trung Jackpot ly thuyet moi ky van la 1/${THEORETICAL_ODDS.toLocaleString("vi-VN")}, khong doi du choi 1 hay nhieu ky.`,
  // );
}

try {
  main();
} catch (error) {
  console.error(`Loi: ${error.message}`);
  process.exitCode = 1;
}