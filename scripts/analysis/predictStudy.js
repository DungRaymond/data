import path from "node:path";
import { fileURLToPath } from "node:url";
import { getGameConfig } from "./lib/gameConfig.js";
import { loadNormalizedGameDraws } from "./lib/csvExport.js";
import { buildTargetSpec, buildCausalFeatureDataset } from "./lib/signalFeatures.js";
import {
  LogisticModel,
  GBDTModel,
  FeatureMLPModel,
  predictNextScores,
} from "./lib/studyModels.js";
import { readIntOption, readStringOption } from "./lib/options.js";

const WEEKDAY_LABELS = ["CN", "T2", "T3", "T4", "T5", "T6", "T7"];
const SCHEDULES = {
  645: [0, 3, 5],
  655: [2, 4, 6],
};

function fmtNum(n) {
  return String(n).padStart(2, "0");
}

function fmtPct(p) {
  return `${(p * 100).toFixed(2)}%`;
}

/**
 * Determine the next scheduled draw weekday (`0=CN .. 6=T7`) from recent draw history.
 */
export function getNextDrawWeekday(gameCode, draws) {
  if (!draws || draws.length === 0) return 0;
  const last = draws[draws.length - 1];

  if (gameCode === "535") {
    let sameDayCount = 0;
    for (let i = draws.length - 1; i >= 0; i -= 1) {
      if (draws[i].isoDate === last.isoDate) sameDayCount += 1;
      else break;
    }
    return sameDayCount >= 2 ? (last.weekday + 1) % 7 : last.weekday;
  }

  const sched = SCHEDULES[gameCode];
  if (sched) {
    const next = sched.find((wd) => wd > last.weekday);
    return next !== undefined ? next : sched[0];
  }

  return (last.weekday + 1) % 7;
}

/**
 * Pick the highest-scoring combination of `drawSize` numbers not present in `historySet`.
 */
export function pickUnseenTopK(scores, drawSize, historySet) {
  if (drawSize <= 1 || !historySet) {
    return scores
      .slice(0, drawSize)
      .map((s) => s.number)
      .sort((a, b) => a - b);
  }

  for (let poolSize = drawSize; poolSize <= scores.length; poolSize += 1) {
    const pool = scores.slice(0, poolSize);
    let best = null;
    let bestSum = -Infinity;
    const picked = [];

    function search(start, sum) {
      if (picked.length === drawSize) {
        const sorted = [...picked].sort((a, b) => a - b);
        if (historySet.has(sorted.join("-"))) return;
        if (sum > bestSum) {
          bestSum = sum;
          best = sorted;
        }
        return;
      }
      for (let i = start; i <= pool.length - (drawSize - picked.length); i += 1) {
        picked.push(pool[i].number);
        search(i + 1, sum + pool[i].score);
        picked.pop();
      }
    }

    search(0, 0);
    if (best) return best;
  }

  throw new Error("Khong tim thay to hop chua xuat hien.");
}

function summarizeScores(scores, drawSize, historySet) {
  return {
    top1: scores[0],
    topK: pickUnseenTopK(scores, drawSize, historySet),
    scores,
  };
}

/**
 * Fit Logistic, GBDT, FeatureMLP on all history `[trainStart, T)` and score next draw.
 */
