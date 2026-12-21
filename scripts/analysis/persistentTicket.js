import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { getGameConfig } from "./lib/gameConfig.js";
import { loadNormalizedGameDraws } from "./lib/csvExport.js";
import {
  buildBlockWeightModel,
  createStage1Accumulator,
  addDrawToStage1,
  RECOMMENDED_BLOCK_CONFIG,
} from "./lib/blockWeight.js";
import {
  buildHistorySet,
  reevaluateHitNumbers,
  reevaluateSpecial,
  updateTicketStateInMemory,
} from "./lib/ticketEngine.js";
import { theoreticalRandomStats } from "./lib/baselines.js";
import { hypergeometricZScore } from "./lib/evaluate.js";
import { binomTest } from "./lib/statsTests.js";
import {
  readIntOption,
  readNonNegFloatOption,
  readStringOption,
  readBooleanFlag,
} from "./lib/options.js";

export { buildHistorySet, reevaluateHitNumbers, reevaluateSpecial };

function fmtNum(n) {
  return String(n).padStart(2, "0");
}

/**
 * Initialize or chronologically replay & update the persistent ticket for `gameCode`.
 */
export function initOrUpdateGameTicket(gameCode, state, options = {}) {
  const gameCfg = getGameConfig(gameCode);
  const draws = options.draws ?? loadNormalizedGameDraws(gameCfg, options.data);
  return updateTicketStateInMemory(gameCode, state, draws, options);
}

function summarizeMatchList(matches, gameCfg) {
  const size = matches.length;
  const avg = size > 0 ? matches.reduce((s, m) => s + m, 0) / size : 0;
  const at2Count = matches.filter((m) => m >= 2).length;
  const at3Count = matches.filter((m) => m >= 3).length;
  const theo = theoreticalRandomStats(gameCfg);
  const z = hypergeometricZScore(avg, size, gameCfg.mainMax, gameCfg.mainCount);
  const pAt2 = size > 0 ? binomTest(at2Count, size, theo.atLeast2, "greater").pValue : 1;
  return {
    size,
    avg,
    at2Pct: size > 0 ? (at2Count / size) * 100 : 0,
    at3Pct: size > 0 ? (at3Count / size) * 100 : 0,
    z,
    pAt2,
  };
}

/**
 * Walk-forward + locked-holdout backtest comparing Persistent + Partial Re-evaluation
 * against Pure Static Unseen and Theoretical Random.
 */
export function backtestPersistentStrategy(gameCode, options = {}) {
  const gameCfg = getGameConfig(gameCode);
  const draws = options.draws ?? loadNormalizedGameDraws(gameCfg, options.data);
  const trigger = options.trigger ?? 1;
  const keepMargin = options.keepMargin ?? 0.002;
  const rec = RECOMMENDED_BLOCK_CONFIG[gameCode] ?? {
    scheme: "partition",
    blockSizes: [200],
  };
  const scheme = options.scheme ?? rec.scheme;
  const blockSizes = options.blockSizes ?? rec.blockSizes;

  const T = draws.length;
  const N = gameCfg.mainMax;
  const base = N + 1;
  const lockedIdx = gameCfg.lockedTestFrom
    ? draws.findIndex((d) => d.term === gameCfg.lockedTestFrom)
    : -1;
  const devEnd = lockedIdx > 0 && lockedIdx < T ? lockedIdx : Math.floor(T * 0.8);
  const wfStart = Math.min(options.wfStart ?? gameCfg.walkForwardStart ?? 400, devEnd - 10);

  const historySet = new Set();
  const stage1Acc = createStage1Accumulator(N);
  for (let i = 0; i < wfStart; i += 1) {
    historySet.add(draws[i].main.join("-"));
    addDrawToStage1(stage1Acc, draws[i].main, base);
  }

  const initModel = buildBlockWeightModel(draws, gameCfg, {
    endExclusive: wfStart,
    scheme,
    blockSizes,
    precomputedStage1: stage1Acc,
    skipSpecial: true,
  });
  const staticTicket = initModel.selectOptimalCombos(1)[0].numbers;
  let persistentTicket = [...staticTicket];

  const staticMatches = [];
  const persistentMatches = [];
  let replacements = 0;
  let reevalEvents = 0;

  for (let t = wfStart; t < T; t += 1) {
    const actual = draws[t].main;
    staticMatches.push(staticTicket.filter((n) => actual.includes(n)).length);

    const hits = persistentTicket.filter((n) => actual.includes(n));
    persistentMatches.push(hits.length);

    historySet.add(actual.join("-"));
    addDrawToStage1(stage1Acc, actual, base);

    if (hits.length >= trigger && t + 1 < T) {
      reevalEvents += 1;
      const nextModel = buildBlockWeightModel(draws, gameCfg, {
        endExclusive: t + 1,
        scheme,
        blockSizes,
        precomputedStage1: stage1Acc,
        skipSpecial: true,
      });
      const res = reevaluateHitNumbers(
        persistentTicket,
        hits,
        nextModel.numberScores,
        historySet,
        { keepMargin, scoreComboFn: nextModel.scoreCombo },
      );
      persistentTicket = res.nextNumbers;
      replacements += res.decisions.filter((d) => d.action === "REPLACE").length;
    }
  }

  const devLen = devEnd - wfStart;
  return {
    gameCode,
    scheme,
    blockSizes,
    totalEvaluated: T - wfStart,
    devCount: devLen,
    holdoutCount: T - devEnd,
    theo: theoreticalRandomStats(gameCfg),
    staticAll: summarizeMatchList(staticMatches, gameCfg),
    persistentAll: summarizeMatchList(persistentMatches, gameCfg),
    persistentHoldout: summarizeMatchList(persistentMatches.slice(devLen), gameCfg),
    reevalEvents,
    replacements,
  };
}

