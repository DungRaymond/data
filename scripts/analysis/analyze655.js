import fs from "node:fs";
import path from "node:path";

const GAME_NAME = "POWER 6/55";
const MAIN_MIN = 1;
const MAIN_MAX = 55;
const MAIN_COUNT = 6;
const THEORETICAL_ODDS = 28_989_675;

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

function normalizeDraw(rawDraw, index) {
  if (!Array.isArray(rawDraw?.jackpot) || rawDraw.jackpot.length !== MAIN_COUNT) {
    throw new Error(`Ky tai index ${index} khong co dung ${MAIN_COUNT} so jackpot.`);
  }

  const main = rawDraw.jackpot.map(Number).sort((a, b) => a - b);
  const uniqueMain = new Set(main);

  if (
    uniqueMain.size !== MAIN_COUNT ||
    main.some(
      (number) =>
        !Number.isInteger(number) || number < MAIN_MIN || number > MAIN_MAX,
    )
  ) {
    throw new Error(`Ky tai index ${index} co day so chinh khong hop le.`);
  }

  return {
    term: String(rawDraw.term ?? ""),
    date: String(rawDraw.date ?? ""),
    main,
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

function topFrequencies(frequencies, limit) {
  return frequencies
    .map((count, number) => ({ number, count }))
    .filter(({ number }) => number >= MAIN_MIN && number <= MAIN_MAX)
    .sort((a, b) => b.count - a.count || a.number - b.number)
    .slice(0, limit);
}

function calculateStatistics(draws, recentCount) {
  const mainFrequency = Array(MAIN_MAX + 1).fill(0);
  const recentFrequency = Array(MAIN_MAX + 1).fill(0);
  const mainPairs = Array.from({ length: MAIN_MAX + 1 }, () =>
    Array(MAIN_MAX + 1).fill(0),
  );
  const seenResults = new Set();

  for (const draw of draws) {
    for (let i = 0; i < MAIN_COUNT; i += 1) {
      const current = draw.main[i];
      mainFrequency[current] += 1;

      for (let j = i + 1; j < MAIN_COUNT; j += 1) {
        mainPairs[current][draw.main[j]] += 1;
      }
    }

    seenResults.add(resultKey(draw.main));
  }

  for (const draw of draws.slice(-recentCount)) {
    for (const number of draw.main) recentFrequency[number] += 1;
  }

  return { mainFrequency, recentFrequency, mainPairs, seenResults };
}

function compareCandidates(left, right) {
  return (
    right.total - left.total ||
    left.main.join("-").localeCompare(right.main.join("-"))
  );
}

function findBestCandidates(statistics, suggestionCount) {
  const pairs = statistics.mainPairs;
  const base = MAIN_MAX + 1;
  let bestTotal = -1;
  const bestCandidates = [];
  const rankedCandidates = [];
  let evaluated = 0;
  let skipped = 0;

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
              const key =
                (((((a * base + b) * base + c) * base + d) * base + e) * base + f);

              if (statistics.seenResults.has(key)) {
                skipped += 1;
                continue;
              }

              evaluated += 1;
              const total =
                scoreABCDE +
                pairs[a][f] +
                pairs[b][f] +
                pairs[c][f] +
                pairs[d][f] +
                pairs[e][f];

              const candidate = {
                main: [a, b, c, d, e, f],
                total,
                sum: a + b + c + d + e + f,
              };

              if (total > bestTotal) {
                bestTotal = total;
                bestCandidates.length = 0;
              }

              if (total === bestTotal) {
                bestCandidates.push(candidate);
              }

              if (
                rankedCandidates.length < suggestionCount ||
                compareCandidates(candidate, rankedCandidates.at(-1)) < 0
              ) {
                rankedCandidates.push(candidate);
                rankedCandidates.sort(compareCandidates);
                rankedCandidates.length = Math.min(rankedCandidates.length, suggestionCount);
              }
            }
          }
        }
      }
    }
  }

  bestCandidates.sort(compareCandidates);

  return { bestTotal, bestCandidates, rankedCandidates, evaluated, skipped };
}

function printFrequency(title, items) {
  console.log(`\n${title}`);
  console.log(
    items.map(({ number, count }) => `${formatNumber(number)} (${count})`).join(", "),
  );
}

function printReport(draws, statistics, result, recentCount, topCount, dataFile) {
  const latest = draws.at(-1);
  const actualRecentCount = Math.min(recentCount, draws.length);

  console.log(`PHAN TICH ${GAME_NAME}`);
  console.log(`Nguon: ${dataFile}`);
  console.log(`Du lieu: ${draws.length} ky, den ky ${latest.term} ngay ${latest.date}`);
  console.log("Pham vi: 6 so jackpot chinh; magicnum khong phai truong chon rieng tren ve.");
  console.log(`Da cham diem: ${result.evaluated.toLocaleString("vi-VN")} bo chua xuat hien`);
  console.log(`Da loai: ${result.skipped.toLocaleString("vi-VN")} bo da xuat hien`);

  printFrequency(
    `Top ${topCount} so trong toan bo lich su:`,
    topFrequencies(statistics.mainFrequency, topCount),
  );
  printFrequency(
    `Top ${topCount} so trong ${actualRecentCount} ky gan nhat:`,
    topFrequencies(statistics.recentFrequency, topCount),
  );

  console.log(`\nBo dong hang cao nhat (tong diem cap ${result.bestTotal}):`);
  result.bestCandidates.forEach((candidate, index) => {
    console.log(
      `${index + 1}. ${formatMain(candidate.main)}` +
        ` | diem cap ${candidate.total}` +
        ` | tong 6 so ${candidate.sum}`,
    );
  });

  const alternatives = result.rankedCandidates.filter(
    (candidate) => candidate.total < result.bestTotal,
  );
  if (alternatives.length > 0) {
    console.log("\nCac lua chon diem cao tiep theo:");
    alternatives.forEach((candidate, index) => {
      console.log(`${index + 1}. ${formatMain(candidate.main)} | diem cap ${candidate.total}`);
    });
  }

  console.log("\nLuu y: diem chi mo ta dong xuat hien trong lich su.");
  console.log(
    `Moi bo van co xac suat Jackpot 1 ly thuyet 1/${THEORETICAL_ODDS.toLocaleString("vi-VN")} trong mot ky quay doc lap.`,
  );
}

function main() {
  const recentCount = readNumberOption("recent", 30);
  const topCount = readNumberOption("top", 10);
  const suggestionCount = readNumberOption("suggestions", 5);
  const dataArgument = readStringOption("data", "json/reverb.55.json");
  const dataFile = path.resolve(process.cwd(), dataArgument);

  const rawDraws = JSON.parse(fs.readFileSync(dataFile, "utf8"));
  if (!Array.isArray(rawDraws) || rawDraws.length === 0) {
    throw new Error("File du lieu phai la mot mang khong rong.");
  }

  const draws = rawDraws.map(normalizeDraw);
  const statistics = calculateStatistics(draws, recentCount);
  const result = findBestCandidates(statistics, suggestionCount);
  printReport(draws, statistics, result, recentCount, topCount, dataArgument);
}

try {
  main();
} catch (error) {
  console.error(`Loi: ${error.message}`);
  process.exitCode = 1;
}
