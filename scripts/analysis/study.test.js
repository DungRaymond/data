import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import {
  binomTest,
  chiSquareUniformityTest,
  chiSquareSurvival,
  lag1IndependenceTest,
  bonferroniAdjust,
} from "./lib/statsTests.js";
import { parseDrawDate, exportGameToCsv } from "./lib/csvExport.js";
import {
  buildTargetSpec,
  buildCausalFeatureDataset,
  HEURISTIC_STRATEGIES,
} from "./lib/signalFeatures.js";
import {
  LogisticModel,
  GBDTModel,
  FeatureMLPModel,
  evaluateModelRange,
} from "./lib/studyModels.js";
import { runTargetStudy } from "./runStudy.js";
import {
  getNextDrawWeekday,
  pickUnseenTopK,
  predictTargetWithStudyModels,
} from "./predictStudy.js";
import {
  reevaluateHitNumbers,
  reevaluateSpecial,
  initOrUpdateGameTicket,
  parseBlocksOption,
} from "./persistentTicket.js";
import {
  buildBlockWeightModel,
  createStage1Accumulator,
  addDrawToStage1,
} from "./lib/blockWeight.js";
import { predictLegacySpecial535 } from "./lib/special535.js";
import { getGameConfig } from "./lib/gameConfig.js";
import { createRng } from "./lib/rng.js";
import { getRecommendationsData } from "../../lib/recommendationsData.js";
import {
  readLocalJsonCached,
  readGameJson,
  createMessageJsonHandler,
} from "../../lib/localJsonApi.js";
import { filterJackpotsByCombinations } from "../../modules/combinationUtils.js";
import { GAMES, parseDrawHtml } from "../../getResultData/vietlott.js";

test("statsTests: exact binomTest matches closed-form binomial values", () => {
  const b0 = binomTest(0, 10, 0.5, "two-sided");
  assert.ok(Math.abs(b0.pValue - 2 * Math.pow(0.5, 10)) < 1e-10);

  const b5 = binomTest(5, 10, 0.5, "two-sided");
  assert.ok(Math.abs(b5.pValue - 1) < 1e-10);

  const b7 = binomTest(7, 10, 0.5, "greater");
  const expected7 = (120 + 45 + 10 + 1) / 1024;
  assert.ok(Math.abs(b7.pValue - expected7) < 1e-10);

  const b15 = binomTest(15, 100, 0.1, "greater");
  assert.ok(b15.pValue > 0.06 && b15.pValue < 0.08);
  assert.ok(b15.ci95[0] < 0.15 && b15.ci95[1] > 0.15);
});

test("statsTests: chiSquareSurvival, uniformity, lag1, and Bonferroni", () => {
  assert.equal(chiSquareSurvival(0, 5), 1);
  const p05 = chiSquareSurvival(3.841458820694124, 1);
  assert.ok(Math.abs(p05 - 0.05) < 1e-5);

  const uniform = chiSquareUniformityTest([100, 100, 100, 100], 1);
  assert.equal(uniform.stat, 0);
  assert.equal(uniform.pValue, 1);

  const skewed = chiSquareUniformityTest([200, 50, 50, 100], 1);
  assert.ok(skewed.pValue < 1e-10);

  // Without-replacement scaling for drawSize=2, N=4 -> scale = 3/2 = 1.5
  const scaled = chiSquareUniformityTest([110, 90, 100, 100], 2);
  assert.ok(Math.abs(scaled.stat - 1.5 * 2) < 1e-10);

  // Constant repeating sequence -> strong lag-1 dependence
  const constantSeq = Array.from({ length: 40 }, () => [3]);
  const lagRes = lag1IndependenceTest(constantSeq, 12, 1);
  assert.ok(lagRes.pValue < 1e-10);

  const adj = bonferroniAdjust([{ pValue: 0.004 }, { pValue: 0.02 }, { pValue: 0.5 }], 0.05);
  assert.equal(adj[0].significantBonf, true);
  assert.equal(adj[1].significantRaw, true);
  assert.equal(adj[1].significantBonf, false);
  assert.equal(adj[2].pBonferroni, 1);
});

