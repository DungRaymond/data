import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { getGameConfig, DEFAULT_HYPERPARAMS } from "./lib/gameConfig.js";
import { theoreticalRandomStats, evaluateFrequencyBaseline, evaluateRandomBaseline } from "./lib/baselines.js";
import { buildExamples, evaluate, runPipeline, hypergeometricZScore } from "./lib/evaluate.js";
import { readIntOption, readStringOption } from "./lib/options.js";
import { createRng, meanAndStd } from "./lib/rng.js";

function normalizeDraws(rawDraws, gameCfg) {
  const { mainMin, mainMax, mainCount } = gameCfg;
  return rawDraws.map((raw, idx) => {
    if (!Array.isArray(raw?.jackpot) || raw.jackpot.length !== mainCount) {
      throw new Error(`Ky tai index ${idx} khong co dung ${mainCount} so jackpot.`);
    }
    const main = raw.jackpot.map(Number).sort((a, b) => a - b);
    const uniqueMain = new Set(main);
    if (uniqueMain.size !== mainCount || main.some((n) => !Number.isInteger(n) || n < mainMin || n > mainMax)) {
      throw new Error(`Ky tai index ${idx} co day so chinh khong hop le.`);
    }
    return { term: String(raw.term ?? ""), date: String(raw.date ?? ""), main };
  });
}

function summarizeMatches(matches, gameCfg) {
  const size = matches.length;
  const avg = size > 0 ? matches.reduce((s, m) => s + m, 0) / size : 0;
  const at2 = size > 0 ? (matches.filter((m) => m >= 2).length / size) * 100 : 0;
  const z = hypergeometricZScore(avg, size, gameCfg.mainMax, gameCfg.mainCount);
  return { size, avg, at2, z };
}

function aggregateRuns(perRunMatches, gameCfg, startSlice, endSlice) {
  const slices = perRunMatches.map((matches) => summarizeMatches(matches.slice(startSlice, endSlice), gameCfg));
  const size = slices[0]?.size ?? 0;
  const avgStats = meanAndStd(slices.map((s) => s.avg));
  const at2Stats = meanAndStd(slices.map((s) => s.at2));
  const z = hypergeometricZScore(avgStats.mean, size, gameCfg.mainMax, gameCfg.mainCount);
  return { size, avgMean: avgStats.mean, avgStd: avgStats.std, at2Mean: at2Stats.mean, at2Std: at2Stats.std, z };
}

/**
 * Run walk-forward evaluation on the development region (before `lockedTestFrom`) for one game.
 */
