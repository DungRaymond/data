import fs from "node:fs";
import path from "node:path";

const MAIN_MIN = 1;
const MAIN_MAX = 55;
const MAIN_COUNT = 6;
const TOTAL_COMBINATIONS = 28_989_675;
const DEFAULT_CANDIDATE = "12,22,43,48,51,53";

function readNumberOption(name, defaultValue) {
  const prefix = `--${name}=`;
  const argument = process.argv.slice(2).find((value) => value.startsWith(prefix));
  if (!argument) return defaultValue;

  const parsed = Number(argument.slice(prefix.length));
  if (!Number.isInteger(parsed) || parsed < 1) {
    throw new Error(`--${name} phai la so nguyen duong.`);
  }
  return parsed;
}

function readStringOption(name, defaultValue) {
  const prefix = `--${name}=`;
  const argument = process.argv.slice(2).find((value) => value.startsWith(prefix));
  return argument ? argument.slice(prefix.length) : defaultValue;
}

function parseCandidate(value) {
  const numbers = value
    .split(/[,-]/)
    .map((part) => Number(part.trim()))
    .filter((number) => Number.isFinite(number))
    .sort((a, b) => a - b);

  if (
    numbers.length !== MAIN_COUNT ||
    new Set(numbers).size !== MAIN_COUNT ||
    numbers.some(
      (number) =>
        !Number.isInteger(number) || number < MAIN_MIN || number > MAIN_MAX,
    )
  ) {
    throw new Error("--candidate phai gom 6 so khac nhau trong khoang 1-55.");
  }

  return numbers;
}

function normalizeDraw(rawDraw, index) {
  if (!Array.isArray(rawDraw?.jackpot) || rawDraw.jackpot.length !== MAIN_COUNT) {
    throw new Error(`Ky tai index ${index} khong co dung 6 so jackpot.`);
  }

  const main = rawDraw.jackpot.map(Number).sort((a, b) => a - b);
  if (
    new Set(main).size !== MAIN_COUNT ||
    main.some(
      (number) =>
        !Number.isInteger(number) || number < MAIN_MIN || number > MAIN_MAX,
    )
  ) {
    throw new Error(`Ky tai index ${index} co day so khong hop le.`);
  }

  return {
    term: String(rawDraw.term ?? ""),
    date: String(rawDraw.date ?? ""),
    main,
    sum: main.reduce((total, number) => total + number, 0),
  };
}

function resultKey(main) {
  const base = MAIN_MAX + 1;
  let key = 0;
  for (const number of main) key = key * base + number;
  return key;
}

function formatNumber(number) {
  return String(number).padStart(2, "0");
}

function formatMain(main) {
  return main.map(formatNumber).join(" - ");
}

function formatPercent(value, digits = 2) {
  return `${value.toLocaleString("vi-VN", {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  })}%`;
}

function mean(values) {
  if (values.length === 0) return Number.NaN;
  return values.reduce((total, value) => total + value, 0) / values.length;
}

function median(values) {
  return quantile(values, 0.5);
}

function quantile(values, probability) {
  if (values.length === 0) return Number.NaN;
  const sorted = [...values].sort((a, b) => a - b);
  const position = (sorted.length - 1) * probability;
  const lower = Math.floor(position);
  const upper = Math.ceil(position);
  return sorted[lower] + (sorted[upper] - sorted[lower]) * (position - lower);
}

function standardDeviation(values) {
  const average = mean(values);
  return Math.sqrt(
    values.reduce((total, value) => total + (value - average) ** 2, 0) /
      values.length,
  );
}

function frequencies(values) {
  const counts = new Map();
  for (const value of values) counts.set(value, (counts.get(value) ?? 0) + 1);
  return [...counts.entries()].sort(
    ([leftValue, leftCount], [rightValue, rightCount]) =>
      rightCount - leftCount || leftValue - rightValue,
  );
}

function lagOneCorrelation(values) {
  const left = values.slice(0, -1);
  const right = values.slice(1);
  const leftMean = mean(left);
  const rightMean = mean(right);
  let numerator = 0;
  let leftVariance = 0;
  let rightVariance = 0;

  for (let index = 0; index < left.length; index += 1) {
    const leftDelta = left[index] - leftMean;
    const rightDelta = right[index] - rightMean;
    numerator += leftDelta * rightDelta;
    leftVariance += leftDelta ** 2;
    rightVariance += rightDelta ** 2;
  }

  return numerator / Math.sqrt(leftVariance * rightVariance);
}