test("signalFeatures: strict causality and hand-crafted gap/freq/lag1 verification", () => {
  const gameCfg = getGameConfig("535");
  const spec = buildTargetSpec(gameCfg, "special");
  const baseDraws = [
    { term: "00001", date: "01/12/2026", ...parseDrawDate("01/12/2026"), main: [1, 2, 3, 4, 5], special: 2 },
    { term: "00002", date: "02/12/2026", ...parseDrawDate("02/12/2026"), main: [1, 2, 3, 4, 6], special: 5 },
    { term: "00003", date: "03/12/2026", ...parseDrawDate("03/12/2026"), main: [1, 2, 3, 4, 7], special: 5 },
    { term: "00004", date: "04/12/2026", ...parseDrawDate("04/12/2026"), main: [1, 2, 3, 4, 8], special: 7 },
    { term: "00005", date: "05/12/2026", ...parseDrawDate("05/12/2026"), main: [1, 2, 3, 4, 9], special: 1 },
  ];
  const modifiedDraws = baseDraws.map((d, idx) =>
    idx >= 3 ? { ...d, special: 12 } : d,
  );

  const ds1 = buildCausalFeatureDataset(baseDraws, spec);
  const ds2 = buildCausalFeatureDataset(modifiedDraws, spec);

  // At t = 3 (index 3), features and heuristic picks must be bit-for-bit identical!
  const t = 3;
  const start = t * ds1.N * ds1.D;
  const end = (t + 1) * ds1.N * ds1.D;
  for (let i = start; i < end; i += 1) {
    assert.equal(ds1.features[i], ds2.features[i]);
  }
  for (const strat of HEURISTIC_STRATEGIES) {
    assert.equal(strat.pick(ds1, t), strat.pick(ds2, t));
  }

  // Hand-check t=3 for number 5 (seen at t=1 and t=2 -> gap=0, lag1=1, freq30=2/3)
  const row5 = t * ds1.N + (5 - 1);
  assert.equal(ds1.rawGap[row5], 0);
  assert.equal(ds1.features[row5 * ds1.D + 4], 1);
  assert.ok(Math.abs(ds1.features[row5 * ds1.D + 1] - (2 / 3 - 1 / 12)) < 1e-10);
  // Number 2 seen at t=0 -> at t=3, gap = 3 - 1 - 0 = 2
  const row2 = t * ds1.N + (2 - 1);
  assert.equal(ds1.rawGap[row2], 2);
});

test("studyModels: Logistic, GBDT, and FeatureMLP learn a planted signal deterministically", () => {
  // Synthetic dataset: N=10, D=7, positive iff feature[0] > 0.5
  const rng = createRng(42);
  const T = 120;
  const N = 10;
  const D = 7;
  const features = new Float64Array(T * N * D);
  const labels = new Uint8Array(T * N);
  const nextFeatures = new Float64Array(N * D);

  for (let t = 0; t < T; t += 1) {
    const winner = Math.floor(rng() * N);
    for (let n = 0; n < N; n += 1) {
      const row = t * N + n;
      const base = row * D;
      features[base + 0] = n === winner ? 1.5 + rng() * 0.2 : -1.0 + rng() * 0.2;
      for (let d = 1; d < D; d += 1) features[base + d] = rng() - 0.5;
      if (n === winner) labels[row] = 1;
    }
  }
  const dataset = { T, N, D, features, labels, nextFeatures };

  const logModel = new LogisticModel().fit(features, labels, 0, 80 * N, D);
  const gbdtModel = new GBDTModel().fit(features, labels, 0, 80 * N, D);
  const mlp1 = new FeatureMLPModel({ seed: 7, epochs: 8, lr: 0.02 }).fit(
    features,
    labels,
    0,
    80 * N,
    D,
  );
  const mlp2 = new FeatureMLPModel({ seed: 7, epochs: 8, lr: 0.02 }).fit(
    features,
    labels,
    0,
    80 * N,
    D,
  );

  const evalLog = evaluateModelRange(logModel, dataset, 80, T);
  const evalGbdt = evaluateModelRange(gbdtModel, dataset, 80, T);
  const evalMlp1 = evaluateModelRange(mlp1, dataset, 80, T);
  const evalMlp2 = evaluateModelRange(mlp2, dataset, 80, T);

  assert.ok(evalLog.hitRate > 0.9, `Logistic hitRate ${evalLog.hitRate}`);
  assert.ok(evalGbdt.hitRate > 0.9, `GBDT hitRate ${evalGbdt.hitRate}`);
  assert.ok(evalMlp1.hitRate > 0.85, `MLP hitRate ${evalMlp1.hitRate}`);
  assert.equal(evalMlp1.hits, evalMlp2.hits);
});

