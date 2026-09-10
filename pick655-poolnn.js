import fs from "node:fs";
import path from "node:path";

const GAME_NAME = "POWER 6/55 (NN du doan pool + cham diem cum)";
const MAIN_MIN = 1;
const MAIN_MAX = 55;
const MAIN_COUNT = 6;
const THEORETICAL_ODDS = 28_989_675;
const BASE = MAIN_MAX + 1;

const DEFAULT_WINDOW = 18; // so ky lien tiep dung lam dau vao (khuyen nghi 12-24)
const DEFAULT_BLOCK = 3; // du doan pool cho bao nhieu ky ke tiep
const DEFAULT_HIDDEN = 64;
const DEFAULT_EPOCHS = 2000;
const DEFAULT_LR = 0.02;
const DEFAULT_HOLDOUT_BLOCKS = 1;
const DEFAULT_POOL_SIZE = 16;

const DEFAULT_HALF_LIFE = 50;
const DEFAULT_W_PAIR = 1;
const DEFAULT_W_TRIPLE = 8;
const DEFAULT_W_QUAD = 40;
// Cam de xuat trung >= (DEFAULT_MAX_OVERLAP+1) so voi bat ky ky nao trong lich su.
const DEFAULT_MAX_OVERLAP = 4;

function readNumberOption(name, defaultValue) {
  const prefix = `--${name}=`;
  const argument = process.argv.slice(2).find((value) => value.startsWith(prefix));
  if (!argument) return defaultValue;
  const parsed = Number(argument.slice(prefix.length));
  if (!Number.isInteger(parsed) || parsed < 0) {
    throw new Error(`--${name} phai la so nguyen >= 0.`);
  }
  return parsed;
}