function buildTheoreticalDistribution() {
  const maxSum = MAIN_COUNT * MAIN_MAX;
  const combinations = Array.from({ length: MAIN_COUNT + 1 }, () =>
    Array(maxSum + 1).fill(0),
  );
  combinations[0][0] = 1;

  for (let number = MAIN_MIN; number <= MAIN_MAX; number += 1) {
    for (
      let count = Math.min(MAIN_COUNT, number);
      count >= 1;
      count -= 1
    ) {
      for (let sum = maxSum; sum >= number; sum -= 1) {
        combinations[count][sum] += combinations[count - 1][sum - number];
      }
    }
  }

  const distribution = combinations[MAIN_COUNT];
  const ranking = distribution
    .map((count, sum) => ({ sum, count }))
    .filter(({ count }) => count > 0)
    .sort((left, right) => right.count - left.count || left.sum - right.sum);

  return { distribution, ranking, mode: ranking[0].sum };
}

function calculateStatistics(draws) {
  const pairs = Array.from({ length: MAIN_MAX + 1 }, () =>
    Array(MAIN_MAX + 1).fill(0),
  );
  const seenResults = new Set();

  for (const draw of draws) {
    seenResults.add(resultKey(draw.main));
    for (let i = 0; i < MAIN_COUNT; i += 1) {
      for (let j = i + 1; j < MAIN_COUNT; j += 1) {
        pairs[draw.main[i]][draw.main[j]] += 1;
      }
    }
  }

  return { pairs, seenResults };
}

function scoreMain(main, pairs) {
  let score = 0;
  for (let i = 0; i < MAIN_COUNT; i += 1) {
    for (let j = i + 1; j < MAIN_COUNT; j += 1) {
      score += pairs[main[i]][main[j]];
    }
  }
  return score;
}

function analyzeTransitions(sums, radius) {
  const current = sums.at(-1);
  const afterExact = [];
  const afterNear = [];
  const nextBins = new Map();
  const currentBin = Math.floor(current / 10) * 10;

  for (let index = 0; index < sums.length - 1; index += 1) {
    const next = sums[index + 1];
    if (sums[index] === current) afterExact.push(next);
    if (Math.abs(sums[index] - current) <= radius) afterNear.push(next);

    if (Math.floor(sums[index] / 10) * 10 === currentBin) {
      const nextBin = Math.floor(next / 10) * 10;
      nextBins.set(nextBin, (nextBins.get(nextBin) ?? 0) + 1);
    }
  }

  const rankedBins = [...nextBins.entries()].sort(
    ([leftBin, leftCount], [rightBin, rightCount]) =>
      rightCount - leftCount || leftBin - rightBin,
  );

  return {
    current,
    currentBin,
    afterExact,
    afterNear,
    rankedBins,
    binCases: rankedBins.reduce((total, [, count]) => total + count, 0),
    correlation: lagOneCorrelation(sums),
  };
}

function compareArrays(left, right) {
  for (let index = 0; index < left.length; index += 1) {
    if (left[index] !== right[index]) return left[index] - right[index];
  }
  return 0;
}

function compareByScore(left, right) {
  return (
    right.score - left.score ||
    right.overlap - left.overlap ||
    compareArrays(left.main, right.main)
  );
}

function compareBySimilarity(left, right) {
  return (
    right.overlap - left.overlap ||
    right.score - left.score ||
    compareArrays(left.main, right.main)
  );
}

function keepTop(list, candidate, limit, compare) {
  if (list.length >= limit && compare(candidate, list.at(-1)) >= 0) return;
  list.push(candidate);
  list.sort(compare);
  if (list.length > limit) list.pop();
}

