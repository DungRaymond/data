import fs from "node:fs";
import path from "node:path";

const MAIN_MAX = 35;
const SPECIAL_MAX = 12;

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
function rng(seed) {
  let state = seed >>> 0;
  return () => { state = (1664525 * state + 1013904223) >>> 0; return state / 4294967296; };
}
function sigmoid(x) { if (x < -30) return 0; if (x > 30) return 1; return 1 / (1 + Math.exp(-x)); }

class MLP {
  constructor(inputSize, hiddenSize, seed) {
    const random = rng(seed);
    this.w1 = Array.from({ length: hiddenSize }, () => Array.from({ length: inputSize }, () => (random() - 0.5) * 0.12));
    this.b1 = Array(hiddenSize).fill(0);
    this.w2 = Array.from({ length: hiddenSize }, () => (random() - 0.5) * 0.12);
    this.b2 = 0;
  }
  forward(x) {
    const h = this.w1.map((row, i) => Math.max(0, row.reduce((sum, value, j) => sum + value * x[j], this.b1[i])));
    return { h, p: sigmoid(h.reduce((sum, value, i) => sum + value * this.w2[i], this.b2)) };
  }
  train(examples, epochs, rate, positiveWeight) {
    const random = rng(91835 + examples.length);
    for (let epoch = 0; epoch < epochs; epoch += 1) {
      for (let i = examples.length - 1; i > 0; i -= 1) {
        const j = Math.floor(random() * (i + 1));
        [examples[i], examples[j]] = [examples[j], examples[i]];
      }
      for (const example of examples) {
        const { x, y } = example;
        const { h, p } = this.forward(x);
        const rawError = (p - y) * (y ? positiveWeight : 1);
        const error = Math.max(-1, Math.min(1, rawError));
        for (let i = 0; i < this.w2.length; i += 1) this.w2[i] -= rate * error * h[i];
        this.b2 -= rate * error;
        for (let i = 0; i < this.w1.length; i += 1) {
          const hiddenError = error * this.w2[i] * (h[i] > 0 ? 1 : 0);
          for (let j = 0; j < this.w1[i].length; j += 1) this.w1[i][j] -= rate * hiddenError * x[j];
          this.b1[i] -= rate * hiddenError;
        }
      }
    }
  }
  predict(x) { return this.forward(x).p; }
}
function hit(draw, entity, special) { return special ? draw.special === entity : draw.main.includes(entity); }
function freq(history, entity, window, special) {
  const slice = history.slice(-window);
  return slice.reduce((sum, draw) => sum + Number(hit(draw, entity, special)), 0) / Math.max(slice.length, 1);
}
function gap(history, entity, special) {
  for (let i = history.length - 1; i >= 0; i -= 1) if (hit(history[i], entity, special)) return history.length - 1 - i;
  return history.length;
}
function features(history, entity, max, special) {
  const all = history.reduce((sum, draw) => sum + Number(hit(draw, entity, special)), 0) / Math.max(history.length, 1);
  const f5 = freq(history, entity, 5, special);
  const f10 = freq(history, entity, 10, special);
  const f30 = freq(history, entity, 30, special);
  const f90 = freq(history, entity, 90, special);
  const last = history.at(-1);
  const lastHit = last && hit(last, entity, special) ? 1 : 0;
  let affinity = 0;
  if (!special && last) {
    const lastMain = last.main;
    const recent = history.slice(-30);
    const total = recent.reduce((sum, draw) => sum + (draw.main.includes(entity) ? lastMain.filter((n) => draw.main.includes(n)).length : 0), 0);
    affinity = total / Math.max(recent.length * lastMain.length, 1);
  }
  return [entity / max, all, f5, f10, f30, f90, Math.min(gap(history, entity, special), 90) / 90, f10 - f30, lastHit, affinity];
}
function examples(draws, max, special, warmup) {
  const result = [];
  const start = Math.min(Math.max(warmup, 30), draws.length - 1);
  for (let t = start; t < draws.length; t += 1) {
    const history = draws.slice(0, t);
    for (let entity = 1; entity <= max; entity += 1) result.push({ x: features(history, entity, max, special), y: Number(special ? draws[t].special === entity : draws[t].main.includes(entity)) });
  }
  return result;
}
function train(draws, warmup, epochs, hidden, rate) {
  const main = new MLP(10, hidden, 535);
  const special = new MLP(10, hidden, 53512);
  main.train(examples(draws, 35, false, warmup), epochs, rate, 5);
  special.train(examples(draws, 12, true, warmup), epochs, rate, 8);
  return { main, special };
}
function pairTriple(history) {
  const pair = Array.from({ length: 36 }, () => Array(36).fill(0));
  const triple = new Map();
  for (let t = 0; t < history.length; t += 1) {
    const weight = Math.pow(0.5, (history.length - 1 - t) / 50);
    const main = history[t].main;
    for (let i = 0; i < 5; i += 1) for (let j = i + 1; j < 5; j += 1) pair[main[i]][main[j]] += weight;
    for (let i = 0; i < 5; i += 1) for (let j = i + 1; j < 5; j += 1) for (let k = j + 1; k < 5; k += 1) {
      const key = `${main[i]}-${main[j]}-${main[k]}`;
      triple.set(key, (triple.get(key) || 0) + weight);
    }
  }
  return { pair, triple };
}
const mainKey = (main) => main.join("-");
const fourKeys = (main) => main.map((_, skip) => main.filter((__, i) => i !== skip).join("-"));
function rankMains(history, probabilities, cluster, pool, recentPenalty) {
  const seenMain = new Set(history.map((draw) => mainKey(draw.main)));
  const seenFour = new Set(history.flatMap((draw) => fourKeys(draw.main)));
  const latest = history.at(-1)?.main || [];
  const ranked = [];
  for (let a = 1; a <= 31; a += 1) for (let b = a + 1; b <= 32; b += 1) for (let c = b + 1; c <= 33; c += 1) for (let d = c + 1; d <= 34; d += 1) for (let e = d + 1; e <= 35; e += 1) {
    const main = [a, b, c, d, e];
    if (seenMain.has(mainKey(main)) || fourKeys(main).some((subset) => seenFour.has(subset))) continue;
    let pairs = 0;
    let triples = 0;
    for (let i = 0; i < 5; i += 1) for (let j = i + 1; j < 5; j += 1) {
      pairs += cluster.pair[main[i]][main[j]];
      for (let k = j + 1; k < 5; k += 1) triples += cluster.triple.get(`${main[i]}-${main[j]}-${main[k]}`) || 0;
    }
    const model = main.reduce((sum, n) => sum + Math.log(Math.max(probabilities[n], 1e-8)), 0);
    const overlap = main.filter((n) => latest.includes(n)).length;
    const score = model + 0.10 * pairs + 0.35 * triples - recentPenalty * overlap;
    const candidate = { main, model, pairs, triples, overlap, score };
    if (ranked.length < pool || score > ranked.at(-1).score) {
      ranked.push(candidate);
      ranked.sort((x, y) => y.score - x.score || mainKey(x.main).localeCompare(mainKey(y.main)));
      if (ranked.length > pool) ranked.pop();
    }
  }
  return ranked;
}
function specialChoice(probabilities, history, overdueWeight) {
  const counts = Array(13).fill(0);
  for (const draw of history.slice(-30)) counts[draw.special] += 1;
  let best = null;
  for (let special = 1; special <= 12; special += 1) {
    const overdue = Math.min(gap(history, special, true), 30) / 30;
    const cold = 1 - counts[special] / Math.min(30, history.length);
    const score = Math.log(Math.max(probabilities[special], 1e-8)) + overdueWeight * (overdue + cold);
    if (!best || score > best.score) best = { special, score };
  }
  return best;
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
  const epochs = num("epochs", 160);
  const hidden = num("hidden", 12);
  const rate = num("lr", 0.0025);
  const pool = num("pool", 200);
  const recentPenalty = num("recent-penalty", 0.25);
  const overdueWeight = num("overdue-weight", 0.12);
  const { main: mainModel, special: specialModel } = train(draws, warmup, epochs, hidden, rate);
  const mainProbabilities = Array(36).fill(0);
  const specialProbabilities = Array(13).fill(0);
  for (let n = 1; n <= 35; n += 1) mainProbabilities[n] = mainModel.predict(features(draws, n, 35, false));
  for (let n = 1; n <= 12; n += 1) specialProbabilities[n] = specialModel.predict(features(draws, n, 12, true));
  const ranked = rankMains(draws, mainProbabilities, pairTriple(draws), pool, recentPenalty);
  const predicted = ranked.map((candidate) => ({ ...candidate, special: specialChoice(specialProbabilities, draws, overdueWeight) })).sort((x, y) => (y.score + y.special.score) - (x.score + x.special.score));
  console.log("PHAN TICH 535 BANG BACKPROPAGATION");
  console.log(`Huan luyen: ${draws.length} ky den ${draws.at(-1).term}; warmup=${warmup}, epochs=${epochs}, hidden=${hidden}`);
  console.log(`Tham so: recentPenalty=${recentPenalty}, overdueWeight=${overdueWeight}`);
  predicted.slice(0, 10).forEach((candidate, i) => console.log(`${i + 1}. ${fmt(candidate.main)} | DB ${String(candidate.special.special).padStart(2, "0")} | diem ${(candidate.score + candidate.special.score).toFixed(5)} | overlap=${candidate.overlap}`));
  const winner = predicted[0];
  console.log(`>>> BO SO DUOC CHON: ${fmt(winner.main)} | DB ${String(winner.special.special).padStart(2, "0")}`);
  if (targetRaw) {
    const actual = drawOf(targetRaw, 0);
    const actualKey = `${mainKey(actual.main)}|${actual.special}`;
    const rank = predicted.findIndex((candidate) => `${mainKey(candidate.main)}|${candidate.special.special}` === actualKey);
    console.log(`BACKTEST KY ${before}: thuc te ${fmt(actual.main)} | DB ${String(actual.special).padStart(2, "0")} | hang trong pool=${rank < 0 ? "ngoai pool" : rank + 1}`);
  }
}
try { main(); } catch (error) { console.error(`Loi: ${error.message}`); process.exitCode = 1; }