function loadState(statePath) {
  if (!fs.existsSync(statePath)) return {};
  return JSON.parse(fs.readFileSync(statePath, "utf8"));
}

function saveState(statePath, state) {
  fs.mkdirSync(path.dirname(statePath), { recursive: true });
  fs.writeFileSync(statePath, `${JSON.stringify(state, null, 2)}\n`, "utf8");
}

function printTicketReport(res) {
  const t = res.ticket;
  const probStr = t.specialProb != null ? ` (${(t.specialProb * 100).toFixed(2)}%)` : "";
  const spText =
    t.special != null ? ` | Dac biet (du doan moi - NN cu): ${fmtNum(t.special)}${probStr}` : "";
  const domText = t.roles?.dom ? t.roles.dom.map(fmtNum).join(",") : "";
  const covText = t.roles?.cov ? t.roles.cov.map(fmtNum).join(",") : "";
  console.log(
    `\n=== VE CO DINH GAME ${t.gameCode} [${res.status}] (${t.scheme} [${(t.blockSizes ?? []).join("+")}]) ===`,
  );
  console.log(`  Bo so dang nuoi (chua tung ra): ${t.numbers.map(fmtNum).join(" - ")}${spText}`);
  if (t.roles) {
    console.log(
      `  Vai tro so: Tan suat troi (DOM)=[${domText}] | Bu do phu (COV)=[${covText}] | Diem=${t.comboScore}`,
    );
  }
  console.log(
    `  Khoi tao tu ky: ${t.createdAtTerm} | Da doi chieu den ky: ${t.lastEvaluatedTerm} | Da theo: ${t.drawsHeld} ky`,
  );
  console.log(
    `  Tong trung: ${t.totalMainHits} so chinh${t.special != null ? `, ${t.totalSpecialHits} DB` : ""} | So lan thay so: ${t.replacementsCount} (trigger >= ${t.trigger}, margin=${t.keepMargin})`,
  );

  if (res.replayedDraws > 0 && t.events.length > 0) {
    const recent = t.events.slice(-Math.min(5, t.events.length));
    console.log(`  Cap nhat moi (${res.replayedDraws} ky vua quay):`);
    for (const ev of recent) {
      const decStr = ev.decisions
        .map((d) =>
          d.action === "REPLACE"
            ? `${fmtNum(d.num)}->${fmtNum(d.replacement)}`
            : `giu ${fmtNum(d.num)}`,
        )
        .join(", ");
      const spStr = ev.spHit ? " | DB trung" : "";
      console.log(
        `    - Ky ${ev.term} (${ev.date}): trung [${ev.hits.map(fmtNum).join(", ") || "0"}] => ${decStr || "khong doi"}${spStr}`,
      );
    }
  }
}

