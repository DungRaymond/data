import fs from "node:fs";
import path from "node:path";
import readline from "node:readline/promises";
import { execSync } from "node:child_process";
import { logPrediction } from "../predictionLog.js";
import {
  randomMatchDistribution,
  theoreticalRandomStats,
  evaluateFrequencyBaseline,
  evaluateRandomBaseline,
  printBaselineComparison,
} from "./baselines.js";
import { DEFAULT_HYPERPARAMS, HONEST_MODEL_NOTICE } from "./gameConfig.js";
import { createNetwork, cloneNetwork, restoreNetwork, forward, trainNetwork } from "./nn.js";
import { readIntOption, readFloatOption, readStringOption, readBooleanFlag } from "./options.js";
import { createRng, meanAndStd } from "./rng.js";

export { randomMatchDistribution };

export function formatNumber(number) {
  return String(number).padStart(2, "0");
}

export function formatMain(main) {
  return main.map(formatNumber).join(" - ");
}

/**
 * Encode `window` draws immediately preceding index `t` as sparse active indices.
 */
export function encodeWindow(draws, t, window, mainMax, mainCount) {
  const active = new Int32Array(window * mainCount);
  let p = 0;
  for (let w = 0; w < window; w += 1) {
    for (const number of draws[t - window + w].main) active[p++] = w * mainMax + (number - 1);
  }
  return active;
}

/**
 * Build supervised training/evaluation examples from normalized draws.
 */
export function buildExamples(draws, window, mainMax, mainCount) {
  const examples = [];
  for (let t = window; t < draws.length; t += 1) {
    const y = new Float64Array(mainMax);
    for (const number of draws[t].main) y[number - 1] = 1;
    examples.push({
      t,
      active: encodeWindow(draws, t, window, mainMax, mainCount),
      y,
      actual: draws[t].main,
      ...(draws[t].special !== undefined ? { special: draws[t].special } : {}),
    });
  }
  return examples;
}

/**
 * Return top-k scored numbers sorted descending by score.
 */
export function topNumbers(out, k) {
  if (Array.from(out).some((score) => !Number.isFinite(score))) {
    throw new Error("Diem du doan khong huu han; model co the bi hong, hay train lai model.");
  }
  return Array.from(out, (score, index) => ({ number: index + 1, score }))
    .sort((a, b) => b.score - a.score)
    .slice(0, k);
}

/**
 * Pick the highest-scoring unseen combination from top-ranked candidate pool.
 */
export function bestCombination(out, historySet, mainMax, mainCount) {
  const theoreticalMean = (mainCount * (mainMax + 1)) / 2;
  const theoreticalStd = Math.sqrt((mainCount * (mainMax - mainCount) * (mainMax + 1)) / 12);
  const min = Math.min(...out);
  const max = Math.max(...out);
  let best = null;
  for (let poolSize = mainCount; poolSize <= mainCount + 10 && !best; poolSize += 1) {
    const pool = topNumbers(out, Math.min(poolSize, mainMax)).map(({ number, score }) => ({
      number,
      score: max === min ? 0.5 : (score - min) / (max - min),
    }));
    const selected = [];
    function search(start, sum, score) {
      if (selected.length === mainCount) {
        if (historySet.has([...selected].sort((a, b) => a - b).join("-"))) return;
        const z = (sum - theoreticalMean) / theoreticalStd;
        const finalScore = (score / mainCount) * Math.exp(-0.288 * z * z);
        if (!best || finalScore > best.finalScore) best = { numbers: [...selected], finalScore, z };
        return;
      }
      for (let i = start; i <= pool.length - (mainCount - selected.length); i += 1) {
        selected.push(pool[i].number);
        search(i + 1, sum + pool[i].number, score + pool[i].score);
        selected.pop();
      }
    }
    search(0, 0, 0);
  }
  if (!best) throw new Error("Khong tim thay to hop chua xuat hien.");
  return best;
}

/**
 * Evaluate a network over `examples`, using only history strictly prior to `example.t` and `historyLimit`.
 */
