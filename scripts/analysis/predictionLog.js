import fs from "node:fs";
import path from "node:path";

const PREDICTIONS_FILE = path.resolve(process.cwd(), "json/predictions.jsonl");

/**
 * Append a prediction record (schema v2) to `json/predictions.jsonl`.
 */
export function logPrediction(record) {
  if (!record.game || !record.sourceTerm || !Array.isArray(record.numbers) || record.numbers.length === 0) {
    throw new Error("Du doan thieu game, sourceTerm hoac numbers.");
  }
  const entry = {
    version: record.version ?? 2,
    game: record.game,
    sourceTerm: record.sourceTerm,
    numbers: record.numbers,
    special: record.special ?? null,
    model: record.model,
    mode: record.mode,
    ...(record.seed !== undefined && record.seed !== null ? { seed: record.seed } : {}),
    ...(record.holdoutMetric !== undefined && record.holdoutMetric !== null
      ? { holdoutMetric: record.holdoutMetric }
      : {}),
    ...(record.commit ? { commit: record.commit } : {}),
    predictedAt: new Date().toISOString(),
  };
  fs.mkdirSync(path.dirname(PREDICTIONS_FILE), { recursive: true });
  fs.appendFileSync(PREDICTIONS_FILE, `${JSON.stringify(entry)}\n`);
  return entry;
}
