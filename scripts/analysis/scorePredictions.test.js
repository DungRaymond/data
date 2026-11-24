import test from "node:test";
import assert from "node:assert/strict";
import { parsePredictionLines, deduplicatePredictions, scorePredictionsData } from "./scorePredictions.js";

test("scorePredictions: skips malformed lines, deduplicates newest, handles v1/v2, pending, and hits", () => {
  const raw = [
    JSON.stringify({
      game: "35",
      sourceTerm: "0001",
      numbers: [1, 2, 3, 4, 5],
      special: 7,
      model: "models/pick535-retrain.json",
      mode: "predict",
      predictedAt: "2026-11-01T00:00:00.000Z",
    }),
    "{not valid json",
    JSON.stringify({ game: "35", sourceTerm: "0001" }),
    JSON.stringify({
      version: 2,
      game: "35",
      sourceTerm: "0001",
      numbers: [1, 2, 10, 11, 12],
      special: 9,
      model: "models\\pick535-retrain.json",
      mode: "predict",
      seed: 1,
      predictedAt: "2026-11-02T00:00:00.000Z",
    }),
    JSON.stringify({
      version: 2,
      game: "35",
      sourceTerm: "0002",
      numbers: [1, 2, 3, 4, 5],
      special: 3,
      model: "models/pick535-retrain.json",
      mode: "retrain",
      predictedAt: "2026-11-03T00:00:00.000Z",
    }),
  ].join("\n");

  const { records, malformedCount } = parsePredictionLines(raw);
  assert.equal(malformedCount, 2);
  assert.equal(records.length, 3);

  const { deduplicated, duplicatesDropped } = deduplicatePredictions(records);
  assert.equal(duplicatesDropped, 1);
  assert.equal(deduplicated.length, 2);

  const drawsByCode = {
    535: [
      { term: "0001", date: "01/11/2026", jackpot: ["01", "02", "03", "04", "05"], special: "01" },
      { term: "0002", date: "02/11/2026", jackpot: ["01", "02", "20", "21", "22"], special: "09" },
    ],
    645: [],
    655: [],
  };

  const report = scorePredictionsData(records, drawsByCode);
  assert.equal(report.duplicatesDropped, 1);
  assert.equal(report.scored.length, 1);
  assert.equal(report.pending.length, 1);
  assert.equal(report.scored[0].targetTerm, "0002");
  assert.equal(report.scored[0].matches, 2);
  assert.equal(report.scored[0].specialHit, true);
  assert.equal(report.pending[0].sourceTerm, "0002");
  assert.equal(report.pending[0].reason, "awaiting_next_draw");
  assert.equal(report.summaries[0].specialHits, 1);
});

test("scorePredictions: skips _tmp.json and test.json by default, includes them with --include-experimental", () => {
  const raw = [
    JSON.stringify({
      game: "45",
      sourceTerm: "0001",
      numbers: [1, 2, 3, 4, 5, 6],
      model: "models\\pick45-retrain.json",
      mode: "retrain",
    }),
    JSON.stringify({
      game: "45",
      sourceTerm: "0001",
      numbers: [1, 2, 3, 4, 5, 6],
      model: "models/_tmp.json",
      mode: "retrain",
    }),
    JSON.stringify({
      game: "55",
      sourceTerm: "9999",
      numbers: [1, 2, 3, 4, 5, 6],
      model: "models/test.json",
      mode: "predict",
    }),
  ].join("\n");

  const { records } = parsePredictionLines(raw);
  const drawsByCode = {
    535: [],
    645: [
      { term: "0001", date: "01/01/2026", jackpot: ["01", "02", "03", "04", "05", "06"] },
      { term: "0002", date: "03/01/2026", jackpot: ["01", "02", "10", "11", "12", "13"] },
    ],
    655: [],
  };

  const filtered = scorePredictionsData(records, drawsByCode);
  assert.equal(filtered.experimentalSkipped, 2);
  assert.equal(filtered.scored.length, 1);
  assert.equal(filtered.pending.length, 0);

  const all = scorePredictionsData(records, drawsByCode, { includeExperimental: true });
  assert.equal(all.experimentalSkipped, 0);
  assert.equal(all.scored.length, 2);
  assert.equal(all.pending.length, 1);
  assert.equal(all.pending[0].reason, "source_not_found");
});
