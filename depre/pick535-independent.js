import fs from "node:fs";
import path from "node:path";

const MAIN_MAX = 35;
const SPECIAL_MAX = 12;
const MAIN_COUNT = 5;

function opt(name, fallback) {
  const prefix = `--${name}=`;
  const arg = process.argv.slice(2).find((value) => value.startsWith(prefix));
  return arg ? arg.slice(prefix.length) : fallback;
}
function num(name, fallback) {
  const value = Number(opt(name, fallback));
  if (!Number.isFinite(value) || value < 0) throw new Error(`--${name} khong hop le.`);
  return value;
}
function drawOf(raw, index) {
  const main = raw.jackpot.map(Number).sort((a, b) => a - b);
  const special = Number(raw.special ?? raw.magicnum);
  if (main.length !== 5 || new Set(main).size !== 5 || main.some((n) => n < 1 || n > MAIN_MAX)) throw new Error(`Ky tai index ${index} khong hop le.`);
  if (!Number.isInteger(special) || special < 1 || special > SPECIAL_MAX) throw new Error(`So dac biet tai index ${index} khong hop le.`);
  return { term: String(raw.term ?? ""), date: String(raw.date ?? ""), main, special };
}
const mainKey = (main) => main.join("-");
const resultKey = (main, special) => `${mainKey(main)}|${special}`;
const fourKeys = (main) => main.map((_, skip) => main.filter((__, i) => i !== skip).join("-"));
function rng(seed) {
  let state = seed >>> 0;
  return () => { state = (1664525 * state + 1013904223) >>> 0; return state / 4294967296; };
}
function sigmoid(x) {
  if (x < -30) return 0;
  if (x > 30) return 1;
  return 1 / (1 + Math.exp(-x));
}

class CandidateMLP {
  constructor(inputSize, hiddenSize, seed) {
    const random = rng(seed);
    this.w1 = Array.from({ length: hiddenSize }, () => Array.from({ length: inputSize }, () => (random() - 0.5) * 0.10));
    this.b1 = Array(hiddenSize).fill(0);
    this.w2 = Array.from({ length: hiddenSize }, () => (random() - 0.5) * 0.10);
    this.b2 = 0;
  }
  forward(x) {
    const h = this.w1.map((row, i) => Math.max(0, row.reduce((sum, value, j) => sum + value * x[j], this.b1[i])));
    return { h, p: sigmoid(h.reduce((sum, value, i) => sum + value * this.w2[i], this.b2)) };
  }
  train(examples, epochs, rate, positiveWeight) {
    const random = rng(535876 + examples.length);
    for (let epoch = 0; epoch < epochs; epoch += 1) {
      for (let i = examples.length - 1; i > 0; i -= 1) {
        const j = Math.floor(random() * (i + 1));
        [examples[i], examples[j]] = [examples[j], examples[i]];
      }
      for (const example of examples) {
        const { h, p } = this.forward(example.x);
        const rawError = (p - example.y) * (example.y ? positiveWeight : 1);
        const error = Math.max(-1, Math.min(1, rawError));
        for (let i = 0; i < this.w2.length; i += 1) this.w2[i] -= rate * error * h[i];
        this.b2 -= rate * error;
        for (let i = 0; i < this.w1.length; i += 1) {
          const hiddenError = error * this.w2[i] * (h[i] > 0 ? 1 : 0);
          for (let j = 0; j < this.w1[i].length; j += 1) this.w1[i][j] -= rate * hiddenError * example.x[j];
          this.b1[i] -= rate * hiddenError;
        }
      }
    }
  }
  predict(x) { return this.forward(x).p; }
}

function buildStats(history) {
  const all = Array(MAIN_MAX + 1).fill(0);
  const recent10 = Array(MAIN_MAX + 1).fill(0);
  const recent30 = Array(MAIN_MAX + 1).fill(0);
  const gaps = Array(MAIN_MAX + 1).fill(history.length);
  const specialRecent30 = Array(SPECIAL_MAX + 1).fill(0);
  const specialGaps = Array(SPECIAL_MAX + 1).fill(history.length);
  const specialMain = Array.from({ length: SPECIAL_MAX + 1 }, () => Array(MAIN_MAX + 1).fill(0));
  const pair = Array.from({ length: MAIN_MAX + 1 }, () => Array(MAIN_MAX + 1).fill(0));
  const triple = new Map();
  const latest = history.at(-1)?.main || [];

  for (let t = 0; t < history.length; t += 1) {
    const draw = history[t];
    const weight = Math.pow(0.5, (history.length - 1 - t) / 50);
    for (const n of draw.main) {
      all[n] += 1;
      if (t >= history.length - 10) recent10[n] += 1;
      if (t >= history.length - 30) recent30[n] += 1;
      gaps[n] = history.length - 1 - t;
      specialMain[draw.special][n] += 1;
    }
    specialRecent30[draw.special] += Number(t >= history.length - 30);
    specialGaps[draw.special] = history.length - 1 - t;
    for (let i = 0; i < 5; i += 1) for (let j = i + 1; j < 5; j += 1) pair[draw.main[i]][draw.main[j]] += weight;
    for (let i = 0; i < 5; i += 1) for (let j = i + 1; j < 5; j += 1) for (let k = j + 1; k < 5; k += 1) {
      const key = `${draw.main[i]}-${draw.main[j]}-${draw.main[k]}`;
      triple.set(key, (triple.get(key) || 0) + weight);
    }
  }
  return { length: history.length, all, recent10, recent30, gaps, specialRecent30, specialGaps, specialMain, pair, triple, latest };
}

