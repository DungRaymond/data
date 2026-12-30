/**
 * Pure zero-I/O persistent ticket & partial-hit re-evaluation engine shared by CLI and Next.js SSR.
 */

import { getGameConfig } from "./gameConfig.js";
import { buildBlockWeightModel, RECOMMENDED_BLOCK_CONFIG } from "./blockWeight.js";
import { predictLegacySpecial535 } from "./special535.js";
import {
  createTicketRoleHitTracker,
  computeCausalHotRolesAt,
  recordTicketDrawRoleHits,
  backfillTicketRoleHits,
} from "./roleHitQuant.js";

/**
 * Build a Set of sorted `"-"`-joined historical combinations from `draws`.
 */
export function buildHistorySet(draws, getNumbers = (d) => d.main) {
  return new Set(draws.map((d) => [...getNumbers(d)].sort((a, b) => a - b).join("-")));
}

/**
 * Re-evaluate ONLY the hit numbers `hitNumbers` while locking all non-hit numbers.
 * Guarantees the resulting combination is NOT in `historySet`.
 */
export function reevaluateHitNumbers(
  currentNumbers,
  hitNumbers,
  nextScores,
  historySet,
  options = {},
) {
  const keepMargin = options.keepMargin ?? 0.002;
  if (!hitNumbers || hitNumbers.length === 0) {
    return {
      nextNumbers: [...currentNumbers].sort((a, b) => a - b),
      changed: false,
      decisions: [],
    };
  }

  const scoreMap = new Map(nextScores.map((s) => [s.number, s.score]));
  const scoreComboFn = options.scoreComboFn ?? null;
  const workingSet = new Set(currentNumbers);
  const sortedHits = [...hitNumbers].sort(
    (a, b) => (scoreMap.get(a) ?? -Infinity) - (scoreMap.get(b) ?? -Infinity) || a - b,
  );

  const decisions = [];
  let changed = false;

  for (const h of sortedHits) {
    workingSet.delete(h);
    const oldSingleScore = scoreMap.get(h) ?? -Infinity;

    const keepCombo = [...workingSet, h].sort((a, b) => a - b);
    const keepKey = keepCombo.join("-");
    const keepAllowed = !historySet || !historySet.has(keepKey);
    const oldScore = scoreComboFn ? scoreComboFn(keepCombo) : oldSingleScore;

    let bestCand = null;
    let bestCandScore = -Infinity;
    for (const cand of nextScores) {
      if (cand.number === h || workingSet.has(cand.number)) continue;
      const candCombo = [...workingSet, cand.number].sort((a, b) => a - b);
      if (historySet && historySet.has(candCombo.join("-"))) continue;

      if (scoreComboFn) {
        const sc = scoreComboFn(candCombo);
        if (
          !bestCand ||
          sc > bestCandScore + 1e-12 ||
          (Math.abs(sc - bestCandScore) <= 1e-12 && cand.number < bestCand.number)
        ) {
          bestCandScore = sc;
          bestCand = cand;
        }
      } else {
        bestCand = cand;
        bestCandScore = cand.score;
        break;
      }
    }

    if (bestCand && (!keepAllowed || bestCandScore > oldScore + keepMargin)) {
      workingSet.add(bestCand.number);
      changed = true;
      decisions.push({
        num: h,
        action: "REPLACE",
        replacement: bestCand.number,
        scoreOld: oldScore,
        scoreNew: bestCandScore,
      });
    } else {
      workingSet.add(h);
      decisions.push({
        num: h,
        action: "KEEP",
        replacement: h,
        scoreOld: oldScore,
        scoreNew: oldScore,
      });
    }
  }

  return {
    nextNumbers: [...workingSet].sort((a, b) => a - b),
    changed,
    decisions,
  };
}

/**
 * Re-evaluate a single special ball ONLY when `didHit` is true (kept for compatibility).
 */
export function reevaluateSpecial(currentSpecial, didHit, nextSpecialScores, keepMargin = 0.002) {
  if (!didHit || !nextSpecialScores || nextSpecialScores.length === 0) {
    return { nextSpecial: currentSpecial, changed: false, decision: null };
  }
  const scoreMap = new Map(nextSpecialScores.map((s) => [s.number, s.score]));
  const oldScore = scoreMap.get(currentSpecial) ?? -Infinity;
  const best = nextSpecialScores[0];

  if (best.number !== currentSpecial && best.score > oldScore + keepMargin) {
    return {
      nextSpecial: best.number,
      changed: true,
      decision: {
        num: currentSpecial,
        action: "REPLACE",
        replacement: best.number,
        scoreOld: oldScore,
        scoreNew: best.score,
      },
    };
  }

  return {
    nextSpecial: currentSpecial,
    changed: false,
    decision: {
      num: currentSpecial,
      action: "KEEP",
      replacement: currentSpecial,
      scoreOld: oldScore,
      scoreNew: oldScore,
    },
  };
}

/**
 * Initialize or chronologically replay & update a persistent ticket inside `state[gameCode]`
 * given an in-memory normalized `draws` array.
 */
