/**
 * Strictly causal feature engineering (Step 4) and heuristic baselines (Step 5)
 * for single-number lottery prediction targets.
 */

export const FEATURE_NAMES = [
  "gapNorm",
  "freq30Delta",
  "freq100Delta",
  "freq365Delta",
  "lag1",
  "weekdayDelta",
  "trend30vs365",
];

const WEEKDAY_ALPHA = 10;

/**
 * Build a target specification (`"main"` or `"special"`) from a game config.
 */
export function buildTargetSpec(gameCfg, targetType = "main") {
  if (targetType === "main") {
    return {
      id: `${gameCfg.code}-main`,
      gameCode: gameCfg.code,
      targetType: "main",
      label: `1 so chinh (${gameCfg.mainMin}..${gameCfg.mainMax}, trung ${gameCfg.mainCount}/${gameCfg.mainMax})`,
      domainMax: gameCfg.mainMax,
      drawSize: gameCfg.mainCount,
      p0: gameCfg.mainCount / gameCfg.mainMax,
      getNumbers: (d) => d.main,
    };
  }
  if (targetType === "special") {
    if (!gameCfg.hasSpecial) {
      throw new Error(`Game ${gameCfg.code} khong co so dac biet.`);
    }
    return {
      id: `${gameCfg.code}-special`,
      gameCode: gameCfg.code,
      targetType: "special",
      label: `So dac biet (${gameCfg.specialMin}..${gameCfg.specialMax}, trung 1/${gameCfg.specialMax})`,
      domainMax: gameCfg.specialMax,
      drawSize: 1,
      p0: 1 / gameCfg.specialMax,
      getNumbers: (d) => [d.special],
    };
  }
  throw new Error(`targetType khong hop le: ${targetType}`);
}

function writeStepFeatures(
  outFeatures,
  outRawGap,
  offsetRow,
  t,
  weekday,
  N,
  D,
  p0,
  expectedGap,
  lastSeen,
  count30,
  count100,
  count365,
  weekdayCount,
  weekdayDraws,
) {
  const denom30 = Math.max(1, Math.min(30, t));
  const denom100 = Math.max(1, Math.min(100, t));
  const denom365 = Math.max(1, Math.min(365, t));
  const wdDraws = weekdayDraws[weekday];
  const wdCounts = weekdayCount[weekday];

  for (let n = 1; n <= N; n += 1) {
    const rowIdx = offsetRow + (n - 1);
    const featIdx = rowIdx * D;

    const gap = lastSeen[n] === -1 ? t : t - 1 - lastSeen[n];
    outRawGap[rowIdx] = gap;

    const freq30 = t === 0 ? p0 : count30[n] / denom30;
    const freq100 = t === 0 ? p0 : count100[n] / denom100;
    const freq365 = t === 0 ? p0 : count365[n] / denom365;
    const lag1 = lastSeen[n] === t - 1 ? 1 : 0;
    const weekdayRate = (wdCounts[n] + WEEKDAY_ALPHA * p0) / (wdDraws + WEEKDAY_ALPHA);

    outFeatures[featIdx + 0] = gap / expectedGap;
    outFeatures[featIdx + 1] = freq30 - p0;
    outFeatures[featIdx + 2] = freq100 - p0;
    outFeatures[featIdx + 3] = freq365 - p0;
    outFeatures[featIdx + 4] = lag1;
    outFeatures[featIdx + 5] = weekdayRate - p0;
    outFeatures[featIdx + 6] = freq30 - freq365;
  }
}

/**
 * Build a strictly causal flat typed-array dataset for `(draw t, number n)`.
 * Features at index `t` depend ONLY on draws `0 .. t - 1`.
 */
export function buildCausalFeatureDataset(draws, targetSpec, options = {}) {
  const T = draws.length;
  const N = targetSpec.domainMax;
  const D = FEATURE_NAMES.length;
  const p0 = targetSpec.p0;
  const expectedGap = N / targetSpec.drawSize;

  const features = new Float64Array(T * N * D);
  const rawGap = new Int32Array(T * N);
  const labels = new Uint8Array(T * N);

  const lastSeen = new Int32Array(N + 1).fill(-1);
  const count30 = new Int32Array(N + 1);
  const count100 = new Int32Array(N + 1);
  const count365 = new Int32Array(N + 1);
  const weekdayCount = Array.from({ length: 7 }, () => new Int32Array(N + 1));
  const weekdayDraws = new Int32Array(7);

  for (let t = 0; t < T; t += 1) {
    const draw = draws[t];
    writeStepFeatures(
      features,
      rawGap,
      t * N,
      t,
      draw.weekday,
      N,
      D,
      p0,
      expectedGap,
      lastSeen,
      count30,
      count100,
      count365,
      weekdayCount,
      weekdayDraws,
    );

    const nums = targetSpec.getNumbers(draw);
    for (const num of nums) {
      labels[t * N + (num - 1)] = 1;
    }

    // Update rolling causal state AFTER writing features and labels for draw t.
    for (const num of nums) {
      lastSeen[num] = t;
      count30[num] += 1;
      count100[num] += 1;
      count365[num] += 1;
      weekdayCount[draw.weekday][num] += 1;
    }
    weekdayDraws[draw.weekday] += 1;

    if (t >= 30) {
      for (const oldNum of targetSpec.getNumbers(draws[t - 30])) count30[oldNum] -= 1;
    }
    if (t >= 100) {
      for (const oldNum of targetSpec.getNumbers(draws[t - 100])) count100[oldNum] -= 1;
    }
    if (t >= 365) {
      for (const oldNum of targetSpec.getNumbers(draws[t - 365])) count365[oldNum] -= 1;
    }
  }

  // Also compute features for the upcoming unseen draw at t = T (for illustrative display).
  const nextWeekday = Number.isInteger(options.nextWeekday)
    ? options.nextWeekday
    : draws.length > 0
      ? (draws[draws.length - 1].weekday + 1) % 7
      : 0;
  const nextFeatures = new Float64Array(N * D);
  const nextRawGap = new Int32Array(N);
  writeStepFeatures(
    nextFeatures,
    nextRawGap,
    0,
    T,
    nextWeekday,
    N,
    D,
    p0,
    expectedGap,
    lastSeen,
    count30,
    count100,
    count365,
    weekdayCount,
    weekdayDraws,
  );

  return {
    T,
    N,
    D,
    featureNames: FEATURE_NAMES,
    features,
    rawGap,
    labels,
    nextFeatures,
    nextRawGap,
    targetSpec,
  };
}

