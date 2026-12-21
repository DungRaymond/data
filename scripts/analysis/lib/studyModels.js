import { createRng } from "./rng.js";

function sigmoid(z) {
  const c = z < -30 ? -30 : z > 30 ? 30 : z;
  return 1 / (1 + Math.exp(-c));
}

/**
 * Compute per-feature mean and std strictly from rows `[startRow, endRow)`.
 */
export function fitStandardizer(features, startRow, endRow, D) {
  const count = Math.max(1, endRow - startRow);
  const mean = new Float64Array(D);
  const std = new Float64Array(D);

  for (let r = startRow; r < endRow; r += 1) {
    const base = r * D;
    for (let d = 0; d < D; d += 1) mean[d] += features[base + d];
  }
  for (let d = 0; d < D; d += 1) mean[d] /= count;

  for (let r = startRow; r < endRow; r += 1) {
    const base = r * D;
    for (let d = 0; d < D; d += 1) {
      const diff = features[base + d] - mean[d];
      std[d] += diff * diff;
    }
  }
  for (let d = 0; d < D; d += 1) {
    const s = Math.sqrt(std[d] / count);
    std[d] = s > 1e-8 ? s : 1;
  }
  return { mean, std, D };
}

function solveLinearSystem(A, b) {
  const n = b.length;
  const M = Array.from({ length: n }, (_, i) => {
    const row = new Float64Array(n + 1);
    for (let j = 0; j < n; j += 1) row[j] = A[i][j];
    row[n] = b[i];
    return row;
  });

  for (let col = 0; col < n; col += 1) {
    let pivot = col;
    let maxAbs = Math.abs(M[col][col]);
    for (let r = col + 1; r < n; r += 1) {
      const v = Math.abs(M[r][col]);
      if (v > maxAbs) {
        maxAbs = v;
        pivot = r;
      }
    }
    if (pivot !== col) {
      const tmp = M[col];
      M[col] = M[pivot];
      M[pivot] = tmp;
    }
    const diag = M[col][col];
    if (Math.abs(diag) < 1e-12) continue;

    for (let r = col + 1; r < n; r += 1) {
      const factor = M[r][col] / diag;
      if (factor === 0) continue;
      for (let c = col; c <= n; c += 1) M[r][c] -= factor * M[col][c];
    }
  }

  const x = new Float64Array(n);
  for (let i = n - 1; i >= 0; i -= 1) {
    let sum = M[i][n];
    for (let j = i + 1; j < n; j += 1) sum -= M[i][j] * x[j];
    x[i] = Math.abs(M[i][i]) < 1e-12 ? 0 : sum / M[i][i];
  }
  return x;
}

/**
 * L2-regularized Logistic Regression trained via IRLS / Newton-Raphson.
 */
export class LogisticModel {
  constructor(options = {}) {
    this.lambda = options.lambda ?? 1.0;
    this.maxIter = options.maxIter ?? 10;
    this.weights = null;
    this.stdInfo = null;
  }

  fit(features, labels, startRow, endRow, D) {
    this.stdInfo = fitStandardizer(features, startRow, endRow, D);
    const { mean, std } = this.stdInfo;
    const P = D + 1;
    const w = new Float64Array(P);
    const xBuf = new Float64Array(P);
    xBuf[0] = 1;

    for (let iter = 0; iter < this.maxIter; iter += 1) {
      const H = Array.from({ length: P }, () => new Float64Array(P));
      const g = new Float64Array(P);

      for (let r = startRow; r < endRow; r += 1) {
        const base = r * D;
        let z = w[0];
        for (let d = 0; d < D; d += 1) {
          const xv = (features[base + d] - mean[d]) / std[d];
          xBuf[d + 1] = xv;
          z += w[d + 1] * xv;
        }
        const p = sigmoid(z);
        const weight = Math.max(1e-6, p * (1 - p));
        const err = labels[r] - p;

        for (let i = 0; i < P; i += 1) {
          g[i] += err * xBuf[i];
          const wi = weight * xBuf[i];
          for (let j = i; j < P; j += 1) {
            H[i][j] += wi * xBuf[j];
          }
        }
      }

      for (let i = 0; i < P; i += 1) {
        for (let j = 0; j < i; j += 1) H[i][j] = H[j][i];
        if (i > 0) {
          H[i][i] += this.lambda;
          g[i] -= this.lambda * w[i];
        }
      }

      const delta = solveLinearSystem(H, g);
      let maxStep = 0;
      for (let i = 0; i < P; i += 1) {
        w[i] += delta[i];
        const ad = Math.abs(delta[i]);
        if (ad > maxStep) maxStep = ad;
      }
      if (maxStep < 1e-6) break;
    }

    this.weights = w;
    return this;
  }

