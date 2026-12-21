import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { getGameConfig } from "./lib/gameConfig.js";
import {
  binomTest,
  chiSquareUniformityTest,
  lag1IndependenceTest,
  bonferroniAdjust,
} from "./lib/statsTests.js";
import { loadNormalizedGameDraws, exportGameToCsv } from "./lib/csvExport.js";
import {
  buildTargetSpec,
  buildCausalFeatureDataset,
  HEURISTIC_STRATEGIES,
  evaluateHeuristicOverRange,
  evaluateOverdueTop10Pct,
} from "./lib/signalFeatures.js";
import {
  LogisticModel,
  GBDTModel,
  FeatureMLPModel,
  predictTop1Next,
  evaluateModelRange,
} from "./lib/studyModels.js";
import { readIntOption, readStringOption, readBooleanFlag } from "./lib/options.js";

const TICKET_PRICE_VND = 10_000;
const PAYOUT_RATIO = 0.55;

function pct(v, digits = 2) {
  return `${(v * 100).toFixed(digits)}%`;
}

function fmtP(p) {
  return p < 0.0001 ? p.toExponential(2) : p.toFixed(4);
}

function createMlFactory(seed) {
  return [
    {
      id: "ml_logistic",
      label: "ML: Logistic (IRLS L2)",
      create: () => new LogisticModel({ lambda: 1.0, maxIter: 10 }),
    },
    {
      id: "ml_gbdt",
      label: "ML: GBDT (XGBoost-style)",
      create: () =>
        new GBDTModel({ nEstimators: 20, learningRate: 0.1, lambda: 5.0, minChildWeight: 5.0 }),
    },
    {
      id: "ml_mlp",
      label: "ML: Feature MLP (7->12->1)",
      create: (blockIdx = 0) =>
        new FeatureMLPModel({ hidden: 12, epochs: 4, lr: 0.01, l2: 1e-4, seed: seed + blockIdx }),
    },
  ];
}

/**
 * Run Steps 2–7 for a single `(draws, gameCfg, targetSpec)`.
 */