export function runWalkForwardForGame(gameCfg, options = {}) {
  const runs = options.runs ?? 10;
  const baseSeed = options.seed ?? 1;
  const step = options.step ?? 50;
  const dataPath = path.resolve(process.cwd(), options.data ?? gameCfg.defaultData);
  const rawDraws = JSON.parse(fs.readFileSync(dataPath, "utf8"));
  const draws = normalizeDraws(rawDraws, gameCfg);

  const lockedIndex = gameCfg.lockedTestFrom ? draws.findIndex((d) => d.term === gameCfg.lockedTestFrom) : -1;
  const devEnd = lockedIndex !== -1 ? lockedIndex : draws.length;
  const wfStart = Math.min(options.start ?? gameCfg.walkForwardStart ?? 500, devEnd - 1);

  const cfg = {
    window: options.window ?? DEFAULT_HYPERPARAMS.window,
    hidden: options.hidden ?? DEFAULT_HYPERPARAMS.hidden,
    epochs: options.epochs ?? DEFAULT_HYPERPARAMS.epochs,
    epochs2: options.epochs2 ?? DEFAULT_HYPERPARAMS.epochs2,
    lr: options.lr ?? DEFAULT_HYPERPARAMS.lr,
    start: DEFAULT_HYPERPARAMS.start,
    minMatch: DEFAULT_HYPERPARAMS.minMatch,
    fresh: false,
    noStage3: false,
  };

  const examples = buildExamples(draws, cfg.window, gameCfg.mainMax, gameCfg.mainCount);
  const testExamplesAll = examples.filter((e) => e.t >= wfStart && e.t < devEnd);
  const totalTested = testExamplesAll.length;
  const mid = Math.floor(totalTested / 2);

  const freqAll = evaluateFrequencyBaseline(draws, testExamplesAll, gameCfg).matches;
  const randomTheo = theoreticalRandomStats(gameCfg);

  const simRandomRuns = [];
  const gd1Runs = Array.from({ length: runs }, () => []);
  const gd3Runs = Array.from({ length: runs }, () => []);

  for (let r = 0; r < runs; r += 1) {
    const runSeed = baseSeed + r;
    simRandomRuns.push(evaluateRandomBaseline(testExamplesAll, gameCfg, createRng(runSeed)).matches);
  }

  const blocks = [];
  for (let trainEnd = wfStart; trainEnd < devEnd; trainEnd += step) {
    const blockEnd = Math.min(trainEnd + step, devEnd);
    const blockExamples = examples.filter((e) => e.t >= trainEnd && e.t < blockEnd);
    if (blockExamples.length === 0) continue;
    blocks.push({ trainEnd, blockEnd, blockExamples });
  }

  for (let b = 0; b < blocks.length; b += 1) {
    const { trainEnd, blockExamples } = blocks[b];
    for (let r = 0; r < runs; r += 1) {
      const blockSeed = (baseSeed + r) * 10007 + b;
      const res = runPipeline(draws, examples, trainEnd, cfg, `wf-${gameCfg.code}`, gameCfg, createRng(blockSeed), true);
      const eval1 = evaluate(res.net1, blockExamples, draws, gameCfg, trainEnd);
      const eval3 = evaluate(res.net2, blockExamples, draws, gameCfg, trainEnd);
      gd1Runs[r].push(...eval1.matches);
      gd3Runs[r].push(...eval3.matches);
    }
  }

  const slices = [
    { key: "all", label: `Toan bo (${totalTested} ky)`, start: 0, end: totalTested },
    { key: "half1", label: `Nua dau (${mid} ky)`, start: 0, end: mid },
    { key: "half2", label: `Nua sau (${totalTested - mid} ky)`, start: mid, end: totalTested },
  ];

  const results = {};
  for (const sl of slices) {
    const size = sl.end - sl.start;
    const freqSlice = summarizeMatches(freqAll.slice(sl.start, sl.end), gameCfg);
    const simSlice = aggregateRuns(simRandomRuns, gameCfg, sl.start, sl.end);
    const gd1Slice = aggregateRuns(gd1Runs, gameCfg, sl.start, sl.end);
    const gd3Slice = aggregateRuns(gd3Runs, gameCfg, sl.start, sl.end);
    results[sl.key] = {
      label: sl.label,
      size,
      randomTheo: {
        size,
        avgMean: randomTheo.average,
        avgStd: 0,
        at2Mean: randomTheo.atLeast2 * 100,
        at2Std: 0,
        z: 0,
      },
      randomSim: simSlice,
      frequency: {
        size,
        avgMean: freqSlice.avg,
        avgStd: 0,
        at2Mean: freqSlice.at2,
        at2Std: 0,
        z: freqSlice.z,
      },
      gd1: gd1Slice,
      gd3: gd3Slice,
    };
  }

  const full = results.all;
  const half1 = results.half1;
  const half2 = results.half2;
  const passesGate = (modelKey) =>
    full[modelKey].z > 2 &&
    full[modelKey].avgMean >= full.frequency.avgMean &&
    half1[modelKey].avgMean > half1.randomTheo.avgMean &&
    half2[modelKey].avgMean > half2.randomTheo.avgMean;

  return {
    code: gameCfg.code,
    gameName: gameCfg.gameName,
    mainCount: gameCfg.mainCount,
    devRange: `${draws[wfStart].term}..${draws[devEnd - 1].term}`,
    lockedTestFrom: gameCfg.lockedTestFrom ?? null,
    runs,
    baseSeed,
    step,
    blocks: blocks.length,
    totalTested,
    results,
    gd1PassesGate: passesGate("gd1"),
    gd3PassesGate: passesGate("gd3"),
  };
}

function formatStatCell(stat, mainCount, showStd = true) {
  const avg = showStd ? `${stat.avgMean.toFixed(3)} ± ${stat.avgStd.toFixed(3)}/${mainCount}` : `${stat.avgMean.toFixed(3)}/${mainCount}`;
  const at2 = showStd ? `${stat.at2Mean.toFixed(2)}% ± ${stat.at2Std.toFixed(2)}%` : `${stat.at2Mean.toFixed(2)}%`;
  return { avg, at2, z: stat.z.toFixed(2) };
}

