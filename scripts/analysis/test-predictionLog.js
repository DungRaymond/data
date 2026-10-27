import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { pathToFileURL } from "node:url";

const dir = fs.mkdtempSync(path.join(os.tmpdir(), "prediction-log-"));
const previous = process.cwd();
try {
  process.chdir(dir);
  const { logPrediction } = await import(pathToFileURL(path.resolve(previous, "scripts/analysis/predictionLog.js")));
  logPrediction({ game: "55", sourceTerm: "001", numbers: [1, 2, 3, 4, 5, 6], special: null, model: "models/test.json", mode: "predict" });
  const [line] = fs.readFileSync("json/predictions.jsonl", "utf8").trim().split("\n");
  const record = JSON.parse(line);
  assert.equal(record.game, "55");
  assert.equal(record.sourceTerm, "001");
  assert.deepEqual(record.numbers, [1, 2, 3, 4, 5, 6]);
  assert.ok(record.predictedAt);
} finally {
  process.chdir(previous);
  fs.rmSync(dir, { recursive: true, force: true });
}