export function evaluate(net, examples, draws, gameCfg, historyLimit = draws.length) {
  const { mainMax, mainCount } = gameCfg;
  const matches = new Array(examples.length);
  const counts = new Array(mainCount + 1).fill(0);
  let total = 0;
  let historyEnd = examples[0]?.t ?? 0;
  const historySet = new Set(draws.slice(0, Math.min(historyEnd, historyLimit)).map((d) => d.main.join("-")));
  examples.forEach((example, i) => {
    while (historyEnd < example.t && historyEnd < historyLimit) historySet.add(draws[historyEnd++].main.join("-"));
    const { out } = forward(net, example.active);
    const predicted = bestCombination(out, historySet, mainMax, mainCount).numbers;
    const m = predicted.filter((n) => example.actual.includes(n)).length;
    matches[i] = m;
    counts[m] += 1;
    total += m;
    historyEnd = example.t + 1;
  });
  return { matches, counts, average: examples.length > 0 ? total / examples.length : 0, size: examples.length };
}

/**
 * Print match distribution table compared against theoretical random baseline.
 */
export function printDistribution(title, summary, gameCfg) {
  const { mainMax, mainCount } = gameCfg;
  const baseline = randomMatchDistribution(mainMax, mainCount);
  const baselineAverage = (mainCount * mainCount) / mainMax;
  const atLeast2 = summary.counts.slice(2).reduce((a, b) => a + b, 0) / Math.max(summary.size, 1);
  const baselineAtLeast2 = baseline.slice(2).reduce((a, b) => a + b, 0);

  console.log(`\n${title} (${summary.size} ky)`);
  summary.counts.forEach((count, k) => {
    console.log(
      `  trung ${k}/${mainCount}: ${String(count).padStart(5)} ky (${((count / Math.max(summary.size, 1)) * 100).toFixed(2)}%)` +
        ` | ngau nhien: ${(baseline[k] * 100).toFixed(2)}%`,
    );
  });
  console.log(
    `  Trung binh: ${summary.average.toFixed(3)}/${mainCount} (ngau nhien: ${baselineAverage.toFixed(3)})` +
      ` | Ty le trung >= 2: ${(atLeast2 * 100).toFixed(2)}% (ngau nhien: ${(baselineAtLeast2 * 100).toFixed(2)}%)`,
  );
}

/**
 * Run the 3-stage training and selection pipeline on `draws[0, trainEnd)`.
 */
export function runPipeline(draws, examples, trainEnd, cfg, label, gameCfg, randFn = createRng(1), quiet = false) {
  const { mainMax, mainCount } = gameCfg;
  const trainExamples = examples.filter((e) => e.t < trainEnd);
  const startIndex = Math.max(cfg.start - 1, cfg.window);

  const net1 = createNetwork(cfg.window * mainMax, cfg.hidden, mainMax, mainMax, 0.1, randFn);
  trainNetwork(net1, trainExamples, cfg.epochs, cfg.lr, `${label} | GD1: train toan bo`, randFn, quiet);

  const predictExamples = trainExamples.filter((e) => e.t >= startIndex);
  const stage1 = predictExamples.length
    ? evaluate(net1, predictExamples, draws, gameCfg, trainEnd)
    : { matches: [], counts: new Array(mainCount + 1).fill(0), average: 0, size: 0 };

  if (cfg.noStage3) {
    return {
      net1,
      net2: cloneNetwork(net1),
      predictExamples,
      stage1,
      stage3: null,
      selected: [],
      trainExamples,
      startIndex,
    };
  }

  const selected = predictExamples.filter((_, i) => stage1.matches[i] >= cfg.minMatch);

  let net2;
  if (selected.length === 0) {
    if (!quiet) console.log(`\n[${label}] Khong co ky nao trung >= ${cfg.minMatch} so -> bo qua giai doan train lai.`);
    net2 = cloneNetwork(net1);
  } else {
    net2 = cfg.fresh
      ? createNetwork(cfg.window * mainMax, cfg.hidden, mainMax, mainMax, 0.1, randFn)
      : cloneNetwork(net1);
    trainNetwork(
      net2,
      selected,
      cfg.epochs2,
      cfg.lr,
      `${label} | GD3: train lai tren ${selected.length} ky trung >= ${cfg.minMatch}${cfg.fresh ? " (khoi tao moi)" : " (tiep tuc tu mang GD1)"}`,
      randFn,
      quiet,
    );
  }
  const stage3 = predictExamples.length
    ? evaluate(net2, predictExamples, draws, gameCfg, trainEnd)
    : { matches: [], counts: new Array(mainCount + 1).fill(0), average: 0, size: 0 };

  return { net1, net2, predictExamples, stage1, stage3, selected, trainExamples, startIndex };
}