export function runTargetStudy(draws, gameCfg, targetSpec, options = {}) {
  const T = draws.length;
  const N = targetSpec.domainMax;
  const p0 = targetSpec.p0;
  const step = options.step ?? 50;
  const seed = options.seed ?? 1;

  let devEnd =
    options.devEnd ??
    (gameCfg.lockedTestFrom ? draws.findIndex((d) => d.term === gameCfg.lockedTestFrom) : -1);
  if (devEnd <= 0 || devEnd >= T) {
    devEnd = Math.floor(T * 0.8);
  }

  const wfStart = Math.min(options.wfStart ?? gameCfg.walkForwardStart ?? 400, devEnd - 10);
  const trainStart = Math.min(options.trainStart ?? 30, Math.max(1, Math.floor(wfStart / 3)));

  // Step 4: strictly causal feature matrix
  const dataset = buildCausalFeatureDataset(draws, targetSpec);

  // Step 5: Pre-ML statistical tests strictly on dev region [0, devEnd)
  const devCounts = new Array(N).fill(0);
  const devNumbers = [];
  for (let t = 0; t < devEnd; t += 1) {
    const nums = targetSpec.getNumbers(draws[t]);
    devNumbers.push(nums);
    for (const num of nums) devCounts[num - 1] += 1;
  }

  const chi2 = chiSquareUniformityTest(devCounts, targetSpec.drawSize);
  const lag1 = lag1IndependenceTest(devNumbers, N, targetSpec.drawSize);

  const overdueTop1Stats = evaluateHeuristicOverRange(
    dataset,
    HEURISTIC_STRATEGIES[0],
    wfStart,
    devEnd,
  );
  const overdueTop1Binom = binomTest(overdueTop1Stats.hits, overdueTop1Stats.total, p0, "two-sided");

  const overdueTop10 = evaluateOverdueTop10Pct(dataset, wfStart, devEnd);
  const overdueTop10Binom = binomTest(
    overdueTop10.anyHitDraws,
    overdueTop10.drawsCount,
    overdueTop10.pAnyBaseline,
    "two-sided",
  );

  const preMlNoSignal = chi2.pValue > 0.05 && lag1.pValue > 0.05 && overdueTop10Binom.pValue > 0.05;

  // Step 6: Walk-forward on dev region [wfStart, devEnd)
  const rawStrategies = [];

  for (const h of HEURISTIC_STRATEGIES) {
    const trainEval = evaluateHeuristicOverRange(dataset, h, trainStart, devEnd);
    const wfEval = evaluateHeuristicOverRange(dataset, h, wfStart, devEnd);
    const btGreater = binomTest(wfEval.hits, wfEval.total, p0, "greater");
    const btTwoSided = binomTest(wfEval.hits, wfEval.total, p0, "two-sided");
    rawStrategies.push({
      id: h.id,
      label: h.label,
      kind: "heuristic",
      trainHitRate: trainEval.hitRate,
      wfHits: wfEval.hits,
      wfTotal: wfEval.total,
      wfHitRate: wfEval.hitRate,
      pValue: btGreater.pValue,
      pTwoSided: btTwoSided.pValue,
      zScore: btGreater.zScore,
      ci95: btGreater.ci95,
    });
  }

  const mlFactories = createMlFactory(seed);
  const mlAccum = mlFactories.map((f) => ({
    ...f,
    trainHits: 0,
    trainTotal: 0,
    wfHits: 0,
    wfTotal: 0,
  }));

  let blockIdx = 0;
  for (let trainEnd = wfStart; trainEnd < devEnd; trainEnd += step) {
    const blockEnd = Math.min(trainEnd + step, devEnd);
    for (const entry of mlAccum) {
      const model = entry.create(blockIdx);
      model.fit(dataset.features, dataset.labels, trainStart * N, trainEnd * N, dataset.D);
      const tr = evaluateModelRange(model, dataset, trainStart, trainEnd);
      const oos = evaluateModelRange(model, dataset, trainEnd, blockEnd);
      entry.trainHits += tr.hits;
      entry.trainTotal += tr.total;
      entry.wfHits += oos.hits;
      entry.wfTotal += oos.total;
    }
    blockIdx += 1;
  }

  for (const entry of mlAccum) {
    const btGreater = binomTest(entry.wfHits, entry.wfTotal, p0, "greater");
    const btTwoSided = binomTest(entry.wfHits, entry.wfTotal, p0, "two-sided");
    rawStrategies.push({
      id: entry.id,
      label: entry.label,
      kind: "ml",
      trainHitRate: entry.trainTotal > 0 ? entry.trainHits / entry.trainTotal : 0,
      wfHits: entry.wfHits,
      wfTotal: entry.wfTotal,
      wfHitRate: entry.wfTotal > 0 ? entry.wfHits / entry.wfTotal : 0,
      pValue: btGreater.pValue,
      pTwoSided: btTwoSided.pValue,
      zScore: btGreater.zScore,
      ci95: btGreater.ci95,
    });
  }

  const wfStrategies = bonferroniAdjust(rawStrategies, 0.05);

  // Select top dev strategy (lowest one-sided p-value)
  const bestDev = [...wfStrategies].sort((a, b) => a.pValue - b.pValue)[0];

  // Step 7: Locked Final Holdout [devEnd, T)
  const holdoutResults = [];
  for (const h of HEURISTIC_STRATEGIES) {
    const he = evaluateHeuristicOverRange(dataset, h, devEnd, T);
    const btG = binomTest(he.hits, he.total, p0, "greater");
    const bt2 = binomTest(he.hits, he.total, p0, "two-sided");
    holdoutResults.push({
      id: h.id,
      label: h.label,
      hits: he.hits,
      total: he.total,
      hitRate: he.hitRate,
      pGreater: btG.pValue,
      pTwoSided: bt2.pValue,
      zScore: btG.zScore,
    });
  }

  const nextPicks = {};
  for (const f of mlFactories) {
    const devModel = f.create(999);
    devModel.fit(dataset.features, dataset.labels, trainStart * N, devEnd * N, dataset.D);
    const he = evaluateModelRange(devModel, dataset, devEnd, T);
    const btG = binomTest(he.hits, he.total, p0, "greater");
    const bt2 = binomTest(he.hits, he.total, p0, "two-sided");
    holdoutResults.push({
      id: f.id,
      label: f.label,
      hits: he.hits,
      total: he.total,
      hitRate: he.hitRate,
      pGreater: btG.pValue,
      pTwoSided: bt2.pValue,
      zScore: btG.zScore,
    });

    const fullModel = f.create(1000);
    fullModel.fit(dataset.features, dataset.labels, trainStart * N, T * N, dataset.D);
    nextPicks[f.id] = predictTop1Next(fullModel, dataset);
  }

  const bestHoldout = holdoutResults.find((r) => r.id === bestDev.id);

  return {
    targetSpec,
    totalDraws: T,
    devRange: { start: 0, end: devEnd, termEnd: draws[devEnd - 1].term },
    wfRange: { start: wfStart, end: devEnd, count: devEnd - wfStart, step },
    holdoutRange: {
      start: devEnd,
      end: T,
      count: T - devEnd,
      termStart: draws[devEnd].term,
      termEnd: draws[T - 1].term,
    },
    preMl: {
      chi2,
      lag1,
      overdueTop1: { ...overdueTop1Stats, binom: overdueTop1Binom },
      overdueTop10: { ...overdueTop10, binom: overdueTop10Binom },
      noSignal: preMlNoSignal,
    },
    wfStrategies,
    bestDev,
    holdoutResults,
    bestHoldout,
    nextPicks,
  };
}

