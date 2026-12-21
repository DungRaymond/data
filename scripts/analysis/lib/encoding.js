/**
 * Pure zero-I/O encoding & ranking helpers shared by CLI training and Next.js SSR.
 */

/**
 * Encode `window` draws immediately preceding index `t` as sparse active indices.
 */
export function encodeWindow(draws, t, window, mainMax, mainCount) {
  const active = new Int32Array(window * mainCount);
  let p = 0;
  for (let w = 0; w < window; w += 1) {
    for (const number of draws[t - window + w].main) active[p++] = w * mainMax + (number - 1);
  }
  return active;
}

/**
 * Return top-k scored numbers sorted descending by score.
 */
export function topNumbers(out, k) {
  if (Array.from(out).some((score) => !Number.isFinite(score))) {
    throw new Error("Diem du doan khong huu han; model co the bi hong, hay train lai model.");
  }
  return Array.from(out, (score, index) => ({ number: index + 1, score }))
    .sort((a, b) => b.score - a.score || a.number - b.number)
    .slice(0, k);
}