function mainFeatureParts(main, stats) {
  const mainBits = Array(MAIN_MAX).fill(0);
  for (const n of main) mainBits[n - 1] = 1;
  const count10 = main.reduce((sum, n) => sum + stats.recent10[n], 0) / 10;
  const count30 = main.reduce((sum, n) => sum + stats.recent30[n], 0) / 30;
  const allCount = main.reduce((sum, n) => sum + stats.all[n], 0) / Math.max(stats.length, 1);
  const gapMean = main.reduce((sum, n) => sum + Math.min(stats.gaps[n], 90), 0) / (5 * 90);
  const gapMin = Math.min(...main.map((n) => Math.min(stats.gaps[n], 90))) / 90;
  const pairScore = main.reduce((sum, n, i) => sum + main.slice(i + 1).reduce((v, m) => v + stats.pair[n][m], 0), 0) / Math.max(stats.length, 1);
  let tripleScore = 0;
  for (let i = 0; i < 5; i += 1) for (let j = i + 1; j < 5; j += 1) for (let k = j + 1; k < 5; k += 1) tripleScore += stats.triple.get(`${main[i]}-${main[j]}-${main[k]}`) || 0;
  tripleScore /= Math.max(stats.length, 1);
  const overlap = main.filter((n) => stats.latest.includes(n)).length / 5;
  const sum = main.reduce((v, n) => v + n, 0) / 175;
  const odd = main.filter((n) => n % 2).length / 5;
  const high = main.filter((n) => n > 17).length / 5;
  const consecutive = main.slice(1).filter((n, i) => n === main[i] + 1).length / 4;
  const spread = (main.at(-1) - main[0]) / 34;
  return { mainBits, mainStats: [allCount, count10, count30, gapMean, gapMin, pairScore, tripleScore, overlap, sum, odd, high, consecutive, spread] };
}

function specialFeatureParts(special, stats) {
  const specialBits = Array(SPECIAL_MAX).fill(0);
  specialBits[special - 1] = 1;
  return {
    specialBits,
    specialStats: [
      stats.specialRecent30[special] / 30,
      Math.min(stats.specialGaps[special], 90) / 90,
      stats.specialMain[special].reduce((sum, count) => sum + count, 0) / Math.max(stats.length, 1),
    ],
  };
}

function candidateFeatures(main, special, stats) {
  const mainParts = mainFeatureParts(main, stats);
  const specialParts = specialFeatureParts(special, stats);
  return mainParts.mainBits.concat(specialParts.specialBits, mainParts.mainStats, specialParts.specialStats);
}
function randomMain(random) {
  const values = [];
  while (values.length < 5) {
    const n = 1 + Math.floor(random() * MAIN_MAX);
    if (!values.includes(n)) values.push(n);
  }
  return values.sort((a, b) => a - b);
}
function makeNegatives(positive, random, count) {
  const result = [];
  for (let i = 0; i < count / 2; i += 1) {
    const main = [...positive.main];
    const index = Math.floor(random() * 5);
    let n = 1 + Math.floor(random() * MAIN_MAX);
    while (main.includes(n)) n = 1 + Math.floor(random() * MAIN_MAX);
    main[index] = n;
    main.sort((a, b) => a - b);
    result.push({ main, special: positive.special });
    result.push({ main: [...positive.main], special: 1 + Math.floor(random() * SPECIAL_MAX) });
  }
  while (result.length < count) result.push({ main: randomMain(random), special: 1 + Math.floor(random() * SPECIAL_MAX) });
  return result;
}

function makeTrainingSet(draws, warmup, negativesPerDraw) {
  const examples = [];
  const random = rng(876535);
  const start = Math.min(Math.max(warmup, 30), draws.length - 1);
  for (let t = start; t < draws.length; t += 1) {
    const history = draws.slice(0, t);
    const stats = buildStats(history);
    const positive = draws[t];
    examples.push({ x: candidateFeatures(positive.main, positive.special, stats), y: 1 });
    for (const negative of makeNegatives(positive, random, negativesPerDraw)) {
      examples.push({ x: candidateFeatures(negative.main, negative.special, stats), y: 0 });
    }
  }
  return examples;
}

