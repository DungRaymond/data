import fs from "node:fs";
import path from "node:path";

const MAIN_MIN = 1;
const MAIN_MAX = 35;
const MAIN_COUNT = 5;
const SPECIAL_MIN = 1;
const SPECIAL_MAX = 12;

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
    throw new Error(`Ky tai index ${index} khong co dung 5 so jackpot.`);
  }

  const main = rawDraw.jackpot.map(Number).sort((a, b) => a - b);
  const special = Number(rawDraw.special ?? rawDraw.magicnum);
  const uniqueMain = new Set(main);

  if (
    uniqueMain.size !== MAIN_COUNT ||
    main.some((number) => !Number.isInteger(number) || number < MAIN_MIN || number > MAIN_MAX)
  ) {
    throw new Error(`Ky tai index ${index} co day so chinh khong hop le.`);
  }

  if (!Number.isInteger(special) || special < SPECIAL_MIN || special > SPECIAL_MAX) {
    throw new Error(`Ky tai index ${index} co so dac biet khong hop le.`);
  }

  return {
    term: String(rawDraw.term ?? ""),
    date: String(rawDraw.date ?? ""),
    main,
    special,
  };
}

function resultKey(main, special) {
  return `${main.join("-")}|${special}`;
}

function formatNumber(number) {
  return String(number).padStart(2, "0");
}

function formatMain(main) {
  return main.map(formatNumber).join(" - ");
}

function topFrequencies(frequencies, limit, maxNumber) {
  return frequencies
    .map((count, number) => ({ number, count }))
    .filter(({ number }) => number >= 1 && number <= maxNumber)
    .sort((a, b) => b.count - a.count || a.number - b.number)
    .slice(0, limit);
}

function calculateStatistics(draws, recentCount) {
  const mainFrequency = Array(MAIN_MAX + 1).fill(0);
  const recentFrequency = Array(MAIN_MAX + 1).fill(0);
  const specialFrequency = Array(SPECIAL_MAX + 1).fill(0);
  const mainPairs = Array.from({ length: MAIN_MAX + 1 }, () =>
    Array(MAIN_MAX + 1).fill(0),
  );
  const mainSpecialPairs = Array.from({ length: MAIN_MAX + 1 }, () =>
    Array(SPECIAL_MAX + 1).fill(0),
  );
  const seenResults = new Set();

  for (const draw of draws) {
    for (let i = 0; i < MAIN_COUNT; i += 1) {
      const current = draw.main[i];
      mainFrequency[current] += 1;
      mainSpecialPairs[current][draw.special] += 1;

      for (let j = i + 1; j < MAIN_COUNT; j += 1) {
        mainPairs[current][draw.main[j]] += 1;
      }
    }

    specialFrequency[draw.special] += 1;
    seenResults.add(resultKey(draw.main, draw.special));
  }

  for (const draw of draws.slice(-recentCount)) {
    for (const number of draw.main) recentFrequency[number] += 1;
  }

  return {
    mainFrequency,
    recentFrequency,
    specialFrequency,
    mainPairs,
    mainSpecialPairs,
    seenResults,
  };
}

function scoreMain(main, mainPairs) {
  let score = 0;
  for (let i = 0; i < MAIN_COUNT; i += 1) {
    for (let j = i + 1; j < MAIN_COUNT; j += 1) {
      score += mainPairs[main[i]][main[j]];
    }
  }
  return score;
}

function scoreSpecial(main, special, mainSpecialPairs) {
  return main.reduce((score, number) => score + mainSpecialPairs[number][special], 0);
}

function compareCandidates(left, right) {
  return (
    right.total - left.total ||
    right.mainScore - left.mainScore ||
    right.specialScore - left.specialScore ||
    left.main.join("-").localeCompare(right.main.join("-")) ||
    left.special - right.special
  );
}

