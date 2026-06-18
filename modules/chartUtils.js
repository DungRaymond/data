export const toInt = (value) => Number.parseInt(value, 10);

export function getGaussianStats(values = [], fallback = {}) {
  const data = values.filter((value) => Number.isFinite(value));

  if (!data.length) {
    return {
      mean: 0,
      stdDev: 0,
      count: 0,
      min: fallback.min ?? 0,
      max: fallback.max ?? 0,
      skewness: 0,
      kurtosis: 0,
    };
  }

  const count = data.length;
  const mean = data.reduce((total, value) => total + value, 0) / count;
  const variance =
    data.reduce((total, value) => total + (value - mean) ** 2, 0) / count;
  const stdDev = Math.sqrt(variance);
  const safeStdDev = stdDev || 1;

  const skewness =
    data.reduce((total, value) => total + ((value - mean) / safeStdDev) ** 3, 0) /
    count;
  const kurtosis =
    data.reduce((total, value) => total + ((value - mean) / safeStdDev) ** 4, 0) /
      count -
    3;

  return {
    mean,
    stdDev,
    count,
    min: Math.min(...data),
    max: Math.max(...data),
    skewness,
    kurtosis,
  };
}

export function createHistogram(values = [], stats, binSize) {
  const minBin = Math.floor(stats.min / binSize) * binSize;
  const maxBin = Math.ceil(stats.max / binSize) * binSize;
  const bins = [];
  const frequencies = [];

  for (let value = minBin; value <= maxBin; value += binSize) {
    bins.push(value);
    frequencies.push(0);
  }

  values.forEach((value) => {
    const binIndex = Math.floor((value - minBin) / binSize);
    if (binIndex >= 0 && binIndex < frequencies.length) {
      frequencies[binIndex] += 1;
    }
  });

  return { bins, frequencies };
}

export function gaussianValue(x, stats, binSize) {
  if (!stats.stdDev || !stats.count) return 0;

  const density =
    (1 / (stats.stdDev * Math.sqrt(2 * Math.PI))) *
    Math.exp(-0.5 * ((x - stats.mean) / stats.stdDev) ** 2);

  return density * stats.count * binSize;
}

export function createGaussianCurve(stats, binSize, step = 1) {
  const labels = [];
  const points = [];

  for (let x = stats.min; x <= stats.max; x += step) {
    labels.push(x);
    points.push(gaussianValue(x, stats, binSize));
  }

  return { labels, points };
}

export const createGaussianBars = (bins, stats, binSize) =>
  bins.map((binStart) => gaussianValue(binStart + binSize / 2, stats, binSize));

export const getFrequencyForPoint = (x, bins, frequencies, binSize) => {
  const binIndex = Math.floor((x - bins[0]) / binSize);
  return binIndex >= 0 && binIndex < frequencies.length ? frequencies[binIndex] : 0;
};
