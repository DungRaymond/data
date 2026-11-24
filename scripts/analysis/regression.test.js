import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { getGameConfig } from "./lib/gameConfig.js";
import { buildExamples, runPipeline, evaluate } from "./lib/evaluate.js";
import { evaluateFrequencyBaseline } from "./lib/baselines.js";
import { createRng } from "./lib/rng.js";

const FIXTURE_PATH = path.resolve(process.cwd(), "scripts/analysis/__fixtures__/draws645_150.json");

test("regression: deterministic 150-draw 645 fixture matches snapshot metrics", () => {
  const cfg = getGameConfig("645");
  const raw = JSON.parse(fs.readFileSync(FIXTURE_PATH, "utf8"));
  const draws = raw.map((d) => ({ term: d.term, date: d.date, main: d.jackpot.map(Number) }));
  const examples = buildExamples(draws, 1, cfg.mainMax, cfg.mainCount);
  const trainEnd = 120;
  const testExamples = examples.filter((e) => e.t >= trainEnd);

  const pipelineCfg = {
    window: 1,
    hidden: 16,
    epochs: 15,
    epochs2: 20,
    lr: 0.02,
    start: 50,
    minMatch: 2,
    fresh: false,
    noStage3: false,
  };
  const pipe = runPipeline(draws, examples, trainEnd, pipelineCfg, "reg", cfg, createRng(1), true);
  const gd1 = evaluate(pipe.net1, testExamples, draws, cfg, trainEnd);
  const gd3 = evaluate(pipe.net2, testExamples, draws, cfg, trainEnd);
  const freq = evaluateFrequencyBaseline(draws, testExamples, cfg);

  assert.equal(gd1.size, 30);
  assert.equal(gd1.average, 0.7);
  assert.deepEqual(gd1.counts, [12, 15, 3, 0, 0, 0, 0]);
  assert.ok(Math.abs(gd3.average - 0.6333333333333333) < 1e-12);
  assert.deepEqual(gd3.counts, [17, 8, 4, 1, 0, 0, 0]);
  assert.equal(freq.average, 0.8);
  assert.deepEqual(freq.counts, [13, 11, 5, 1, 0, 0, 0]);
});

test("regression CLI: retrain + predict round-trip on fixture with --no-log", () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "retrain-reg-"));
  const modelPath = path.join(tmpDir, "model.json");
  try {
    const trainOut = execFileSync(
      process.execPath,
      [
        "scripts/analysis/pick645-retrain.js",
        `--data=${FIXTURE_PATH}`,
        "--holdout=20",
        "--start=50",
        "--hidden=16",
        "--epochs=10",
        "--epochs2=10",
        "--seed=1",
        "--no-log",
        `--model=${modelPath}`,
      ],
      { encoding: "utf8" },
    );
    assert.match(trainOut, /KIEM TRA NGOAI MAU \(KET LUAN CHINH\)/);
    assert.match(trainOut, /SO SANH NGOAI MAU \(20 ky\):/);
    assert.match(trainOut, /CANH BAO: Ket qua ngoai mau khong khac ngau nhien/);
    assert.match(trainOut, /walk-forward \(xem docs\/results_phase2_1\.md\)/);

    const predictOut = execFileSync(
      process.execPath,
      [
        "scripts/analysis/pick645-retrain.js",
        `--data=${FIXTURE_PATH}`,
        "--hidden=16",
        "--no-log",
        "--predict",
        `--model=${modelPath}`,
      ],
      { encoding: "utf8" },
    );
    assert.match(predictOut, /Du doan: \d{2} - \d{2} - \d{2} - \d{2} - \d{2} - \d{2}/);
    assert.match(predictOut, /walk-forward \(xem docs\/results_phase2_1\.md\)/);

    const quietOut = execFileSync(
      process.execPath,
      [
        "scripts/analysis/pick645-retrain.js",
        `--data=${FIXTURE_PATH}`,
        "--hidden=16",
        "--no-log",
        "--quiet-notice",
        "--predict",
        `--model=${modelPath}`,
      ],
      { encoding: "utf8" },
    );
    assert.doesNotMatch(quietOut, /walk-forward \(xem docs\/results_phase2_1\.md\)/);
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});