function findCentralCandidates(
  statistics,
  originalCandidate,
  targetMin,
  targetMax,
  theoreticalMode,
  limit,
) {
  const pairs = statistics.pairs;
  const seen = statistics.seenResults;
  const originalSet = new Set(originalCandidate);
  const base = MAIN_MAX + 1;
  const topByScore = [];
  const topBySimilarity = [];
  let bestAtMode = null;
  let evaluated = 0;

  for (let a = MAIN_MIN; a <= MAIN_MAX - 5; a += 1) {
    for (let b = a + 1; b <= MAIN_MAX - 4; b += 1) {
      const scoreAB = pairs[a][b];

      for (let c = b + 1; c <= MAIN_MAX - 3; c += 1) {
        const scoreABC = scoreAB + pairs[a][c] + pairs[b][c];

        for (let d = c + 1; d <= MAIN_MAX - 2; d += 1) {
          const scoreABCD =
            scoreABC + pairs[a][d] + pairs[b][d] + pairs[c][d];

          for (let e = d + 1; e <= MAIN_MAX - 1; e += 1) {
            const scoreABCDE =
              scoreABCD +
              pairs[a][e] +
              pairs[b][e] +
              pairs[c][e] +
              pairs[d][e];

            for (let f = e + 1; f <= MAIN_MAX; f += 1) {
              const sum = a + b + c + d + e + f;
              if (sum < targetMin || sum > targetMax) continue;

              const key =
                (((((a * base + b) * base + c) * base + d) * base + e) * base + f);
              if (seen.has(key)) continue;

              evaluated += 1;
              const main = [a, b, c, d, e, f];
              const score =
                scoreABCDE +
                pairs[a][f] +
                pairs[b][f] +
                pairs[c][f] +
                pairs[d][f] +
                pairs[e][f];
              const overlap = main.reduce(
                (count, number) => count + Number(originalSet.has(number)),
                0,
              );
              const candidate = { main, sum, score, overlap };

              keepTop(topByScore, candidate, limit, compareByScore);
              keepTop(topBySimilarity, candidate, limit, compareBySimilarity);

              if (
                sum === theoreticalMode &&
                (!bestAtMode || compareByScore(candidate, bestAtMode) < 0)
              ) {
                bestAtMode = candidate;
              }
            }
          }
        }
      }
    }
  }

  return { topByScore, topBySimilarity, bestAtMode, evaluated };
}

function validateSumFile(sumFile, calculatedSums) {
  if (!sumFile) return "Khong doi chieu file tong.";
  const resolved = path.resolve(process.cwd(), sumFile);
  if (!fs.existsSync(resolved)) return `Khong tim thay ${sumFile}; dung tong tu jackpot.`;

  const storedSums = JSON.parse(fs.readFileSync(resolved, "utf8")).map(Number);
  const matches =
    storedSums.length === calculatedSums.length &&
    storedSums.every((sum, index) => sum === calculatedSums[index]);

  return matches
    ? `${sumFile} khop voi toan bo ${calculatedSums.length} ky.`
    : `${sumFile} KHONG KHOP; bao cao dung tong tinh truc tiep tu jackpot.`;
}

function printRankedFrequencies(title, ranked, limit) {
  console.log(`\n${title}`);
  console.log(
    ranked
      .slice(0, limit)
      .map(([sum, count]) => `${sum} (${count})`)
      .join(", "),
  );
}

function printCandidateList(title, candidates, originalScore) {
  console.log(`\n${title}`);
  candidates.forEach((candidate, index) => {
    const retained = originalScore > 0 ? (100 * candidate.score) / originalScore : 0;
    console.log(
      `${index + 1}. ${formatMain(candidate.main)}` +
        ` | tong ${candidate.sum}` +
        ` | diem cap ${candidate.score}` +
        ` | trung ${candidate.overlap}/6` +
        ` | giu ${formatPercent(retained, 1)} diem`,
    );
  });
}