test("csvExport & runStudy: CSV export and 120-draw synthetic 7-step study smoke test", () => {
  const gameCfg = getGameConfig("535");
  const rng = createRng(123);
  const draws = [];
  for (let i = 0; i < 120; i += 1) {
    const dt = new Date(Date.UTC(2026, 0, 1 + i));
    const dd = String(dt.getUTCDate()).padStart(2, "0");
    const mm = String(dt.getUTCMonth() + 1).padStart(2, "0");
    const yyyy = dt.getUTCFullYear();
    const date = `${dd}/${mm}/${yyyy}`;
    const pool = Array.from({ length: 35 }, (_, k) => k + 1);
    for (let j = 0; j < 5; j += 1) {
      const idx = j + Math.floor(rng() * (pool.length - j));
      [pool[j], pool[idx]] = [pool[idx], pool[j]];
    }
    const main = pool.slice(0, 5).sort((a, b) => a - b);
    const special = 1 + Math.floor(rng() * 12);
    draws.push({
      term: String(i + 1).padStart(5, "0"),
      date,
      ...parseDrawDate(date),
      main,
      special,
      extra: special,
    });
  }

  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "study-csv-"));
  const exported = exportGameToCsv(gameCfg, draws.slice(0, 5), tmpDir);
  const csvLines = fs.readFileSync(exported.filePath, "utf8").trim().split("\n");
  assert.equal(csvLines.length, 6);
  assert.equal(csvLines[0], "date,iso_date,weekday,term,game,main_numbers,extra_number");
  fs.rmSync(tmpDir, { recursive: true, force: true });

  const spec = buildTargetSpec(gameCfg, "special");
  const res = runTargetStudy(draws, gameCfg, spec, {
    devEnd: 90,
    wfStart: 50,
    trainStart: 10,
    step: 20,
    seed: 1,
  });

  assert.equal(res.wfStrategies.length, 10);
  for (const s of res.wfStrategies) {
    assert.ok(Number.isFinite(s.pValue) && s.pValue >= 0 && s.pValue <= 1);
    assert.ok(Number.isFinite(s.pBonferroni) && s.pBonferroni >= 0 && s.pBonferroni <= 1);
  }
  assert.equal(res.holdoutRange.count, 30);
  assert.ok(Number.isFinite(res.bestHoldout.pGreater));
});

test("predictStudy: getNextDrawWeekday follows 535, 645, and 655 draw schedules", () => {
  assert.equal(getNextDrawWeekday("535", [{ isoDate: "2026-12-05", weekday: 6 }]), 6);
  assert.equal(
    getNextDrawWeekday("535", [
      { isoDate: "2026-12-05", weekday: 6 },
      { isoDate: "2026-12-05", weekday: 6 },
    ]),
    0,
  );
  assert.equal(getNextDrawWeekday("645", [{ isoDate: "2026-12-04", weekday: 5 }]), 0);
  assert.equal(getNextDrawWeekday("645", [{ isoDate: "2026-12-06", weekday: 0 }]), 3);
  assert.equal(getNextDrawWeekday("645", [{ isoDate: "2026-12-02", weekday: 3 }]), 5);
  assert.equal(getNextDrawWeekday("655", [{ isoDate: "2026-12-05", weekday: 6 }]), 2);
  assert.equal(getNextDrawWeekday("655", [{ isoDate: "2026-12-01", weekday: 2 }]), 4);
  assert.equal(getNextDrawWeekday("655", [{ isoDate: "2026-12-03", weekday: 4 }]), 6);
});

test("predictStudy: predictTargetWithStudyModels returns valid unique topK and deterministic results", () => {
  const gameCfg = getGameConfig("535");
  const rng = createRng(99);
  const draws = [];
  for (let i = 0; i < 60; i += 1) {
    const dt = new Date(Date.UTC(2026, 0, 1 + i));
    const dd = String(dt.getUTCDate()).padStart(2, "0");
    const mm = String(dt.getUTCMonth() + 1).padStart(2, "0");
    const yyyy = dt.getUTCFullYear();
    const date = `${dd}/${mm}/${yyyy}`;
    const pool = Array.from({ length: 35 }, (_, k) => k + 1);
    for (let j = 0; j < 5; j += 1) {
      const idx = j + Math.floor(rng() * (pool.length - j));
      [pool[j], pool[idx]] = [pool[idx], pool[j]];
    }
    draws.push({
      term: String(i + 1).padStart(5, "0"),
      date,
      ...parseDrawDate(date),
      main: pool.slice(0, 5).sort((a, b) => a - b),
      special: 1 + Math.floor(rng() * 12),
    });
  }

  const mainSpec = buildTargetSpec(gameCfg, "main");
  const p1 = predictTargetWithStudyModels(draws, mainSpec, { seed: 1 });
  const p2 = predictTargetWithStudyModels(draws, mainSpec, { seed: 1 });

  for (const key of ["logistic", "gbdt", "mlp", "ensemble"]) {
    const m1 = p1.models[key];
    const m2 = p2.models[key];
    assert.deepEqual(m1.topK, m2.topK);
    assert.equal(m1.topK.length, 5);
    assert.equal(new Set(m1.topK).size, 5);
    assert.ok(m1.topK.every((n) => n >= 1 && n <= 35));
    assert.ok(Number.isFinite(m1.top1.score) && m1.top1.score > 0 && m1.top1.score < 1);
  }
});