function printTargetSummary(res) {
  const { targetSpec: ts, preMl, wfStrategies, bestDev, bestHoldout, holdoutRange, wfRange } = res;
  console.log(`\n================================================================================`);
  console.log(`MUC TIEU [${ts.id}]: ${ts.label} | Baseline p0 = ${pct(ts.p0)} | Tong ${res.totalDraws} ky`);
  console.log(
    `  Vung phat trien: ky 0..${res.devRange.end - 1} (den term ${res.devRange.termEnd}) | Walk-forward: ${wfRange.count} ky (step=${wfRange.step})`,
  );
  console.log(
    `  Holdout khoa   : ${holdoutRange.count} ky (term ${holdoutRange.termStart}..${holdoutRange.termEnd})`,
  );

  console.log(`\n[Buoc 5] KIEM DINH TRUOC ML (chi tren vung phat trien):`);
  console.log(
    `  1. Chi-square dong deu: stat=${preMl.chi2.stat.toFixed(2)}, df=${preMl.chi2.df}, p=${fmtP(preMl.chi2.pValue)} (min=${preMl.chi2.minCount}, max=${preMl.chi2.maxCount}, ky vong=${preMl.chi2.expected.toFixed(1)})`,
  );
  if (preMl.lag1.method === "exact-binomial-repeat") {
    console.log(
      `  2. Doc lap lag-1      : lap=${preMl.lag1.observedRepeats}/${preMl.lag1.pairs} (${pct(preMl.lag1.observedRate)} vs ky vong ${pct(preMl.lag1.expectedRate)}), z=${preMl.lag1.zScore.toFixed(2)}, p=${fmtP(preMl.lag1.pValue)}`,
    );
  } else {
    console.log(
      `  2. Doc lap lag-1      : trung TB=${preMl.lag1.meanOverlap.toFixed(3)} vs ky vong ${preMl.lag1.expectedOverlap.toFixed(3)}, z=${preMl.lag1.zScore.toFixed(2)}, p=${fmtP(preMl.lag1.pValue)}`,
    );
  }
  console.log(
    `  3. Chien luoc so gan  : top-1=${pct(preMl.overdueTop1.hitRate)} (p=${fmtP(preMl.overdueTop1.binom.pValue)}) | top-10% (${preMl.overdueTop10.k} so) co >=1 trung=${pct(preMl.overdueTop10.anyHitRate)} vs ky vong ${pct(preMl.overdueTop10.pAnyBaseline)} (p=${fmtP(preMl.overdueTop10.binom.pValue)})`,
  );
  console.log(
    `  => Ket luan Buoc 5: ${preMl.noSignal ? "KHONG CO QUY LUAT (ca 2 test p > 0.05 & so gan quanh baseline)" : "Co mot chi so p <= 0.05 tren dev (can kiem tra ky o Buoc 6-7)"}`,
  );

  console.log(`\n[Buoc 6] WALK-FORWARD (${wfRange.count} ky OOS) + SO SANH IN-SAMPLE (OVERFITTING):`);
  console.log(
    "  Chien luoc                 | Train%  | WF OOS% | Base%   | p(greater) | p(Bonf)  | Ket luan",
  );
  console.log(
    "  ---------------------------+---------+---------+---------+------------+----------+----------------",
  );
  for (const s of wfStrategies) {
    const verdict = s.significantBonf
      ? "VUOT BONFERRONI"
      : s.significantRaw
        ? "p<0.05 (khong qua Bonf)"
        : "Ngau nhien";
    console.log(
      `  ${s.label.padEnd(27)}| ${pct(s.trainHitRate).padStart(7)} | ${pct(s.wfHitRate).padStart(7)} | ${pct(ts.p0).padStart(7)} | ${fmtP(s.pValue).padStart(10)} | ${fmtP(s.pBonferroni).padStart(8)} | ${verdict}`,
    );
  }

  console.log(`\n[Buoc 7] KIEM SOAT DATA SNOOPING & HOLDOUT KHOA (${holdoutRange.count} ky):`);
  console.log(
    `  Chien luoc tot nhat tren Dev: ${bestDev.label} (OOS=${pct(bestDev.wfHitRate)}, p=${fmtP(bestDev.pValue)}, p_Bonf=${fmtP(bestDev.pBonferroni)})`,
  );
  console.log(
    `  Ket qua tren Holdout khoa   : ${bestHoldout.hits}/${bestHoldout.total} (${pct(bestHoldout.hitRate)} vs baseline ${pct(ts.p0)}), z=${bestHoldout.zScore.toFixed(2)}, p(greater)=${fmtP(bestHoldout.pGreater)}`,
  );
  console.log(
    `  Goi y minh hoa ky toi (khong co gia tri du bao): Logistic=${String(res.nextPicks.ml_logistic).padStart(2, "0")}, GBDT=${String(res.nextPicks.ml_gbdt).padStart(2, "0")}, MLP=${String(res.nextPicks.ml_mlp).padStart(2, "0")}`,
  );
}

