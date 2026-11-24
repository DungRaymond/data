import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { getGameConfig } from "./lib/gameConfig.js";
import { randomMatchDistribution } from "./lib/baselines.js";
import { hypergeometricZScore } from "./lib/evaluate.js";
import { readStringOption, readBooleanFlag } from "./lib/options.js";

const GAME_CODE_MAP = {
  35: "535",
  535: "535",
  45: "645",
  645: "645",
  55: "655",
  655: "655",
};

/**
 * Parse JSONL prediction lines, counting malformed or incomplete records.
 */
export function parsePredictionLines(rawText) {
  const records = [];
  let malformedCount = 0;
  const lines = rawText.split(/\r?\n/);
  for (let i = 0; i < lines.length; i += 1) {
    const trimmed = lines[i].trim();
    if (!trimmed) continue;
    try {
      const parsed = JSON.parse(trimmed);
      if (
        !parsed ||
        typeof parsed !== "object" ||
        !parsed.game ||
        !parsed.sourceTerm ||
        !Array.isArray(parsed.numbers) ||
        parsed.numbers.length === 0
      ) {
        malformedCount += 1;
        continue;
      }
      records.push({ ...parsed, _lineOrder: i });
    } catch {
      malformedCount += 1;
    }
  }
  return { records, malformedCount };
}

const OFFICIAL_MODEL_BASENAMES = new Set([
  "pick35-retrain.json",
  "pick535-retrain.json",
  "pick45-retrain.json",
  "pick55-retrain.json",
]);

function normalizeModelKey(model) {
  return String(model ?? "").replace(/\\/g, "/");
}

function modelBasename(model) {
  return path.posix.basename(normalizeModelKey(model));
}

export function isOfficialModel(model) {
  const base = modelBasename(model);
  if (!base || base.endsWith("_tmp.json") || base.endsWith("test.json")) return false;
  return OFFICIAL_MODEL_BASENAMES.has(base);
}

function recordTimestamp(record) {
  const ms = Date.parse(record.predictedAt ?? "");
  return Number.isFinite(ms) ? ms : -Infinity;
}

/**
 * Deduplicate records by (game, sourceTerm, mode, model), keeping the newest record.
 */
export function deduplicatePredictions(records) {
  const map = new Map();
  let duplicatesDropped = 0;

  for (const record of records) {
    const gameCode = GAME_CODE_MAP[String(record.game)] ?? String(record.game);
    const key = [
      gameCode,
      String(record.sourceTerm),
      String(record.mode ?? "unknown"),
      normalizeModelKey(record.model),
    ].join("|");

    const existing = map.get(key);
    if (!existing) {
      map.set(key, record);
      continue;
    }
    duplicatesDropped += 1;
    const existingTs = recordTimestamp(existing);
    const currentTs = recordTimestamp(record);
    if (currentTs > existingTs || (currentTs === existingTs && record._lineOrder >= existing._lineOrder)) {
      map.set(key, record);
    }
  }

  return { deduplicated: Array.from(map.values()), duplicatesDropped };
}

/**
 * Score deduplicated prediction records against in-memory draw arrays keyed by game code ("535", "645", "655").
 */
