import fs from "node:fs";
import path from "node:path";

const GAME_NAME = "MEGA 6/45";
const MAIN_MIN = 1;
const MAIN_MAX = 45;
const MAIN_COUNT = 6;
const THEORETICAL_ODDS = 8_145_060;

// Bao nhieu bo diem cao nhat (theo toan bo lich su) duoc lay ra lam "pool" so ung vien.
const DEFAULT_POOL_SIZE = 5;
// Moi ben (nong / lanh) can chon ra bao nhieu so.
const PICK_PER_SIDE = 3;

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

// === Thong ke tren TOAN BO lich su (khong bao gio bi gioi han boi --recent) ===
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

  // --recent CHI dung de tinh tan suat trong N ky gan nhat, khong dung de gioi han
  // pham vi quet o buoc tim bo diem cao (findBestCandidates van quet toan bo lich su).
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

// Quet toan bo C(45,6) to hop, cham diem theo "so lan cac cap so di cung nhau"
// trong TOAN BO lich su, loai cac bo da tung xuat hien, tra ve top `poolSize` bo
// diem cao nhat (khac nhau, khong chi gioi han o muc diem cao nhat tuyet doi).
function findTopCandidates(statistics, poolSize) {
  const pairs = statistics.mainPairs;
  const ranked = [];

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
                (((((a * (MAIN_MAX + 1) + b) * (MAIN_MAX + 1) + c) * (MAIN_MAX + 1) + d) *
                  (MAIN_MAX + 1) +
                  e) *
                  (MAIN_MAX + 1) +
                  f);

              if (statistics.seenResults.has(key)) continue;

              const total =
                scoreABCDE +
                pairs[a][f] +
                pairs[b][f] +
                pairs[c][f] +
                pairs[d][f] +
                pairs[e][f];

              const candidate = { main: [a, b, c, d, e, f], total };

              if (
                ranked.length < poolSize ||
                compareCandidates(candidate, ranked.at(-1)) < 0
              ) {
                ranked.push(candidate);
                ranked.sort(compareCandidates);
                ranked.length = Math.min(ranked.length, poolSize);
              }
            }
          }
        }
      }
    }
  }

  return ranked;
}

// Sinh cac to hop k phan tu (theo chi so, thu tu tu dien) tu 0..n-1.
function indexCombinations(n, k) {
  const result = [];
  const combo = [];

  function backtrack(start) {
    if (combo.length === k) {
      result.push(combo.slice());
      return;
    }
    for (let i = start; i < n; i += 1) {
      combo.push(i);
      backtrack(i + 1);
      combo.pop();
    }
  }

  backtrack(0);
  return result;
}

// Xay dung "pool" so ung vien tu top N bo diem cao nhat, kem theo:
// - recentFrequency: tan suat trong N ky gan nhat
// - bestRank: thu hang (0 = tot nhat) cua bo diem cao dau tien chua so nay,
//   dung de phan dinh khi tan suat bang nhau.
function buildNumberPool(topCandidates, recentFrequency) {
  const info = new Map();

  topCandidates.forEach((candidate, rank) => {
    for (const number of candidate.main) {
      if (!info.has(number)) {
        info.set(number, { number, bestRank: rank, appearsIn: [] });
      }
      info.get(number).appearsIn.push(rank + 1);
    }
  });

  for (const entry of info.values()) {
    entry.recentFrequency = recentFrequency[entry.number];
  }

  return [...info.values()];
}

// Tim bo 6 so cuoi cung: 3 so "nong" nhat + 3 so "lanh" nhat (trong N ky gan day)
// lay tu pool so cua top 5 bo diem cao. Neu bo tao ra da tung xuat hien trong
// lich su, mo rong "cua so uu tien" (window) de thu cac to hop uu tien thap hon,
// cho den khi tim duoc bo chua tung xuat hien.
function pickFinalSet(pool, seenResults) {
  if (pool.length < PICK_PER_SIDE * 2) {
    return {
      success: false,
      reason: `Pool chi co ${pool.length} so, khong du de chon ${PICK_PER_SIDE} nong + ${PICK_PER_SIDE} lanh khong trung nhau.`,
    };
  }

  // Sap theo uu tien "nong nhat": tan suat gan day giam dan, roi den thu hang tot hon.
  const hotOrder = [...pool].sort(
    (a, b) =>
      b.recentFrequency - a.recentFrequency ||
      a.bestRank - b.bestRank ||
      a.number - b.number,
  );
  // Sap theo uu tien "lanh nhat": tan suat gan day tang dan, roi den thu hang tot hon.
  const coldOrder = [...pool].sort(
    (a, b) =>
      a.recentFrequency - b.recentFrequency ||
      a.bestRank - b.bestRank ||
      a.number - b.number,
  );

  let attempts = 0;

  for (let window = PICK_PER_SIDE; window <= pool.length; window += 1) {
    const hotWindow = hotOrder.slice(0, window);
    const coldWindow = coldOrder.slice(0, window);

    const hotCombos = indexCombinations(hotWindow.length, PICK_PER_SIDE);
    const coldCombos = indexCombinations(coldWindow.length, PICK_PER_SIDE);

    const candidatePairs = [];
    for (const hotIdx of hotCombos) {
      for (const coldIdx of coldCombos) {
        const hotNumbers = hotIdx.map((i) => hotWindow[i].number);
        const coldNumbers = coldIdx.map((i) => coldWindow[i].number);
        const overlap = hotNumbers.some((n) => coldNumbers.includes(n));
        if (overlap) continue;

        const priority =
          hotIdx.reduce((sum, i) => sum + i, 0) +
          coldIdx.reduce((sum, i) => sum + i, 0);

        candidatePairs.push({ hotNumbers, coldNumbers, priority });
      }
    }

    candidatePairs.sort((a, b) => a.priority - b.priority);

    for (const pair of candidatePairs) {
      attempts += 1;
      const main = [...pair.hotNumbers, ...pair.coldNumbers].sort((a, b) => a - b);
      const key = resultKey(main);

      if (!seenResults.has(key)) {
        return {
          success: true,
          main,
          hotNumbers: pair.hotNumbers.sort((a, b) => a - b),
          coldNumbers: pair.coldNumbers.sort((a, b) => a - b),
          window,
          attempts,
        };
      }
    }
  }

  return { success: false, reason: "Da thu het pool ma khong tim duoc bo chua tung xuat hien.", attempts };
}