export function predictTargetWithStudyModels(draws, targetSpec, options = {}) {
  const T = draws.length;
  const N = targetSpec.domainMax;
  const seed = options.seed ?? 1;
  const nextWeekday = options.nextWeekday ?? getNextDrawWeekday(targetSpec.gameCode, draws);

  const dataset = buildCausalFeatureDataset(draws, targetSpec, { nextWeekday });
  const trainStart = Math.min(30, Math.max(1, Math.floor(T / 10)));

  const logistic = new LogisticModel({ lambda: 1.0, maxIter: 10 }).fit(
    dataset.features,
    dataset.labels,
    trainStart * N,
    T * N,
    dataset.D,
  );
  const gbdt = new GBDTModel({
    nEstimators: 20,
    learningRate: 0.1,
    lambda: 5.0,
    minChildWeight: 5.0,
  }).fit(dataset.features, dataset.labels, trainStart * N, T * N, dataset.D);
  const mlp = new FeatureMLPModel({
    hidden: 12,
    epochs: 4,
    lr: 0.01,
    l2: 1e-4,
    seed,
  }).fit(dataset.features, dataset.labels, trainStart * N, T * N, dataset.D);

  const sLog = predictNextScores(logistic, dataset);
  const sGbdt = predictNextScores(gbdt, dataset);
  const sMlp = predictNextScores(mlp, dataset);

  const sumByNum = new Float64Array(N + 1);
  for (const item of sLog) sumByNum[item.number] += item.score;
  for (const item of sGbdt) sumByNum[item.number] += item.score;
  for (const item of sMlp) sumByNum[item.number] += item.score;

  const sEns = Array.from({ length: N }, (_, i) => ({
    number: i + 1,
    score: sumByNum[i + 1] / 3,
  })).sort((a, b) => b.score - a.score || a.number - b.number);

  const top3Overdue = Array.from({ length: N }, (_, i) => ({
    number: i + 1,
    gap: dataset.nextRawGap[i],
  }))
    .sort((a, b) => b.gap - a.gap || a.number - b.number)
    .slice(0, 3);

  const historySet =
    targetSpec.drawSize > 1
      ? new Set(draws.map((d) => [...targetSpec.getNumbers(d)].sort((a, b) => a - b).join("-")))
      : null;

  return {
    targetSpec,
    nextWeekday,
    nextWeekdayLabel: WEEKDAY_LABELS[nextWeekday],
    models: {
      logistic: summarizeScores(sLog, targetSpec.drawSize, historySet),
      gbdt: summarizeScores(sGbdt, targetSpec.drawSize, historySet),
      mlp: summarizeScores(sMlp, targetSpec.drawSize, historySet),
      ensemble: summarizeScores(sEns, targetSpec.drawSize, historySet),
    },
    top3Overdue,
  };
}

/**
 * Load latest draws for `gameCode`, predict next draw with all study models, and return summary.
 */
export function predictStudyForGame(gameCode, options = {}) {
  const gameCfg = getGameConfig(gameCode);
  const draws = loadNormalizedGameDraws(gameCfg, options.data);
  const mainTarget = predictTargetWithStudyModels(
    draws,
    buildTargetSpec(gameCfg, "main"),
    options,
  );
  const specialTarget = gameCfg.hasSpecial
    ? predictTargetWithStudyModels(draws, buildTargetSpec(gameCfg, "special"), options)
    : null;

  return {
    gameCode,
    totalDraws: draws.length,
    latestDraw: draws[draws.length - 1],
    mainTarget,
    specialTarget,
  };
}

function printTargetBlock(title, pred) {
  console.log(`  [${title}] (baseline p0 = ${fmtPct(pred.targetSpec.p0)})`);
  const labels = [
    ["logistic", "Logistic  "],
    ["gbdt", "GBDT      "],
    ["mlp", "FeatureMLP"],
    ["ensemble", "Ensemble  "],
  ];
  for (const [key, label] of labels) {
    const m = pred.models[key];
    console.log(
      `    ${label}: Top-1=${fmtNum(m.top1.number)} (${fmtPct(m.top1.score)}) | Bo Top-${pred.targetSpec.drawSize}: ${m.topK.map(fmtNum).join(" - ")}`,
    );
  }
  const overdueStr = pred.top3Overdue.map((o) => `${fmtNum(o.number)}(${o.gap} ky)`).join(", ");
  console.log(`    Top-3 gan lau nhat: ${overdueStr}`);
}

export function runPredictStudy(options = {}) {
  const gameCodes = (options.games ?? ["535", "645", "655"]).map((g) => g.trim()).filter(Boolean);
  const seed = options.seed ?? 1;

  console.log("DU DOAN BANG MO HINH MOI (Logistic / GBDT / FeatureMLP / Ensemble)");
  console.log("Luu y: day la ket qua minh hoa; kiem dinh 7 buoc (docs/results_study_7steps.md) cho thay 0/40 chien luoc vuot Bonferroni.");

  const results = [];
  for (const code of gameCodes) {
    const res = predictStudyForGame(code, { seed });
    results.push(res);
    console.log(
      `\n=== GAME ${res.gameCode} (${res.totalDraws} ky, moi nhat: term ${res.latestDraw.term} ngay ${res.latestDraw.date} [${res.latestDraw.weekdayLabel}], ky toi du kien: ${res.mainTarget.nextWeekdayLabel}) ===`,
    );
    printTargetBlock("SO CHINH", res.mainTarget);
    if (res.specialTarget) {
      printTargetBlock("SO DAC BIET", res.specialTarget);
    }
  }
  return results;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const gamesStr = readStringOption("games", "535,645,655");
  const seed = readIntOption("seed", 1, 1);
  runPredictStudy({ games: gamesStr.split(","), seed });
}