test("predictStudy: pickUnseenTopK skips historical combinations and passes drawSize=1", () => {
  const scores = [
    { number: 10, score: 0.9 },
    { number: 5, score: 0.8 },
    { number: 20, score: 0.7 },
    { number: 3, score: 0.6 },
  ];
  const historySet = new Set(["5-10"]);
  assert.deepEqual(pickUnseenTopK(scores, 2, historySet), [10, 20]);
  assert.deepEqual(pickUnseenTopK(scores, 1, new Set(["10"])), [10]);
});

test("persistentTicket: reevaluateHitNumbers locks non-hits, respects keepMargin, and avoids historySet", () => {
  const scores = [
    { number: 30, score: 0.2 },
    { number: 25, score: 0.195 },
    { number: 12, score: 0.194 },
    { number: 1, score: 0.1 },
    { number: 2, score: 0.05 },
  ];
  // Current [1, 2, 12], hit=[1, 12], non-hit=[2] stays locked.
  // Replacing 1->30 gives [2, 12, 30] which is in historySet, so 1 must pick 25 ([2, 12, 25]).
  // Then 12 (score 0.194) vs best remaining 30 (0.200) -> diff 0.006 > 0.002 -> replaces 12->30? Wait: if keepMargin=0.01, 12 is kept!
  const hist = new Set(["2-12-30"]);
  const r1 = reevaluateHitNumbers([1, 2, 12], [1, 12], scores, hist, { keepMargin: 0.01 });
  assert.deepEqual(r1.nextNumbers, [2, 12, 25]);
  assert.equal(r1.changed, true);
  assert.equal(r1.decisions[0].action, "REPLACE");
  assert.equal(r1.decisions[0].replacement, 25);
  assert.equal(r1.decisions[1].action, "KEEP");
});

test("persistentTicket: reevaluateSpecial holds on miss and keeps/replaces on hit", () => {
  const spScores = [
    { number: 8, score: 0.15 },
    { number: 3, score: 0.12 },
  ];
  assert.equal(reevaluateSpecial(3, false, spScores, 0.002).nextSpecial, 3);
  assert.equal(reevaluateSpecial(3, true, spScores, 0.002).nextSpecial, 8);
  assert.equal(reevaluateSpecial(3, true, spScores, 0.05).nextSpecial, 3);
});

test("persistentTicket: initOrUpdateGameTicket holds on 0-hit draw and re-evaluates on hit", () => {
  const rng = createRng(77);
  const draws = [];
  for (let i = 0; i < 45; i += 1) {
    const dt = new Date(Date.UTC(2026, 0, 1 + i));
    const date = `${String(dt.getUTCDate()).padStart(2, "0")}/${String(dt.getUTCMonth() + 1).padStart(2, "0")}/${dt.getUTCFullYear()}`;
    const pool = Array.from({ length: 35 }, (_, k) => k + 1);
    for (let j = 0; j < 5; j += 1) {
      const idx = j + Math.floor(rng() * (pool.length - j));
      [pool[j], pool[idx]] = [pool[idx], pool[j]];
    }
    draws.push({
      term: String(i + 1).padStart(5, "0"),
      date,
      ...parseDrawDate(date),
      main: pool.slice(0, 5).sort((a, b) => a - b),
      special: 1 + Math.floor(rng() * 12),
    });
  }

  const state = {};
  const initRes = initOrUpdateGameTicket("535", state, { draws: draws.slice(0, 43) });
  assert.equal(initRes.status, "INITIALIZED");
  assert.equal(initRes.ticket.engine, "stage1-block");
  assert.deepEqual(
    [...initRes.ticket.roles.dom, ...initRes.ticket.roles.cov].sort((a, b) => a - b),
    initRes.ticket.numbers,
  );
  const initialNums = [...initRes.ticket.numbers];

  // Append a 0-hit draw (pick 5 numbers not in initialNums)
  const missPool = Array.from({ length: 35 }, (_, k) => k + 1).filter(
    (n) => !initialNums.includes(n),
  );
  const missDraw = {
    ...draws[43],
    main: missPool.slice(0, 5).sort((a, b) => a - b),
    special: (initRes.ticket.special % 12) + 1,
  };
  const upd1 = initOrUpdateGameTicket("535", state, {
    draws: [...draws.slice(0, 43), missDraw],
  });
  assert.equal(upd1.status, "UPDATED");
  assert.deepEqual(upd1.ticket.numbers, initialNums);

  // Append a 1-hit draw (includes initialNums[0])
  const hitDraw = {
    ...draws[44],
    main: [initialNums[0], ...missPool.slice(0, 4)].sort((a, b) => a - b),
  };
  const upd2 = initOrUpdateGameTicket("535", state, {
    draws: [...draws.slice(0, 43), missDraw, hitDraw],
  });
  assert.equal(upd2.ticket.drawsHeld, 2);
  assert.equal(upd2.ticket.totalMainHits, 1);
  assert.equal(upd2.ticket.events.length, 1);
  assert.deepEqual(
    [...upd2.ticket.roles.dom, ...upd2.ticket.roles.cov].sort((a, b) => a - b),
    upd2.ticket.numbers,
  );
});