export function scorePredictionsData(records, drawsByCode, options = {}) {
  const includeExperimental = options.includeExperimental ?? false;
  const officialRecords = [];
  const experimentalRecords = [];

  for (const rec of records) {
    const code = GAME_CODE_MAP[String(rec.game)];
    const draws = code ? drawsByCode[code] ?? [] : [];
    const sourceMissing = !code || !draws.some((d) => String(d.term) === String(rec.sourceTerm));
    const official = isOfficialModel(rec.model);
    if (!includeExperimental && (!official || (sourceMissing && !official))) {
      experimentalRecords.push({
        game: String(rec.game),
        code: code ?? String(rec.game),
        sourceTerm: String(rec.sourceTerm),
        mode: String(rec.mode ?? "unknown"),
        model: normalizeModelKey(rec.model),
        reason: sourceMissing ? "source_not_found" : "experimental_model",
      });
      continue;
    }
    officialRecords.push(rec);
  }

  const { deduplicated, duplicatesDropped } = deduplicatePredictions(officialRecords);
  const scored = [];
  const pending = [];
  const groups = new Map();

  for (const rec of deduplicated) {
    const code = GAME_CODE_MAP[String(rec.game)];
    if (!code) {
      pending.push({
        game: String(rec.game),
        sourceTerm: String(rec.sourceTerm),
        mode: String(rec.mode ?? "unknown"),
        model: normalizeModelKey(rec.model),
        reason: "unknown_game",
      });
      continue;
    }
    const gameCfg = getGameConfig(code);
    const draws = drawsByCode[code] ?? [];
    const sourceIndex = draws.findIndex((d) => String(d.term) === String(rec.sourceTerm));
    if (sourceIndex === -1 || sourceIndex + 1 >= draws.length) {
      pending.push({
        game: String(rec.game),
        code,
        sourceTerm: String(rec.sourceTerm),
        mode: String(rec.mode ?? "unknown"),
        model: normalizeModelKey(rec.model),
        numbers: rec.numbers,
        special: rec.special ?? null,
        predictedAt: rec.predictedAt ?? null,
        reason: sourceIndex === -1 ? "source_not_found" : "awaiting_next_draw",
      });
      continue;
    }

    const targetDraw = draws[sourceIndex + 1];
    const targetMain = new Set((targetDraw.jackpot ?? targetDraw.main ?? []).map(Number));
    const predictedNums = rec.numbers.map(Number);
    const matches = predictedNums.filter((n) => targetMain.has(n)).length;

    let specialHit = null;
    if (gameCfg.hasSpecial && rec.special !== null && rec.special !== undefined) {
      const targetSpecial = Number(targetDraw.special ?? targetDraw.magicnum);
      specialHit = Number.isInteger(targetSpecial) ? Number(rec.special) === targetSpecial : null;
    }

    const item = {
      game: String(rec.game),
      code,
      mode: String(rec.mode ?? "unknown"),
      model: normalizeModelKey(rec.model),
      sourceTerm: String(rec.sourceTerm),
      targetTerm: String(targetDraw.term),
      targetDate: String(targetDraw.date ?? ""),
      numbers: predictedNums,
      special: rec.special ?? null,
      matches,
      specialHit,
      version: rec.version ?? 1,
      seed: rec.seed ?? null,
      predictedAt: rec.predictedAt ?? null,
    };
    scored.push(item);

    const groupKey = `${code}|${item.mode}`;
    if (!groups.has(groupKey)) {
      groups.set(groupKey, {
        code,
        game: String(rec.game),
        mode: item.mode,
        gameCfg,
        items: [],
      });
    }
    groups.get(groupKey).items.push(item);
  }

  const summaries = [];
  for (const group of Array.from(groups.values()).sort((a, b) => a.code.localeCompare(b.code) || a.mode.localeCompare(b.mode))) {
    const { mainMax, mainCount } = group.gameCfg;
    const counts = new Array(mainCount + 1).fill(0);
    let totalMatches = 0;
    let specialEvaluated = 0;
    let specialHits = 0;

    for (const item of group.items) {
      if (item.matches >= 0 && item.matches <= mainCount) counts[item.matches] += 1;
      totalMatches += item.matches;
      if (item.specialHit !== null) {
        specialEvaluated += 1;
        if (item.specialHit) specialHits += 1;
      }
    }

    const size = group.items.length;
    const average = size > 0 ? totalMatches / size : 0;
    const atLeast2Rate = size > 0 ? counts.slice(2).reduce((a, b) => a + b, 0) / size : 0;
    const dist = randomMatchDistribution(mainMax, mainCount);
    const randomAverage = (mainCount * mainCount) / mainMax;
    const randomAtLeast2Rate = dist.slice(2).reduce((a, b) => a + b, 0);
    const zScore = hypergeometricZScore(average, size, mainMax, mainCount);

    summaries.push({
      code: group.code,
      game: group.game,
      mode: group.mode,
      mainCount,
      size,
      counts,
      average,
      atLeast2Rate,
      randomAverage,
      randomAtLeast2Rate,
      zScore,
      specialEvaluated,
      specialHits,
    });
  }

  return {
    experimentalSkipped: experimentalRecords.length,
    experimentalRecords,
    duplicatesDropped,
    scored,
    pending,
    summaries,
    tracking: buildTrackingStats(scored, drawsByCode),
  };
}

