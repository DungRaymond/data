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
import { theoreticalRandomStats } from "./lib/baselines.js";
import { hypergeometricZScore } from "./lib/evaluate.js";
import { binomTest, bonferroniAdjust } from "./lib/statsTests.js";
import { readStringOption, readBooleanFlag } from "./lib/options.js";

export const BLOCK_VARIANTS = [
  { id: "stage1", label: "Stage 1 (Toan bo)", scheme: "stage1", blockSizes: [] },
  { id: "recent-100", label: "Recent 100 ky", scheme: "recent", blockSizes: [100] },
  { id: "recent-200", label: "Recent 200 ky", scheme: "recent", blockSizes: [200] },
  { id: "recent-100+200", label: "Recent 100+200", scheme: "recent", blockSizes: [100, 200] },
  { id: "partition-100", label: "Partition 100 ky", scheme: "partition", blockSizes: [100] },
  { id: "partition-200", label: "Partition 200 ky", scheme: "partition", blockSizes: [200] },
  {
    id: "partition-100+200",
    label: "Partition 100+200",
    scheme: "partition",
    blockSizes: [100, 200],
  },
];

function fmtNum(n) {
  return String(n).padStart(2, "0");
}

function fmtPct(p) {
  return `${(p * 100).toFixed(2)}%`;
}

function summarizeSlice(matches, gameCfg) {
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
    pValue: pAt2,
  };
}

/**
 * Walk-forward benchmark of all 7 Stage 1 + Block 100/200 variants on Dev and Locked Holdout.
 */
export function compareBlockWeightSchemes(gameCfg, draws, options = {}) {
  const T = draws.length;
  const lockedIdx = gameCfg.lockedTestFrom
    ? draws.findIndex((d) => d.term === gameCfg.lockedTestFrom)
    : -1;
  const devEnd = lockedIdx > 0 && lockedIdx < T ? lockedIdx : Math.floor(T * 0.8);
  const wfStart = Math.min(options.wfStart ?? gameCfg.walkForwardStart ?? 400, devEnd - 10);

  const N = gameCfg.mainMax;
  const base = N + 1;
  const stage1Acc = createStage1Accumulator(N);
  for (let i = 0; i < wfStart; i += 1) {
    addDrawToStage1(stage1Acc, draws[i].main, base);
  }

  const devMatchesByVariant = BLOCK_VARIANTS.map(() => []);
  const holdMatchesByVariant = BLOCK_VARIANTS.map(() => []);

  for (let t = wfStart; t < T; t += 1) {
    const actual = draws[t].main;
    for (let v = 0; v < BLOCK_VARIANTS.length; v += 1) {
      const variant = BLOCK_VARIANTS[v];
      const m = buildBlockWeightModel(draws, gameCfg, {
        endExclusive: t,
        scheme: variant.scheme,
        blockSizes: variant.blockSizes,
        precomputedStage1: stage1Acc,
        skipSpecial: true,
      });
      const best = m.selectOptimalCombos(1)[0].numbers;
      const hits = best.filter((n) => actual.includes(n)).length;
      if (t < devEnd) devMatchesByVariant[v].push(hits);
      else holdMatchesByVariant[v].push(hits);
    }
    addDrawToStage1(stage1Acc, actual, base);
  }

  const rawRows = BLOCK_VARIANTS.map((variant, v) => {
    const devStats = summarizeSlice(devMatchesByVariant[v], gameCfg);
    const holdStats = summarizeSlice(holdMatchesByVariant[v], gameCfg);
    return {
      ...variant,
      dev: devStats,
      holdout: holdStats,
      pValue: devStats.pValue,
    };
  });

  const rows = bonferroniAdjust(rawRows, 0.05);
  const blockOnly = rows.filter((r) => r.scheme !== "stage1");
  const bestDevBlock = [...blockOnly].sort(
    (a, b) => b.dev.avg - a.dev.avg || b.dev.at2Pct - a.dev.at2Pct,
  )[0];

  return {
    gameCode: gameCfg.code,
    totalDraws: T,
    wfStart,
    devEnd,
    devCount: devEnd - wfStart,
    holdoutCount: T - devEnd,
    theo: theoreticalRandomStats(gameCfg),
    rows,
    bestDevBlock,
  };
}