test("blockWeight: strict causality and balanced DOM/COV unseen selection", () => {
  const gameCfg = getGameConfig("535");
  const rng = createRng(555);
  const draws = [];
  for (let i = 0; i < 120; i += 1) {
    const dt = new Date(Date.UTC(2026, 0, 1 + i));
    const date = `${String(dt.getUTCDate()).padStart(2, "0")}/${String(dt.getUTCMonth() + 1).padStart(2, "0")}/${dt.getUTCFullYear()}`;
    const pool = Array.from({ length: 35 }, (_, k) => k + 1);
    for (let j = 0; j < 5; j += 1) {
      const idx = j + Math.floor(rng() * (pool.length - j));
      [pool[j], pool[idx]] = [pool[idx], pool[j]];
    }
    draws.push({
      term: String(i + 1).padStart(5, "0"),
      date,
      ...parseDrawDate(date),
      main: pool.slice(0, 5).sort((a, b) => a - b),
      special: 1 + Math.floor(rng() * 12),
    });
  }

  const mutated = draws.map((d, idx) =>
    idx >= 90 ? { ...d, main: [1, 2, 3, 4, 5], special: 1 } : d,
  );

  for (const scheme of ["partition", "recent"]) {
    const m1 = buildBlockWeightModel(draws, gameCfg, {
      endExclusive: 90,
      scheme,
      blockSizes: [100, 200],
    });
    const m2 = buildBlockWeightModel(mutated, gameCfg, {
      endExclusive: 90,
      scheme,
      blockSizes: [100, 200],
    });
    assert.deepEqual(m1.numberScores, m2.numberScores);
    assert.deepEqual(m1.selectOptimalCombos(3), m2.selectOptimalCombos(3));
    assert.deepEqual(m1.specialScores, m2.specialScores);

    const best = m1.selectOptimalCombos(1)[0];
    assert.equal(best.numbers.length, 5);
    assert.ok(best.hotNumbers.length >= 1 && best.covNumbers.length >= 1);
    const seen = new Set(draws.slice(0, 90).map((d) => d.main.join("-")));
    assert.equal(seen.has(best.numbers.join("-")), false);
  }
});

test("persistentTicket: 535 special is always predicted fresh via legacy NN while main numbers hold", () => {
  const gameCfg = getGameConfig("535");
  const rng = createRng(321);
  const draws = [];
  for (let i = 0; i < 60; i += 1) {
    const dt = new Date(Date.UTC(2026, 0, 1 + i));
    const date = `${String(dt.getUTCDate()).padStart(2, "0")}/${String(dt.getUTCMonth() + 1).padStart(2, "0")}/${dt.getUTCFullYear()}`;
    const pool = Array.from({ length: 35 }, (_, k) => k + 1);
    for (let j = 0; j < 5; j += 1) {
      const idx = j + Math.floor(rng() * (pool.length - j));
      [pool[j], pool[idx]] = [pool[idx], pool[j]];
    }
    draws.push({
      term: String(i + 1).padStart(5, "0"),
      date,
      ...parseDrawDate(date),
      main: pool.slice(0, 5).sort((a, b) => a - b),
      special: 1 + Math.floor(rng() * 12),
    });
  }

  const state = {};
  const initDraws = draws.slice(0, 58);
  const res1 = initOrUpdateGameTicket("535", state, { draws: initDraws });
  assert.equal(res1.ticket.specialMode, "legacy-nn-fresh");
  assert.equal(res1.ticket.special, predictLegacySpecial535(initDraws, gameCfg).number);
  const mainHeld = [...res1.ticket.numbers];

  // Append a 0-hit draw and confirm main numbers stay identical while special refreshes via legacy NN
  const missPool = Array.from({ length: 35 }, (_, k) => k + 1).filter(
    (n) => !mainHeld.includes(n),
  );
  const nextDraws = [
    ...initDraws,
    {
      ...draws[58],
      main: missPool.slice(0, 5).sort((a, b) => a - b),
      special: res1.ticket.special,
    },
  ];
  const res2 = initOrUpdateGameTicket("535", state, { draws: nextDraws });
  assert.deepEqual(res2.ticket.numbers, mainHeld);
  assert.equal(res2.ticket.totalSpecialHits, 1);
  assert.equal(res2.ticket.specialMode, "legacy-nn-fresh");
  assert.equal(res2.ticket.special, predictLegacySpecial535(nextDraws, gameCfg).number);
});