export function updateTicketStateInMemory(gameCode, state, draws, options = {}) {
  const gameCfg = getGameConfig(gameCode);
  if (!Array.isArray(draws) || draws.length === 0) {
    throw new Error(`Khong co du lieu ky quay cho game ${gameCode}.`);
  }
  const trigger = options.trigger ?? 1;
  const keepMargin = options.keepMargin ?? 0.002;
  const seed = options.seed ?? 1;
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

  const existing =
    !options.reset && state[gameCode]?.engine === "stage1-block" ? state[gameCode] : null;
  if (!existing) {
    const model = buildBlockWeightModel(draws, gameCfg, {
      scheme,
      blockSizes,
      tripletWindow,
      tripletWeight,
      skipSpecial: true,
    });
    const best = model.selectOptimalCombos(1)[0];
    const last = draws[draws.length - 1];
    const spPred = gameCfg.hasSpecial ? predictLegacySpecial535(draws, gameCfg, { seed }) : null;
    const ticket = {
      engine: "stage1-block",
      gameCode,
      scheme,
      blockSizes,
      tripletWindow,
      tripletWeight,
      createdAt: new Date().toISOString(),
      createdAtTerm: last.term,
      lastEvaluatedTerm: last.term,
      numbers: best.numbers,
      roles: { dom: best.hotNumbers, cov: best.covNumbers },
      comboScore: Number(best.score.toFixed(6)),
      special: spPred ? spPred.number : null,
      specialProb: spPred ? Number(spPred.score.toFixed(4)) : null,
      specialMode: spPred ? "legacy-nn-fresh" : null,
      trigger,
      keepMargin,
      drawsHeld: 0,
      totalMainHits: 0,
      totalSpecialHits: 0,
      replacementsCount: 0,
      roleHitStats: createTicketRoleHitTracker(),
      events: [],
    };
    state[gameCode] = ticket;
    return { status: "INITIALIZED", replayedDraws: 0, ticket };
  }

  backfillTicketRoleHits(existing, draws, gameCfg);

  const lastIdx = draws.findIndex((d) => d.term === existing.lastEvaluatedTerm);
  if (lastIdx === -1) {
    throw new Error(
      `Khong tim thay term ${existing.lastEvaluatedTerm} cua game ${gameCode}; hay chay voi --reset.`,
    );
  }

  let replayedDraws = 0;
  for (let t = lastIdx + 1; t < draws.length; t += 1) {
    const draw = draws[t];
    replayedDraws += 1;
    existing.drawsHeld += 1;

    const causalRoles = computeCausalHotRolesAt(
      draws,
      t,
      existing.blockSizes ?? blockSizes,
      gameCfg.mainMax,
      gameCfg.mainCount,
      existing.scheme ?? scheme,
    );
    const { hitRoles } = recordTicketDrawRoleHits(
      existing.roleHitStats,
      existing.numbers,
      draw.main,
      causalRoles,
    );

    const hits = existing.numbers.filter((n) => draw.main.includes(n));
    existing.totalMainHits += hits.length;

    let spHit = false;
    if (gameCfg.hasSpecial) {
      const predictedSp =
        t === lastIdx + 1 && existing.special != null
          ? existing.special
          : predictLegacySpecial535(draws, gameCfg, { endExclusive: t, seed }).number;
      spHit = draw.special === predictedSp;
      if (spHit) existing.totalSpecialHits += 1;
    }

    const shouldReevalMain = hits.length >= trigger;
    if (shouldReevalMain) {
      const prefixDraws = draws.slice(0, t + 1);
      const prefixHist = buildHistorySet(prefixDraws, (d) => d.main);
      const model = buildBlockWeightModel(draws, gameCfg, {
        endExclusive: t + 1,
        scheme: existing.scheme ?? scheme,
        blockSizes: existing.blockSizes ?? blockSizes,
        tripletWindow: existing.tripletWindow ?? tripletWindow,
        tripletWeight: existing.tripletWeight ?? tripletWeight,
        skipSpecial: true,
      });

      const res = reevaluateHitNumbers(
        existing.numbers,
        hits,
        model.numberScores,
        prefixHist,
        { keepMargin, scoreComboFn: model.scoreCombo },
      );
      existing.numbers = res.nextNumbers;
      existing.replacementsCount += res.decisions.filter((d) => d.action === "REPLACE").length;
      existing.roles = {
        dom: existing.numbers.filter((n) => model.isHotRole[n]),
        cov: existing.numbers.filter((n) => !model.isHotRole[n]),
      };
      existing.comboScore = Number(model.scoreCombo(existing.numbers).toFixed(6));

      existing.events.push({
        term: draw.term,
        date: draw.date,
        hits,
        hitRoles,
        spHit,
        mainChanged: res.changed,
        decisions: res.decisions,
      });
      if (existing.events.length > 30) {
        existing.events = existing.events.slice(-30);
      }
    }

    existing.lastEvaluatedTerm = draw.term;
  }

  // Final safety check against full history and sync latest roles/score
  const fullHist = buildHistorySet(draws, (d) => d.main);
  const currentModel = buildBlockWeightModel(draws, gameCfg, {
    scheme: existing.scheme ?? scheme,
    blockSizes: existing.blockSizes ?? blockSizes,
    tripletWindow: existing.tripletWindow ?? tripletWindow,
    tripletWeight: existing.tripletWeight ?? tripletWeight,
    skipSpecial: true,
  });
  if (fullHist.has(existing.numbers.join("-"))) {
    const best = currentModel.selectOptimalCombos(1)[0];
    existing.numbers = best.numbers;
  }
  existing.roles = {
    dom: existing.numbers.filter((n) => currentModel.isHotRole[n]),
    cov: existing.numbers.filter((n) => !currentModel.isHotRole[n]),
  };
  existing.comboScore = Number(currentModel.scoreCombo(existing.numbers).toFixed(6));

  // Always predict special ball fresh when new draws arrive or special is missing
  if (gameCfg.hasSpecial && (replayedDraws > 0 || existing.special == null)) {
    const spPred = predictLegacySpecial535(draws, gameCfg, { seed });
    existing.special = spPred.number;
    existing.specialProb = Number(spPred.score.toFixed(4));
    existing.specialMode = "legacy-nn-fresh";
  }

  return {
    status: replayedDraws > 0 ? "UPDATED" : "UP_TO_DATE",
    replayedDraws,
    ticket: existing,
  };
}
