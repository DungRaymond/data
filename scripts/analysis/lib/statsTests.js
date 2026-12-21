/**
 * Pure-JS exact and asymptotic statistical tests for lottery randomness & walk-forward evaluation.
 */

const LANCZOS_COEFFS = [
  0.99999999999980993,
  676.5203681218851,
  -1259.1392167224028,
  771.32342877765313,
  -176.61502916214059,
  12.507343278686905,
  -0.13857109526572012,
  9.9843695780195716e-6,
  1.5056327351493116e-7,
];

/**
 * Natural logarithm of the Gamma function via Lanczos approximation.
 */
export function logGamma(z) {
  if (z < 0.5) {
    return Math.log(Math.PI / Math.sin(Math.PI * z)) - logGamma(1 - z);
  }
  const shifted = z - 1;
  let x = LANCZOS_COEFFS[0];
  for (let i = 1; i < LANCZOS_COEFFS.length; i += 1) {
    x += LANCZOS_COEFFS[i] / (shifted + i);
  }
  const t = shifted + 7.5;
  return 0.5 * Math.log(2 * Math.PI) + (shifted + 0.5) * Math.log(t) - t + Math.log(x);
}

/**
 * Natural logarithm of the Binomial(n, p) probability mass function at k.
 */
export function logBinomPmf(k, n, p) {
  if (k < 0 || k > n) return -Infinity;
  if (p === 0) return k === 0 ? 0 : -Infinity;
  if (p === 1) return k === n ? 0 : -Infinity;
  const logComb = logGamma(n + 1) - logGamma(k + 1) - logGamma(n - k + 1);
  return logComb + k * Math.log(p) + (n - k) * Math.log(1 - p);
}

/**
 * Standard normal cumulative distribution function Phi(z) via Abramowitz-Stegun erf.
 */
