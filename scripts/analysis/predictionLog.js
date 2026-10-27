import fs from "node:fs";
import path from "node:path";

const PREDICTIONS_FILE = path.resolve(process.cwd(), "json/predictions.jsonl");

export function logPrediction(record) {
  if (!record.game || !record.sourceTerm || !Array.isArray(record.numbers) || record.numbers.length === 0) {
    throw new Error("Du doan thieu game, sourceTerm hoac numbers.");
  }
  fs.mkdirSync(path.dirname(PREDICTIONS_FILE), { recursive: true });
  fs.appendFileSync(PREDICTIONS_FILE, `${JSON.stringify({ ...record, predictedAt: new Date().toISOString() })}\n`);
}
