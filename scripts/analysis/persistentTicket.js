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
import {
  createTicketRoleHitTracker,
  computeCausalHotRolesAt,
  recordTicketDrawRoleHits,
  summarizeTicketRoleHits,
  backfillTicketRoleHits,
} from "./lib/roleHitQuant.js";
import { theoreticalRandomStats, hypergeometricZScore } from "./lib/baselines.js";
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
    blockSizes: [75],
    tripletWindow: 75,
    tripletWeight: 0.12,
  };
  const scheme = options.scheme ?? rec.scheme;
  const blockSizes = options.blockSizes ?? rec.blockSizes;
  const tripletWindow = options.tripletWindow ?? rec.tripletWindow ?? blockSizes[0] ?? 50;
  const tripletWeight = options.tripletWeight ?? rec.tripletWeight ?? 0.12;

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
    tripletWindow,
    tripletWeight,
    precomputedStage1: stage1Acc,
    skipSpecial: true,
  });
  const staticTicket = initModel.selectOptimalCombos(1)[0].numbers;
  let persistentTicket = [...staticTicket];

  const staticMatches = [];
  const persistentMatches = [];
  const trackerAll = createTicketRoleHitTracker();
  const trackerHoldout = createTicketRoleHitTracker();
  let replacements = 0;
  let reevalEvents = 0;

  for (let t = wfStart; t < T; t += 1) {
    const actual = draws[t].main;
    staticMatches.push(staticTicket.filter((n) => actual.includes(n)).length);

    const causalRoles = computeCausalHotRolesAt(
      draws,
      t,
      blockSizes,
      N,
      gameCfg.mainCount,
      scheme,
    );
    recordTicketDrawRoleHits(trackerAll, persistentTicket, actual, causalRoles);
    if (t >= devEnd) {
      recordTicketDrawRoleHits(trackerHoldout, persistentTicket, actual, causalRoles);
    }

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
        tripletWindow,
        tripletWeight,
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
    roleHitsAll: summarizeTicketRoleHits(trackerAll, N, gameCfg.mainCount),
    roleHitsHoldout: summarizeTicketRoleHits(trackerHoldout, N, gameCfg.mainCount),
    reevalEvents,
    replacements,
  };
}

function loadState(statePath) {
  if (!fs.existsSync(statePath)) return {};
  return JSON.parse(fs.readFileSync(statePath, "utf8"));
}

function saveState(statePath, state) {
  const nextContent = `${JSON.stringify(state, null, 2)}\n`;
  if (fs.existsSync(statePath) && fs.readFileSync(statePath, "utf8") === nextContent) {
    return false;
  }
  fs.mkdirSync(path.dirname(statePath), { recursive: true });
  const tmpPath = `${statePath}.tmp`;
  fs.writeFileSync(tmpPath, nextContent, "utf8");
  fs.renameSync(tmpPath, statePath);
  return true;
}

const PREDICTION_GAME_META = [
  {
    code: "535",
    title: "Lotto 5/35",
    subtitle: "5 số chính (1–35) + 1 số đặc biệt (1–12)",
    schedule: "2 kỳ/ngày · 13:00 & 21:00",
  },
  {
    code: "645",
    title: "Mega 6/45",
    subtitle: "6 số chính (1–45)",
    schedule: "T4 · T6 · CN",
  },
  {
    code: "655",
    title: "Power 6/55",
    subtitle: "6 số chính (1–55)",
    schedule: "T3 · T5 · T7",
  },
];

function formatLastEvent(event) {
  if (!event) return null;
  const decisions = Array.isArray(event.decisions) ? event.decisions : [];
  const replaced = decisions
    .filter((d) => d.action === "REPLACE")
    .map((d) => `${fmtNum(d.num)} → ${fmtNum(d.replacement)}`);
  const kept = decisions
    .filter((d) => d.action === "KEEP")
    .map((d) => fmtNum(d.num));

  const hits = Array.isArray(event.hits) ? event.hits.map(fmtNum) : [];
  const hitDetails =
    Array.isArray(event.hitRoles) && event.hitRoles.length > 0
      ? event.hitRoles.map((h) => ({ label: fmtNum(h.num), role: h.role }))
      : hits.map((h) => ({ label: h, role: null }));

  return {
    term: event.term,
    date: event.date,
    hits,
    hitDetails,
    spHit: Boolean(event.spHit),
    mainChanged: Boolean(event.mainChanged),
    replaced,
    kept,
  };
}

/**
 * Build the public `json/predictions.json` payload for all 3 games from `state` and local `reverb.*.json`.
 */