const TARGET_PREDICTIONS_PER_GAME = 200;

function parseDrawDateMs(dateStr) {
  const m = String(dateStr ?? "").match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
  if (!m) return null;
  const ms = Date.UTC(Number(m[3]), Number(m[2]) - 1, Number(m[1]));
  return Number.isFinite(ms) ? ms : null;
}

function estimateCadenceDays(draws) {
  const valid = [];
  const start = Math.max(0, draws.length - 100);
  for (let i = start; i < draws.length; i += 1) {
    const ms = parseDrawDateMs(draws[i].date);
    if (ms !== null) valid.push({ idx: i, ms });
  }
  if (valid.length < 2) return { avgDaysPerDraw: 1, latestMs: valid.at(-1)?.ms ?? Date.now() };
  const first = valid[0];
  const last = valid.at(-1);
  const spanDraws = last.idx - first.idx;
  const spanDays = (last.ms - first.ms) / 86_400_000;
  const avgDaysPerDraw = spanDraws > 0 && spanDays > 0 ? spanDays / spanDraws : 1;
  return { avgDaysPerDraw, latestMs: last.ms };
}

export function buildTrackingStats(scored, drawsByCode) {
  const tracking = [];
  for (const code of ["535", "645", "655"]) {
    const gameCfg = getGameConfig(code);
    const items = scored.filter((item) => item.code === code);
    const scoredCount = items.length;
    const avg = scoredCount > 0 ? items.reduce((sum, it) => sum + it.matches, 0) / scoredCount : 0;
    const zScore = hypergeometricZScore(avg, scoredCount, gameCfg.mainMax, gameCfg.mainCount);
    const { avgDaysPerDraw, latestMs } = estimateCadenceDays(drawsByCode[code] ?? []);
    const remaining = Math.max(0, TARGET_PREDICTIONS_PER_GAME - scoredCount);
    const estimatedDaysRemaining = remaining > 0 ? Math.ceil(remaining * avgDaysPerDraw) : 0;
    const estimatedDate = new Date(latestMs + estimatedDaysRemaining * 86_400_000).toISOString().slice(0, 10);

    tracking.push({
      code,
      scoredCount,
      target: TARGET_PREDICTIONS_PER_GAME,
      remaining,
      average: avg,
      zScore,
      readyForReview: scoredCount >= TARGET_PREDICTIONS_PER_GAME,
      beatsThreshold: scoredCount >= TARGET_PREDICTIONS_PER_GAME && zScore > 2,
      avgDaysPerDraw,
      estimatedDaysRemaining,
      estimatedDate,
    });
  }
  return tracking;
}

function loadDrawsMap(baseDir) {
  const drawsByCode = {};
  for (const code of ["535", "645", "655"]) {
    const gameCfg = getGameConfig(code);
    const dataPath = path.resolve(baseDir, gameCfg.defaultData);
    drawsByCode[code] = fs.existsSync(dataPath) ? JSON.parse(fs.readFileSync(dataPath, "utf8")) : [];
  }
  return drawsByCode;
}