  predictRow(features, rowIdx) {
    const { mean, std, D } = this.stdInfo;
    const base = rowIdx * D;
    let z = this.weights[0];
    for (let d = 0; d < D; d += 1) {
      z += this.weights[d + 1] * ((features[base + d] - mean[d]) / std[d]);
    }
    return sigmoid(z);
  }
}

function computeQuantileThresholds(features, startRow, endRow, D, numBins) {
  const nRows = endRow - startRow;
  const thresholdsPerFeat = new Array(D);
  const sampleStep = Math.max(1, Math.floor(nRows / 2000));

  for (let d = 0; d < D; d += 1) {
    const vals = [];
    for (let r = startRow; r < endRow; r += sampleStep) {
      vals.push(features[r * D + d]);
    }
    vals.sort((a, b) => a - b);
    const edges = [];
    for (let b = 1; b < numBins; b += 1) {
      const idx = Math.min(vals.length - 1, Math.floor((b * vals.length) / numBins));
      const v = vals[idx];
      if (edges.length === 0 || v > edges[edges.length - 1] + 1e-12) {
        edges.push(v);
      }
    }
    thresholdsPerFeat[d] = edges;
  }
  return thresholdsPerFeat;
}

function findBin(value, edges) {
  let lo = 0;
  let hi = edges.length;
  while (lo < hi) {
    const mid = (lo + hi) >>> 1;
    if (value <= edges[mid]) hi = mid;
    else lo = mid + 1;
  }
  return lo;
}

/**
 * XGBoost-style Histogram Gradient Boosted Depth-2 Trees for binary log-loss.
 */
export class GBDTModel {
  constructor(options = {}) {
    this.nEstimators = options.nEstimators ?? 20;
    this.learningRate = options.learningRate ?? 0.1;
    this.lambda = options.lambda ?? 5.0;
    this.minChildWeight = options.minChildWeight ?? 5.0;
    this.numBins = options.numBins ?? 16;
    this.baseMargin = 0;
    this.trees = [];
    this.D = 0;
  }

