import fs from "node:fs";
import path from "node:path";

const GAME_NAME = "LOTTO 5/35";
const MAIN_MIN = 1;
const MAIN_MAX = 35;
const MAIN_COUNT = 5;
const SPECIAL_MIN = 1;
const SPECIAL_MAX = 12;
const THEORETICAL_ODDS = 3_895_584;

// Bao nhieu bo diem cao nhat (theo toan bo lich su) duoc lay ra lam "pool" ung vien.
const DEFAULT_POOL_SIZE = 5;

// MAIN_COUNT = 5 (le), khong chia deu 3+3 nhu 6/45 hay 6/55 duoc. Quy uoc: uu tien
// so NONG hon mot chut -> 3 nong + 2 lanh = du 5 so chinh.
const HOT_PICK = Math.ceil(MAIN_COUNT / 2); // 3
const COLD_PICK = MAIN_COUNT - HOT_PICK; // 2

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

// === Thong ke tren TOAN BO lich su (khong bao gio bi gioi han boi --recent) ===
function calculateStatistics(draws, recentCount) {
  const mainFrequency = Array(MAIN_MAX + 1).fill(0);
  const recentFrequency = Array(MAIN_MAX + 1).fill(0);
  const specialFrequency = Array(SPECIAL_MAX + 1).fill(0);
  const recentSpecialFrequency = Array(SPECIAL_MAX + 1).fill(0);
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

  // --recent CHI dung de tinh tan suat trong N ky gan nhat (ca so chinh lan so dac
  // biet), khong dung de gioi han pham vi quet o buoc tim bo diem cao.
  for (const draw of draws.slice(-recentCount)) {
    for (const number of draw.main) recentFrequency[number] += 1;
    recentSpecialFrequency[draw.special] += 1;
  }

  return {
    mainFrequency,
    recentFrequency,
    specialFrequency,
    recentSpecialFrequency,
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

// Quet toan bo C(35,5) x 12 to hop (chinh + dac biet), cham diem theo "so lan cac
// cap so di cung nhau" (chinh-chinh va chinh-dac biet) trong TOAN BO lich su, loai
// bo da tung xuat hien du, tra ve top `poolSize` bo diem cao nhat.
function findTopCandidates(statistics, poolSize) {
  const ranked = [];

  for (let a = MAIN_MIN; a <= MAIN_MAX - 4; a += 1) {
    for (let b = a + 1; b <= MAIN_MAX - 3; b += 1) {
      for (let c = b + 1; c <= MAIN_MAX - 2; c += 1) {
        for (let d = c + 1; d <= MAIN_MAX - 1; d += 1) {
          for (let e = d + 1; e <= MAIN_MAX; e += 1) {
            const main = [a, b, c, d, e];
            const mainScore = scoreMain(main, statistics.mainPairs);

            for (let special = SPECIAL_MIN; special <= SPECIAL_MAX; special += 1) {
              if (statistics.seenResults.has(resultKey(main, special))) continue;

              const specialScore = scoreSpecial(main, special, statistics.mainSpecialPairs);
              const total = mainScore + specialScore;

              const candidate = {
                main: [...main],
                special,
                mainScore,
                specialScore,
                total,
              };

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

// Pool so CHINH tu top N bo diem cao nhat, kem tan suat gan day + thu hang tot nhat.
function buildMainPool(topCandidates, recentFrequency) {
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

// Pool so DAC BIET tu top N bo diem cao nhat, kem tan suat gan day + thu hang tot nhat.
function buildSpecialPool(topCandidates, recentSpecialFrequency) {
  const info = new Map();

  topCandidates.forEach((candidate, rank) => {
    const number = candidate.special;
    if (!info.has(number)) {
      info.set(number, { number, bestRank: rank, appearsIn: [] });
    }
    info.get(number).appearsIn.push(rank + 1);
  });

  for (const entry of info.values()) {
    entry.recentFrequency = recentSpecialFrequency[entry.number];
  }

  return [...info.values()];
}

// Tim bo cuoi cung: HOT_PICK so chinh nong nhat + COLD_PICK so chinh lanh nhat
// (trong N ky gan day) tu pool so chinh cua top 5 bo diem cao, ket hop voi so dac
// biet uu tien nong nhat tu pool so dac biet. Neu bo (chinh + dac biet) ghep ra da
// tung xuat hien trong lich su: thu so dac biet o hang uu tien tiep theo truoc; neu
// pool dac biet het ma van chua duoc, moi mo rong cua so uu tien cua PHAN CHINH sang
// hang tiep theo va lap lai.
function pickFinalSet(mainPool, specialPool, seenResults) {
  if (mainPool.length < HOT_PICK + COLD_PICK) {
    return {
      success: false,
      reason: `Pool so chinh chi co ${mainPool.length} so, khong du de chon ${HOT_PICK} nong + ${COLD_PICK} lanh khong trung nhau.`,
    };
  }
  if (specialPool.length < 1) {
    return { success: false, reason: "Pool so dac biet rong." };
  }

  const hotOrder = [...mainPool].sort(
    (a, b) =>
      b.recentFrequency - a.recentFrequency ||
      a.bestRank - b.bestRank ||
      a.number - b.number,
  );
  const coldOrder = [...mainPool].sort(
    (a, b) =>
      a.recentFrequency - b.recentFrequency ||
      a.bestRank - b.bestRank ||
      a.number - b.number,
  );
  const specialOrder = [...specialPool].sort(
    (a, b) =>
      b.recentFrequency - a.recentFrequency ||
      a.bestRank - b.bestRank ||
      a.number - b.number,
  );

  let attempts = 0;

  for (let window = HOT_PICK + COLD_PICK - Math.min(HOT_PICK, COLD_PICK); window <= mainPool.length; window += 1) {
    const effectiveWindow = Math.max(window, HOT_PICK, COLD_PICK);
    const hotWindow = hotOrder.slice(0, effectiveWindow);
    const coldWindow = coldOrder.slice(0, effectiveWindow);

    const hotCombos = indexCombinations(hotWindow.length, HOT_PICK);
    const coldCombos = indexCombinations(coldWindow.length, COLD_PICK);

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
      const main = [...pair.hotNumbers, ...pair.coldNumbers].sort((a, b) => a - b);

      for (const specialEntry of specialOrder) {
        attempts += 1;
        const key = resultKey(main, specialEntry.number);

        if (!seenResults.has(key)) {
          return {
            success: true,
            main,
            special: specialEntry.number,
            hotNumbers: pair.hotNumbers.sort((a, b) => a - b),
            coldNumbers: pair.coldNumbers.sort((a, b) => a - b),
            mainWindow: effectiveWindow,
            attempts,
          };
        }
      }
    }

    if (effectiveWindow >= mainPool.length) break;
  }

  return { success: false, reason: "Da thu het pool ma khong tim duoc bo chua tung xuat hien du.", attempts };
}

function printReport({ draws, topCandidates, mainPool, specialPool, finalResult, recentCount, dataFile }) {
  const latest = draws.at(-1);
  const actualRecentCount = Math.min(recentCount, draws.length);

  console.log(`PHAN TICH & CHON BO ${GAME_NAME}`);
  console.log(`Nguon: ${dataFile}`);
  console.log(`Du lieu: ${draws.length} ky, den ky ${latest.term} ngay ${latest.date}`);

  console.log(`\nTop ${topCandidates.length} bo diem cao nhat (quet toan bo lich su, chua tung xuat hien du):`);
  topCandidates.forEach((candidate, index) => {
    console.log(
      `${index + 1}. ${formatMain(candidate.main)} | DB ${formatNumber(candidate.special)}` +
        ` | tong diem ${candidate.total}`,
    );
  });

  console.log(`\nPool so CHINH ung vien (${mainPool.length} so, lay tu top ${topCandidates.length} bo tren):`);
  console.log(
    [...mainPool]
      .sort((a, b) => a.number - b.number)
      .map(
        (entry) =>
          `${formatNumber(entry.number)} (gan day: ${entry.recentFrequency}/${actualRecentCount} ky, xuat hien o hang #${entry.appearsIn.join(",")})`,
      )
      .join("\n"),
  );

  console.log(`\nPool so DAC BIET ung vien (${specialPool.length} so):`);
  console.log(
    [...specialPool]
      .sort((a, b) => a.number - b.number)
      .map(
        (entry) =>
          `${formatNumber(entry.number)} (gan day: ${entry.recentFrequency}/${actualRecentCount} ky, xuat hien o hang #${entry.appearsIn.join(",")})`,
      )
      .join("\n"),
  );

  console.log(`\n--recent=${recentCount} (thuc te dung ${actualRecentCount} ky gan nhat) de xac dinh nong/lanh.`);

  if (!finalResult.success) {
    console.log(`\nKHONG the chon duoc bo cuoi cung: ${finalResult.reason}`);
    return;
  }

  console.log(`\n${HOT_PICK} so chinh NONG nhat: ${finalResult.hotNumbers.map(formatNumber).join(", ")}`);
  console.log(`${COLD_PICK} so chinh LANH nhat: ${finalResult.coldNumbers.map(formatNumber).join(", ")}`);
  console.log(`So dac biet duoc chon: ${formatNumber(finalResult.special)}`);

  if (finalResult.mainWindow > Math.max(HOT_PICK, COLD_PICK)) {
    console.log(
      `\nLuu y: bo uu tien dau tien (top ${HOT_PICK} nong / top ${COLD_PICK} lanh, cung cac so dac biet uu tien) da tung` +
        ` xuat hien du trong lich su, nen da mo rong cua so uu tien phan so chinh len ${finalResult.mainWindow} so moi ben` +
        ` (${finalResult.attempts} lan thu tong cong) de tim bo chua tung ra.`,
    );
  }

  console.log(`\n>>> BO SO DUOC CHON: ${formatMain(finalResult.main)} | DB ${formatNumber(finalResult.special)}`);
  console.log("\nLuu y: day la ket qua thong ke tren du lieu qua khu, khong lam thay doi");
  console.log(
    `xac suat ly thuyet 1/${THEORETICAL_ODDS.toLocaleString("vi-VN")} cua moi bo day du trong mot ky quay doc lap.`,
  );
}

function main() {
  const recentCount = readNumberOption("recent", 30);
  const poolSize = readNumberOption("pool", DEFAULT_POOL_SIZE);
  const dataArgument = readStringOption("data", "json/reverb.35.json");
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

  // Pool so chinh + so dac biet lay tu top N bo tren, gan tan suat N ky gan nhat.
  const mainPool = buildMainPool(topCandidates, statistics.recentFrequency);
  const specialPool = buildSpecialPool(topCandidates, statistics.recentSpecialFrequency);

  // Chon so chinh (nong/lanh) + so dac biet, tu dong thu lai hang uu tien tiep theo
  // (dac biet truoc, roi den mo rong pool chinh) neu bo ghep ra trung lich su.
  const finalResult = pickFinalSet(mainPool, specialPool, statistics.seenResults);

  printReport({ draws, topCandidates, mainPool, specialPool, finalResult, recentCount, dataFile: dataArgument });
}

try {
  main();
} catch (error) {
  console.error(`Loi: ${error.message}`);
  process.exitCode = 1;
}