function printReport(options, draws, sums, statistics, theory, transition, alternatives) {
  const latest = draws.at(-1);
  const overallMean = mean(sums);
  const overallMedian = median(sums);
  const overallStd = standardDeviation(sums);
  const recentSums = sums.slice(-options.recentCount);
  const candidateSum = options.candidate.reduce((total, number) => total + number, 0);
  const candidateScore = scoreMain(options.candidate, statistics.pairs);
  const candidateSeen = statistics.seenResults.has(resultKey(options.candidate));
  const historicalCandidateCount = sums.filter((sum) => sum === candidateSum).length;
  const candidateTheoryCount = theory.distribution[candidateSum] ?? 0;
  const theoryRank = theory.ranking.findIndex(({ sum }) => sum === candidateSum) + 1;
  const modeTheoryCount = theory.distribution[theory.mode];
  const candidatePercentile =
    (100 * sums.filter((sum) => sum <= candidateSum).length) / sums.length;
  const tailCount =
    candidateSum >= overallMean
      ? theory.distribution.slice(candidateSum).reduce((total, count) => total + count, 0)
      : theory.distribution
          .slice(0, candidateSum + 1)
          .reduce((total, count) => total + count, 0);
  const tailLabel =
    candidateSum >= overallMean ? "tu muc nay tro len" : "tu muc nay tro xuong";
  const targetHistoricalCount = sums.filter(
    (sum) => sum >= options.targetMin && sum <= options.targetMax,
  ).length;
  const targetTheoryCount = theory.distribution
    .slice(options.targetMin, options.targetMax + 1)
    .reduce((total, count) => total + count, 0);

  console.log("PHAN TICH TONG POWER 6/55");
  console.log(`Nguon: ${options.dataArgument}`);
  console.log(`Doi chieu: ${options.sumValidation}`);
  console.log(`Du lieu: ${draws.length} ky, den ky ${latest.term} ngay ${latest.date}`);
  console.log(`Bo dang danh gia: ${formatMain(options.candidate)}`);

  console.log("\n1. PHAN PHOI TONG");
  console.log(
    `Lich su: trung binh ${overallMean.toFixed(2)}, trung vi ${overallMedian}, ` +
      `do lech chuan ${overallStd.toFixed(2)}.`,
  );
  console.log(
    `Phan vi: P05 ${quantile(sums, 0.05).toFixed(0)}, ` +
      `P25 ${quantile(sums, 0.25).toFixed(0)}, ` +
      `P75 ${quantile(sums, 0.75).toFixed(0)}, ` +
      `P95 ${quantile(sums, 0.95).toFixed(0)}.`,
  );
  console.log(
    `Ly thuyet: tong co nhieu to hop nhat la ${theory.mode} ` +
      `(${modeTheoryCount.toLocaleString("vi-VN")} to hop, ` +
      `${formatPercent((100 * modeTheoryCount) / TOTAL_COMBINATIONS, 3)}).`,
  );

  printRankedFrequencies(
    `Top ${options.topCount} tong xuat hien nhieu nhat trong lich su:`,
    frequencies(sums),
    options.topCount,
  );
  console.log(
    `\n${Math.min(options.recentCount, sums.length)} ky gan nhat: ` +
      `trung binh ${mean(recentSums).toFixed(2)}; ` +
      `day tong ${recentSums.join(", ")}.`,
  );

  console.log("\n2. CHUYEN TIEP SAU TONG GAN NHAT");
  console.log(`Tong ky gan nhat: ${transition.current}.`);
  console.log(
    `Sau dung tong ${transition.current}: ${transition.afterExact.length} mau, ` +
      `trung binh ${mean(transition.afterExact).toFixed(2)}, ` +
      `trung vi ${median(transition.afterExact)}.`,
  );
  console.log(
    `Sau tong trong khoang +/-${options.radius} quanh ${transition.current}: ` +
      `${transition.afterNear.length} mau, ` +
      `trung binh ${mean(transition.afterNear).toFixed(2)}, ` +
      `trung vi ${median(transition.afterNear)}.`,
  );
  console.log(
    `Tuong quan tong hai ky lien tiep: ${transition.correlation.toFixed(3)} ` +
      `(gan 0 nghia la it tin hieu chuyen tiep).`,
  );
  console.log(
    `Cac khoang tong tiep theo sau khoang ${transition.currentBin}-${transition.currentBin + 9}: ` +
      transition.rankedBins
        .slice(0, 5)
        .map(
          ([bin, count]) =>
            `${bin}-${bin + 9} (${count}/${transition.binCases}, ` +
            `${formatPercent((100 * count) / transition.binCases, 1)})`,
        )
        .join(", "),
  );

  console.log("\n3. VUNG TONG UU TIEN");
  console.log(
    `Tam ket hop: ${options.targetCenter}; vung +/-${options.band}: ` +
      `${options.targetMin}-${options.targetMax}.`,
  );
  console.log(
    `Vung nay da xuat hien ${targetHistoricalCount}/${sums.length} ky ` +
      `(${formatPercent((100 * targetHistoricalCount) / sums.length, 2)}); ` +
      `xac suat ly thuyet ${formatPercent(
        (100 * targetTheoryCount) / TOTAL_COMBINATIONS,
        2,
      )}.`,
  );

  console.log("\n4. DANH GIA BO HIEN TAI");
  console.log(
    `${formatMain(options.candidate)} | tong ${candidateSum} | diem cap ${candidateScore} ` +
      `| ${candidateSeen ? "DA xuat hien" : "chua xuat hien"}.`,
  );
  console.log(
    `Tong ${candidateSum}: ${historicalCandidateCount}/${sums.length} ky lich su ` +
      `(${formatPercent((100 * historicalCandidateCount) / sums.length, 3)}); ` +
      `${candidateTheoryCount.toLocaleString("vi-VN")} to hop ly thuyet ` +
      `(${formatPercent((100 * candidateTheoryCount) / TOTAL_COMBINATIONS, 3)}), ` +
      `hang ${theoryRank}/${theory.ranking.length} theo do pho bien cua tong.`,
  );
  console.log(
    `Tong ${candidateSum} o phan vi lich su ${candidatePercentile.toFixed(1)}%; ` +
      `xac suat ly thuyet ${tailLabel} la ` +
      `${formatPercent((100 * tailCount) / TOTAL_COMBINATIONS, 2)}.`,
  );
  console.log(
    `Tong ${theory.mode} co nhieu cach tao thanh gap ` +
      `${(modeTheoryCount / candidateTheoryCount).toFixed(2)} lan tong ${candidateSum}.`,
  );

  console.log("\n5. CAC BO CAN BANG TONG VA DIEM CAP");
  console.log(
    `Da cham ${alternatives.evaluated.toLocaleString("vi-VN")} bo chua xuat hien ` +
      `trong vung ${options.targetMin}-${options.targetMax}.`,
  );
  if (alternatives.bestAtMode) {
    printCandidateList(
      `Bo diem cap cao nhat tai tong mode ${theory.mode}:`,
      [alternatives.bestAtMode],
      candidateScore,
    );
  }
  printCandidateList(
    `Top ${options.topCount} theo diem cap trong vung tong:`,
    alternatives.topByScore,
    candidateScore,
  );
  printCandidateList(
    `Top ${options.topCount} giong bo hien tai nhat trong vung tong:`,
    alternatives.topBySimilarity,
    candidateScore,
  );

  console.log("\nLUU Y");
  console.log(
    "Tong trung tam co nhieu bo tao thanh hon, nhung moi bo 6 so cu the van co " +
      "xac suat Jackpot 1 bang nhau: 1/28.989.675.",
  );
  console.log("Thong ke qua khu khong bao dam tong hoac bo so cua ky tiep theo.");
}