function normalizeDraw(rawDraw, index, gameCfg) {
  const { mainMin, mainMax, mainCount, hasSpecial, specialMin, specialMax } = gameCfg;
  if (!Array.isArray(rawDraw?.jackpot) || rawDraw.jackpot.length !== mainCount) {
    throw new Error(`Ky tai index ${index} khong co dung ${mainCount} so jackpot.`);
  }
  const main = rawDraw.jackpot.map(Number).sort((a, b) => a - b);
  const uniqueMain = new Set(main);
  if (
    uniqueMain.size !== mainCount ||
    main.some((number) => !Number.isInteger(number) || number < mainMin || number > mainMax)
  ) {
    throw new Error(`Ky tai index ${index} co day so chinh khong hop le.`);
  }
  const draw = { term: String(rawDraw.term ?? ""), date: String(rawDraw.date ?? ""), main };
  if (hasSpecial) {
    const special = Number(rawDraw.special ?? rawDraw.magicnum);
    if (!Number.isInteger(special) || special < specialMin || special > specialMax) {
      throw new Error(`Ky tai index ${index} co so dac biet khong hop le.`);
    }
    draw.special = special;
  }
  return draw;
}

export function summaryAtLeast2(summary) {
  return summary.counts.slice(2).reduce((a, b) => a + b, 0) / Math.max(summary.size, 1);
}

/**
 * Compute z-score of observed mean matches vs hypergeometric random expectation.
 */
export function hypergeometricZScore(average, size, mainMax, mainCount) {
  if (size <= 0) return 0;
  const mean = (mainCount * mainCount) / mainMax;
  const variance = mean * (1 - mainCount / mainMax) * ((mainMax - mainCount) / (mainMax - 1));
  const se = Math.sqrt(variance / size);
  return se > 0 ? (average - mean) / se : 0;
}

function getShortCommit() {
  try {
    return execSync("git rev-parse --short HEAD", { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }).trim() || "unknown";
  } catch {
    return "unknown";
  }
}

function appendLockedTestLog(gameCfg, cfg, termRange, size, gd1Stats, gd3Stats) {
  const logPath = path.resolve(process.cwd(), "docs/locked_test_runs.md");
  fs.mkdirSync(path.dirname(logPath), { recursive: true });
  if (!fs.existsSync(logPath)) {
    fs.writeFileSync(
      logPath,
      "# Locked Test Runs\n\n| Ngay | Game | Commit | Seed | Ky test | Ket qua |\n|---|---|---|---|---|---|\n",
    );
  }
  const z1 = hypergeometricZScore(gd1Stats.avg, size, gameCfg.mainMax, gameCfg.mainCount);
  let result = `GD1: ${gd1Stats.avg.toFixed(3)}/${gameCfg.mainCount} (${gd1Stats.at2.toFixed(2)}%, z=${z1.toFixed(2)})`;
  if (gd3Stats) {
    const z3 = hypergeometricZScore(gd3Stats.avg, size, gameCfg.mainMax, gameCfg.mainCount);
    result += `; GD3: ${gd3Stats.avg.toFixed(3)}/${gameCfg.mainCount} (${gd3Stats.at2.toFixed(2)}%, z=${z3.toFixed(2)})`;
  }
  const seedLabel = cfg.runs > 1 ? `${cfg.seed} (runs=${cfg.runs})` : String(cfg.seed);
  const row = `| ${new Date().toISOString()} | ${gameCfg.code} | ${getShortCommit()} | ${seedLabel} | ${termRange} (${size}) | ${result} |\n`;
  fs.appendFileSync(logPath, row);
  console.log(`Da ghi ket qua test khoa vao: ${logPath}`);
}

async function confirmFinalTest(yesFlag) {
  console.log("\nCANH BAO: --final-test chi dung khi chot quyet dinh! Khong chinh model theo ket qua roi chay lai.");
  if (yesFlag) return true;
  if (!process.stdin.isTTY) {
    console.log("Khong co TTY; huy --final-test (truyen --yes de xac nhan chay khong tuong tac).");
    return false;
  }
  const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
  try {
    const answer = (await rl.question("Ban co chac chan muon chay --final-test tren tap test khoa? (y/N): ")).trim().toLowerCase();
    if (answer !== "y" && answer !== "yes") {
      console.log("Da huy --final-test.");
      return false;
    }
    return true;
  } finally {
    rl.close();
  }
}

/**
 * Execute the CLI retrain/predict flow for a given game config and optional special-number hooks.
 */