function readFloatOption(name, defaultValue) {
  const prefix = `--${name}=`;
  const argument = process.argv.slice(2).find((value) => value.startsWith(prefix));
  if (!argument) return defaultValue;
  const parsed = Number(argument.slice(prefix.length));
  if (!Number.isFinite(parsed) || parsed < 0) {
    throw new Error(`--${name} phai la so >= 0.`);
  }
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

function idx3(a, b, c) {
  return (a * BASE + b) * BASE + c;
}
function idx4(a, b, c, d) {
  return ((a * BASE + b) * BASE + c) * BASE + d;
}
function idx5(a, b, c, d, e) {
  return (((a * BASE + b) * BASE + c) * BASE + d) * BASE + e;
}

function formatNumber(number) {
  return String(number).padStart(2, "0");
}
function formatMain(main) {
  return main.map(formatNumber).join(" - ");
}

function encodeDraw(main) {
  const vector = new Array(MAIN_MAX).fill(0);
  for (const number of main) vector[number - 1] = 1;
  return vector;
}

function sigmoid(x) {
  return 1 / (1 + Math.exp(-x));
}

// === Mang no-ron 1 lop an, tu viet tu dau ===
// Kien truc: input (window*MAIN_MAX) -> hidden (sigmoid) -> output MAIN_MAX (LINEAR).
// Output tuyen tinh (khong sigmoid) vi day la bai toan HOI QUY: du doan so LAN mot
// so xuat hien trong `block` ky ke tiep (gia tri 0..block, khong phai xac suat 0..1).
function createNetwork(inputSize, hiddenSize, outputSize, seedScale = 0.3) {
  const randInit = () => (Math.random() * 2 - 1) * seedScale;
  return {
    inputSize,
    hiddenSize,
    outputSize,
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
  const out = new Array(net.outputSize); // LINEAR, khong sigmoid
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

  // Output tuyen tinh: dL/dz2 = (out - y) (dao ham cua MSE qua ham dong nhat = 1)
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
// xuat hien trong `block` ky ngay sau do (gia tri moi phan tu: 0..block).
function buildExamples(draws, window, block, startIndex, endIndexExclusive) {
  const examples = [];
  for (let t = Math.max(startIndex, window); t + block <= endIndexExclusive; t += 1) {
    const x = [];
    for (let w = t - window; w < t; w += 1) x.push(...encodeDraw(draws[w].main));
    const y = new Array(MAIN_MAX).fill(0);
    const unionNumbers = new Set();
    for (let k = 0; k < block; k += 1) {
      for (const number of draws[t + k].main) {
        y[number - 1] += 1;
        unionNumbers.add(number);
      }
    }
    examples.push({ x, y, blockStart: t, unionNumbers });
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
  return vector
    .map((score, index) => ({ number: index + 1, score }))
    .sort((a, b) => b.score - a.score)
    .slice(0, k);
}

// === Thong ke cham diem cum (giong pick655-cluster.js): pair/triple/quad, co
// trong so theo thoi gian (decay), dung de cham diem cac to hop TRONG PHAM VI POOL.
function calculateClusterStatistics(draws, halfLife) {
  const pairCounts = Array.from({ length: BASE }, () => new Float64Array(BASE));
  const pairRaw = Array.from({ length: BASE }, () => new Int32Array(BASE));
  const tripleCounts = new Float64Array(BASE ** 3);
  const tripleRaw = new Int32Array(BASE ** 3);
  const quadCounts = new Float64Array(BASE ** 4);
  const quadRaw = new Int32Array(BASE ** 4);
  const seenResults = new Set();
  const quintSeen = new Set();

  const weights = new Array(draws.length);
  for (let index = 0; index < draws.length; index += 1) {
    const age = draws.length - 1 - index;
    weights[index] = halfLife > 0 ? Math.pow(0.5, age / halfLife) : 1;
  }

  draws.forEach((draw, index) => {
    const weight = weights[index];
    const m = draw.main;

    for (let i = 0; i < MAIN_COUNT; i += 1) {
      for (let j = i + 1; j < MAIN_COUNT; j += 1) {
        pairCounts[m[i]][m[j]] += weight;
        pairRaw[m[i]][m[j]] += 1;
      }
    }
    for (let i = 0; i < MAIN_COUNT; i += 1) {
      for (let j = i + 1; j < MAIN_COUNT; j += 1) {
        for (let k = j + 1; k < MAIN_COUNT; k += 1) {
          const key = idx3(m[i], m[j], m[k]);
          tripleCounts[key] += weight;
          tripleRaw[key] += 1;
        }
      }
    }
    for (let i = 0; i < MAIN_COUNT; i += 1) {
      for (let j = i + 1; j < MAIN_COUNT; j += 1) {
        for (let k = j + 1; k < MAIN_COUNT; k += 1) {
          for (let l = k + 1; l < MAIN_COUNT; l += 1) {
            const key = idx4(m[i], m[j], m[k], m[l]);
            quadCounts[key] += weight;
            quadRaw[key] += 1;
          }
        }
      }
    }
    for (let i = 0; i < MAIN_COUNT; i += 1) {
      for (let j = i + 1; j < MAIN_COUNT; j += 1) {
        for (let k = j + 1; k < MAIN_COUNT; k += 1) {
          for (let l = k + 1; l < MAIN_COUNT; l += 1) {
            for (let p = l + 1; p < MAIN_COUNT; p += 1) {
              quintSeen.add(idx5(m[i], m[j], m[k], m[l], m[p]));
            }
          }
        }
      }
    }
    seenResults.add(resultKey(m));
  });

  return { pairCounts, pairRaw, tripleCounts, tripleRaw, quadCounts, quadRaw, seenResults, quintSeen };
}

// Sinh tat ca to hop chon k phan tu tu 1 mang (theo chi so, thu tu tang dan).
function combinations(array, k) {
  const result = [];
  const combo = [];
  function backtrack(start) {
    if (combo.length === k) {
      result.push(combo.slice());
      return;
    }
    for (let i = start; i < array.length; i += 1) {
      combo.push(array[i]);
      backtrack(i + 1);
      combo.pop();
    }
  }
  backtrack(0);
  return result;
}

// Cham diem 1 to hop 6 so (chi dung trong pham vi POOL, nen so luong to hop rat
// nho - khong can ky thuat cong don theo lop nhu ban quet toan bo C(55,6)).
function scoreCombo(main, stats, weightsConfig) {
  const { pairCounts, tripleCounts, quadCounts } = stats;
  const { w2, w3, w4 } = weightsConfig;
  let pairScore = 0;
  let tripleScore = 0;
  let quadScore = 0;

  for (let i = 0; i < main.length; i += 1) {
    for (let j = i + 1; j < main.length; j += 1) {
      pairScore += pairCounts[main[i]][main[j]];
    }
  }
  for (let i = 0; i < main.length; i += 1) {
    for (let j = i + 1; j < main.length; j += 1) {
      for (let k = j + 1; k < main.length; k += 1) {
        tripleScore += tripleCounts[idx3(main[i], main[j], main[k])];
      }
    }
  }
  for (let i = 0; i < main.length; i += 1) {
    for (let j = i + 1; j < main.length; j += 1) {
      for (let k = j + 1; k < main.length; k += 1) {
        for (let l = k + 1; l < main.length; l += 1) {
          quadScore += quadCounts[idx4(main[i], main[j], main[k], main[l])];
        }
      }
    }
  }

  return { pairScore, tripleScore, quadScore, total: w2 * pairScore + w3 * tripleScore + w4 * quadScore };
}

// Kiem tra "gan trung": co ky nao trong lich su trung >= maxOverlap+1 so voi
// candidate nay khong (dua tren cac bo 5-so con da tung xuat hien nguyen ven).
function hasNearDuplicate(main, quintSeen, maxOverlap) {
  if (maxOverlap >= MAIN_COUNT - 1) return false; // khong can chan (>=5 la cho phep het)
  const subsets5 = combinations(main, 5);
  return subsets5.some(([a, b, c, d, e]) => quintSeen.has(idx5(a, b, c, d, e)));
}

function explainCombo(main, stats) {
  const { pairRaw, tripleRaw, quadRaw } = stats;
  const pairs = [];
  for (let i = 0; i < main.length; i += 1)
    for (let j = i + 1; j < main.length; j += 1)
      pairs.push({ group: [main[i], main[j]], raw: pairRaw[main[i]][main[j]] });

  const triples = [];
  for (let i = 0; i < main.length; i += 1)
    for (let j = i + 1; j < main.length; j += 1)
      for (let k = j + 1; k < main.length; k += 1)
        triples.push({ group: [main[i], main[j], main[k]], raw: tripleRaw[idx3(main[i], main[j], main[k])] });

  const quads = [];
  for (let i = 0; i < main.length; i += 1)
    for (let j = i + 1; j < main.length; j += 1)
      for (let k = j + 1; k < main.length; k += 1)
        for (let l = k + 1; l < main.length; l += 1)
          quads.push({
            group: [main[i], main[j], main[k], main[l]],
            raw: quadRaw[idx4(main[i], main[j], main[k], main[l])],
          });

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
  const holdoutBlocks = readNumberOption("holdout", DEFAULT_HOLDOUT_BLOCKS);
  const poolSize = readNumberOption("poolsize", DEFAULT_POOL_SIZE);
  const halfLife = readFloatOption("halflife", DEFAULT_HALF_LIFE);
  const w2 = readFloatOption("w2", DEFAULT_W_PAIR);
  const w3 = readFloatOption("w3", DEFAULT_W_TRIPLE);
  const w4 = readFloatOption("w4", DEFAULT_W_QUAD);
  const maxOverlap = readNumberOption("maxoverlap", DEFAULT_MAX_OVERLAP);
  const dataArgument = readStringOption("data", "json/reverb.55.json");
  const dataFile = path.resolve(process.cwd(), dataArgument);

  const rawDraws = JSON.parse(fs.readFileSync(dataFile, "utf8"));
  if (!Array.isArray(rawDraws) || rawDraws.length === 0) {
    throw new Error("File du lieu phai la mot mang khong rong.");
  }
  const draws = rawDraws.map(normalizeDraw);

  if (draws.length < window + block + holdoutBlocks + 10) {
    throw new Error("Khong du du lieu: can it nhat window + block + holdout + 10 ky.");
  }

  const trainEndExclusive = draws.length - holdoutBlocks * block;
  const trainExamples = buildExamples(draws, window, block, 0, trainEndExclusive);
  // QUAN TRONG: startIndex phai la CHINH trainEndExclusive (khong duoc lui lai
  // `window`) - neu lui lai, cac vi du "giu lai" se co muc tieu (target) TRUNG
  // voi cac muc tieu da dung de huan luyen (vi buildExamples cho training da
  // dung target den tan t <= trainEndExclusive - block). Lui lai se gay RO RI
  // DU LIEU: mang da "thay" truoc phan lon cac vi du tuong la holdout, khien
  // ket qua danh gia cao bat thuong mot cach gia tao.
  const holdoutExamples =
    holdoutBlocks > 0 ? buildExamples(draws, window, block, trainEndExclusive, draws.length) : [];

  console.log(`PHAN TICH & DU DOAN POOL ${GAME_NAME}`);
  console.log(`Nguon: ${dataArgument}`);
  console.log(`Du lieu: ${draws.length} ky, den ky ${draws.at(-1).term} ngay ${draws.at(-1).date}`);
  console.log(
    `Kien truc: input ${window}x${MAIN_MAX}=${window * MAIN_MAX} -> hidden ${hidden} (sigmoid) -> output ${MAIN_MAX} (LINEAR, hoi quy 0..${block})`,
  );
  console.log(`Vi du huan luyen: ${trainExamples.length} | Vi du giu lai (hold-out): ${holdoutExamples.length}`);

  const net = createNetwork(window * MAIN_MAX, hidden, MAIN_MAX);

  console.log(`\nDang huan luyen ${epochs} epoch...`);
  const order = trainExamples.map((_, i) => i);
  let lastLoss = NaN;
  for (let epoch = 0; epoch < epochs; epoch += 1) {
    shuffleInPlace(order);
    let epochLoss = 0;
    for (const idx of order) {
      const { x, y } = trainExamples[idx];
      epochLoss += trainStep(net, x, y, lr);
    }
    lastLoss = epochLoss / Math.max(order.length, 1);
    if (epoch === 0 || (epoch + 1) % Math.max(1, Math.floor(epochs / 5)) === 0 || epoch === epochs - 1) {
      console.log(`  epoch ${epoch + 1}/${epochs} - MSE trung binh: ${lastLoss.toFixed(6)}`);
    }
  }

  if (holdoutExamples.length > 0) {
    console.log(`\n=== DANH GIA NGOAI MAU: pool du doan co bao phu duoc so THUC TE xuat hien trong ${block} ky khong? ===`);
    holdoutExamples.forEach(({ x, unionNumbers, blockStart }) => {
      const { out } = forward(net, x);
      const predictedPool = topKNumbers(out, poolSize).map((p) => p.number);
      const hit = predictedPool.filter((n) => unionNumbers.has(n)).length;
      const randomExpected = (poolSize * unionNumbers.size) / MAIN_MAX;
      console.log(
        `  Ky ${draws[blockStart].term}..${draws[blockStart + block - 1].term}:` +
          ` thuc te co ${unionNumbers.size} so khac nhau xuat hien | pool (${poolSize} so) bao phu dung ${hit}/${unionNumbers.size}` +
          ` (baseline ngau nhien ky vong: ${randomExpected.toFixed(2)})`,
      );
    });
  }

  // Du doan pool CHO TUONG LAI THAT SU (chua biet ket qua), dung `window` ky cuoi.
  const lastWindowInput = [];
  for (let w = draws.length - window; w < draws.length; w += 1) lastWindowInput.push(...encodeDraw(draws[w].main));
  const { out: futureScores } = forward(net, lastWindowInput);
  const pool = topKNumbers(futureScores, poolSize);

  console.log(`\n>>> POOL DU DOAN cho ${block} ky tiep theo (sau ky ${draws.at(-1).term}), ${poolSize} so diem cao nhat:`);
  console.log(pool.map((p) => `${formatNumber(p.number)} (${p.score.toFixed(2)})`).join(", "));

  // Cham diem cum tren TOAN BO lich su, roi chi ap dung cho cac to hop TRONG POOL.
  const clusterStats = calculateClusterStatistics(draws, halfLife);
  const weightsConfig = { w2, w3, w4 };
  const poolNumbers = pool.map((p) => p.number).sort((a, b) => a - b);
  const allCombos = combinations(poolNumbers, MAIN_COUNT);

  console.log(`\nQuet ${allCombos.length.toLocaleString("vi-VN")} to hop C(${poolSize},${MAIN_COUNT}) trong pham vi pool...`);

  let best = null;
  let skippedSeen = 0;
  let skippedNearDup = 0;
  for (const combo of allCombos) {
    if (clusterStats.seenResults.has(resultKey(combo))) {
      skippedSeen += 1;
      continue;
    }
    if (hasNearDuplicate(combo, clusterStats.quintSeen, maxOverlap)) {
      skippedNearDup += 1;
      continue;
    }
    const scored = scoreCombo(combo, clusterStats, weightsConfig);
    if (!best || scored.total > best.total) {
      best = { main: combo, ...scored };
    }
  }

  console.log(`(Da loai ${skippedSeen} bo trung lich su dung, ${skippedNearDup} bo gan trung >=${maxOverlap + 1}/6 so voi 1 ky bat ky.)`);

  if (!best) {
    console.log("\nKHONG tim duoc to hop hop le nao trong pool (thu tang --poolsize).");
    return;
  }

  console.log(
    `\n>>> BO SO DUOC CHON TU POOL: ${formatMain(best.main)} | tong diem ${best.total.toFixed(2)}` +
      ` (cap ${best.pairScore.toFixed(2)}, bo-ba ${best.tripleScore.toFixed(2)}, bo-tu ${best.quadScore.toFixed(2)})`,
  );

  const explanation = explainCombo(best.main, clusterStats);
  console.log("\nCac bo BA trong bo nay, so lan da tung ve chung (tho):");
  explanation.triples.forEach(({ group, raw }) => console.log(`  ${formatMain(group)} : ${raw} lan`));
  console.log("\nCac bo TU trong bo nay, so lan da tung ve chung:");
  explanation.quads.forEach(({ group, raw }) => console.log(`  ${formatMain(group)} : ${raw} lan`));

  // console.log("\nLuu y: day la thong ke + hoi quy tren du lieu qua khu. Cac ky quay xo so la SU KIEN DOC LAP -");
  // console.log("khong co mo hinh nao (ke ca mang no-ron) thuc su du doan duoc so nao se ra trong tuong lai.");
  // console.log(
  //   `Xac suat ly thuyet van la 1/${THEORETICAL_ODDS.toLocaleString("vi-VN")} moi ky, khong doi bat ke chien thuat nao.`,
  // );
}

try {
  main();
} catch (error) {
  console.error(`Loi: ${error.message}`);
  process.exitCode = 1;
}