function buildMarkdownReport(gameReports) {
  const lines = [
    "# Kết quả P2.1: Đánh giá walk-forward trên vùng phát triển",
    "",
    `- **Ngày chạy:** ${new Date().toISOString()}`,
    `- **Cấu hình:** Walk-forward mỗi \`K = ${gameReports[0].step}\` kỳ trên vùng phát triển (trước \`lockedTestFrom\`), \`runs = ${gameReports[0].runs}\` (seed \`${gameReports[0].baseSeed}..${gameReports[0].baseSeed + gameReports[0].runs - 1}\`).`,
    `- **Ngưỡng cổng P2.1:** \`z > 2\` trên toàn bộ walk-forward, không thua baseline Tần suất, và cao hơn ngẫu nhiên ở cả nửa đầu lẫn nửa sau.`,
    "",
  ];

  for (const g of gameReports) {
    lines.push(`## Game ${g.code} (${g.devRange}, ${g.totalTested} kỳ ngoài mẫu, ${g.blocks} bước)`);
    lines.push("");
    for (const sliceKey of ["all", "half1", "half2"]) {
      const s = g.results[sliceKey];
      lines.push(`### ${s.label}`);
      lines.push("");
      lines.push("| Phương pháp | TB trúng | Tỷ lệ ≥ 2 số | z-score |");
      lines.push("|---|---:|---:|---:|");
      const rows = [
        ["Ngẫu nhiên (lý thuyết)", formatStatCell(s.randomTheo, g.mainCount, false)],
        ["Ngẫu nhiên (mô phỏng)", formatStatCell(s.randomSim, g.mainCount, true)],
        ["Tần suất", formatStatCell(s.frequency, g.mainCount, false)],
        ["NN-GD1 (`--no-stage3`)", formatStatCell(s.gd1, g.mainCount, true)],
        ["NN-GD3 (mặc định)", formatStatCell(s.gd3, g.mainCount, true)],
      ];
      for (const [name, cell] of rows) {
        lines.push(`| ${name} | ${cell.avg} | ${cell.at2} | ${cell.z} |`);
      }
      lines.push("");
    }
    lines.push(
      `- **Đạt ngưỡng cổng (NN-GD1 / NN-GD3):** ${g.gd1PassesGate ? "ĐẠT" : "KHÔNG ĐẠT"} / ${g.gd3PassesGate ? "ĐẠT" : "KHÔNG ĐẠT"}`,
    );
    lines.push("");
  }

  const anyPass = gameReports.some((g) => g.gd1PassesGate || g.gd3PassesGate);
  lines.push("## Kết luận và quyết định cổng");
  lines.push("");
  if (anyPass) {
    lines.push("- Có tín hiệu đạt ngưỡng trên ít nhất một game; cần kiểm tra thêm đa so sánh và xác nhận bằng `--final-test` một lần trước khi cho phép P2.2.");
  } else {
    lines.push("- **Không có mô hình nào đạt ngưỡng cổng P2.1** trên cả 3 game (`535`, `645`, `655`): tất cả đều có `|z| < 2` (hoặc `z <= 0`) và không vượt trội ổn định so với Ngẫu nhiên / Tần suất ở cả hai nửa walk-forward.");
    lines.push("- **Quyết định có điều kiện (theo P2.1):**");
    lines.push("  1. **Không** chạy `--final-test` (giữ nguyên tập test khóa, tránh lãng phí/nhiễu đa so sánh).");
    lines.push("  2. **Ngừng đầu tư P2.2** (không tuning/cải tiến kiến trúc hay hyperparameter thêm vì dữ liệu xổ số là độc lập).");
    lines.push("  3. **P2.3** chỉ đồng bộ chuẩn đo (`--seed`, ngoài mẫu, baseline) và loại bỏ lặp code ở `poolnn`, không tối ưu model.");
    lines.push("  4. Giữ NN như công cụ minh họa/so sánh; tiếp tục theo dõi vùng tương lai dài hạn qua `npm run score`.");
  }
  lines.push("");
  return lines.join("\n");
}

function main() {
  const runs = readIntOption("runs", 10, 1);
  const seed = readIntOption("seed", 1, 0);
  const step = readIntOption("step", 50, 1);
  const gamesArg = readStringOption("games", "535,645,655");
  const outArg = readStringOption("out", "");
  const codes = gamesArg
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);

  const reports = [];
  for (const code of codes) {
    const gameCfg = getGameConfig(code);
    console.log(`Dang chay walk-forward cho game ${code} (runs=${runs}, seed=${seed}..${seed + runs - 1}, step=${step})...`);
    const rep = runWalkForwardForGame(gameCfg, { runs, seed, step });
    reports.push(rep);
    const full = rep.results.all;
    console.log(
      `  [${code}] ${rep.devRange} (${rep.totalTested} ky): ` +
        `Ngau nhien=${full.randomTheo.avgMean.toFixed(3)} | ` +
        `Tan suat=${full.frequency.avgMean.toFixed(3)} (z=${full.frequency.z.toFixed(2)}) | ` +
        `NN-GD1=${full.gd1.avgMean.toFixed(3)}+/-${full.gd1.avgStd.toFixed(3)} (z=${full.gd1.z.toFixed(2)}) | ` +
        `NN-GD3=${full.gd3.avgMean.toFixed(3)}+/-${full.gd3.avgStd.toFixed(3)} (z=${full.gd3.z.toFixed(2)})`,
    );
  }

  const md = buildMarkdownReport(reports);
  if (outArg) {
    const outPath = path.resolve(process.cwd(), outArg);
    fs.mkdirSync(path.dirname(outPath), { recursive: true });
    fs.writeFileSync(outPath, md);
    console.log(`\nDa xuat bao cao: ${outPath}`);
  }
}

const isEntry = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isEntry) {
  try {
    main();
  } catch (error) {
    console.error(`Loi: ${error.message}`);
    process.exitCode = 1;
  }
}
