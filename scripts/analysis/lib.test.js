import test from "node:test";
import assert from "node:assert/strict";
import { createRng, meanAndStd } from "./lib/rng.js";
import { createNetwork, cloneNetwork, restoreNetwork, forward, trainStep, trainNetwork } from "./lib/nn.js";
import { encodeWindow, bestCombination, randomMatchDistribution } from "./lib/evaluate.js";
import { evaluateFrequencyBaseline } from "./lib/baselines.js";
import { getGameConfig } from "./lib/gameConfig.js";

test("rng.js: deterministic per seed, distinct across seeds, values in [0, 1)", () => {
  const a1 = createRng(123);
  const a2 = createRng(123);
  const b = createRng(124);
  const seqA1 = Array.from({ length: 20 }, () => a1());
  const seqA2 = Array.from({ length: 20 }, () => a2());
  const seqB = Array.from({ length: 20 }, () => b());

  assert.deepEqual(seqA1, seqA2);
  assert.notDeepEqual(seqA1, seqB);
  for (const v of seqA1) {
    assert.ok(v >= 0 && v < 1, `Expected [0, 1), got ${v}`);
  }
  const stats = meanAndStd([1, 2, 3]);
  assert.equal(stats.mean, 2);
  assert.equal(stats.std, 1);
});

test("nn.js: analytic SGD gradients match finite-difference numerical gradients", () => {
  const net = createNetwork(6, 3, 4, 6, 0.2, createRng(7));
  const active = new Int32Array([0, 3]);
  const y = new Float64Array([1, 0, 1, 0]);
  const lr = 0.01;
  const eps = 1e-6;

  function computeLoss(n) {
    const { out } = forward(n, active);
    let loss = 0;
    for (let i = 0; i < out.length; i += 1) loss += (out[i] - y[i]) ** 2;
    // Note: trainStep uses d2 = out - y, which is d/d(out) of 0.5 * sum((out - y)^2).
    return 0.5 * loss;
  }

  const ref = cloneNetwork(net);
  const updated = cloneNetwork(net);
  trainStep(updated, active, y, lr);

  const checkWeight = (getter, setter, label) => {
    const orig = getter(ref);
    setter(ref, orig + eps);
    const lPlus = computeLoss(ref);
    setter(ref, orig - eps);
    const lMinus = computeLoss(ref);
    setter(ref, orig);
    const numGrad = (lPlus - lMinus) / (2 * eps);
    const analyticGrad = (orig - getter(updated)) / lr;
    assert.ok(Math.abs(numGrad - analyticGrad) < 1e-6, `${label}: num=${numGrad} vs analytic=${analyticGrad}`);
  };

  for (let i = 0; i < 4; i += 1) {
    checkWeight((n) => n.b2[i], (n, v) => { n.b2[i] = v; }, `b2[${i}]`);
    for (let j = 0; j < 3; j += 1) {
      checkWeight((n) => n.W2[i][j], (n, v) => { n.W2[i][j] = v; }, `W2[${i}][${j}]`);
    }
  }
  for (let j = 0; j < 3; j += 1) {
    checkWeight((n) => n.b1[j], (n, v) => { n.b1[j] = v; }, `b1[${j}]`);
    for (const p of active) {
      checkWeight((n) => n.W1T[p][j], (n, v) => { n.W1T[p][j] = v; }, `W1T[${p}][${j}]`);
    }
  }
});