function buildMarkdownReport(results) {
  const lines = [
    "# So sanh Stage 1 + Khoi 100 & 200 ky (Partition vs Recent)",
    "",
    `- Ngay tao: \`${new Date().toISOString()}\``,
    "- Muc tieu: so sanh cach chia toan bo lich su thanh cac khoi 100/200 ky (`partition`) voi chi xet 100/200 ky gan nhat (`recent`) va `Stage 1` thuan tuy.",
    "",
  ];

  for (const r of results) {
    lines.push(
      `## Game ${r.gameCode} (Dev WF: ${r.devCount} ky | Holdout khoa: ${r.holdoutCount} ky | Ngau nhien TB=${r.theo.average.toFixed(3)}, >=2=${(r.theo.atLeast2 * 100).toFixed(2)}%)`,
      "",
      "| Phuong an | Dev TB | Dev >=2 | Dev z | Dev p(>=2) | p(Bonf) | Hold TB | Hold >=2 | Hold z |",
      "| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |",
    );
    for (const row of r.rows) {
      lines.push(
        `| ${row.label} | ${row.dev.avg.toFixed(3)} | ${row.dev.at2Pct.toFixed(2)}% | ${row.dev.z.toFixed(2)} | ${row.dev.pValue.toFixed(4)} | ${row.pBonferroni.toFixed(4)} | ${row.holdout.avg.toFixed(3)} | ${row.holdout.at2Pct.toFixed(2)}% | ${row.holdout.z.toFixed(2)} |`,
      );
    }
    lines.push(
      "",
      `- **Khoi tot nhat tren Dev**: \`${r.bestDevBlock.id}\` (Dev TB=${r.bestDevBlock.dev.avg.toFixed(3)}, >=2=${r.bestDevBlock.dev.at2Pct.toFixed(2)}%, Holdout TB=${r.bestDevBlock.holdout.avg.toFixed(3)}).`,
      "",
    );
  }
  return `${lines.join("\n")}\n`;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const gamesStr = readStringOption("games", "535,645,655");
  const predictOnly = readBooleanFlag("predict-only");
  const reportPath = readStringOption("report", "");
  const gameCodes = gamesStr
    .split(",")
    .map((g) => g.trim())
    .filter(Boolean);

  if (predictOnly) {
    console.log("DU DOAN TOI UU THEO STAGE 1 + KHOI 100/200 (CHUA TUNG XUAT HIEN)");
    for (const code of gameCodes) {
      const cfg = getGameConfig(code);
      const draws = loadNormalizedGameDraws(cfg);
      const rec = RECOMMENDED_BLOCK_CONFIG[code];
      const model = buildBlockWeightModel(draws, cfg, rec);
      const top3 = model.selectOptimalCombos(3);
      const last = draws[draws.length - 1];
      console.log(
        `\n=== GAME ${code} (${draws.length} ky, den ${last.term} ngay ${last.date} | ${rec.scheme} [${rec.blockSizes.join("+")}]) ===`,
      );
      top3.forEach((c, idx) => {
        console.log(
          `  Top-${idx + 1}: ${c.numbers.map(fmtNum).join(" - ")} | diem=${c.score.toFixed(4)} | DOM=[${c.hotNumbers.map(fmtNum).join(",")}] | COV=[${c.covNumbers.map(fmtNum).join(",")}]`,
        );
      });
      if (model.specialScores) {
        console.log(
          `  Dac biet Top-3: ${model.specialScores
            .slice(0, 3)
            .map((s) => `${fmtNum(s.number)}(${s.role}:${s.score.toFixed(3)})`)
            .join(", ")}`,
        );
      }
    }
  } else {
    const results = [];
    for (const code of gameCodes) {
      const cfg = getGameConfig(code);
      const draws = loadNormalizedGameDraws(cfg);
      const res = compareBlockWeightSchemes(cfg, draws);
      results.push(res);

      console.log(
        `\n=== GAME ${res.gameCode} (Dev WF: ${res.devCount} ky | Holdout khoa: ${res.holdoutCount} ky | Ngau nhien TB=${res.theo.average.toFixed(3)}, >=2=${fmtPct(res.theo.atLeast2)}) ===`,
      );
      console.log(
        "  Phuong an          | Dev TB | Dev >=2 | Dev z | p(Bonf) | Hold TB | Hold >=2 | Hold z",
      );
      console.log(
        "  -------------------+--------+---------+-------+---------+---------+----------+-------",
      );
      for (const row of res.rows) {
        console.log(
          `  ${row.label.padEnd(19)}| ${row.dev.avg.toFixed(3).padStart(6)} | ${row.dev.at2Pct.toFixed(2).padStart(6)}% | ${row.dev.z.toFixed(2).padStart(5)} | ${row.pBonferroni.toFixed(4).padStart(7)} | ${row.holdout.avg.toFixed(3).padStart(7)} | ${row.holdout.at2Pct.toFixed(2).padStart(7)}% | ${row.holdout.z.toFixed(2).padStart(6)}`,
        );
      }
      console.log(
        `  => Khoi tot nhat tren Dev: ${res.bestDevBlock.id} (Dev TB=${res.bestDevBlock.dev.avg.toFixed(3)}, Holdout TB=${res.bestDevBlock.holdout.avg.toFixed(3)})`,
      );
    }

    if (reportPath) {
      const outPath = path.resolve(process.cwd(), reportPath);
      fs.mkdirSync(path.dirname(outPath), { recursive: true });
      fs.writeFileSync(outPath, buildMarkdownReport(results), "utf8");
      console.log(`\nDa ghi bao cao: ${outPath}`);
    }
  }
}