function pickBestNumber(N, scoreFn) {
  let bestNum = 1;
  let bestScore = -Infinity;
  for (let n = 1; n <= N; n += 1) {
    const score = scoreFn(n);
    if (score > bestScore) {
      bestScore = score;
      bestNum = n;
    }
  }
  return bestNum;
}

export const HEURISTIC_STRATEGIES = [
  {
    id: "overdue_max",
    label: "Lo gan nhat (max gap)",
    pick: (dataset, t) => {
      const { N, rawGap } = dataset;
      const base = t * N;
      return pickBestNumber(N, (n) => rawGap[base + (n - 1)]);
    },
  },
  {
    id: "hot_30",
    label: "Nong 30 ky (max freq30)",
    pick: (dataset, t) => {
      const { N, D, features } = dataset;
      const base = t * N * D;
      return pickBestNumber(N, (n) => features[base + (n - 1) * D + 1]);
    },
  },
  {
    id: "hot_100",
    label: "Nong 100 ky (max freq100)",
    pick: (dataset, t) => {
      const { N, D, features } = dataset;
      const base = t * N * D;
      return pickBestNumber(N, (n) => features[base + (n - 1) * D + 2]);
    },
  },
  {
    id: "hot_365",
    label: "Nong 365 ky (max freq365)",
    pick: (dataset, t) => {
      const { N, D, features } = dataset;
      const base = t * N * D;
      return pickBestNumber(N, (n) => features[base + (n - 1) * D + 3]);
    },
  },
  {
    id: "cold_30",
    label: "Lanh 30 ky (min freq30)",
    pick: (dataset, t) => {
      const { N, D, features } = dataset;
      const base = t * N * D;
      return pickBestNumber(N, (n) => -features[base + (n - 1) * D + 1]);
    },
  },
  {
    id: "lag1_repeat",
    label: "Lap ky truoc (lag1)",
    pick: (dataset, t) => {
      const { N, D, features } = dataset;
      const base = t * N * D;
      return pickBestNumber(
        N,
        (n) => features[base + (n - 1) * D + 4] * 1000 + features[base + (n - 1) * D + 2],
      );
    },
  },
  {
    id: "weekday_hot",
    label: "Theo thu trong tuan",
    pick: (dataset, t) => {
      const { N, D, features } = dataset;
      const base = t * N * D;
      return pickBestNumber(N, (n) => features[base + (n - 1) * D + 5]);
    },
  },
];

/**
 * Evaluate a single-number heuristic strategy over `t in [startT, endT)`.
 */
export function evaluateHeuristicOverRange(dataset, strategy, startT, endT) {
  const { N, labels } = dataset;
  let hits = 0;
  const total = Math.max(0, endT - startT);
  for (let t = startT; t < endT; t += 1) {
    const picked = strategy.pick(dataset, t);
    if (labels[t * N + (picked - 1)] === 1) hits += 1;
  }
  return {
    hits,
    total,
    hitRate: total > 0 ? hits / total : 0,
  };
}

function comb(n, k) {
  if (k < 0 || k > n) return 0;
  let res = 1;
  for (let i = 0; i < k; i += 1) res = (res * (n - i)) / (i + 1);
  return res;
}

/**
 * Evaluate Step 5's top-10% overdue numbers strategy over `t in [startT, endT)`.
 */
export function evaluateOverdueTop10Pct(dataset, startT, endT) {
  const { N, rawGap, labels, targetSpec } = dataset;
  const k = Math.max(1, Math.round(0.1 * N));
  const drawsCount = Math.max(0, endT - startT);
  let totalHits = 0;
  let anyHitDraws = 0;

  for (let t = startT; t < endT; t += 1) {
    const base = t * N;
    const ranked = Array.from({ length: N }, (_, i) => ({
      num: i + 1,
      gap: rawGap[base + i],
    })).sort((a, b) => b.gap - a.gap || a.num - b.num);

    let drawHits = 0;
    for (let j = 0; j < k; j += 1) {
      if (labels[base + (ranked[j].num - 1)] === 1) drawHits += 1;
    }
    totalHits += drawHits;
    if (drawHits >= 1) anyHitDraws += 1;
  }

  const m = targetSpec.drawSize;
  const pAnyBaseline = 1 - comb(N - m, k) / comb(N, k);
  return {
    k,
    drawsCount,
    totalPicks: drawsCount * k,
    totalHits,
    perPickRate: drawsCount > 0 ? totalHits / (drawsCount * k) : 0,
    anyHitDraws,
    anyHitRate: drawsCount > 0 ? anyHitDraws / drawsCount : 0,
    pAnyBaseline,
  };
}