function train(draws, warmup, negatives, epochs, hidden, rate) {
  const examples = makeTrainingSet(draws, warmup, negatives);
  const model = new CandidateMLP(63, hidden, 876535);
  model.train(examples, epochs, rate, negatives);
  return { model, examples: examples.length };
}

function rank(history, model, stats, poolSize) {
  const seenMain = new Set(history.map((draw) => mainKey(draw.main)));
  const seenFour = new Set(history.flatMap((draw) => fourKeys(draw.main)));
  const specialParts = Array.from({ length: SPECIAL_MAX + 1 }, (_, special) => special ? specialFeatureParts(special, stats) : null);
  const ranked = [];

  for (let a = 1; a <= 31; a += 1) for (let b = a + 1; b <= 32; b += 1) for (let c = b + 1; c <= 33; c += 1) for (let d = c + 1; d <= 34; d += 1) for (let e = d + 1; e <= 35; e += 1) {
    const main = [a, b, c, d, e];
    if (seenMain.has(mainKey(main)) || fourKeys(main).some((subset) => seenFour.has(subset))) continue;
    const mainParts = mainFeatureParts(main, stats);

    for (let special = 1; special <= SPECIAL_MAX; special += 1) {
      const specialPart = specialParts[special];
      const score = model.predict(mainParts.mainBits.concat(specialPart.specialBits, mainParts.mainStats, specialPart.specialStats));
      const candidate = { main, special, score };
      if (ranked.length < poolSize || score > ranked.at(-1).score) {
        ranked.push(candidate);
        ranked.sort((left, right) => right.score - left.score || resultKey(left.main, left.special).localeCompare(resultKey(right.main, right.special)));
        if (ranked.length > poolSize) ranked.pop();
      }
    }
  }
  return ranked;
}
function fmt(main) { return main.map((n) => String(n).padStart(2, "0")).join(" - "); }

function main() {
  const dataArgument = opt("data", "json/reverb.35.json");
  const before = opt("before", "");
  const raw = JSON.parse(fs.readFileSync(path.resolve(process.cwd(), dataArgument), "utf8"));
  const targetRaw = before ? raw.find((draw) => String(draw.term ?? "") === before) : null;
  const draws = raw.filter((draw) => !before || String(draw.term ?? "") < before).map(drawOf);
  if (draws.length < 30) throw new Error("Khong du du lieu de huan luyen.");

  const warmup = num("warmup", 90);
  const negatives = num("negatives", 12);
  const epochs = num("epochs", 12);
  const hidden = num("hidden", 18);
  const rate = num("lr", 0.0015);
  const mainPool = num("main-pool", 3000);
  const pool = num("pool", 200);
  const trained = train(draws, warmup, negatives, epochs, hidden, rate);
  const stats = buildStats(draws);
  const predictions = rank(draws, trained.model, stats, pool);

  console.log("PHAN TICH 535 - MO HINH DOC LAP CAP UNG VIEN");
  console.log(`Huan luyen: ${draws.length} ky den ${draws.at(-1).term}; mau=${trained.examples}, epochs=${epochs}, hidden=${hidden}`);
  console.log(`Quet toan bo ung vien hop le C(35,5) x ${SPECIAL_MAX}; model xep hang truc tiep ca bo day du.`);
  predictions.slice(0, 10).forEach((candidate, i) => console.log(`${i + 1}. ${fmt(candidate.main)} | DB ${String(candidate.special).padStart(2, "0")} | p=${candidate.score.toFixed(6)}`));
  const winner = predictions[0];
  console.log(`>>> BO SO DUOC CHON: ${fmt(winner.main)} | DB ${String(winner.special).padStart(2, "0")}`);

  if (targetRaw) {
    const actual = drawOf(targetRaw, 0);
    const actualKey = resultKey(actual.main, actual.special);
    const rankIndex = predictions.findIndex((candidate) => resultKey(candidate.main, candidate.special) === actualKey);
    const mainRankIndex = predictions.findIndex((candidate) => mainKey(candidate.main) === mainKey(actual.main));
    console.log(`BACKTEST KY ${before}: thuc te ${fmt(actual.main)} | DB ${String(actual.special).padStart(2, "0")} | hang day du=${rankIndex < 0 ? "ngoai pool" : rankIndex + 1} | hang bo chinh=${mainRankIndex < 0 ? "ngoai pool" : mainRankIndex + 1}`);
  }
}
try { main(); } catch (error) { console.error(`Loi: ${error.message}`); process.exitCode = 1; }
