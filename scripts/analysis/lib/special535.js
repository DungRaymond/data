import { DEFAULT_HYPERPARAMS } from "./gameConfig.js";
import { createNetwork, shuffleInPlace } from "./nn.js";
import { createRng } from "./rng.js";
import { encodeWindow, topNumbers } from "./encoding.js";

function restoreSpecialWeights(net, hiddenSize, specialMax) {
  if (
    net?.hiddenSize !== hiddenSize ||
    !Array.isArray(net.inputWeights) ||
    !Array.isArray(net.weights) ||
    net.weights.length !== specialMax
  ) {
    throw new Error("Model so dac biet khong hop le; hay train lai model.");
  }
  const vector = (value, size) =>
    Float64Array.from(
      Array.isArray(value) || ArrayBuffer.isView(value)
        ? value
        : Array.from({ length: size }, (_, i) => value?.[i]),
    );
  const weights = net.weights.map((row) =>
    Float64Array.from(
      Array.isArray(row) || ArrayBuffer.isView(row)
        ? row
        : Array.from({ length: hiddenSize }, (_, i) => row[i]),
    ),
  );
  const inputWeights = net.inputWeights.map((row) => vector(row, hiddenSize));
  const hiddenBias = vector(net.hiddenBias, hiddenSize);
  const bias = vector(net.bias, specialMax);
  if (
    inputWeights.some((row) => row.length !== hiddenSize || row.some((value) => !Number.isFinite(value))) ||
    weights.some((row) => row.length !== hiddenSize || row.some((value) => !Number.isFinite(value))) ||
    hiddenBias.some((value) => !Number.isFinite(value)) ||
    bias.some((value) => !Number.isFinite(value))
  ) {
    throw new Error("Model so dac biet khong hop le; hay train lai model.");
  }
  return { hiddenSize, inputWeights, hiddenBias, weights, bias };
}

function createSpecialNetwork(inputSize, hiddenSize, gameCfg, randFn = createRng(1)) {
  const base = createNetwork(inputSize, hiddenSize, gameCfg.specialMax, gameCfg.mainMax, 0.1, randFn);
  return { hiddenSize, inputWeights: base.W1T, hiddenBias: base.b1, weights: base.W2, bias: base.b2 };
}

function specialForward(net, active) {
  const hidden = Float64Array.from(net.hiddenBias);
  for (const index of active) for (let j = 0; j < net.hiddenSize; j += 1) hidden[j] += net.inputWeights[index][j];
  for (let j = 0; j < net.hiddenSize; j += 1) {
    const z = hidden[j] < -30 ? -30 : hidden[j] > 30 ? 30 : hidden[j];
    hidden[j] = 1 / (1 + Math.exp(-z));
  }
  const logits = Float64Array.from(
    net.bias,
    (bias, k) => bias + net.weights[k].reduce((sum, weight, j) => sum + weight * hidden[j], 0),
  );
  const max = Math.max(...logits);
  const exp = Float64Array.from(logits, (value) => Math.exp(value - max));
  const total = exp.reduce((sum, value) => sum + value, 0);
  return { hidden, output: Float64Array.from(exp, (value) => value / total) };
}

function trainSpecial(net, examples, epochs, lr, specialMax, randFn = createRng(1)) {
  const order = examples.map((_, i) => i);
  for (let epoch = 0; epoch < epochs; epoch += 1) {
    shuffleInPlace(order, randFn);
    for (const i of order) {
      const { hidden, output } = specialForward(net, examples[i].active);
      const target = examples[i].special - 1;
      const error = output.map((value, k) => value - (k === target ? 1 : 0));
      const delta = new Float64Array(net.hiddenSize);
      for (let k = 0; k < specialMax; k += 1) {
        for (let j = 0; j < net.hiddenSize; j += 1) delta[j] += error[k] * net.weights[k][j];
      }
      for (let j = 0; j < net.hiddenSize; j += 1) delta[j] *= hidden[j] * (1 - hidden[j]);
      for (let k = 0; k < specialMax; k += 1) {
        for (let j = 0; j < net.hiddenSize; j += 1) net.weights[k][j] -= lr * error[k] * hidden[j];
        net.bias[k] -= lr * error[k];
      }
      for (let p = 0; p < examples[i].active.length; p += 1) {
        const row = net.inputWeights[examples[i].active[p]];
        for (let j = 0; j < net.hiddenSize; j += 1) row[j] -= lr * delta[j];
      }
      for (let j = 0; j < net.hiddenSize; j += 1) net.hiddenBias[j] -= lr * delta[j];
    }
  }
}

function buildSpecialExamples(draws, window, gameCfg) {
  return draws.slice(window).map((draw, index) => ({
    active: encodeWindow(draws, index + window, window, gameCfg.mainMax, gameCfg.mainCount),
    special: draw.special,
  }));
}

/**
 * Create special-number train/predict hooks for `runRetrainCli` (Lotto 5/35).
 */
export function createSpecialHooks(gameCfg) {
  const specialMax = gameCfg.specialMax;
  return {
    train(draws, cfg, randFn = createRng(1)) {
      const specialNet = createSpecialNetwork(cfg.window * gameCfg.mainMax, cfg.hidden, gameCfg, randFn);
      trainSpecial(
        specialNet,
        buildSpecialExamples(draws, cfg.window, gameCfg),
        cfg.epochs,
        cfg.lr,
        specialMax,
        randFn,
      );
      return specialNet;
    },
    predict(rawSpecialNet, hiddenSize, windowVec) {
      const specialNet = restoreSpecialWeights(rawSpecialNet, hiddenSize, specialMax);
      return topNumbers(specialForward(specialNet, windowVec).output, 1)[0];
    },
    predictNext(specialNet, windowVec) {
      return topNumbers(specialForward(specialNet, windowVec).output, 1)[0];
    },
  };
}

/**
 * Train the legacy softmax NN on `draws[0 .. endExclusive - 1]` and predict the next special ball.
 */
export function predictLegacySpecial535(draws, gameCfg, options = {}) {
  const cfg = {
    window: options.window ?? DEFAULT_HYPERPARAMS.window,
    hidden: options.hidden ?? DEFAULT_HYPERPARAMS.hidden,
    epochs: options.epochs ?? DEFAULT_HYPERPARAMS.epochs,
    lr: options.lr ?? DEFAULT_HYPERPARAMS.lr,
    seed: options.seed ?? DEFAULT_HYPERPARAMS.seed,
  };
  const usedDraws = options.endExclusive !== undefined ? draws.slice(0, options.endExclusive) : draws;
  if (usedDraws.length <= cfg.window) {
    throw new Error(`Can it nhat ${cfg.window + 1} ky de du doan so dac biet (hien co ${usedDraws.length}).`);
  }
  const hooks = createSpecialHooks(gameCfg);
  const specialNet = hooks.train(usedDraws, cfg, createRng(cfg.seed));
  const nextWindow = encodeWindow(
    usedDraws,
    usedDraws.length,
    cfg.window,
    gameCfg.mainMax,
    gameCfg.mainCount,
  );
  return hooks.predictNext(specialNet, nextWindow);
}