  fit(features, labels, startRow, endRow, D) {
    this.D = D;
    const nRows = endRow - startRow;
    let pos = 0;
    for (let r = startRow; r < endRow; r += 1) pos += labels[r];
    const pMean = Math.min(1 - 1e-5, Math.max(1e-5, pos / Math.max(1, nRows)));
    this.baseMargin = Math.log(pMean / (1 - pMean));

    const thresholdsPerFeat = computeQuantileThresholds(features, startRow, endRow, D, this.numBins);
    const binned = new Uint8Array(nRows * D);
    for (let i = 0; i < nRows; i += 1) {
      const srcBase = (startRow + i) * D;
      const dstBase = i * D;
      for (let d = 0; d < D; d += 1) {
        binned[dstBase + d] = findBin(features[srcBase + d], thresholdsPerFeat[d]);
      }
    }

    const margins = new Float64Array(nRows).fill(this.baseMargin);
    const grads = new Float64Array(nRows);
    const hess = new Float64Array(nRows);
    const indices = new Int32Array(nRows);
    for (let i = 0; i < nRows; i += 1) indices[i] = i;

    this.trees = [];
    const buildNode = (nodeIndices, startIdx, endIdx, depth) => {
      let sumG = 0;
      let sumH = 0;
      for (let k = startIdx; k < endIdx; k += 1) {
        const idx = nodeIndices[k];
        sumG += grads[idx];
        sumH += hess[idx];
      }
      const leafVal = -sumG / (sumH + this.lambda);
      if (depth >= 2 || endIdx - startIdx < 2 * this.minChildWeight) {
        return { isLeaf: true, value: leafVal };
      }

      const parentScore = (sumG * sumG) / (sumH + this.lambda);
      let bestGain = 1e-6;
      let bestFeat = -1;
      let bestBin = -1;

      for (let d = 0; d < D; d += 1) {
        const edges = thresholdsPerFeat[d];
        const nBins = edges.length + 1;
        if (nBins < 2) continue;
        const binG = new Float64Array(nBins);
        const binH = new Float64Array(nBins);

        for (let k = startIdx; k < endIdx; k += 1) {
          const idx = nodeIndices[k];
          const b = binned[idx * D + d];
          binG[b] += grads[idx];
          binH[b] += hess[idx];
        }

        let leftG = 0;
        let leftH = 0;
        for (let b = 0; b < edges.length; b += 1) {
          leftG += binG[b];
          leftH += binH[b];
          const rightG = sumG - leftG;
          const rightH = sumH - leftH;
          if (leftH < this.minChildWeight || rightH < this.minChildWeight) continue;
          const gain =
            0.5 *
            ((leftG * leftG) / (leftH + this.lambda) +
              (rightG * rightG) / (rightH + this.lambda) -
              parentScore);
          if (gain > bestGain) {
            bestGain = gain;
            bestFeat = d;
            bestBin = b;
          }
        }
      }

      if (bestFeat === -1) {
        return { isLeaf: true, value: leafVal };
      }

      // In-place partition of nodeIndices[startIdx..endIdx) around bestBin
      let l = startIdx;
      let r = endIdx - 1;
      while (l <= r) {
        while (l <= r && binned[nodeIndices[l] * D + bestFeat] <= bestBin) l += 1;
        while (l <= r && binned[nodeIndices[r] * D + bestFeat] > bestBin) r -= 1;
        if (l < r) {
          const tmp = nodeIndices[l];
          nodeIndices[l] = nodeIndices[r];
          nodeIndices[r] = tmp;
          l += 1;
          r -= 1;
        }
      }
      const splitPos = l;
      return {
        isLeaf: false,
        feat: bestFeat,
        threshold: thresholdsPerFeat[bestFeat][bestBin],
        left: buildNode(nodeIndices, startIdx, splitPos, depth + 1),
        right: buildNode(nodeIndices, splitPos, endIdx, depth + 1),
      };
    };

    const evalTree = (node, rowOffset) => {
      let cur = node;
      while (!cur.isLeaf) {
        cur = features[rowOffset + cur.feat] <= cur.threshold ? cur.left : cur.right;
      }
      return cur.value;
    };

    for (let m = 0; m < this.nEstimators; m += 1) {
      for (let i = 0; i < nRows; i += 1) {
        const p = sigmoid(margins[i]);
        grads[i] = p - labels[startRow + i];
        hess[i] = Math.max(1e-6, p * (1 - p));
      }
      const tree = buildNode(indices, 0, nRows, 0);
      this.trees.push(tree);
      for (let i = 0; i < nRows; i += 1) {
        margins[i] += this.learningRate * evalTree(tree, (startRow + i) * D);
      }
    }
    return this;
  }

  predictRow(features, rowIdx) {
    const base = rowIdx * this.D;
    let margin = this.baseMargin;
    for (const tree of this.trees) {
      let cur = tree;
      while (!cur.isLeaf) {
        cur = features[base + cur.feat] <= cur.threshold ? cur.left : cur.right;
      }
      margin += this.learningRate * cur.value;
    }
    return sigmoid(margin);
  }
}

/**
 * Compact 2-layer MLP (`D -> hidden (tanh) -> 1 (sigmoid)`) trained with deterministic SGD.
 */
export class FeatureMLPModel {
  constructor(options = {}) {
    this.hidden = options.hidden ?? 12;
    this.epochs = options.epochs ?? 4;
    this.lr = options.lr ?? 0.01;
    this.l2 = options.l2 ?? 1e-4;
    this.seed = options.seed ?? 1;
    this.stdInfo = null;
    this.W1 = null;
    this.b1 = null;
    this.W2 = null;
    this.b2 = 0;
  }