export function normalCdf(z) {
  const sign = z < 0 ? -1 : 1;
  const x = Math.abs(z) / Math.SQRT2;
  const t = 1 / (1 + 0.3275911 * x);
  const poly =
    (((((1.061405429 * t - 1.453152027) * t + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t);
  const erf = 1 - poly * Math.exp(-x * x);
  return 0.5 * (1 + sign * erf);
}

/**
 * Wilson 95% binomial confidence interval for k successes out of n trials.
 */
export function wilsonInterval(k, n, z = 1.959963984540054) {
  if (n <= 0) return [0, 1];
  const pHat = k / n;
  const z2 = z * z;
  const denom = 1 + z2 / n;
  const center = (pHat + z2 / (2 * n)) / denom;
  const half = (z * Math.sqrt((pHat * (1 - pHat) + z2 / (4 * n)) / n)) / denom;
  return [Math.max(0, center - half), Math.min(1, center + half)];
}

/**
 * Exact binomial test (matching scipy.stats.binomtest) for k hits in n trials under H0: p = p0.
 */
export function binomTest(k, n, p0, alternative = "greater") {
  if (!Number.isInteger(n) || n <= 0) throw new Error("binomTest: n phai la so nguyen > 0.");
  if (!Number.isInteger(k) || k < 0 || k > n) throw new Error("binomTest: k khong hop le.");
  if (p0 < 0 || p0 > 1) throw new Error("binomTest: p0 phai nam trong [0, 1].");

  const observedRate = k / n;
  const zScore =
    p0 > 0 && p0 < 1 ? (observedRate - p0) / Math.sqrt((p0 * (1 - p0)) / n) : 0;
  const ci95 = wilsonInterval(k, n);

  let pValue = 0;
  if (alternative === "greater") {
    for (let i = k; i <= n; i += 1) {
      pValue += Math.exp(logBinomPmf(i, n, p0));
    }
  } else if (alternative === "less") {
    for (let i = 0; i <= k; i += 1) {
      pValue += Math.exp(logBinomPmf(i, n, p0));
    }
  } else if (alternative === "two-sided") {
    const pmfK = Math.exp(logBinomPmf(k, n, p0));
    const threshold = pmfK * (1 + 1e-7);
    for (let i = 0; i <= n; i += 1) {
      const pmfI = Math.exp(logBinomPmf(i, n, p0));
      if (pmfI <= threshold) pValue += pmfI;
    }
  } else {
    throw new Error(`binomTest: alternative khong hop le: ${alternative}`);
  }

  return {
    k,
    n,
    p0,
    observedRate,
    pValue: Math.min(1, Math.max(0, pValue)),
    zScore,
    ci95,
  };
}

/**
 * Upper regularized incomplete gamma function Q(a, x) = Gamma(a, x) / Gamma(a).
 */
export function gammaUpperQ(a, x) {
  if (x <= 0) return 1;
  if (a <= 0) return 0;
  const lg = logGamma(a);

  if (x < a + 1) {
    // Series expansion for lower incomplete gamma P(a, x)
    let ap = a;
    let sum = 1 / a;
    let del = sum;
    for (let n = 1; n <= 400; n += 1) {
      ap += 1;
      del *= x / ap;
      sum += del;
      if (Math.abs(del) < Math.abs(sum) * 1e-13) break;
    }
    const pLower = sum * Math.exp(-x + a * Math.log(x) - lg);
    return Math.min(1, Math.max(0, 1 - pLower));
  }

  // Modified Lentz continued fraction for Q(a, x)
  const tiny = 1e-30;
  let b = x + 1 - a;
  let c = 1 / tiny;
  let d = 1 / b;
  let h = d;
  for (let i = 1; i <= 400; i += 1) {
    const an = -i * (i - a);
    b += 2;
    d = an * d + b;
    if (Math.abs(d) < tiny) d = tiny;
    c = b + an / c;
    if (Math.abs(c) < tiny) c = tiny;
    d = 1 / d;
    const del = d * c;
    h *= del;
    if (Math.abs(del - 1) < 1e-13) break;
  }
  return Math.min(1, Math.max(0, Math.exp(-x + a * Math.log(x) - lg) * h));
}

/**
 * Survival function P(X >= stat) for Chi-square distribution with `df` degrees of freedom.
 */
export function chiSquareSurvival(stat, df) {
  if (stat <= 0) return 1;
  if (df <= 0) return 0;
  return gammaUpperQ(df / 2, stat / 2);
}

/**
 * Chi-square goodness-of-fit uniformity test on number counts.
 * Uses without-replacement hypergeometric variance correction (N - 1) / (N - drawSize) when drawSize > 1.
 */
export function chiSquareUniformityTest(observedCounts, drawSize = 1) {
  const nBins = observedCounts.length;
  if (nBins < 2) throw new Error("chiSquareUniformityTest: can it nhat 2 nhom.");
  const total = observedCounts.reduce((s, c) => s + c, 0);
  const expected = total / nBins;
  if (expected <= 0) {
    return { stat: 0, df: nBins - 1, pValue: 1, expected: 0, minCount: 0, maxCount: 0 };
  }

  let rawChi2 = 0;
  let minCount = Infinity;
  let maxCount = -Infinity;
  for (const count of observedCounts) {
    const diff = count - expected;
    rawChi2 += (diff * diff) / expected;
    if (count < minCount) minCount = count;
    if (count > maxCount) maxCount = count;
  }

  const scale = drawSize > 1 && drawSize < nBins ? (nBins - 1) / (nBins - drawSize) : 1;
  const stat = scale * rawChi2;
  const df = nBins - 1;
  const pValue = chiSquareSurvival(stat, df);

  return { stat, df, pValue, expected, minCount, maxCount };
}

function comb(n, k) {
  if (k < 0 || k > n) return 0;
  let res = 1;
  for (let i = 0; i < k; i += 1) res = (res * (n - i)) / (i + 1);
  return res;
}

/**
 * Lag-1 independence test across consecutive draws `drawsNumbers[t - 1]` vs `drawsNumbers[t]`.
 */
export function lag1IndependenceTest(drawsNumbers, domainSize, drawSize) {
  const pairs = drawsNumbers.length - 1;
  if (pairs <= 0) throw new Error("lag1IndependenceTest: can it nhat 2 ky.");

  if (drawSize === 1) {
    let observedRepeats = 0;
    for (let t = 1; t < drawsNumbers.length; t += 1) {
      if (drawsNumbers[t][0] === drawsNumbers[t - 1][0]) observedRepeats += 1;
    }
    const p0 = 1 / domainSize;
    const bt = binomTest(observedRepeats, pairs, p0, "two-sided");
    return {
      method: "exact-binomial-repeat",
      pairs,
      observedRepeats,
      expectedRepeats: pairs * p0,
      observedRate: bt.observedRate,
      expectedRate: p0,
      zScore: bt.zScore,
      pValue: bt.pValue,
    };
  }

  let totalOverlap = 0;
  let drawsWithRepeat = 0;
  for (let t = 1; t < drawsNumbers.length; t += 1) {
    const prev = new Set(drawsNumbers[t - 1]);
    let overlap = 0;
    for (const num of drawsNumbers[t]) {
      if (prev.has(num)) overlap += 1;
    }
    totalOverlap += overlap;
    if (overlap >= 1) drawsWithRepeat += 1;
  }

  const meanOverlap = totalOverlap / pairs;
  const expectedOverlap = (drawSize * drawSize) / domainSize;
  const variance =
    (drawSize * drawSize * (domainSize - drawSize) * (domainSize - drawSize)) /
    (domainSize * domainSize * (domainSize - 1));
  const zScore = (meanOverlap - expectedOverlap) / Math.sqrt(variance / pairs);
  const pValue = Math.min(1, Math.max(0, 2 * (1 - normalCdf(Math.abs(zScore)))));

  const pNoRepeat = comb(domainSize - drawSize, drawSize) / comb(domainSize, drawSize);
  const pAtLeastOne = 1 - pNoRepeat;
  const anyRepeatTest = binomTest(drawsWithRepeat, pairs, pAtLeastOne, "two-sided");

  return {
    method: "hypergeometric-lag1-overlap",
    pairs,
    meanOverlap,
    expectedOverlap,
    zScore,
    pValue,
    anyRepeat: {
      observed: drawsWithRepeat,
      pairs,
      observedRate: anyRepeatTest.observedRate,
      expectedRate: pAtLeastOne,
      pValue: anyRepeatTest.pValue,
    },
  };
}

/**
 * Apply Bonferroni multiple-testing adjustment across an array of results having `pValue`.
 */
export function bonferroniAdjust(results, alpha = 0.05) {
  const m = Math.max(1, results.length);
  const alphaAdj = alpha / m;
  return results.map((r) => {
    const pBonferroni = Math.min(1, r.pValue * m);
    return {
      ...r,
      m,
      alphaAdj,
      pBonferroni,
      significantRaw: r.pValue < alpha,
      significantBonf: pBonferroni < alpha,
    };
  });
}