function findBestCandidates(statistics, suggestionCount) {
  let bestTotal = -1;
  const bestCandidates = [];
  const rankedCandidates = [];
  let evaluated = 0;
  let skipped = 0;

  for (let a = MAIN_MIN; a <= MAIN_MAX - 4; a += 1) {
    for (let b = a + 1; b <= MAIN_MAX - 3; b += 1) {
      for (let c = b + 1; c <= MAIN_MAX - 2; c += 1) {
        for (let d = c + 1; d <= MAIN_MAX - 1; d += 1) {
          for (let e = d + 1; e <= MAIN_MAX; e += 1) {
            const main = [a, b, c, d, e];
            const mainScore = scoreMain(main, statistics.mainPairs);

            for (let special = SPECIAL_MIN; special <= SPECIAL_MAX; special += 1) {
              if (statistics.seenResults.has(resultKey(main, special))) {
                skipped += 1;
                continue;
              }

              evaluated += 1;
              const specialScore = scoreSpecial(main, special, statistics.mainSpecialPairs);
              const total = mainScore + specialScore;

              const candidate = {
                main: [...main],
                special,
                mainScore,
                specialScore,
                total,
                sum: main.reduce((sum, number) => sum + number, 0),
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
  console.log(items.map(({ number, count }) => `${formatNumber(number)} (${count})`).join(", "));
}

function printReport(draws, statistics, result, recentCount, topCount, dataFile) {
  const latest = draws.at(-1);
  const actualRecentCount = Math.min(recentCount, draws.length);

  console.log("PHAN TICH LOTTO 5/35");
  console.log(`Nguon: ${dataFile}`);
  console.log(`Du lieu: ${draws.length} ky, den ky ${latest.term} ngay ${latest.date}`);
  console.log(`Da cham diem: ${result.evaluated.toLocaleString("vi-VN")} bo chua xuat hien`);
  console.log(`Da loai: ${result.skipped.toLocaleString("vi-VN")} bo da xuat hien day du`);

  printFrequency(
    `Top ${topCount} so chinh trong toan bo lich su:`,
    topFrequencies(statistics.mainFrequency, topCount, MAIN_MAX),
  );
  printFrequency(
    `Top ${topCount} so chinh trong ${actualRecentCount} ky gan nhat:`,
    topFrequencies(statistics.recentFrequency, topCount, MAIN_MAX),
  );
  printFrequency(
    `Top ${Math.min(topCount, SPECIAL_MAX)} so dac biet:`,
    topFrequencies(statistics.specialFrequency, topCount, SPECIAL_MAX),
  );

  console.log(`\nBo dong hang cao nhat (tong diem ${result.bestTotal}):`);
  result.bestCandidates.forEach((candidate, index) => {
    console.log(
      `${index + 1}. ${formatMain(candidate.main)} | DB ${formatNumber(candidate.special)}` +
        ` | cap chinh ${candidate.mainScore}` +
        ` | chinh-DB ${candidate.specialScore}` +
        ` | tong 5 so ${candidate.sum}`,
    );
  });

  const alternatives = result.rankedCandidates.filter(
    (candidate) => candidate.total < result.bestTotal,
  );
  if (alternatives.length > 0) {
    console.log("\nCac lua chon diem cao tiep theo:");
    alternatives.forEach((candidate, index) => {
      console.log(
        `${index + 1}. ${formatMain(candidate.main)} | DB ${formatNumber(candidate.special)}` +
          ` | tong diem ${candidate.total}`,
      );
    });
  }

  console.log("\nLuu y: diem chi mo ta dong xuat hien trong lich su.");
  console.log("Moi bo day du van co xac suat ly thuyet 1/3.895.584 trong mot ky quay doc lap.");
}

function main() {
  const recentCount = readNumberOption("recent", 30);
  const topCount = readNumberOption("top", 10);
  const suggestionCount = readNumberOption("suggestions", 5);
  const dataArgument = readStringOption("data", "json/reverb.35.json");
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
