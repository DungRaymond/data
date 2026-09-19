import fs from "node:fs";
import path from "node:path";

const MAIN_MAX = 35;
const SPECIAL_MAX = 12;
const MAIN_COUNT = 5;
const HORIZON = 6;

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
  if (main.length !== MAIN_COUNT || new Set(main).size !== MAIN_COUNT || main.some((n) => n < 1 || n > MAIN_MAX)) throw new Error(`Ky tai index ${index} khong hop le.`);
  if (!Number.isInteger(special) || special < 1 || special > SPECIAL_MAX) throw new Error(`So dac biet tai index ${index} khong hop le.`);
  return { term: String(raw.term ?? ""), date: String(raw.date ?? ""), main, special };
}
const mainKey = (main) => main.join("-");
const resultKey = (main, special) => `${mainKey(main)}|${special}`;

function buildHistoryStats(draws) {
  const halfLives = [20, 50, 120];
  const weighted = Object.fromEntries(halfLives.map((half) => [half, Array(MAIN_MAX + 1).fill(0)]));
  const weightedSpecial = Object.fromEntries(halfLives.map((half) => [half, Array(SPECIAL_MAX + 1).fill(0)]));
  const all = Array(MAIN_MAX + 1).fill(0);
  const allSpecial = Array(SPECIAL_MAX + 1).fill(0);
  const recent10 = Array(MAIN_MAX + 1).fill(0);
  const previous10 = Array(MAIN_MAX + 1).fill(0);
  const recent30 = Array(MAIN_MAX + 1).fill(0);
  const gaps = Array(MAIN_MAX + 1).fill(draws.length);
  const specialGaps = Array(SPECIAL_MAX + 1).fill(draws.length);
  const pair = Array.from({ length: MAIN_MAX + 1 }, () => Array(MAIN_MAX + 1).fill(0));
  const triple = new Map();
  const seenResults = new Set();

  for (let t = 0; t < draws.length; t += 1) {
    const draw = draws[t];
    allSpecial[draw.special] += 1;
    seenResults.add(resultKey(draw.main, draw.special));
    for (const n of draw.main) {
      all[n] += 1;
      if (t >= draws.length - 10) recent10[n] += 1;
      if (t >= draws.length - 20 && t < draws.length - 10) previous10[n] += 1;
      if (t >= draws.length - 30) recent30[n] += 1;
      gaps[n] = draws.length - 1 - t;
    }
    specialGaps[draw.special] = draws.length - 1 - t;

    for (const half of halfLives) {
      const weight = Math.pow(0.5, (draws.length - 1 - t) / half);
      for (const n of draw.main) weighted[half][n] += weight;
      weightedSpecial[half][draw.special] += weight;
    }

    for (let i = 0; i < MAIN_COUNT; i += 1) {
      for (let j = i + 1; j < MAIN_COUNT; j += 1) {
        pair[draw.main[i]][draw.main[j]] += Math.pow(0.5, (draws.length - 1 - t) / 50);
      }
    }
    for (let i = 0; i < MAIN_COUNT; i += 1) {
      for (let j = i + 1; j < MAIN_COUNT; j += 1) {
        for (let k = j + 1; k < MAIN_COUNT; k += 1) {
          const key = `${draw.main[i]}-${draw.main[j]}-${draw.main[k]}`;
          triple.set(key, (triple.get(key) || 0) + Math.pow(0.5, (draws.length - 1 - t) / 50));
        }
      }
    }
  }

  return { draws, weighted, weightedSpecial, all, allSpecial, recent10, previous10, recent30, gaps, specialGaps, pair, triple, seenResults };
}

function normalizeScores(values, start, end) {
  const min = Math.min(...values.slice(start, end));
  const max = Math.max(...values.slice(start, end));
  if (max === min) return values.map(() => 0.5);
  return values.map((value) => (value - min) / (max - min));
}

function forecast(stats, horizon) {
  const mainRaw = Array(MAIN_MAX + 1).fill(0);
  const specialRaw = Array(SPECIAL_MAX + 1).fill(0);

  for (let n = 1; n <= MAIN_MAX; n += 1) {
    const rate20 = stats.weighted[20][n] / Math.max(stats.weighted[20].reduce((a, b) => a + b, 0) / 5, 1);
    const rate50 = stats.weighted[50][n] / Math.max(stats.weighted[50].reduce((a, b) => a + b, 0) / 5, 1);
    const rate120 = stats.weighted[120][n] / Math.max(stats.weighted[120].reduce((a, b) => a + b, 0) / 5, 1);
    const global = stats.all[n] / Math.max(stats.draws.length, 1);
    const recent = stats.recent10[n] / 10;
    const slope = stats.recent10[n] / 10 - stats.previous10[n] / 10;
    const overdue = Math.min(stats.gaps[n], 90) / 90;
    mainRaw[n] = 0.34 * rate20 + 0.28 * rate50 + 0.20 * rate120 + 0.10 * global + 0.08 * recent + (horizon - 1) * 0.015 * slope + 0.015 * overdue;
  }

  for (let n = 1; n <= SPECIAL_MAX; n += 1) {
    const rate20 = stats.weightedSpecial[20][n] / Math.max(stats.weightedSpecial[20].reduce((a, b) => a + b, 0), 1);
    const rate50 = stats.weightedSpecial[50][n] / Math.max(stats.weightedSpecial[50].reduce((a, b) => a + b, 0), 1);
    const global = stats.allSpecial[n] / Math.max(stats.draws.length, 1);
    const overdue = Math.min(stats.specialGaps[n], 90) / 90;
    specialRaw[n] = 0.42 * rate20 + 0.30 * rate50 + 0.18 * global + 0.10 * overdue;
  }

  const mainScore = normalizeScores(mainRaw, 1, MAIN_MAX + 1);
  const specialScore = normalizeScores(specialRaw, 1, SPECIAL_MAX + 1);
  const mainProbability = Array(MAIN_MAX + 1).fill(0);
  const specialProbability = Array(SPECIAL_MAX + 1).fill(0);
  for (let n = 1; n <= MAIN_MAX; n += 1) mainProbability[n] = 0.02 + 0.10 * mainScore[n];
  for (let n = 1; n <= SPECIAL_MAX; n += 1) specialProbability[n] = 0.05 + 0.45 * specialScore[n];
  return { mainScore, specialScore, mainProbability, specialProbability };
}