export function buildPredictionsPayload(state, options = {}) {
  const workingState = JSON.parse(JSON.stringify(state || {}));
  const drawsByGame = options.drawsByGame || {};

  const games = PREDICTION_GAME_META.map((meta) => {
    const gameCfg = getGameConfig(meta.code);
    const draws = drawsByGame[meta.code] ?? loadNormalizedGameDraws(gameCfg);
    const rec = RECOMMENDED_BLOCK_CONFIG[meta.code] ?? {
      scheme: "partition",
      blockSizes: [75],
      tripletWindow: 75,
      tripletWeight: 0.12,
    };

    let ticket = workingState[meta.code];
    if (!ticket || ticket.engine !== "stage1-block") {
      ticket = updateTicketStateInMemory(meta.code, workingState, draws).ticket;
    } else {
      backfillTicketRoleHits(ticket, draws, gameCfg);
    }

    const scheme = ticket.scheme ?? rec.scheme;
    const blockSizes = ticket.blockSizes ?? rec.blockSizes;
    const tripletWindow = ticket.tripletWindow ?? rec.tripletWindow ?? blockSizes[0] ?? 50;
    const tripletWeight = ticket.tripletWeight ?? rec.tripletWeight ?? 0.12;
    const model = buildBlockWeightModel(draws, gameCfg, {
      scheme,
      blockSizes,
      tripletWindow,
      tripletWeight,
      skipSpecial: true,
    });

    const primaryKey = ticket.numbers.join("-");
    const numbers = ticket.numbers.map((n) => ({
      value: n,
      label: fmtNum(n),
      role: model.isHotRole[n] ? "DOM" : "COV",
    }));

    const alternatives = model
      .selectOptimalCombos(4)
      .filter((c) => c.numbers.join("-") !== primaryKey)
      .slice(0, 2)
      .map((c) => {
        const altNums = c.numbers.map((n) => ({
          value: n,
          label: fmtNum(n),
          role: model.isHotRole[n] ? "DOM" : "COV",
        }));
        const altDom = altNums.filter((b) => b.role === "DOM").length;
        return {
          numbers: altNums,
          roleSplit: `${altDom}/${altNums.length - altDom}`,
          score: Number(c.score.toFixed(4)),
        };
      });

    const primaryDomCount = numbers.filter((b) => b.role === "DOM").length;
    const roleSplit = `${primaryDomCount}/${numbers.length - primaryDomCount}`;

    const latestDraw = draws[draws.length - 1];
    const lastEvent =
      Array.isArray(ticket.events) && ticket.events.length > 0
        ? formatLastEvent(ticket.events[ticket.events.length - 1])
        : null;

    return {
      code: meta.code,
      title: meta.title,
      subtitle: meta.subtitle,
      schedule: meta.schedule,
      totalDraws: draws.length,
      latestDraw: {
        term: latestDraw.term,
        date: latestDraw.date,
        main: latestDraw.main.map(fmtNum),
        special: latestDraw.special !== undefined ? fmtNum(latestDraw.special) : null,
      },
      scheme,
      blockSizes,
      tripletWindow,
      tripletWeight,
      periodHighlights: model.periodHighlights
        ? {
            windowSize: model.periodHighlights.windowSize,
            topPairs: model.periodHighlights.topPairs.map((p) => ({
              label: p.numbers.map(fmtNum).join("-"),
              count: p.count,
              expected: p.expected,
            })),
            topTriplets: model.periodHighlights.topTriplets.map((t) => ({
              label: t.numbers.map(fmtNum).join("-"),
              count: t.count,
              expected: t.expected,
            })),
          }
        : null,
      numbers,
      roleSplit,
      comboScore: Number(model.scoreCombo(ticket.numbers).toFixed(4)),
      roleHitQuant: {
        pool: model.roleHitQuant
          ? {
              windowSize: model.roleHitQuant.windowSize,
              domHits: model.roleHitQuant.domHits,
              covHits: model.roleHitQuant.covHits,
              totalBalls: model.roleHitQuant.totalBalls,
              domHitSharePct: model.roleHitQuant.domHitSharePct,
              covHitSharePct: model.roleHitQuant.covHitSharePct,
              domLift: Number(model.roleHitQuant.domLift.toFixed(2)),
              covLift: Number(model.roleHitQuant.covLift.toFixed(2)),
              currentPoolDom: model.roleHitQuant.currentPoolDom,
              currentPoolCov: model.roleHitQuant.currentPoolCov,
              dominantSplit: model.roleHitQuant.dominantSplit,
              targetDom: model.roleHitQuant.targetDom,
              targetSplit: model.roleHitQuant.targetSplit,
              splits: model.roleHitQuant.splits,
            }
          : null,
        ticket: summarizeTicketRoleHits(
          ticket.roleHitStats,
          gameCfg.mainMax,
          gameCfg.mainCount,
        ),
      },
      special:
        gameCfg.hasSpecial && ticket.special != null
          ? {
              value: ticket.special,
              label: fmtNum(ticket.special),
              prob: ticket.specialProb ?? null,
              mode: ticket.specialMode || "legacy-nn-fresh",
            }
          : null,
      stats: {
        createdAtTerm: ticket.createdAtTerm,
        lastEvaluatedTerm: ticket.lastEvaluatedTerm,
        drawsHeld: ticket.drawsHeld ?? 0,
        totalMainHits: ticket.totalMainHits ?? 0,
        totalSpecialHits: ticket.totalSpecialHits ?? 0,
        replacementsCount: ticket.replacementsCount ?? 0,
      },
      lastEvent,
      alternatives,
    };
  });

  return {
    generatedAt: new Date().toISOString(),
    games,
  };
}

