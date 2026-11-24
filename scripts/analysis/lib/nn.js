import { createRng } from "./rng.js";

// Cua so tham chieu de chuan hoa theo fan-in: voi window <= 18 hanh vi giu nguyen;
// window lon hon thi khoi tao trong so va buoc hoc lop dau duoc giam tuong ung.
export const REFERENCE_WINDOW = 18;

/**
 * Create a 1-hidden-layer MLP with sparse multi-hot input and linear output.
 */
export function createNetwork(inputSize, hiddenSize, outputSize, mainMax, scale = 0.1, randFn = createRng(1)) {
  const window = inputSize / mainMax;
  const fanInFactor = Math.min(1, REFERENCE_WINDOW / window);
  const initScale = scale * Math.sqrt(fanInFactor);
  const rand = () => (randFn() * 2 - 1) * initScale;
  const randOut = () => (randFn() * 2 - 1) * scale;
  return {
    inputSize,
    hiddenSize,
    outputSize,
    lr1Factor: fanInFactor,
    W1T: Array.from({ length: inputSize }, () => Float64Array.from({ length: hiddenSize }, rand)),
    b1: new Float64Array(hiddenSize),
    W2: Array.from({ length: outputSize }, () => Float64Array.from({ length: hiddenSize }, randOut)),
    b2: new Float64Array(outputSize),
  };
}

/**
 * Deep-clone network weights into fresh Float64Arrays.
 */
export function cloneNetwork(net) {
  return {
    inputSize: net.inputSize,
    hiddenSize: net.hiddenSize,
    outputSize: net.outputSize,
    lr1Factor: net.lr1Factor,
    W1T: net.W1T.map((row) => Float64Array.from(row)),
    b1: Float64Array.from(net.b1),
    W2: net.W2.map((row) => Float64Array.from(row)),
    b2: Float64Array.from(net.b2),
  };
}

/**
 * Validate and convert deserialized JSON network weights back into Float64Arrays.
 */
export function restoreNetwork(net, inputSize, hiddenSize, outputSize) {
  const vector = (value, size) => {
    if (!value || Object.keys(value).length !== size) throw new Error("Model co trong so khong hop le; hay train lai model.");
    const raw = Array.isArray(value) || ArrayBuffer.isView(value) ? Array.from(value) : Array.from({ length: size }, (_, i) => value[i]);
    if (raw.length !== size || raw.some((weight) => typeof weight !== "number" || !Number.isFinite(weight))) {
      throw new Error("Model co trong so khong hop le; hay train lai model.");
    }
    return Float64Array.from(raw);
  };
  if (
    net?.inputSize !== inputSize ||
    net?.hiddenSize !== hiddenSize ||
    net?.outputSize !== outputSize ||
    !Array.isArray(net.W1T) ||
    net.W1T.length !== inputSize ||
    !Array.isArray(net.W2) ||
    net.W2.length !== outputSize
  ) {
    throw new Error("Model co trong so khong hop le; hay train lai model.");
  }
  return {
    ...net,
    W1T: net.W1T.map((row) => vector(row, hiddenSize)),
    W2: net.W2.map((row) => vector(row, hiddenSize)),
    b1: vector(net.b1, hiddenSize),
    b2: vector(net.b2, outputSize),
  };
}

/**
 * Run a forward pass using sparse active input indices.
 */
export function forward(net, active) {
  const { hiddenSize, outputSize } = net;
  const a1 = Float64Array.from(net.b1);
  for (let p = 0; p < active.length; p += 1) {
    const row = net.W1T[active[p]];
    for (let j = 0; j < hiddenSize; j += 1) a1[j] += row[j];
  }
  for (let j = 0; j < hiddenSize; j += 1) a1[j] = 1 / (1 + Math.exp(-a1[j]));

  const out = new Float64Array(outputSize);
  for (let i = 0; i < outputSize; i += 1) {
    const row = net.W2[i];
    let z = net.b2[i];
    for (let j = 0; j < hiddenSize; j += 1) z += row[j] * a1[j];
    out[i] = z; // dau ra TUYEN TINH (hoi quy 0/1)
  }
  return { a1, out };
}

/**
 * Perform one SGD step under MSE loss and return mean squared error for the sample.
 */
export function trainStep(net, active, y, lr) {
  const { hiddenSize, outputSize } = net;
  const { a1, out } = forward(net, active);

  const d2 = new Float64Array(outputSize);
  let loss = 0;
  for (let i = 0; i < outputSize; i += 1) {
    d2[i] = out[i] - y[i];
    loss += d2[i] * d2[i];
  }

  // d1 phai tinh bang W2 TRUOC khi cap nhat W2.
  const d1 = new Float64Array(hiddenSize);
  for (let i = 0; i < outputSize; i += 1) {
    const row = net.W2[i];
    const di = d2[i];
    for (let j = 0; j < hiddenSize; j += 1) d1[j] += di * row[j];
  }
  for (let j = 0; j < hiddenSize; j += 1) d1[j] *= a1[j] * (1 - a1[j]);

  for (let i = 0; i < outputSize; i += 1) {
    const row = net.W2[i];
    const step = lr * d2[i];
    for (let j = 0; j < hiddenSize; j += 1) row[j] -= step * a1[j];
    net.b2[i] -= step;
  }
  const lr1 = lr * net.lr1Factor;
  for (let p = 0; p < active.length; p += 1) {
    const row = net.W1T[active[p]];
    for (let j = 0; j < hiddenSize; j += 1) row[j] -= lr1 * d1[j];
  }
  for (let j = 0; j < hiddenSize; j += 1) net.b1[j] -= lr * d1[j];

  return loss / outputSize;
}

/**
 * Fisher-Yates shuffle in place using the supplied PRNG function.
 */
export function shuffleInPlace(array, randFn = createRng(1)) {
  for (let i = array.length - 1; i > 0; i -= 1) {
    const j = Math.floor(randFn() * (i + 1));
    [array[i], array[j]] = [array[j], array[i]];
  }
}

/**
 * Train the network for `epochs` passes over `examples` and log checkpoint MSE.
 */
export function trainNetwork(net, examples, epochs, lr, label, randFn = createRng(1), quiet = false) {
  if (!quiet) console.log(`\n[${label}] Huan luyen tren ${examples.length} vi du, ${epochs} epoch...`);
  const order = examples.map((_, i) => i);
  const checkpoint = Math.max(1, Math.floor(epochs / 4));
  for (let epoch = 0; epoch < epochs; epoch += 1) {
    shuffleInPlace(order, randFn);
    let epochLoss = 0;
    for (const idx of order) epochLoss += trainStep(net, examples[idx].active, examples[idx].y, lr);
    if (!quiet && (epoch === 0 || (epoch + 1) % checkpoint === 0 || epoch === epochs - 1)) {
      console.log(`  [${label}] epoch ${epoch + 1}/${epochs} - MSE: ${(epochLoss / Math.max(order.length, 1)).toFixed(6)}`);
    }
  }
}