function scoreCandidate(main, special, stats, prediction, seenResults) {
  const mainLog = main.reduce((sum, n) => sum + Math.log(prediction.mainProbability[n]), 0);
  const specialLog = Math.log(prediction.specialProbability[special]);
  let pairScore = 0;
  let tripleScore = 0;
  for (let i = 0; i < MAIN_COUNT; i += 1) {
    for (let j = i + 1; j < MAIN_COUNT; j += 1) {
      pairScore += stats.pair[main[i]][main[j]];
      for (let k = j + 1; k < MAIN_COUNT; k += 1) {
        tripleScore += stats.triple.get(`${main[i]}-${main[j]}-${main[k]}`) || 0;
      }
    }
  }
  const pairNorm = pairScore / Math.max(stats.draws.length, 1);
  const tripleNorm = tripleScore / Math.max(stats.draws.length, 1);
  const seenPenalty = seenResults.has(resultKey(main, special)) ? 0.35 : 0;
  return mainLog + specialLog + 0.06 * pairNorm + 0.10 * tripleNorm - seenPenalty;
}

function chooseForHorizon(stats, prediction, poolMain, poolSpecial, tickets) {
  const mainPool = Array.from({ length: MAIN_MAX }, (_, i) => i + 1)
    .sort((a, b) => prediction.mainScore[b] - prediction.mainScore[a] || a - b)
    .slice(0, poolMain);
  const specialPool = Array.from({ length: SPECIAL_MAX }, (_, i) => i + 1)
    .sort((a, b) => prediction.specialScore[b] - prediction.specialScore[a] || a - b)
    .slice(0, poolSpecial);
  const ranked = [];

  function add(candidate) {
    if (ranked.length < tickets || candidate.score > ranked.at(-1).score) {
      ranked.push(candidate);
      ranked.sort((a, b) => b.score - a.score || resultKey(a.main, a.special).localeCompare(resultKey(b.main, b.special)));
      if (ranked.length > tickets) ranked.pop();
    }
  }

  for (let a = 0; a < mainPool.length - 4; a += 1) {
    for (let b = a + 1; b < mainPool.length - 3; b += 1) {
      for (let c = b + 1; c < mainPool.length - 2; c += 1) {
        for (let d = c + 1; d < mainPool.length - 1; d += 1) {
          for (let e = d + 1; e < mainPool.length; e += 1) {
            const main = [mainPool[a], mainPool[b], mainPool[c], mainPool[d], mainPool[e]].sort((x, y) => x - y);
            for (const special of specialPool) add({ main, special, score: scoreCandidate(main, special, stats, prediction, stats.seenResults) });
          }
        }
      }
    }
  }
  return { mainPool, specialPool, ranked };
}

function fmt(main) { return main.map((n) => String(n).padStart(2, "0")).join(" - "); }

function main() {
  const dataArgument = opt("data", "json/reverb.35.json");
  const raw = JSON.parse(fs.readFileSync(path.resolve(process.cwd(), dataArgument), "utf8"));
  const draws = raw.map(drawOf);
  if (draws.length < 30) throw new Error("Khong du du lieu lich su.");
  const poolMain = Math.max(5, Math.min(MAIN_MAX, Math.floor(num("pool-main", 15))));
  const poolSpecial = Math.max(1, Math.min(SPECIAL_MAX, Math.floor(num("pool-special", 5))));
  const tickets = Math.max(1, Math.floor(num("tickets", 10)));
  const stats = buildHistoryStats(draws);

  console.log("DU BAO 535 - POOL 6 KY TIEP THEO");
  console.log(`Du lieu: ${draws.length} ky, den ky ${draws.at(-1).term} ngay ${draws.at(-1).date}`);
  console.log(`Pool: ${poolMain} so chinh, ${poolSpecial} so dac biet; moi so co the lap lai o nhieu ky.`);

  for (let horizon = 1; horizon <= HORIZON; horizon += 1) {
    const prediction = forecast(stats, horizon);
    const selected = chooseForHorizon(stats, prediction, poolMain, poolSpecial, tickets);
    console.log(`\nKY +${horizon}: pool chinh [${selected.mainPool.map((n) => String(n).padStart(2, "0")).join(", ")}] | pool DB [${selected.specialPool.map((n) => String(n).padStart(2, "0")).join(", ")}]`);
    selected.ranked.forEach((candidate, index) => console.log(`  ${index + 1}. ${fmt(candidate.main)} | DB ${String(candidate.special).padStart(2, "0")} | diem ${candidate.score.toFixed(6)}`));
  }
}

try { main(); } catch (error) { console.error(`Loi: ${error.message}`); process.exitCode = 1; }