function buildMarkdownReport(studyResult) {
  const lines = [
    "# Bao cao nghien cuu 7 buoc (Statistical Testing & Walk-Forward)",
    "",
    `- Ngay tao: \`${studyResult.generatedAt}\``,
    `- Walk-forward step: \`${studyResult.step}\`, Seed: \`${studyResult.seed}\``,
    `- Tong so kiem dinh chien luoc (global): \`${studyResult.globalTestsCount}\` (nguong Bonferroni toan cuc \`alpha_global = ${studyResult.globalAlphaAdj.toFixed(5)}\`)`,
    `- So chien luoc qua Bonferroni noi bo moi muc tieu (\`alpha_adj = 0.005\`): **${studyResult.bonferroniPassLocal}/${studyResult.globalTestsCount}**`,
    `- So chien luoc qua Bonferroni toan cuc: **${studyResult.bonferroniPassGlobal}/${studyResult.globalTestsCount}**`,
    "",
    "## Tom tat Buoc 1: Du lieu CSV da xuat",
    "",
    "| Game | So ky | Ky dau | Ky cuoi | File CSV |",
    "| --- | ---: | --- | --- | --- |",
  ];

  for (const c of studyResult.csvFiles) {
    lines.push(`| ${c.code} | ${c.rowCount} | ${c.firstDate} | ${c.lastDate} | \`${c.relPath}\` |`);
  }

  for (const res of studyResult.targets) {
    const ts = res.targetSpec;
    lines.push(
      "",
      `## Muc tieu \`${ts.id}\` (${ts.label})`,
      "",
      `- **Baseline ly thuyet**: \`${pct(ts.p0)}\``,
      `- **Vung phat trien**: \`${res.devRange.end}\` ky (den \`${res.devRange.termEnd}\`) | **Walk-forward**: \`${res.wfRange.count}\` ky | **Holdout khoa**: \`${res.holdoutRange.count}\` ky (\`${res.holdoutRange.termStart}..${res.holdoutRange.termEnd}\`)`,
      "",
      "### Buoc 5: Kiem dinh truoc ML (vung phat trien)",
      "",
      `- Chi-square dong deu: \`stat = ${res.preMl.chi2.stat.toFixed(2)}\`, \`df = ${res.preMl.chi2.df}\`, \`p = ${fmtP(res.preMl.chi2.pValue)}\``,
      `- Doc lap lag-1: \`z = ${res.preMl.lag1.zScore.toFixed(2)}\`, \`p = ${fmtP(res.preMl.lag1.pValue)}\``,
      `- So gan top-10% (\`${res.preMl.overdueTop10.k}\` so): ty le co it nhat 1 so trung \`${pct(res.preMl.overdueTop10.anyHitRate)}\` vs ky vong \`${pct(res.preMl.overdueTop10.pAnyBaseline)}\` (\`p = ${fmtP(res.preMl.overdueTop10.binom.pValue)}\`)`,
      `- **Ket luan Buoc 5**: ${res.preMl.noSignal ? "Khong co quy luat thong ke (p > 0.05)" : "Co dau hieu p <= 0.05 tren dev, can doi chieu Buoc 6-7"}`,
      "",
      "### Buoc 6–7: Walk-forward (Dev) & Holdout khoa",
      "",
      "| Chien luoc | Train% (In-sample) | WF OOS% | Baseline% | p (greater) | p (Bonf) | Holdout% | Holdout p |",
      "| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |",
    );

    for (const s of res.wfStrategies) {
      const h = res.holdoutResults.find((x) => x.id === s.id);
      lines.push(
        `| ${s.label} | ${pct(s.trainHitRate)} | ${pct(s.wfHitRate)} | ${pct(ts.p0)} | ${fmtP(s.pValue)} | ${fmtP(s.pBonferroni)} | ${pct(h.hitRate)} | ${fmtP(h.pGreater)} |`,
      );
    }
  }

  lines.push(
    "",
    "## Ky vong tai chinh (Expected Value)",
    "",
    `- Gia ve Vietlott chuan: \`${TICKET_PRICE_VND.toLocaleString("en-US")} VND\`. Quy tra thuong theo quy dinh ~\`${pct(PAYOUT_RATIO, 0)}\` doanh thu -> gia tri ky vong tra ve ~\`${Math.round(TICKET_PRICE_VND * PAYOUT_RATIO).toLocaleString("en-US")} VND\` -> **EV rong ~ \`-${Math.round(TICKET_PRICE_VND * (1 - PAYOUT_RATIO)).toLocaleString("en-US")} VND / ve\`** bat ke chon so nao.`,
    "",
  );
  return `${lines.join("\n")}\n`;
}