/**
 * Atomically write `json/predictions.json` (via `.tmp` + `renameSync`).
 */
export function writePredictionsJson(state, outPath, options = {}) {
  const payload = buildPredictionsPayload(state, options);
  if (!options.force && fs.existsSync(outPath)) {
    try {
      const existing = JSON.parse(fs.readFileSync(outPath, "utf8"));
      if (existing && JSON.stringify(existing.games) === JSON.stringify(payload.games)) {
        return existing;
      }
    } catch {
      // Ignore corrupt or partial existing file and rewrite cleanly
    }
  }
  fs.mkdirSync(path.dirname(outPath), { recursive: true });
  const tmpPath = `${outPath}.tmp`;
  fs.writeFileSync(tmpPath, `${JSON.stringify(payload, null, 2)}\n`, "utf8");
  fs.renameSync(tmpPath, outPath);
  return payload;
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
  if (t.roleHitStats) {
    const cfg = getGameConfig(t.gameCode);
    const th = summarizeTicketRoleHits(t.roleHitStats, cfg.mainMax, cfg.mainCount);
    console.log(
      `  Dinh luong trung (Ve nuoi) : DOM=${th.domHits}/${th.totalHits} (${th.domRatePct}%/luot, x${th.domLift}) | COV=${th.covHits}/${th.totalHits} (${th.covRatePct}%/luot, x${th.covLift})`,
    );
  }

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
      const hitStr =
        Array.isArray(ev.hitRoles) && ev.hitRoles.length > 0
          ? ev.hitRoles.map((h) => `${fmtNum(h.num)}(${h.role})`).join(", ")
          : ev.hits.map(fmtNum).join(", ") || "0";
      const spStr = ev.spHit ? " | DB trung" : "";
      console.log(
        `    - Ky ${ev.term} (${ev.date}): trung [${hitStr}] => ${decStr || "khong doi"}${spStr}`,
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
  const predictionsPath = path.resolve(
    process.cwd(),
    readStringOption("out", "json/predictions.json"),
  );
  const reset = readBooleanFlag("reset");
  const backtest = readBooleanFlag("backtest");

  const gameCodes = gamesStr
    .split(",")
    .map((g) => g.trim())
    .filter(Boolean);

  if (backtest) {
    console.log(
      `BACKTEST CHIEN LUOC NUOI 1 BO SO (STAGE 1 + CHU KY NGAN + BU LECH DOM/COV) + DANH GIA LAI KHI TRUNG >= ${trigger} SO (margin=${keepMargin})`,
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
        `  Trung theo vai tro (All)   : DOM=${bt.roleHitsAll.domHits} (${bt.roleHitsAll.domRatePct}%/so, x${bt.roleHitsAll.domLift}) | COV=${bt.roleHitsAll.covHits} (${bt.roleHitsAll.covRatePct}%/so, x${bt.roleHitsAll.covLift})`,
      );
      console.log(
        `  Trung theo vai tro (Hold)  : DOM=${bt.roleHitsHoldout.domHits} (${bt.roleHitsHoldout.domRatePct}%/so, x${bt.roleHitsHoldout.domLift}) | COV=${bt.roleHitsHoldout.covHits} (${bt.roleHitsHoldout.covRatePct}%/so, x${bt.roleHitsHoldout.covLift})`,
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
    const stateWritten = saveState(statePath, state);
    const prevPredText = fs.existsSync(predictionsPath)
      ? fs.readFileSync(predictionsPath, "utf8")
      : null;
    const payload = writePredictionsJson(state, predictionsPath);
    const nextPredText = fs.existsSync(predictionsPath)
      ? fs.readFileSync(predictionsPath, "utf8")
      : null;
    const predWritten = prevPredText !== nextPredText;

    for (const g of payload.games) {
      const pool = g.roleHitQuant?.pool;
      const sp = pool?.splits?.find((s) => s.label === pool.targetSplit);
      if (sp) {
        const sign = sp.diff >= 0 ? "+" : "";
        console.log(
          `[Bu lech ${g.code}] Kho ${pool.windowSize} ky -> uu tien ${pool.targetSplit} (${sp.count}/${sp.expected}, lech ${sign}${sp.diff}, z=${sp.zDeficit})`,
        );
      }
    }
    console.log(
      stateWritten
        ? `\nDa luu trang thai ve co dinh tai: ${statePath}`
        : `\nTrang thai ve co dinh khong doi (bo qua ghi): ${statePath}`,
    );
    console.log(
      predWritten
        ? `Da xuat du doan JSON tai: ${predictionsPath}`
        : `Du doan JSON khong doi (bo qua ghi): ${predictionsPath}`,
    );
    console.log(
      "Luu y: Bo so duoc giu co dinh qua cac ky chua trung; chi danh gia lai cac so vua trung de thay hoac giu, luon dam bao chua tung xuat hien trong lich su.",
    );
  }
}