function main() {
  const dataArgument = readStringOption("data", "json/reverb.55.json");
  const sumArgument = readStringOption("sums", "json/sumonly55.json");
  const candidate = parseCandidate(
    readStringOption("candidate", DEFAULT_CANDIDATE),
  );
  const recentCount = readNumberOption("recent", 10);
  const radius = readNumberOption("radius", 10);
  const band = readNumberOption("band", 5);
  const topCount = readNumberOption("top", 5);
  const dataFile = path.resolve(process.cwd(), dataArgument);

  const rawDraws = JSON.parse(fs.readFileSync(dataFile, "utf8"));
  if (!Array.isArray(rawDraws) || rawDraws.length < 2) {
    throw new Error("File du lieu phai la mot mang co it nhat 2 ky.");
  }

  const draws = rawDraws.map(normalizeDraw);
  const sums = draws.map(({ sum }) => sum);
  const statistics = calculateStatistics(draws);
  const theory = buildTheoreticalDistribution();
  const transition = analyzeTransitions(sums, radius);
  const transitionMedian = Number.isFinite(median(transition.afterNear))
    ? median(transition.afterNear)
    : theory.mode;
  const targetCenter = Math.round((theory.mode + transitionMedian) / 2);
  const targetMin = targetCenter - band;
  const targetMax = targetCenter + band;
  const alternatives = findCentralCandidates(
    statistics,
    candidate,
    targetMin,
    targetMax,
    theory.mode,
    topCount,
  );

  printReport(
    {
      dataArgument,
      candidate,
      recentCount,
      radius,
      band,
      topCount,
      targetCenter,
      targetMin,
      targetMax,
      sumValidation: validateSumFile(sumArgument, sums),
    },
    draws,
    sums,
    statistics,
    theory,
    transition,
    alternatives,
  );
}

try {
  main();
} catch (error) {
  console.error(`Loi: ${error.message}`);
  process.exitCode = 1;
}