/**
 * Run the full 7-step study across requested games.
 */
export function runFullStudy(options = {}) {
  const gameCodes = (options.games ?? ["535", "645", "655"]).map((g) => g.trim()).filter(Boolean);
  const step = options.step ?? 50;
  const seed = options.seed ?? 1;
  const csvOnly = options.csvOnly ?? false;
  const noCsv = options.noCsv ?? false;

  const csvFiles = [];
  const targets = [];

  for (const code of gameCodes) {
    const gameCfg = getGameConfig(code);
    const draws = loadNormalizedGameDraws(gameCfg);
    if (!noCsv) {
      const exported = exportGameToCsv(gameCfg, draws, options.csvDir ?? "data/csv");
      csvFiles.push({
        code,
        rowCount: exported.rowCount,
        firstDate: draws[0].date,
        lastDate: draws[draws.length - 1].date,
        filePath: exported.filePath,
        relPath: path.relative(process.cwd(), exported.filePath).replace(/\\/g, "/"),
      });
      console.log(
        `[Buoc 1] Da xuat CSV ${code}: ${exported.rowCount} ky -> ${path.relative(process.cwd(), exported.filePath)}`,
      );
    }
    if (csvOnly) continue;

    targets.push(runTargetStudy(draws, gameCfg, buildTargetSpec(gameCfg, "main"), { step, seed }));
    if (gameCfg.hasSpecial) {
      targets.push(
        runTargetStudy(draws, gameCfg, buildTargetSpec(gameCfg, "special"), { step, seed }),
      );
    }
  }

  if (csvOnly) {
    return { csvFiles, targets: [] };
  }

  const allTests = targets.flatMap((t) =>
    t.wfStrategies.map((s) => ({ targetId: t.targetSpec.id, ...s })),
  );
  const globalAdjusted = bonferroniAdjust(allTests, 0.05);
  const bonferroniPassLocal = allTests.filter((t) => t.significantBonf).length;
  const bonferroniPassGlobal = globalAdjusted.filter((t) => t.significantBonf).length;

  for (const res of targets) {
    printTargetSummary(res);
  }

  console.log(`\n================================================================================`);
  console.log(
    `TONG KET DATA SNOOPING (Buoc 7): ${globalAdjusted.length} kiem dinh tong cong | Nguong Bonferroni toan cuc alpha_adj = ${(0.05 / Math.max(1, globalAdjusted.length)).toFixed(5)}`,
  );
  console.log(
    `  - Vuot Bonferroni noi bo moi muc tieu: ${bonferroniPassLocal}/${globalAdjusted.length}`,
  );
  console.log(
    `  - Vuot Bonferroni toan cuc         : ${bonferroniPassGlobal}/${globalAdjusted.length}`,
  );
  console.log(
    `  - Ky vong loi nhuan (EV): Gia ve ${TICKET_PRICE_VND.toLocaleString("en-US")} VND, ty le tra thuong ~${pct(PAYOUT_RATIO, 0)} => EV rong ~ -${Math.round(TICKET_PRICE_VND * (1 - PAYOUT_RATIO)).toLocaleString("en-US")} VND/ve.`,
  );

  const studyResult = {
    generatedAt: new Date().toISOString(),
    step,
    seed,
    csvFiles,
    targets,
    globalTestsCount: globalAdjusted.length,
    globalAlphaAdj: 0.05 / Math.max(1, globalAdjusted.length),
    bonferroniPassLocal,
    bonferroniPassGlobal,
  };

  if (options.reportPath) {
    const outPath = path.resolve(process.cwd(), options.reportPath);
    fs.mkdirSync(path.dirname(outPath), { recursive: true });
    fs.writeFileSync(outPath, buildMarkdownReport(studyResult), "utf8");
    console.log(`\nDa ghi bao cao Markdown: ${outPath}`);
  }

  return studyResult;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const gamesStr = readStringOption("games", "535,645,655");
  const step = readIntOption("step", 50, 1);
  const seed = readIntOption("seed", 1, 1);
  const csvOnly = readBooleanFlag("csv-only");
  const noCsv = readBooleanFlag("no-csv");
  const reportPath = readStringOption("report", "");

  runFullStudy({
    games: gamesStr.split(","),
    step,
    seed,
    csvOnly,
    noCsv,
    reportPath: reportPath || undefined,
  });
}