test("nn.js: small network reduces MSE on toy problem; cloneNetwork and restoreNetwork validate properly", () => {
  const net = createNetwork(4, 6, 4, 4, 0.2, createRng(1));
  const examples = [
    { active: new Int32Array([0, 1]), y: new Float64Array([1, 1, 0, 0]) },
    { active: new Int32Array([2, 3]), y: new Float64Array([0, 0, 1, 1]) },
  ];
  const initialLoss = examples.reduce((s, e) => {
    const { out } = forward(net, e.active);
    return s + out.reduce((acc, v, i) => acc + (v - e.y[i]) ** 2, 0) / 4;
  }, 0) / 2;

  trainNetwork(net, examples, 250, 0.1, "toy", createRng(1), true);
  const finalLoss = examples.reduce((s, e) => {
    const { out } = forward(net, e.active);
    return s + out.reduce((acc, v, i) => acc + (v - e.y[i]) ** 2, 0) / 4;
  }, 0) / 2;
  assert.ok(finalLoss < initialLoss * 0.1, `Expected sharp loss drop: ${initialLoss} -> ${finalLoss}`);

  const cloned = cloneNetwork(net);
  cloned.b1[0] += 99;
  assert.notEqual(cloned.b1[0], net.b1[0]);

  const jsonRoundTrip = JSON.parse(JSON.stringify(net));
  const restored = restoreNetwork(jsonRoundTrip, 4, 6, 4);
  assert.equal(restored.W1T[0][0], net.W1T[0][0]);

  assert.throws(() => restoreNetwork({ ...jsonRoundTrip, hiddenSize: 99 }, 4, 6, 4));
  jsonRoundTrip.b1[0] = null;
  assert.throws(() => restoreNetwork(jsonRoundTrip, 4, 6, 4));
});

test("evaluate.js: encodeWindow indices, randomMatchDistribution sums to 1, bestCombination skips historySet", () => {
  const draws = [
    { main: [1, 5, 10, 20, 35, 45] },
    { main: [2, 6, 11, 21, 36, 44] },
  ];
  const encoded = encodeWindow(draws, 2, 2, 45, 6);
  assert.deepEqual(Array.from(encoded), [0, 4, 9, 19, 34, 44, 46, 50, 55, 65, 80, 88]);

  for (const code of ["535", "645", "655"]) {
    const cfg = getGameConfig(code);
    const dist = randomMatchDistribution(cfg.mainMax, cfg.mainCount);
    const total = dist.reduce((a, b) => a + b, 0);
    assert.ok(Math.abs(total - 1) < 1e-12, `Game ${code} distribution sum=${total}`);
  }

  const out = new Float64Array(45).fill(0);
  // Make numbers 1..10 have highest scores (descending)
  for (let i = 0; i < 10; i += 1) out[i] = 10 - i;
  const firstPick = bestCombination(out, new Set(), 45, 6);
  const firstKey = [...firstPick.numbers].sort((a, b) => a - b).join("-");
  const secondPick = bestCombination(out, new Set([firstKey]), 45, 6);
  const secondKey = [...secondPick.numbers].sort((a, b) => a - b).join("-");
  assert.notEqual(firstKey, secondKey);
});

test("baselines.js: evaluateFrequencyBaseline does not peek at future draws", () => {
  const gameCfg = getGameConfig("645");
  const baseDraws = [
    { term: "1", main: [1, 2, 3, 4, 5, 6] },
    { term: "2", main: [1, 2, 3, 4, 5, 7] },
    { term: "3", main: [1, 2, 3, 4, 6, 8] },
    { term: "4", main: [1, 2, 3, 5, 6, 9] },
    { term: "5", main: [10, 11, 12, 13, 14, 15] },
  ];
  const mutatedFuture = baseDraws.map((d, idx) =>
    idx === 4 ? { term: "5", main: [20, 21, 22, 23, 24, 25] } : d,
  );
  // Predict draw index 3 (term "4") where actual=[1,2,3,5,6,9] and only draws 0..2 are in past.
  const ex = [{ t: 3, actual: baseDraws[3].main }];
  const r1 = evaluateFrequencyBaseline(baseDraws, ex, gameCfg);
  const r2 = evaluateFrequencyBaseline(mutatedFuture, ex, gameCfg);
  assert.deepEqual(r1, r2);
  // Top-6 from draws 0..2: 1(3),2(3),3(3),4(3),5(2),6(2) -> matches [1,2,3,5,6] = 5
  assert.equal(r1.matches[0], 5);
});