test("blockWeight: partition isHotRole matches raw latest-block excess vs deficit", () => {
  const gameCfg = getGameConfig("535");
  // Build 40 draws where number 1 appears in every draw (strong excess) and number 35 never appears (strong deficit)
  const draws = [];
  for (let i = 0; i < 40; i += 1) {
    const dt = new Date(Date.UTC(2026, 0, 1 + i));
    const date = `${String(dt.getUTCDate()).padStart(2, "0")}/${String(dt.getUTCMonth() + 1).padStart(2, "0")}/${dt.getUTCFullYear()}`;
    const offset = (i * 4) % 30;
    const rest = [2 + (offset % 30), 3 + ((offset + 5) % 30), 4 + ((offset + 10) % 30), 5 + ((offset + 15) % 30)];
    const main = [...new Set([1, ...rest])].slice(0, 5);
    let fill = 2;
    while (main.length < 5) {
      if (!main.includes(fill) && fill !== 35) main.push(fill);
      fill += 1;
    }
    main.sort((a, b) => a - b);
    draws.push({
      term: String(i + 1).padStart(5, "0"),
      date,
      ...parseDrawDate(date),
      main,
      special: (i % 12) + 1,
    });
  }

  const model = buildBlockWeightModel(draws, gameCfg, {
    scheme: "partition",
    blockSizes: [20],
    skipSpecial: true,
  });
  assert.equal(model.isHotRole[1], 1);
  assert.equal(model.isHotRole[35], 0);
});

test("blockWeight: precomputedStage1 matches standalone model bit-for-bit", () => {
  const gameCfg = getGameConfig("645");
  const rng = createRng(909);
  const draws = [];
  for (let i = 0; i < 80; i += 1) {
    const dt = new Date(Date.UTC(2026, 0, 1 + i));
    const date = `${String(dt.getUTCDate()).padStart(2, "0")}/${String(dt.getUTCMonth() + 1).padStart(2, "0")}/${dt.getUTCFullYear()}`;
    const pool = Array.from({ length: 45 }, (_, k) => k + 1);
    for (let j = 0; j < 6; j += 1) {
      const idx = j + Math.floor(rng() * (pool.length - j));
      [pool[j], pool[idx]] = [pool[idx], pool[j]];
    }
    draws.push({
      term: String(i + 1).padStart(5, "0"),
      date,
      ...parseDrawDate(date),
      main: pool.slice(0, 6).sort((a, b) => a - b),
    });
  }

  const acc = createStage1Accumulator(gameCfg.mainMax);
  const base = gameCfg.mainMax + 1;
  for (let t = 0; t < 75; t += 1) addDrawToStage1(acc, draws[t].main, base);

  for (const scheme of ["stage1", "recent", "partition"]) {
    const standalone = buildBlockWeightModel(draws, gameCfg, {
      endExclusive: 75,
      scheme,
      blockSizes: [25, 50],
      skipSpecial: true,
    });
    const incremental = buildBlockWeightModel(draws, gameCfg, {
      endExclusive: 75,
      scheme,
      blockSizes: [25, 50],
      skipSpecial: true,
      precomputedStage1: acc,
    });
    assert.deepEqual(incremental.numberScores, standalone.numberScores);
    assert.deepEqual(Array.from(incremental.isHotRole), Array.from(standalone.isHotRole));
    assert.deepEqual(incremental.selectOptimalCombos(3), standalone.selectOptimalCombos(3));
  }
});