function printScoreReport(report, malformedCount, includeExperimental = false) {
  console.log("CHAM DIEM DU DOAN DA LOG");
  if (includeExperimental) console.log("Che do: bao gom tat ca ban ghi thu nghiem (--include-experimental)");
  console.log(`So dong hong bi bo qua: ${malformedCount}`);
  console.log(`Bo qua ${report.experimentalSkipped} ban ghi thu nghiem`);
  console.log(`So ban ghi trung bi loai (cung game + sourceTerm + mode + model): ${report.duplicatesDropped}`);
  console.log(`Tong so du doan da cham: ${report.scored.length} | Dang cho (pending): ${report.pending.length}`);

  if (report.summaries.length === 0) {
    console.log("\nChua co du doan nao co ky ket qua de cham.");
  } else {
    for (const s of report.summaries) {
      console.log(`\n[${s.code} | mode=${s.mode}] (${s.size} du doan)`);
      s.counts.forEach((count, k) => {
        console.log(`  trung ${k}/${s.mainCount}: ${String(count).padStart(4)} (${((count / s.size) * 100).toFixed(2)}%)`);
      });
      console.log(
        `  Trung binh: ${s.average.toFixed(3)}/${s.mainCount} (ngau nhien: ${s.randomAverage.toFixed(3)})` +
          ` | Ty le >= 2: ${(s.atLeast2Rate * 100).toFixed(2)}% (ngau nhien: ${(s.randomAtLeast2Rate * 100).toFixed(2)}%)` +
          ` | z=${s.zScore.toFixed(2)}`,
      );
      if (s.specialEvaluated > 0) {
        console.log(
          `  So dac biet: trung ${s.specialHits}/${s.specialEvaluated} (${((s.specialHits / s.specialEvaluated) * 100).toFixed(2)}%, ngau nhien: ${(100 / 12).toFixed(2)}%)`,
        );
      }
      if (s.size < 200) {
        console.log("  -> chua du mau (<200), khong ket luan");
      }
    }
  }

  if (report.pending.length > 0) {
    console.log(`\nDANH SACH PENDING (${report.pending.length}):`);
    for (const p of report.pending) {
      const nums = Array.isArray(p.numbers) ? p.numbers.map((n) => String(n).padStart(2, "0")).join("-") : "";
      const sp = p.special !== null && p.special !== undefined ? ` | DB ${String(p.special).padStart(2, "0")}` : "";
      console.log(`  - [${p.code ?? p.game} | ${p.mode}] sourceTerm=${p.sourceTerm} -> ${nums}${sp} (${p.reason}, model=${p.model})`);
    }
  }

  if (report.experimentalRecords.length > 0) {
    console.log(`\nDANH SACH BO QUA (${report.experimentalRecords.length} ban ghi thu nghiem):`);
    for (const ex of report.experimentalRecords) {
      console.log(`  - [${ex.code} | ${ex.mode}] sourceTerm=${ex.sourceTerm} (${ex.reason}, model=${ex.model})`);
    }
  }

  console.log(`\nTHEO DOI (moc ${TARGET_PREDICTIONS_PER_GAME} du doan chinh thuc / game):`);
  for (const t of report.tracking) {
    if (t.readyForReview) {
      console.log(
        `  - [${t.code}] ${t.scoredCount}/${t.target} | DU MAU: co the danh gia | z=${t.zScore.toFixed(2)} (nguong z > 2: ${t.beatsThreshold ? "VUOT NGUONG" : "KHONG VUOT"})`,
      );
    } else {
      console.log(
        `  - [${t.code}] ${t.scoredCount}/${t.target} | chua du mau (<200), khong ket luan | du kien dat 200 vao ${t.estimatedDate} (~${t.estimatedDaysRemaining} ngay nua, ~${t.avgDaysPerDraw.toFixed(2)} ngay/ky)`,
      );
    }
  }

  console.log("\nLuu y: khong doc ket luan truoc moc 200 du doan chinh thuc moi game.");
}

function main() {
  const inputFile = path.resolve(process.cwd(), readStringOption("file", "json/predictions.jsonl"));
  const writeFlag = readBooleanFlag("write");
  const includeExperimental = readBooleanFlag("include-experimental");
  const outFile = path.resolve(process.cwd(), readStringOption("out", "json/predictions.scored.json"));

  if (!fs.existsSync(inputFile)) {
    throw new Error(`Khong tim thay file log: ${inputFile}`);
  }
  const rawText = fs.readFileSync(inputFile, "utf8");
  const { records, malformedCount } = parsePredictionLines(rawText);
  const drawsByCode = loadDrawsMap(process.cwd());
  const report = scorePredictionsData(records, drawsByCode, { includeExperimental });

  printScoreReport(report, malformedCount, includeExperimental);

  if (writeFlag) {
    const payload = {
      generatedAt: new Date().toISOString(),
      includeExperimental,
      malformedCount,
      experimentalSkipped: report.experimentalSkipped,
      duplicatesDropped: report.duplicatesDropped,
      tracking: report.tracking,
      summaries: report.summaries,
      pending: report.pending,
      scored: report.scored,
    };
    fs.mkdirSync(path.dirname(outFile), { recursive: true });
    fs.writeFileSync(outFile, JSON.stringify(payload, null, 2));
    console.log(`\nDa ghi ket qua cham diem: ${outFile}`);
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
