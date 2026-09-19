import fs from "node:fs";
import path from "node:path";

const GAME_NAME = "LOTTO 5/35 (chien luoc cum so - cluster)";
const MAIN_MIN = 1;
const MAIN_MAX = 35;
const MAIN_COUNT = 5;
const SPECIAL_MIN = 1;
const SPECIAL_MAX = 12;
const THEORETICAL_ODDS = 3_895_584;

const DEFAULT_POOL_SIZE = 5;
// Trong so theo thoi gian, giong 2 ban truoc. halfLife=0 -> tat decay.
const DEFAULT_HALF_LIFE = 50;

// Trong so cham diem theo BAC cua nhom con trung nhau: cap (2 so) < bo ba (3 so)
// < bo tu (4 so). Cang nhieu so cung trung nhau thi cang hiem ve mat to hop, nen
// duoc cham diem cao hon han, dung nhu yeu cau "a,b trung thi diem thap, a,b,c
// trung thi diem cao hon".
const DEFAULT_W_PAIR = 1;
const DEFAULT_W_TRIPLE = 8;
const DEFAULT_W_QUAD = 40;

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

function readFloatOption(name, defaultValue) {
  const prefix = `--${name}=`;
  const argument = process.argv.slice(2).find((value) => value.startsWith(prefix));
  if (!argument) return defaultValue;

  const parsed = Number(argument.slice(prefix.length));
  if (!Number.isFinite(parsed) || parsed < 0) {
    throw new Error(`--${name} phai la so >= 0.`);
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

function mainKey(main) {
  return main.join("-");
}

function quadKey(a, b, c, d) {
  const base = MAIN_MAX + 1;
  return ((a * base + b) * base + c) * base + d;
}

// Sinh tat ca 4 tap con 4-so (bo 1 so) tu mot bo 5 so da sort tang dan.
function fourSubsetsOf(main) {
  const subsets = [];
  for (let skip = 0; skip < main.length; skip += 1) {
    const subset = [];
    for (let i = 0; i < main.length; i += 1) {
      if (i !== skip) subset.push(main[i]);
    }
    subsets.push(subset);
  }
  return subsets;
}

function formatNumber(number) {
  return String(number).padStart(2, "0");
}

function formatMain(main) {
  return main.map(formatNumber).join(" - ");
}

function calculateDrawWeights(totalDraws, halfLife) {
  const weights = new Array(totalDraws);
  for (let index = 0; index < totalDraws; index += 1) {
    const age = totalDraws - 1 - index; // 0 = ky moi nhat
    weights[index] = halfLife > 0 ? Math.pow(0.5, age / halfLife) : 1;
  }
  return weights;
}

// === Thong ke tren TOAN BO lich su ===
// Voi moi ky quay, dem so lan CAC NHOM CON (cap / bo ba / bo tu) trong 5 so chinh
// da tung xuat hien cung nhau. Moi nhom co 2 phien ban dem:
// - "Counts" (co trong so theo thoi gian, dung de cham diem)
// - "Raw" (dem tho, khong decay, dung de HIEN THI cho de hieu: "da ve chung X lan")
function calculateStatistics(draws, recentCount, halfLife) {
  const pairCounts = Array.from({ length: MAIN_MAX + 1 }, () => Array(MAIN_MAX + 1).fill(0));
  const pairRaw = Array.from({ length: MAIN_MAX + 1 }, () => Array(MAIN_MAX + 1).fill(0));

  const tripleCounts = Array.from({ length: MAIN_MAX + 1 }, () =>
    Array.from({ length: MAIN_MAX + 1 }, () => Array(MAIN_MAX + 1).fill(0)),
  );
  const tripleRaw = Array.from({ length: MAIN_MAX + 1 }, () =>
    Array.from({ length: MAIN_MAX + 1 }, () => Array(MAIN_MAX + 1).fill(0)),
  );

  const quadCounts = new Map();
  const quadRaw = new Map();

  const mainSpecialPairs = Array.from({ length: MAIN_MAX + 1 }, () => Array(SPECIAL_MAX + 1).fill(0));
  const mainOnlyRaw = new Map(); // so lan mot bo 5 CHINH (bo qua so dac biet) da tung ve

  const recentFrequency = Array(MAIN_MAX + 1).fill(0);
  const recentSpecialFrequency = Array(SPECIAL_MAX + 1).fill(0);
  const seenResults = new Set();
  const seenFourSubsets = new Set();
  const weights = calculateDrawWeights(draws.length, halfLife);

  draws.forEach((draw, index) => {
    const weight = weights[index];
    const m = draw.main; // da sort tang dan, do dai 5

    for (let i = 0; i < MAIN_COUNT; i += 1) {
      mainSpecialPairs[m[i]][draw.special] += weight;
      for (let j = i + 1; j < MAIN_COUNT; j += 1) {
        pairCounts[m[i]][m[j]] += weight;
        pairRaw[m[i]][m[j]] += 1;
      }
    }

    for (let i = 0; i < MAIN_COUNT; i += 1) {
      for (let j = i + 1; j < MAIN_COUNT; j += 1) {
        for (let k = j + 1; k < MAIN_COUNT; k += 1) {
          tripleCounts[m[i]][m[j]][m[k]] += weight;
          tripleRaw[m[i]][m[j]][m[k]] += 1;
        }
      }
    }

    for (let i = 0; i < MAIN_COUNT; i += 1) {
      for (let j = i + 1; j < MAIN_COUNT; j += 1) {
        for (let k = j + 1; k < MAIN_COUNT; k += 1) {
          for (let l = k + 1; l < MAIN_COUNT; l += 1) {
            const key = quadKey(m[i], m[j], m[k], m[l]);
            quadCounts.set(key, (quadCounts.get(key) || 0) + weight);
            quadRaw.set(key, (quadRaw.get(key) || 0) + 1);
          }
        }
      }
    }

    const mk = mainKey(m);
    mainOnlyRaw.set(mk, (mainOnlyRaw.get(mk) || 0) + 1);

    for (const subset of fourSubsetsOf(m)) {
      seenFourSubsets.add(quadKey(subset[0], subset[1], subset[2], subset[3]));
    }

    seenResults.add(resultKey(m, draw.special));
  });

  for (const draw of draws.slice(-recentCount)) {
    for (const number of draw.main) recentFrequency[number] += 1;
    recentSpecialFrequency[draw.special] += 1;
  }

  return {
    pairCounts,
    pairRaw,
    tripleCounts,
    tripleRaw,
    quadCounts,
    quadRaw,
    mainSpecialPairs,
    mainOnlyRaw,
    recentFrequency,
    recentSpecialFrequency,
    seenResults,
    seenFourSubsets,
  };
}

function scoreSpecial(main, special, mainSpecialPairs) {
  return main.reduce((score, number) => score + mainSpecialPairs[number][special], 0);
}

function compareCandidates(left, right) {
  return (
    right.total - left.total ||
    right.tripleScore - left.tripleScore ||
    right.quadScore - left.quadScore ||
    right.recentSum - left.recentSum ||
    left.main.join("-").localeCompare(right.main.join("-")) ||
    left.special - right.special
  );
}

// Quet toan bo C(35,5) x 12 to hop. Voi moi bo 5 so chinh, cong don dan diem cap /
// bo ba / bo tu (dung ky thuat cong don theo tung lop, tuong tu ban goc) roi nhan
// trong so w2/w3/w4. Bo nao da tung xuat hien DUNG (chinh + dac biet) bi loai.
function findTopCandidates(statistics, recentFrequency, poolSize, weightsConfig) {
  const { pairCounts, tripleCounts, quadCounts, mainSpecialPairs, mainOnlyRaw, seenResults, seenFourSubsets } = statistics;
  const { w2, w3, w4 } = weightsConfig;
  const getQuad = (a, b, c, d) => quadCounts.get(quadKey(a, b, c, d)) || 0;

  const ranked = [];

  for (let a = MAIN_MIN; a <= MAIN_MAX - 4; a += 1) {
    for (let b = a + 1; b <= MAIN_MAX - 3; b += 1) {
      const pairAB = pairCounts[a][b];

      for (let c = b + 1; c <= MAIN_MAX - 2; c += 1) {
        const pairABC = pairAB + pairCounts[a][c] + pairCounts[b][c];
        const tripleABC = tripleCounts[a][b][c];

        for (let d = c + 1; d <= MAIN_MAX - 1; d += 1) {
          const pairABCD = pairABC + pairCounts[a][d] + pairCounts[b][d] + pairCounts[c][d];
          const tripleABCD =
            tripleABC + tripleCounts[a][b][d] + tripleCounts[a][c][d] + tripleCounts[b][c][d];
          const quadABCD = getQuad(a, b, c, d);

          for (let e = d + 1; e <= MAIN_MAX; e += 1) {
            const pairABCDE =
              pairABCD + pairCounts[a][e] + pairCounts[b][e] + pairCounts[c][e] + pairCounts[d][e];
            const tripleABCDE =
              tripleABCD +
              tripleCounts[a][b][e] +
              tripleCounts[a][c][e] +
              tripleCounts[a][d][e] +
              tripleCounts[b][c][e] +
              tripleCounts[b][d][e] +
              tripleCounts[c][d][e];
            const quadABCDE =
              quadABCD + getQuad(a, b, c, e) + getQuad(a, b, d, e) + getQuad(a, c, d, e) + getQuad(b, c, d, e);

            const main = [a, b, c, d, e];

            // QUAN TRONG: cam tai su dung nguyen bo 5 SO CHINH da tung ra trong
            // lich su, bat ke so dac biet la gi. Neu chi kiem tra seenResults
            // (chinh+dac biet) nhu truoc, thuat toan se de dang "lach" bang cach
            // giu nguyen 5 so chinh vua moi ra (dang co diem cum cao nhat vi vua
            // duoc cong trong so moi nhat) va chi doi so dac biet — tuc la goi y
            // lai gan nhu y het ky vua quay, vo nghia ve mat thuc te.
            if (mainOnlyRaw.has(mainKey(main))) continue;

            // Loai bo neu ton tai 4/5 so trung voi mot ky da tung ve (chi khac 1 so).
            if (
              seenFourSubsets.has(quadKey(b, c, d, e)) ||
              seenFourSubsets.has(quadKey(a, c, d, e)) ||
              seenFourSubsets.has(quadKey(a, b, d, e)) ||
              seenFourSubsets.has(quadKey(a, b, c, e)) ||
              seenFourSubsets.has(quadKey(a, b, c, d))
            ) {
              continue;
            }

            const mainScore = w2 * pairABCDE + w3 * tripleABCDE + w4 * quadABCDE;
            const recentSum = recentFrequency[a] + recentFrequency[b] + recentFrequency[c] + recentFrequency[d] + recentFrequency[e];

            for (let special = SPECIAL_MIN; special <= SPECIAL_MAX; special += 1) {
              if (seenResults.has(resultKey(main, special))) continue;

              const specialScore = scoreSpecial(main, special, mainSpecialPairs);
              const total = mainScore + specialScore;

              const candidate = {
                main: [...main],
                special,
                pairScore: pairABCDE,
                tripleScore: tripleABCDE,
                quadScore: quadABCDE,
                specialScore,
                recentSum,
                total,
              };

              if (ranked.length < poolSize || compareCandidates(candidate, ranked.at(-1)) < 0) {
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

// Sinh chi tiet cac nhom con (cap / bo ba / bo tu) cua mot bo 5 so, kem so lan
// THO (khong decay) da tung xuat hien cung nhau trong lich su, de nguoi dung thay
// ro "cai loi" ma thuat toan dua vao.
function explainMain(main, statistics) {
  const { pairRaw, tripleRaw, quadRaw, mainOnlyRaw } = statistics;
  const getQuadRaw = (a, b, c, d) => quadRaw.get(quadKey(a, b, c, d)) || 0;

  const pairs = [];
  for (let i = 0; i < main.length; i += 1) {
    for (let j = i + 1; j < main.length; j += 1) {
      pairs.push({ group: [main[i], main[j]], raw: pairRaw[main[i]][main[j]] });
    }
  }

  const triples = [];
  for (let i = 0; i < main.length; i += 1) {
    for (let j = i + 1; j < main.length; j += 1) {
      for (let k = j + 1; k < main.length; k += 1) {
        triples.push({
          group: [main[i], main[j], main[k]],
          raw: tripleRaw[main[i]][main[j]][main[k]],
        });
      }
    }
  }

  const quads = [];
  for (let i = 0; i < main.length; i += 1) {
    for (let j = i + 1; j < main.length; j += 1) {
      for (let k = j + 1; k < main.length; k += 1) {
        for (let l = k + 1; l < main.length; l += 1) {
          quads.push({
            group: [main[i], main[j], main[k], main[l]],
            raw: getQuadRaw(main[i], main[j], main[k], main[l]),
          });
        }
      }
    }
  }

  pairs.sort((x, y) => y.raw - x.raw);
  triples.sort((x, y) => y.raw - x.raw);
  quads.sort((x, y) => y.raw - x.raw);

  return {
    pairs,
    triples,
    quads,
    mainOnlyRaw: mainOnlyRaw.get(mainKey(main)) || 0,
  };
}

function printReport({ draws, topCandidates, statistics, recentCount, halfLife, weightsConfig, dataFile }) {
  const latest = draws.at(-1);
  const actualRecentCount = Math.min(recentCount, draws.length);
  const { w2, w3, w4 } = weightsConfig;

  console.log(`PHAN TICH & CHON BO ${GAME_NAME}`);
  console.log(`Nguon: ${dataFile}`);
  console.log(`Du lieu: ${draws.length} ky, den ky ${latest.term} ngay ${latest.date}`);

  if (halfLife > 0) {
    const oldestWeight = Math.pow(0.5, (draws.length - 1) / halfLife);
    console.log(
      `Trong so theo thoi gian: half-life = ${halfLife} ky. Ky moi nhat: trong so 1.0000,` +
        ` ky dau tien: trong so ${oldestWeight.toFixed(6)}.`,
    );
  } else {
    console.log("Trong so theo thoi gian: TAT (moi ky duoc cong diem ngang nhau).");
  }

  console.log(
    `\nCong thuc diem: tong = ${w2} x (diem cap) + ${w3} x (diem bo ba) + ${w4} x (diem bo tu) + (diem chinh-dac biet).`,
  );
  console.log("Bo con cang lon (bo ba, bo tu) trung nhau cang duoc uu tien manh hon bo cap.");

  if (topCandidates.length === 0) {
    console.log("\nKHONG tim duoc bo nao chua tung xuat hien du. Thu giam --pool hoac kiem tra lai du lieu.");
    return;
  }

  console.log(`\nTop ${topCandidates.length} bo diem cao nhat (chua tung xuat hien du):`);
  topCandidates.forEach((candidate, index) => {
    console.log(
      `${index + 1}. ${formatMain(candidate.main)} | DB ${formatNumber(candidate.special)}` +
        ` | tong ${candidate.total.toFixed(2)}` +
        ` (cap ${candidate.pairScore.toFixed(2)}, bo-ba ${candidate.tripleScore.toFixed(2)}, bo-tu ${candidate.quadScore.toFixed(2)}, DB ${candidate.specialScore.toFixed(2)})`,
    );
  });

  const winner = topCandidates[0];
  const explanation = explainMain(winner.main, statistics);

  console.log(`\n>>> BO SO DUOC CHON: ${formatMain(winner.main)} | DB ${formatNumber(winner.special)}`);

  console.log(
    `\nBo 5 so nay (bo qua so dac biet) ${
      explanation.mainOnlyRaw > 0
        ? `da tung ve dung ${explanation.mainOnlyRaw} lan trong qua khu (voi so dac biet khac).`
        : "CHUA TUNG ve du chi voi 5 so chinh nay (khong tinh so dac biet)."
    }`,
  );

  console.log("\nCac bo BA (3 so) trong bo nay, xep theo so lan da tung ve chung (tho, khong decay):");
  explanation.triples.forEach(({ group, raw }) => {
    console.log(`  ${formatMain(group)} : ${raw} lan`);
  });

  console.log("\nCac bo TU (4 so) trong bo nay, xep theo so lan da tung ve chung:");
  explanation.quads.forEach(({ group, raw }) => {
    console.log(`  ${formatMain(group)} : ${raw} lan`);
  });

  console.log("\nCac cap (2 so) trong bo nay, xep theo so lan da tung ve chung:");
  explanation.pairs.forEach(({ group, raw }) => {
    console.log(`  ${formatMain(group)} : ${raw} lan`);
  });

  console.log(`\n--recent=${recentCount} (thuc te ${actualRecentCount} ky) chi dung de tham khao / phan dinh khi diem bang nhau, khong quyet dinh chinh.`);

  console.log("\nLuu y: day la thong ke thuan tuy tren du lieu qua khu. Cac ky quay xo so la");
  console.log("cac su kien DOC LAP - viec mot nhom so tung ve chung nhieu lan KHONG lam tang");
  console.log(
    `xac suat chung xuat hien lai o ky tiep theo. Xac suat ly thuyet van la 1/${THEORETICAL_ODDS.toLocaleString("vi-VN")}` +
      " cho moi bo day du, khong doi bat ke chien thuat chon so nao.",
  );
}

function main() {
  const recentCount = readNumberOption("recent", 30);
  const poolSize = readNumberOption("pool", DEFAULT_POOL_SIZE);
  const halfLife = readFloatOption("halflife", DEFAULT_HALF_LIFE);
  const w2 = readFloatOption("w2", DEFAULT_W_PAIR);
  const w3 = readFloatOption("w3", DEFAULT_W_TRIPLE);
  const w4 = readFloatOption("w4", DEFAULT_W_QUAD);
  const dataArgument = readStringOption("data", "json/reverb.35.json");
  const beforeTerm = readStringOption("before", "");
  const dataFile = path.resolve(process.cwd(), dataArgument);

  const rawDraws = JSON.parse(fs.readFileSync(dataFile, "utf8"));
  if (!Array.isArray(rawDraws) || rawDraws.length === 0) {
    throw new Error("File du lieu phai la mot mang khong rong.");
  }

  const filteredRawDraws = beforeTerm
    ? rawDraws.filter((draw) => String(draw.term ?? "") < beforeTerm)
    : rawDraws;
  if (filteredRawDraws.length === 0) {
    throw new Error(`Khong co du lieu truoc ky ${beforeTerm}.`);
  }

  const draws = filteredRawDraws.map(normalizeDraw);
  const statistics = calculateStatistics(draws, recentCount, halfLife);
  const weightsConfig = { w2, w3, w4 };
  const topCandidates = findTopCandidates(statistics, statistics.recentFrequency, poolSize, weightsConfig);

  printReport({ draws, topCandidates, statistics, recentCount, halfLife, weightsConfig, dataFile: dataArgument });

  if (beforeTerm) {
    console.log(`\nBACKTEST: chi dung cac ky truoc ${beforeTerm} (--before=${beforeTerm}).`);
  }
}

try {
  main();
} catch (error) {
  console.error(`Loi: ${error.message}`);
  process.exitCode = 1;
}