export async function runRetrainCli(gameCfg, specialHooks = null) {
  const cfg = {
    window: readIntOption("window", DEFAULT_HYPERPARAMS.window, 1),
    hidden: readIntOption("hidden", DEFAULT_HYPERPARAMS.hidden, 1),
    epochs: readIntOption("epochs", DEFAULT_HYPERPARAMS.epochs, 1),
    epochs2: readIntOption("epochs2", DEFAULT_HYPERPARAMS.epochs2, 1),
    lr: readFloatOption("lr", DEFAULT_HYPERPARAMS.lr),
    start: readIntOption("start", DEFAULT_HYPERPARAMS.start, 1),
    minMatch: readIntOption("minmatch", DEFAULT_HYPERPARAMS.minMatch, 1),
    holdout: readIntOption("holdout", gameCfg.defaultHoldout, 0),
    seed: readIntOption("seed", DEFAULT_HYPERPARAMS.seed, 0),
    runs: readIntOption("runs", DEFAULT_HYPERPARAMS.runs, 1),
    fresh: readBooleanFlag("fresh"),
    noStage3: readBooleanFlag("no-stage3"),
    finalTest: readBooleanFlag("final-test"),
    yes: readBooleanFlag("yes"),
    noLog: readBooleanFlag("no-log"),
    quietNotice: readBooleanFlag("quiet-notice"),
  };
  const dataArgument = readStringOption("data", gameCfg.defaultData);
  const dataFile = path.resolve(process.cwd(), dataArgument);

  const rawDraws = JSON.parse(fs.readFileSync(dataFile, "utf8"));
  if (!Array.isArray(rawDraws) || rawDraws.length === 0) throw new Error("File du lieu phai la mot mang khong rong.");
  const draws = rawDraws.map((raw, index) => normalizeDraw(raw, index, gameCfg));
  const sumFile = path.resolve(process.cwd(), `json/sumList.${gameCfg.mainMax}.json`);
  if (fs.existsSync(sumFile)) {
    const sums = new Map(JSON.parse(fs.readFileSync(sumFile, "utf8")).map((item) => [String(item.term), Number(item.sum)]));
    for (const draw of draws) {
      const listedSum = sums.get(draw.term);
      if (listedSum !== undefined && listedSum !== draw.main.reduce((a, b) => a + b, 0)) {
        throw new Error(`Tong sumList khong khop ket qua jackpot tai ky ${draw.term}.`);
      }
    }
  }

  const modelFile = path.resolve(process.cwd(), readStringOption("model", gameCfg.defaultModel));
  const predictOnly = readBooleanFlag("predict");

  const startIndex = Math.max(cfg.start - 1, cfg.window);
  if (predictOnly && draws.length < cfg.window) {
    throw new Error(`Khong du du lieu: can it nhat ${cfg.window} ky (hien co ${draws.length}).`);
  }
  if (!predictOnly && gameCfg.minDrawsTrain > 0 && draws.length < gameCfg.minDrawsTrain) {
    throw new Error(`Khong du du lieu de train: can it nhat ${gameCfg.minDrawsTrain} ky (hien co ${draws.length}).`);
  }
  if (!predictOnly && draws.length < startIndex + 20) {
    if (gameCfg.hasSpecial) {
      throw new Error(`Khong du vi du train: voi --window=${cfg.window} va --start=${cfg.start}, can it nhat ${startIndex + 20} ky.`);
    }
    throw new Error(`Khong du du lieu: can it nhat ${startIndex + 20} ky (hien co ${draws.length}).`);
  }

  if (predictOnly) {
    const saved = JSON.parse(fs.readFileSync(modelFile, "utf8"));
    if (
      !gameCfg.acceptedGameNames.includes(saved.game) ||
      saved.mainMax !== gameCfg.mainMax ||
      saved.mainCount !== gameCfg.mainCount ||
      saved.window !== cfg.window ||
      saved.hidden !== cfg.hidden
    ) {
      throw new Error(`Model ${modelFile} khong tuong thich; window/hidden/game phai khop luc train.`);
    }
    const windowVec = encodeWindow(draws, draws.length, cfg.window, gameCfg.mainMax, gameCfg.mainCount);
    const net = restoreNetwork(saved.net, cfg.window * gameCfg.mainMax, cfg.hidden, gameCfg.mainMax);
    const prediction = bestCombination(
      forward(net, windowVec).out,
      new Set(draws.map((d) => d.main.join("-"))),
      gameCfg.mainMax,
      gameCfg.mainCount,
    );
    const numbers = prediction.numbers.sort((a, b) => a - b);
    const special = specialHooks ? specialHooks.predict(saved.specialNet, cfg.hidden, windowVec) : null;
    if (!cfg.noLog) {
      logPrediction({
        version: 2,
        game: gameCfg.logGame,
        sourceTerm: draws.at(-1).term,
        numbers,
        special: special ? special.number : null,
        model: path.relative(process.cwd(), modelFile),
        mode: "predict",
        commit: getShortCommit(),
      });
    }
    if (special) {
      console.log(`${gameCfg.gameName}\\nDu lieu moi nhat: ky ${draws.at(-1).term}\\nDu doan: ${formatMain(numbers)} | DB ${formatNumber(special.number)}`);
    } else {
      console.log(`${gameCfg.gameName}\nDu lieu moi nhat: ky ${draws.at(-1).term}\nDu doan: ${formatMain(numbers)}`);
    }
    console.log(`Diem to hop: z=${prediction.z.toFixed(3)}, diem=${prediction.finalScore.toFixed(6)}`);
    if (!cfg.quietNotice) console.log(HONEST_MODEL_NOTICE);
    return;
  }

  console.log(`PHAN TICH & DU DOAN ${gameCfg.gameName}`);
  console.log(`Nguon: ${dataArgument}`);
  console.log(`Du lieu: ${draws.length} ky, den ky ${draws.at(-1).term} ngay ${draws.at(-1).date}`);
  console.log(`Seed: ${cfg.seed}${cfg.runs > 1 ? ` (runs=${cfg.runs}: ${cfg.seed}..${cfg.seed + cfg.runs - 1})` : ""}`);
  console.log(
    `Kien truc: input ${cfg.window}x${gameCfg.mainMax}=${cfg.window * gameCfg.mainMax} -> hidden ${cfg.hidden} (sigmoid) -> output ${gameCfg.mainMax} (tuyen tinh); du doan ky ke tiep, lay top ${gameCfg.mainCount} so.`,
  );
  console.log(
    cfg.noStage3
      ? `Quy trinh: GD1 train ${cfg.epochs} epoch tren TOAN BO ${draws.length - cfg.window} vi du -> GD2 du doan tu ky thu ${startIndex + 1} (bo qua GD3 do --no-stage3).`
      : `Quy trinh: GD1 train ${cfg.epochs} epoch tren TOAN BO ${draws.length - cfg.window} vi du -> GD2 du doan tu ky thu ${startIndex + 1}` +
          ` -> GD3 chon ky trung >= ${cfg.minMatch} so, train lai ${cfg.epochs2} epoch.`,
  );

  if (gameCfg.hasSpecial && cfg.window > cfg.start - 1) {
    console.log(
      `LUU Y: window=${cfg.window} lon hon --start=${cfg.start}, nen moi ky chi du doan duoc khi da co du ${cfg.window} ky phia truoc:` +
        ` ky dau tien du doan duoc la ky thu ${startIndex + 1}, tong cong chi co ${draws.length - cfg.window} vi du huan luyen.`,
    );
  }

  const examples = buildExamples(draws, cfg.window, gameCfg.mainMax, gameCfg.mainCount);
  let holdoutReport = null;

  const lockedIndex = gameCfg.lockedTestFrom ? draws.findIndex((d) => d.term === gameCfg.lockedTestFrom) : -1;
  if (cfg.finalTest && lockedIndex === -1) {
    throw new Error(`Khong tim thay ky lockedTestFrom=${gameCfg.lockedTestFrom} trong du lieu.`);
  }
  if (cfg.finalTest) {
    const ok = await confirmFinalTest(cfg.yes);
    if (!ok) return;
  }

  // ===== KIEM TRA NGOAI MAU (KET LUAN CHINH) =====
  if (cfg.finalTest || cfg.holdout > 0) {
    const holdoutEnd = cfg.finalTest
      ? gameCfg.lockedTestCount
        ? Math.min(draws.length, lockedIndex + gameCfg.lockedTestCount)
        : draws.length
      : lockedIndex !== -1
        ? lockedIndex
        : draws.length;
    const trainEnd = cfg.finalTest ? lockedIndex : holdoutEnd - cfg.holdout;
    if (trainEnd < startIndex + 20) {
      if (cfg.finalTest) {
        throw new Error(`Khong du du lieu truoc test khoa (trainEnd=${trainEnd} < ${startIndex + 20}).`);
      }
      console.log(`\n--holdout=${cfg.holdout} qua lon so voi du lieu, bo qua kiem tra ngoai mau.`);
    } else {
      if (cfg.finalTest) {
        console.log(
          `\n================ KIEM TRA TEST KHOA (--final-test): ky ${draws[trainEnd].term}..${draws[holdoutEnd - 1].term} (${holdoutEnd - trainEnd} ky) ================`,
        );
      } else {
        console.log(
          `\n================ KIEM TRA NGOAI MAU (KET LUAN CHINH): giu lai ${cfg.holdout} ky ${lockedIndex !== -1 ? "truoc test khoa " : "cuoi "}(ky ${draws[trainEnd].term}..${draws[holdoutEnd - 1].term}) ================`,
        );
      }
      console.log("Lap lai TOAN BO quy trinh 3 giai doan chi voi du lieu truoc doan giu lai, roi kiem tra tren doan do.");
      const holdoutCfg = { ...cfg, window: Math.min(cfg.window, trainEnd - 20) };
      const testExamples = examples.filter((e) => e.t >= trainEnd && e.t < holdoutEnd);
      const check = runPipeline(draws, examples, trainEnd, holdoutCfg, "ngoai mau", gameCfg, createRng(cfg.seed));
      const outGd1 = evaluate(check.net1, testExamples, draws, gameCfg, trainEnd);
      const outGd3 = cfg.noStage3 ? null : evaluate(check.net2, testExamples, draws, gameCfg, trainEnd);

      printDistribution("NGOAI MAU - mang GD1 (chua train lai)", outGd1, gameCfg);
      if (outGd3) {
        printDistribution(
          "NGOAI MAU - mang GD3 (da train lai tren cac ky trung >= " + cfg.minMatch + ")",
          outGd3,
          gameCfg,
        );
      }

      holdoutReport = { size: testExamples.length, gd1Avg: outGd1.average, gd3Avg: outGd3 ? outGd3.average : null };
      let finalGd1Stats = { avg: outGd1.average, at2: summaryAtLeast2(outGd1) * 100 };
      let finalGd3Stats = outGd3 ? { avg: outGd3.average, at2: summaryAtLeast2(outGd3) * 100 } : null;

      const theo = theoreticalRandomStats(gameCfg);
      const freqSummary = evaluateFrequencyBaseline(draws, testExamples, gameCfg);
      const simRandomSummary = evaluateRandomBaseline(testExamples, gameCfg, createRng(cfg.seed));

      let gd1Row = {
        label: "NN-GD1",
        avgText: `${outGd1.average.toFixed(3)}/${gameCfg.mainCount}`,
        atLeast2Text: `${(summaryAtLeast2(outGd1) * 100).toFixed(2)}%`,
      };
      let gd3Row = outGd3
        ? {
            label: "NN-GD3",
            avgText: `${outGd3.average.toFixed(3)}/${gameCfg.mainCount}`,
            atLeast2Text: `${(summaryAtLeast2(outGd3) * 100).toFixed(2)}%`,
          }
        : null;

      if (cfg.runs > 1) {
        const gd1Runs = [outGd1];
        const gd3Runs = outGd3 ? [outGd3] : [];
        for (let r = 1; r < cfg.runs; r += 1) {
          const runSeed = cfg.seed + r;
          const runCheck = runPipeline(draws, examples, trainEnd, holdoutCfg, "ngoai mau", gameCfg, createRng(runSeed), true);
          gd1Runs.push(evaluate(runCheck.net1, testExamples, draws, gameCfg, trainEnd));
          if (!cfg.noStage3) gd3Runs.push(evaluate(runCheck.net2, testExamples, draws, gameCfg, trainEnd));
        }
        console.log(`\nTONG HOP NGOAI MAU QUA ${cfg.runs} RUNS (seed ${cfg.seed}..${cfg.seed + cfg.runs - 1}):`);
        for (let r = 0; r < cfg.runs; r += 1) {
          const gd3Text = cfg.noStage3
            ? ""
            : ` | GD3 avg=${gd3Runs[r].average.toFixed(3)}, >=2=${(summaryAtLeast2(gd3Runs[r]) * 100).toFixed(2)}%`;
          console.log(
            `  seed=${cfg.seed + r}: GD1 avg=${gd1Runs[r].average.toFixed(3)}, >=2=${(summaryAtLeast2(gd1Runs[r]) * 100).toFixed(2)}%${gd3Text}`,
          );
        }
        const gd1Avg = meanAndStd(gd1Runs.map((s) => s.average));
        const gd1At2 = meanAndStd(gd1Runs.map((s) => summaryAtLeast2(s) * 100));
        console.log(
          `  NN-GD1: TB trung ${gd1Avg.mean.toFixed(3)} +/- ${gd1Avg.std.toFixed(3)}/${gameCfg.mainCount}` +
            ` | >=2: ${gd1At2.mean.toFixed(2)}% +/- ${gd1At2.std.toFixed(2)}%`,
        );
        gd1Row = {
          label: "NN-GD1",
          avgText: `${gd1Avg.mean.toFixed(3)} +/- ${gd1Avg.std.toFixed(3)}`,
          atLeast2Text: `${gd1At2.mean.toFixed(2)}% +/- ${gd1At2.std.toFixed(2)}%`,
        };
        finalGd1Stats = { avg: gd1Avg.mean, at2: gd1At2.mean };
        let gd3Mean = null;
        if (!cfg.noStage3) {
          const gd3Avg = meanAndStd(gd3Runs.map((s) => s.average));
          const gd3At2 = meanAndStd(gd3Runs.map((s) => summaryAtLeast2(s) * 100));
          console.log(
            `  NN-GD3: TB trung ${gd3Avg.mean.toFixed(3)} +/- ${gd3Avg.std.toFixed(3)}/${gameCfg.mainCount}` +
              ` | >=2: ${gd3At2.mean.toFixed(2)}% +/- ${gd3At2.std.toFixed(2)}%`,
          );
          gd3Mean = gd3Avg.mean;
          gd3Row = {
            label: "NN-GD3",
            avgText: `${gd3Avg.mean.toFixed(3)} +/- ${gd3Avg.std.toFixed(3)}`,
            atLeast2Text: `${gd3At2.mean.toFixed(2)}% +/- ${gd3At2.std.toFixed(2)}%`,
          };
          finalGd3Stats = { avg: gd3Avg.mean, at2: gd3At2.mean };
        }
        holdoutReport = { size: testExamples.length, gd1Avg: gd1Avg.mean, gd3Avg: gd3Mean };
      }

      const comparisonRows = [
        {
          label: "Ngau nhien",
          avgText: `${theo.average.toFixed(3)}/${gameCfg.mainCount}`,
          atLeast2Text: `${(theo.atLeast2 * 100).toFixed(2)}%`,
        },
        {
          label: "Tan suat",
          avgText: `${freqSummary.average.toFixed(3)}/${gameCfg.mainCount}`,
          atLeast2Text: `${(summaryAtLeast2(freqSummary) * 100).toFixed(2)}%`,
        },
        gd1Row,
      ];
      if (gd3Row) comparisonRows.push(gd3Row);
      printBaselineComparison(comparisonRows, simRandomSummary, cfg.seed, gameCfg);

      if (cfg.finalTest) {
        appendLockedTestLog(
          gameCfg,
          cfg,
          `${draws[trainEnd].term}..${draws[holdoutEnd - 1].term}`,
          testExamples.length,
          finalGd1Stats,
          finalGd3Stats,
        );
      }
    }
  } else if (cfg.runs > 1) {
    console.log(`\n--holdout=0 nen khong co tong hop ngoai mau qua ${cfg.runs} runs.`);
  }

  // ===== CHAY CHINH: dung toan bo du lieu =====
  const specialNet = specialHooks ? specialHooks.train(draws, cfg, createRng(cfg.seed)) : undefined;
  console.log("\n================ CHAY CHINH (toan bo du lieu - luu model & du doan) ================");
  const main1 = runPipeline(draws, examples, draws.length, cfg, "chinh", gameCfg, createRng(cfg.seed));
  fs.mkdirSync(path.dirname(modelFile), { recursive: true });
  const payload = {
    game: gameCfg.gameName,
    mainMax: gameCfg.mainMax,
    mainCount: gameCfg.mainCount,
    window: cfg.window,
    hidden: cfg.hidden,
    net: main1.net2,
  };
  if (specialNet !== undefined) payload.specialNet = specialNet;
  fs.writeFileSync(modelFile, JSON.stringify(payload));
  console.log(`Model da luu: ${modelFile}`);

  printDistribution(
    `GD2 - Du doan tu ky ${main1.startIndex + 1} (mang GD1, chi tham khao (trong mau, bi thoi phong))`,
    main1.stage1,
    gameCfg,
  );
  if (!cfg.noStage3) {
    console.log(`  => Co ${main1.selected.length} ky trung >= ${cfg.minMatch} so duoc chon de train lai.`);
    printDistribution(
      "Sau GD3 - cung tap ky tren, mang da train lai (chi tham khao (trong mau, bi thoi phong))",
      main1.stage3,
      gameCfg,
    );
  }

  const nextWindow = encodeWindow(draws, draws.length, cfg.window, gameCfg.mainMax, gameCfg.mainCount);
  const historySet = new Set(draws.map((d) => d.main.join("-")));
  const next1 = bestCombination(forward(main1.net1, nextWindow).out, historySet, gameCfg.mainMax, gameCfg.mainCount);
  const next3 = cfg.noStage3
    ? next1
    : bestCombination(forward(main1.net2, nextWindow).out, historySet, gameCfg.mainMax, gameCfg.mainCount);
  const nextSpecial = specialHooks ? specialHooks.predictNext(specialNet, nextWindow) : null;
  const sortedNumbers = (list) => [...list.numbers].sort((a, b) => a - b);
  const numbers = sortedNumbers(next3);
  if (!cfg.noLog) {
    const holdoutMetric = holdoutReport
      ? {
          holdout: holdoutReport.size,
          gd1Avg: Number(holdoutReport.gd1Avg.toFixed(4)),
          ...(holdoutReport.gd3Avg !== null ? { gd3Avg: Number(holdoutReport.gd3Avg.toFixed(4)) } : {}),
        }
      : null;
    logPrediction({
      version: 2,
      game: gameCfg.logGame,
      sourceTerm: draws.at(-1).term,
      numbers,
      special: nextSpecial ? nextSpecial.number : null,
      model: path.relative(process.cwd(), modelFile),
      mode: "retrain",
      seed: cfg.seed,
      holdoutMetric,
      commit: getShortCommit(),
    });
  }

  console.log(`\n>>> DU DOAN KY TIEP THEO (sau ky ${draws.at(-1).term}):`);
  console.log(`  Mang GD1 (truoc khi train lai): ${formatMain(sortedNumbers(next1))}`);
  if (!cfg.noStage3) {
    console.log(`  Mang GD3 (sau khi train lai)  : ${formatMain(sortedNumbers(next3))}`);
    console.log(`Diem to hop GD3: z=${next3.z.toFixed(3)}, diem=${next3.finalScore.toFixed(6)}`);
  } else {
    console.log(`Diem to hop GD1: z=${next1.z.toFixed(3)}, diem=${next1.finalScore.toFixed(6)}`);
  }
  if (nextSpecial) {
    console.log(`  So dac biet: ${formatNumber(nextSpecial.number)} (${(nextSpecial.score * 100).toFixed(2)}%)`);
  }

  if (holdoutReport) {
    const formatZ = (z) =>
      Math.abs(z) < 2 ? "khong khac ngau nhien" : z > 0 ? "cao hon ngau nhien (|z| >= 2)" : "thap hon ngau nhien (|z| >= 2)";
    const z1 = hypergeometricZScore(holdoutReport.gd1Avg, holdoutReport.size, gameCfg.mainMax, gameCfg.mainCount);
    if (holdoutReport.gd3Avg !== null) {
      const z3 = hypergeometricZScore(holdoutReport.gd3Avg, holdoutReport.size, gameCfg.mainMax, gameCfg.mainCount);
      console.log(
        `\nKiem dinh ngoai mau so voi ngau nhien (${holdoutReport.size} ky): ` +
          `GD1 z=${z1.toFixed(2)} (${formatZ(z1)}), GD3 z=${z3.toFixed(2)} (${formatZ(z3)}).`,
      );
      if (Math.abs(z1) < 2 || Math.abs(z3) < 2) {
        console.log("CANH BAO: Ket qua ngoai mau khong khac ngau nhien dang ke (|z| < 2).");
      }
    } else {
      console.log(
        `\nKiem dinh ngoai mau so voi ngau nhien (${holdoutReport.size} ky): GD1 z=${z1.toFixed(2)} (${formatZ(z1)}).`,
      );
      if (Math.abs(z1) < 2) {
        console.log("CANH BAO: Ket qua ngoai mau khong khac ngau nhien dang ke (|z| < 2).");
      }
    }
  }
  if (gameCfg.printFooterOdds) {
    console.log(
      `- Xo so la cac su kien doc lap; xac suat Jackpot ly thuyet van la 1/${gameCfg.theoreticalOdds.toLocaleString("vi-VN")} moi ky.`,
    );
  }
  if (!cfg.quietNotice) console.log(HONEST_MODEL_NOTICE);
}
