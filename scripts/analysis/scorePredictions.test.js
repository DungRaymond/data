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

test("scorePredictions: tracking shows estimated date under 200 and DU MAU at >= 200", () => {
  const draws645 = Array.from({ length: 205 }, (_, i) => {
    const day = 1 + (i * 2);
    const d = new Date(Date.UTC(2025, 0, day));
    const date = `${String(d.getUTCDate()).padStart(2, "0")}/${String(d.getUTCMonth() + 1).padStart(2, "0")}/${d.getUTCFullYear()}`;
    return { term: String(i + 1).padStart(4, "0"), date, jackpot: ["01", "02", "03", "04", "05", "06"] };
  });
  const records = Array.from({ length: 200 }, (_, i) => ({
    game: "45",
    sourceTerm: String(i + 1).padStart(4, "0"),
    numbers: [1, 2, 3, 4, 5, 6],
    model: "models/pick45-retrain.json",
    mode: "retrain",
  }));

  const report = scorePredictionsData(records, { 535: [], 645: draws645, 655: [] });
  const t645 = report.tracking.find((t) => t.code === "645");
  const t535 = report.tracking.find((t) => t.code === "535");
  assert.equal(t645.scoredCount, 200);
  assert.equal(t645.readyForReview, true);
  assert.equal(t645.beatsThreshold, true);
  assert.ok(t645.zScore > 2);
  assert.equal(t535.scoredCount, 0);
  assert.equal(t535.readyForReview, false);
  assert.equal(t535.remaining, 200);
  assert.match(t535.estimatedDate, /^\d{4}-\d{2}-\d{2}$/);
});