export function parseBlocksOption(blocksStr) {
  if (!blocksStr) return undefined;
  const parts = blocksStr
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
  const parsed = parts.map(Number);
  if (parsed.length === 0 || parsed.some((n) => !Number.isInteger(n) || n <= 0)) {
    throw new Error(
      `--blocks phai la danh sach so nguyen duong (vd: 100,200); nhan duoc: "${blocksStr}"`,
    );
  }
  return parsed;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const gamesStr = readStringOption("games", "535,645,655");
  const trigger = readIntOption("trigger", 1, 1);
  const keepMargin = readNonNegFloatOption("margin", 0.002);
  const schemeOpt = readStringOption("scheme", "");
  const blockSizesOpt = parseBlocksOption(readStringOption("blocks", ""));
  const statePath = path.resolve(
    process.cwd(),
    readStringOption("state", "json/persistent-tickets.json"),
  );
  const reset = readBooleanFlag("reset");
  const backtest = readBooleanFlag("backtest");

  const gameCodes = gamesStr
    .split(",")
    .map((g) => g.trim())
    .filter(Boolean);

  if (backtest) {
    console.log(
      `BACKTEST CHIEN LUOC NUOI 1 BO SO (STAGE 1 + KHOI 100/200) + DANH GIA LAI KHI TRUNG >= ${trigger} SO (margin=${keepMargin})`,
    );
    for (const code of gameCodes) {
      const bt = backtestPersistentStrategy(code, {
        trigger,
        keepMargin,
        ...(schemeOpt ? { scheme: schemeOpt } : {}),
        ...(blockSizesOpt ? { blockSizes: blockSizesOpt } : {}),
      });
      console.log(
        `\n=== GAME ${bt.gameCode} (${bt.totalEvaluated} ky: ${bt.devCount} dev + ${bt.holdoutCount} holdout | ${bt.scheme} [${bt.blockSizes.join("+")}]) ===`,
      );
      console.log(
        `  Ngau nhien ly thuyet       : TB=${bt.theo.average.toFixed(3)} | >=2 so=${(bt.theo.atLeast2 * 100).toFixed(2)}%`,
      );
      console.log(
        `  Giu nguyen 1 bo (Static)   : TB=${bt.staticAll.avg.toFixed(3)} | >=2 so=${bt.staticAll.at2Pct.toFixed(2)}% | >=3 so=${bt.staticAll.at3Pct.toFixed(2)}% | z=${bt.staticAll.z.toFixed(2)} | p(>=2)=${bt.staticAll.pAt2.toFixed(4)}`,
      );
      console.log(
        `  Nuoi + Danh gia lai (All)  : TB=${bt.persistentAll.avg.toFixed(3)} | >=2 so=${bt.persistentAll.at2Pct.toFixed(2)}% | >=3 so=${bt.persistentAll.at3Pct.toFixed(2)}% | z=${bt.persistentAll.z.toFixed(2)} | p(>=2)=${bt.persistentAll.pAt2.toFixed(4)}`,
      );
      console.log(
        `  Nuoi + Danh gia (Holdout)  : TB=${bt.persistentHoldout.avg.toFixed(3)} | >=2 so=${bt.persistentHoldout.at2Pct.toFixed(2)}% | >=3 so=${bt.persistentHoldout.at3Pct.toFixed(2)}% | z=${bt.persistentHoldout.z.toFixed(2)} | p(>=2)=${bt.persistentHoldout.pAt2.toFixed(4)}`,
      );
      console.log(
        `  So lan kich hoat danh gia  : ${bt.reevalEvents}/${bt.totalEvaluated} ky | Tong so luot thay so: ${bt.replacements}`,
      );
    }
    console.log(
      "\nLuu y: Giu co dinh hay doi tung so khi trung deu khong lam tang xac suat trung hay EV dai han.",
    );
  } else {
    const state = loadState(statePath);
    for (const code of gameCodes) {
      const res = initOrUpdateGameTicket(code, state, {
        trigger,
        keepMargin,
        reset,
        ...(schemeOpt ? { scheme: schemeOpt } : {}),
        ...(blockSizesOpt ? { blockSizes: blockSizesOpt } : {}),
      });
      printTicketReport(res);
    }
    saveState(statePath, state);
    console.log(`\nDa luu trang thai ve co dinh tai: ${statePath}`);
    console.log(
      "Luu y: Bo so duoc giu co dinh qua cac ky chua trung; chi danh gia lai cac so vua trung de thay hoac giu, luon dam bao chua tung xuat hien trong lich su.",
    );
  }
}