  fit(features, labels, startRow, endRow, D, seedOverride) {
    this.stdInfo = fitStandardizer(features, startRow, endRow, D);
    const { mean, std } = this.stdInfo;
    const H = this.hidden;
    const rng = createRng(seedOverride ?? this.seed);

    const scale1 = Math.sqrt(1 / D);
    const scale2 = Math.sqrt(1 / H);
    const W1 = new Float64Array(H * D);
    const b1 = new Float64Array(H);
    const W2 = new Float64Array(H);
    let b2 = 0;

    for (let i = 0; i < W1.length; i += 1) W1[i] = (rng() * 2 - 1) * scale1;
    for (let h = 0; h < H; h += 1) W2[h] = (rng() * 2 - 1) * scale2;

    const nRows = endRow - startRow;
    const order = new Int32Array(nRows);
    for (let i = 0; i < nRows; i += 1) order[i] = startRow + i;

    const x = new Float64Array(D);
    const hid = new Float64Array(H);

    for (let ep = 0; ep < this.epochs; ep += 1) {
      for (let i = nRows - 1; i > 0; i -= 1) {
        const j = Math.floor(rng() * (i + 1));
        const tmp = order[i];
        order[i] = order[j];
        order[j] = tmp;
      }

      for (let k = 0; k < nRows; k += 1) {
        const r = order[k];
        const base = r * D;
        for (let d = 0; d < D; d += 1) {
          x[d] = (features[base + d] - mean[d]) / std[d];
        }

        let zOut = b2;
        for (let h = 0; h < H; h += 1) {
          let z = b1[h];
          const wOff = h * D;
          for (let d = 0; d < D; d += 1) z += W1[wOff + d] * x[d];
          const act = Math.tanh(z);
          hid[h] = act;
          zOut += W2[h] * act;
        }
        const p = sigmoid(zOut);
        const dzOut = p - labels[r];

        b2 -= this.lr * dzOut;
        for (let h = 0; h < H; h += 1) {
          const w2Old = W2[h];
          W2[h] -= this.lr * (dzOut * hid[h] + this.l2 * w2Old);
          const dzH = dzOut * w2Old * (1 - hid[h] * hid[h]);
          b1[h] -= this.lr * dzH;
          const wOff = h * D;
          for (let d = 0; d < D; d += 1) {
            W1[wOff + d] -= this.lr * (dzH * x[d] + this.l2 * W1[wOff + d]);
          }
        }
      }
    }

    this.W1 = W1;
    this.b1 = b1;
    this.W2 = W2;
    this.b2 = b2;
    return this;
  }

  predictRow(features, rowIdx) {
    const { mean, std, D } = this.stdInfo;
    const base = rowIdx * D;
    const H = this.hidden;
    let zOut = this.b2;
    for (let h = 0; h < H; h += 1) {
      let z = this.b1[h];
      const wOff = h * D;
      for (let d = 0; d < D; d += 1) {
        z += this.W1[wOff + d] * ((features[base + d] - mean[d]) / std[d]);
      }
      zOut += this.W2[h] * Math.tanh(z);
    }
    return sigmoid(zOut);
  }
}

/**
 * Predict the single highest-scoring candidate number `1..N` at draw `t`.
 */
export function predictTop1(model, dataset, t) {
  const { N, features } = dataset;
  const baseRow = t * N;
  let bestNum = 1;
  let bestScore = -Infinity;
  for (let n = 1; n <= N; n += 1) {
    const score = model.predictRow(features, baseRow + (n - 1));
    if (score > bestScore) {
      bestScore = score;
      bestNum = n;
    }
  }
  return bestNum;
}

/**
 * Score all candidate numbers `1..N` on `dataset.nextFeatures`, sorted descending by score.
 */
export function predictNextScores(model, dataset) {
  const { N, nextFeatures } = dataset;
  const scores = [];
  for (let n = 1; n <= N; n += 1) {
    scores.push({ number: n, score: model.predictRow(nextFeatures, n - 1) });
  }
  scores.sort((a, b) => b.score - a.score || a.number - b.number);
  return scores;
}

/**
 * Predict the single highest-scoring candidate number `1..N` on `dataset.nextFeatures`.
 */
export function predictTop1Next(model, dataset) {
  return predictNextScores(model, dataset)[0].number;
}

/**
 * Evaluate a fitted model's top-1 hit rate over `t in [startT, endT)`.
 */
export function evaluateModelRange(model, dataset, startT, endT) {
  const { N, labels } = dataset;
  let hits = 0;
  const total = Math.max(0, endT - startT);
  for (let t = startT; t < endT; t += 1) {
    const picked = predictTop1(model, dataset, t);
    if (labels[t * N + (picked - 1)] === 1) hits += 1;
  }
  return {
    hits,
    total,
    hitRate: total > 0 ? hits / total : 0,
  };
}