function printReport({ draws, topCandidates, pool, finalResult, recentCount, dataFile }) {
  const latest = draws.at(-1);
  const actualRecentCount = Math.min(recentCount, draws.length);

  console.log(`PHAN TICH & CHON BO ${GAME_NAME}`);
  console.log(`Nguon: ${dataFile}`);
  console.log(`Du lieu: ${draws.length} ky, den ky ${latest.term} ngay ${latest.date}`);

  console.log(`\nTop ${topCandidates.length} bo diem cao nhat (quet toan bo lich su, chua tung xuat hien):`);
  topCandidates.forEach((candidate, index) => {
    console.log(`${index + 1}. ${formatMain(candidate.main)} | diem cap ${candidate.total}`);
  });

  console.log(`\nPool so ung vien (${pool.length} so, lay tu top ${topCandidates.length} bo tren):`);
  const poolSorted = [...pool].sort((a, b) => a.number - b.number);
  console.log(
    poolSorted
      .map(
        (entry) =>
          `${formatNumber(entry.number)} (gan day: ${entry.recentFrequency}/${actualRecentCount} ky, xuat hien o hang #${entry.appearsIn.join(",")})`,
      )
      .join("\n"),
  );

  console.log(`\n--recent=${recentCount} (thuc te dung ${actualRecentCount} ky gan nhat) de xac dinh so nong/lanh.`);

  if (!finalResult.success) {
    console.log(`\nKHONG the chon duoc bo cuoi cung: ${finalResult.reason}`);
    return;
  }

  console.log(`\n${PICK_PER_SIDE} so NONG nhat (${actualRecentCount} ky gan day): ${finalResult.hotNumbers.map(formatNumber).join(", ")}`);
  console.log(`${PICK_PER_SIDE} so LANH nhat (${actualRecentCount} ky gan day): ${finalResult.coldNumbers.map(formatNumber).join(", ")}`);

  if (finalResult.window > PICK_PER_SIDE) {
    console.log(
      `\nLuu y: bo uu tien dau tien (top ${PICK_PER_SIDE} nong / top ${PICK_PER_SIDE} lanh) da tung xuat hien trong` +
        ` lich su, nen da mo rong cua so uu tien len ${finalResult.window} so moi ben (${finalResult.attempts} lan thu) de tim bo chua tung ra.`,
    );
  }

  console.log(`\n>>> BO SO DUOC CHON: ${formatMain(finalResult.main)}`);
  console.log("\nLuu y: day la ket qua thong ke tren du lieu qua khu, khong lam thay doi");
  console.log(
    `xac suat ly thuyet 1/${THEORETICAL_ODDS.toLocaleString("vi-VN")} cua moi bo trong mot ky quay doc lap.`,
  );
}

function main() {
  const recentCount = readNumberOption("recent", 30);
  const poolSize = readNumberOption("pool", DEFAULT_POOL_SIZE);
  const dataArgument = readStringOption("data", "json/reverb.45.json");
  const dataFile = path.resolve(process.cwd(), dataArgument);

  const rawDraws = JSON.parse(fs.readFileSync(dataFile, "utf8"));
  if (!Array.isArray(rawDraws) || rawDraws.length === 0) {
    throw new Error("File du lieu phai la mot mang khong rong.");
  }

  const draws = rawDraws.map(normalizeDraw);

  // Thong ke pair-score va seenResults luon quet TOAN BO lich su.
  const statistics = calculateStatistics(draws, recentCount);

  // Top N bo diem cao nhat, quet toan bo lich su (khong bi gioi han boi --recent).
  const topCandidates = findTopCandidates(statistics, poolSize);

  // Pool so ung vien lay tu top N bo tren, gan tan suat trong N ky gan nhat.
  const pool = buildNumberPool(topCandidates, statistics.recentFrequency);

  // Chon 3 nong + 3 lanh, tu dong thu lai o hang uu tien tiep theo neu trung lich su.
  const finalResult = pickFinalSet(pool, statistics.seenResults);

  printReport({ draws, topCandidates, pool, finalResult, recentCount, dataFile: dataArgument });
}

try {
  main();
} catch (error) {
  console.error(`Loi: ${error.message}`);
  process.exitCode = 1;
}