test("persistentTicket: multi-draw 535 special catch-up evaluates each missed draw causally", () => {
  const gameCfg = getGameConfig("535");
  const rng = createRng(777);
  const draws = [];
  for (let i = 0; i < 65; i += 1) {
    const dt = new Date(Date.UTC(2026, 0, 1 + i));
    const date = `${String(dt.getUTCDate()).padStart(2, "0")}/${String(dt.getUTCMonth() + 1).padStart(2, "0")}/${dt.getUTCFullYear()}`;
    const pool = Array.from({ length: 35 }, (_, k) => k + 1);
    for (let j = 0; j < 5; j += 1) {
      const idx = j + Math.floor(rng() * (pool.length - j));
      [pool[j], pool[idx]] = [pool[idx], pool[j]];
    }
    draws.push({
      term: String(i + 1).padStart(5, "0"),
      date,
      ...parseDrawDate(date),
      main: pool.slice(0, 5).sort((a, b) => a - b),
      special: 1 + Math.floor(rng() * 12),
    });
  }

  const state = {};
  const initDraws = draws.slice(0, 60);
  const res1 = initOrUpdateGameTicket("535", state, { draws: initDraws });
  const missPool = Array.from({ length: 35 }, (_, k) => k + 1).filter(
    (n) => !res1.ticket.numbers.includes(n),
  );

  // First missed draw: misses special deliberately
  const draw61 = {
    ...draws[60],
    main: missPool.slice(0, 5).sort((a, b) => a - b),
    special: (res1.ticket.special % 12) + 1,
  };
  const prefix61 = [...initDraws, draw61];
  // Causal special prediction before draw62
  const expectedSpFor62 = predictLegacySpecial535(prefix61, gameCfg).number;
  const draw62 = {
    ...draws[61],
    main: missPool.slice(5, 10).sort((a, b) => a - b),
    special: expectedSpFor62,
  };

  const res2 = initOrUpdateGameTicket("535", state, { draws: [...prefix61, draw62] });
  assert.equal(res2.replayedDraws, 2);
  assert.equal(res2.ticket.totalSpecialHits, 1);
  assert.equal(res2.ticket.special, predictLegacySpecial535([...prefix61, draw62], gameCfg).number);
});

test("persistentTicket: parseBlocksOption validates strictly", () => {
  assert.equal(parseBlocksOption(""), undefined);
  assert.deepEqual(parseBlocksOption("100,200"), [100, 200]);
  assert.throws(() => parseBlocksOption("abc"), /--blocks/);
  assert.throws(() => parseBlocksOption("100,-5"), /--blocks/);
  assert.throws(() => parseBlocksOption("100,2.5"), /--blocks/);
});

test("recommendationsData: returns valid unseen recommendations for 535, 645, 655 without mutating disk", () => {
  const ticketPath = path.resolve(process.cwd(), "json/persistent-tickets.json");
  const beforeRaw = fs.existsSync(ticketPath) ? fs.readFileSync(ticketPath, "utf8") : null;

  const data = getRecommendationsData();
  assert.equal(data.games.length, 3);
  assert.deepEqual(
    data.games.map((g) => g.code),
    ["535", "645", "655"],
  );

  for (const game of data.games) {
    const cfg = getGameConfig(game.code);
    assert.equal(game.numbers.length, cfg.mainCount);
    assert.ok(game.alternatives.length >= 1);
    assert.ok(game.graphHref.startsWith("/graph/"));
    if (cfg.hasSpecial) {
      assert.ok(game.special && game.special.value >= 1 && game.special.value <= 12);
    } else {
      assert.equal(game.special, null);
    }
    const rawDraws = JSON.parse(
      fs.readFileSync(path.resolve(process.cwd(), cfg.defaultData), "utf8"),
    );
    const hist = new Set(
      rawDraws.map((d) => d.jackpot.map(Number).sort((a, b) => a - b).join("-")),
    );
    const mainKey = game.numbers.map((b) => b.value).sort((a, b) => a - b).join("-");
    assert.equal(hist.has(mainKey), false);
    for (const alt of game.alternatives) {
      const altKey = alt.numbers.map((b) => b.value).sort((a, b) => a - b).join("-");
      assert.equal(hist.has(altKey), false);
      assert.notEqual(altKey, mainKey);
    }
  }

  const afterRaw = fs.existsSync(ticketPath) ? fs.readFileSync(ticketPath, "utf8") : null;
  assert.equal(afterRaw, beforeRaw);
});

function createMockRes() {
  return {
    statusCode: 200,
    headers: {},
    body: null,
    setHeader(name, value) {
      this.headers[name] = value;
    },
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(payload) {
      this.body = payload;
      return this;
    },
  };
}

