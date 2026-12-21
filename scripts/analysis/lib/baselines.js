import { createRng } from "./rng.js";

function binomial(n, k) {
  if (k < 0 || k > n) return 0;
  let result = 1;
  for (let i = 0; i < k; i += 1) result = (result * (n - i)) / (i + 1);
  return result;
}

/**
 * Exact hypergeometric match distribution when picking `mainCount` out of `mainMax` at random.
 */
export function randomMatchDistribution(mainMax, mainCount) {
  const total = binomial(mainMax, mainCount);
  return Array.from(
    { length: mainCount + 1 },
    (_, k) => (binomial(mainCount, k) * binomial(mainMax - mainCount, mainCount - k)) / total,
  );
}

/**
 * Theoretical hypergeometric summary stats (expected matches and P(matches >= 2)).
 */
export function theoreticalRandomStats(gameCfg) {
  const { mainMax, mainCount } = gameCfg;
  const dist = randomMatchDistribution(mainMax, mainCount);
  return {
    average: (mainCount * mainCount) / mainMax,
    atLeast2: dist.slice(2).reduce((a, b) => a + b, 0),
    dist,
  };
}

/**
 * Frequency baseline evaluated strictly causally over `testExamples`:
 * picks top `mainCount` most frequent numbers seen in draws[0 .. example.t - 1].
 */
export function evaluateFrequencyBaseline(draws, testExamples, gameCfg) {
  const { mainMin, mainMax, mainCount } = gameCfg;
  const freq = new Int32Array(mainMax + 1);
  const matches = new Array(testExamples.length);
  const counts = new Array(mainCount + 1).fill(0);
  let cursor = 0;
  let total = 0;

  testExamples.forEach((example, idx) => {
    while (cursor < example.t) {
      for (const number of draws[cursor].main) freq[number] += 1;
      cursor += 1;
    }
    const candidates = [];
    for (let n = mainMin; n <= mainMax; n += 1) candidates.push({ number: n, count: freq[n] });
    candidates.sort((a, b) => b.count - a.count || a.number - b.number);
    const predicted = candidates.slice(0, mainCount).map((item) => item.number);
    const m = predicted.filter((n) => example.actual.includes(n)).length;
    matches[idx] = m;
    counts[m] += 1;
    total += m;
  });

  return {
    matches,
    counts,
    average: testExamples.length > 0 ? total / testExamples.length : 0,
    size: testExamples.length,
  };
}

/**
 * Seeded random-pick simulation over `testExamples`.
 */
export function evaluateRandomBaseline(testExamples, gameCfg, randFn = createRng(1)) {
  const { mainMin, mainMax, mainCount } = gameCfg;
  const pool = Array.from({ length: mainMax - mainMin + 1 }, (_, i) => mainMin + i);
  const matches = new Array(testExamples.length);
  const counts = new Array(mainCount + 1).fill(0);
  let total = 0;

  testExamples.forEach((example, idx) => {
    for (let i = 0; i < mainCount; i += 1) {
      const j = i + Math.floor(randFn() * (pool.length - i));
      [pool[i], pool[j]] = [pool[j], pool[i]];
    }
    const predicted = pool.slice(0, mainCount);
    const m = predicted.filter((n) => example.actual.includes(n)).length;
    matches[idx] = m;
    counts[m] += 1;
    total += m;
  });

  return {
    matches,
    counts,
    average: testExamples.length > 0 ? total / testExamples.length : 0,
    size: testExamples.length,
  };
}

/**
 * Print 4-row out-of-sample comparison table: Ngau nhien / Tan suat / NN-GD1 / NN-GD3.
 */
export function printBaselineComparison(rows, simRandomSummary, seed, gameCfg) {
  console.log(`\nSO SANH NGOAI MAU (${simRandomSummary.size} ky):`);
  console.log("  Phuong phap   | TB trung        | Ty le >= 2 so");
  console.log("  --------------+-----------------+------------------");
  for (const row of rows) {
    const label = row.label.padEnd(13);
    const avgCol = row.avgText.padEnd(15);
    console.log(`  ${label} | ${avgCol} | ${row.atLeast2Text}`);
  }
  const simAt2 = (simRandomSummary.counts.slice(2).reduce((a, b) => a + b, 0) / Math.max(simRandomSummary.size, 1)) * 100;
  console.log(
    `  (Tham chieu mo phong ngau nhien 1 lan, seed=${seed}: ${simRandomSummary.average.toFixed(3)}/${gameCfg.mainCount}, >=2: ${simAt2.toFixed(2)}%)`,
  );
}

/**
 * Normal-approximation z-score for hypergeometric match count against theoretical mean.
 */
export function hypergeometricZScore(average, size, mainMax, mainCount) {
  if (size <= 0) return 0;
  const mean = (mainCount * mainCount) / mainMax;
  const variance = mean * (1 - mainCount / mainMax) * ((mainMax - mainCount) / (mainMax - 1));
  const se = Math.sqrt(variance / size);
  return se > 0 ? (average - mean) / se : 0;
}