test("localJsonApi: caches parsed JSON and validates POST message handler", async () => {
  const first = readLocalJsonCached("dataLength.json");
  const second = readLocalJsonCached("dataLength.json");
  assert.equal(first, second);
  assert.ok(typeof first.lotto === "number");

  const handler = createMessageJsonHandler({
    lotto: "dataLength.json",
  });

  const resGet = createMockRes();
  await handler({ method: "GET", body: {} }, resGet);
  assert.equal(resGet.statusCode, 405);
  assert.equal(resGet.headers.Allow, "POST");

  const resBad = createMockRes();
  await handler({ method: "POST", body: { message: "unknown" } }, resBad);
  assert.equal(resBad.statusCode, 400);

  const resOk = createMockRes();
  await handler({ method: "POST", body: { message: "lotto" } }, resOk);
  assert.equal(resOk.statusCode, 200);
  assert.equal(resOk.body, first);

  const resStr = createMockRes();
  await handler({ method: "POST", body: JSON.stringify({ message: "lotto" }) }, resStr);
  assert.equal(resStr.statusCode, 200);
  assert.equal(resStr.body, first);
});

test("localJsonApi.readGameJson: reads valid operation+message and rejects invalid pairs", () => {
  const cached = readLocalJsonCached("dataLength.json");
  const rawLotto = readGameJson("getrawlog", "lotto");
  assert.ok(Array.isArray(rawLotto) && rawLotto.length > 0);
  assert.throws(() => readGameJson("unknownOp", "lotto"), /Invalid operation/);
  assert.throws(() => readGameJson("getrawlog", "unknownGame"), /Invalid operation/);
  assert.ok(typeof cached.lotto === "number");
});

test("combinationUtils.filterJackpotsByCombinations: handles 5-number Lotto and <3 numbers cleanly", () => {
  const draws = [
    { term: "00001", jackpot: ["01", "05", "10", "15", "20"] },
    { term: "00002", jackpot: ["01", "05", "10", "25", "30"] },
  ];
  const fiveRes = filterJackpotsByCombinations(draws, ["01", "05", "10", "15", "20"]);
  assert.equal(fiveRes.length, 10);
  for (const entry of fiveRes) {
    assert.equal(entry.comb.length, 3);
    assert.ok(entry.comb.every((n) => typeof n === "string"));
  }
  const threeRes = filterJackpotsByCombinations(draws, ["01", "05", "10"]);
  assert.equal(threeRes.length, 1);
  assert.equal(threeRes[0].filtered.length, 2);
  assert.deepEqual(filterJackpotsByCombinations(draws, ["01", "05"]), []);
});

test("vietlott.parseDrawHtml: parses valid draws, sorts jackpot, and rejects invalid balls", () => {
  const lottoHtml = `
    <div>Kỳ quay thưởng <b>#01081</b> ngày <b>21/12/2026</b></div>
    <span class="bong_tron">22</span>
    <span class="bong_tron">03</span>
    <span class="bong_tron">15</span>
    <span class="bong_tron">10</span>
    <span class="bong_tron">34</span>
    <span class="bong_tron">07</span>
  `;
  const parsedLotto = parseDrawHtml(lottoHtml, GAMES.lotto);
  assert.equal(parsedLotto.term, "01081");
  assert.equal(parsedLotto.date, "21/12/2026");
  assert.deepEqual(parsedLotto.jackpot, ["03", "10", "15", "22", "34"]);
  assert.equal(parsedLotto.special, "07");
  assert.deepEqual(parsedLotto.ketqua, ["03", "10", "15", "22", "34", "07"]);

  const badRangeHtml = `
    <div>Kỳ quay thưởng <b>#01081</b> ngày <b>21/12/2026</b></div>
    <span class="bong_tron">01</span>
    <span class="bong_tron">02</span>
    <span class="bong_tron">03</span>
    <span class="bong_tron">04</span>
    <span class="bong_tron">36</span>
    <span class="bong_tron">07</span>
  `;
  assert.throws(() => parseDrawHtml(badRangeHtml, GAMES.lotto), /Invalid main numbers/);

  const dupPowerHtml = `
    <div>Kỳ quay thưởng <b>#01440</b> ngày <b>22/12/2026</b></div>
    <span class="bong_tron">01</span>
    <span class="bong_tron">02</span>
    <span class="bong_tron">03</span>
    <span class="bong_tron">04</span>
    <span class="bong_tron">05</span>
    <span class="bong_tron">06</span>
    <span class="bong_tron">06</span>
  `;
  assert.throws(() => parseDrawHtml(dupPowerHtml, GAMES.power), /Invalid magicnum/);
});
