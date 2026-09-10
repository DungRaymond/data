import fs from "node:fs";
import path from "node:path";

const GAME_NAME = "POWER 6/55 (chien luoc cum so - cluster)";
const MAIN_MIN = 1;
const MAIN_MAX = 55;
const MAIN_COUNT = 6;
const THEORETICAL_ODDS = 28_989_675;
const BASE = MAIN_MAX + 1;

const DEFAULT_POOL_SIZE = 5;
// Trong so theo thoi gian, giong cac ban truoc. halfLife=0 -> tat decay.
const DEFAULT_HALF_LIFE = 50;

// Trong so cham diem theo BAC cua nhom con trung nhau: cap (2 so) < bo ba (3 so)
// < bo tu (4 so). Cang nhieu so cung trung nhau thi cang hiem ve mat to hop nen
// duoc cham diem cao hon han.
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
  let key = 0;
  for (const number of main) key = key * BASE + number;
  return key;
}

function idx3(a, b, c) {
  return (a * BASE + b) * BASE + c;
}

function idx4(a, b, c, d) {
  return ((a * BASE + b) * BASE + c) * BASE + d;
}

function key5(a, b, c, d, e) {
  return (((a * BASE + b) * BASE + c) * BASE + d) * BASE + e;
}

// Sinh tat ca 6 tap con 5-so (bo 1 so) tu mot bo 6 so da sort tang dan.
function fiveSubsetsOf(main) {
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
// Voi moi ky quay, dem so lan CAC NHOM CON (cap / bo ba / bo tu) trong 6 so chinh
// da tung xuat hien cung nhau. Moi nhom co 2 phien ban dem:
// - mang "*Counts" (co trong so theo thoi gian, dung de cham diem)
// - mang "*Raw" (dem tho nguyen, khong decay, dung de HIEN THI cho de hieu)
// Bo ba/bo tu dung mang phang (typed array) de tra cuu nhanh voi ~8 trieu to hop.
function calculateStatistics(draws, halfLife) {
  const pairCounts = Array.from({ length: BASE }, () => new Float64Array(BASE));
  const pairRaw = Array.from({ length: BASE }, () => new Int32Array(BASE));

  const tripleCounts = new Float64Array(BASE ** 3);
  const tripleRaw = new Int32Array(BASE ** 3);

  const quadCounts = new Float64Array(BASE ** 4);
  const quadRaw = new Int32Array(BASE ** 4);

  const seenResults = new Set();
  const seenFiveSubsets = new Set();
  const weights = calculateDrawWeights(draws.length, halfLife);

  draws.forEach((draw, index) => {
    const weight = weights[index];
    const m = draw.main; // da sort tang dan, do dai 6

    for (let i = 0; i < MAIN_COUNT; i += 1) {
      for (let j = i + 1; j < MAIN_COUNT; j += 1) {
        pairCounts[m[i]][m[j]] += weight;
        pairRaw[m[i]][m[j]] += 1;
      }
    }

    for (let i = 0; i < MAIN_COUNT; i += 1) {
      for (let j = i + 1; j < MAIN_COUNT; j += 1) {
        for (let k = j + 1; k < MAIN_COUNT; k += 1) {
          const key = idx3(m[i], m[j], m[k]);
          tripleCounts[key] += weight;
          tripleRaw[key] += 1;
        }
      }
    }

    for (let i = 0; i < MAIN_COUNT; i += 1) {
      for (let j = i + 1; j < MAIN_COUNT; j += 1) {
        for (let k = j + 1; k < MAIN_COUNT; k += 1) {
          for (let l = k + 1; l < MAIN_COUNT; l += 1) {
            const key = idx4(m[i], m[j], m[k], m[l]);
            quadCounts[key] += weight;
            quadRaw[key] += 1;
          }
        }
      }
    }

    seenResults.add(resultKey(m));
    for (const subset of fiveSubsetsOf(m)) {
      seenFiveSubsets.add(key5(subset[0], subset[1], subset[2], subset[3], subset[4]));
    }
  });

  return { pairCounts, pairRaw, tripleCounts, tripleRaw, quadCounts, quadRaw, seenResults, seenFiveSubsets };
}

function compareCandidates(left, right) {
  return (
    right.total - left.total ||
    right.tripleScore - left.tripleScore ||
    right.quadScore - left.quadScore ||
    left.main.join("-").localeCompare(right.main.join("-"))
  );
}

// Quet toan bo C(45,6) to hop. Cong don dan diem cap / bo ba / bo tu qua tung lop
// (a->b->c->d->e->f), tuong tu ky thuat cong don pair-score o cac ban truoc nhung
// mo rong them 2 bac. Bo da tung xuat hien du bi loai.
function findTopCandidates(statistics, poolSize, weightsConfig) {
  const { pairCounts: P, tripleCounts: T, quadCounts: Q, seenResults, seenFiveSubsets } = statistics;
  const { w2, w3, w4 } = weightsConfig;
  const ranked = [];

  for (let a = MAIN_MIN; a <= MAIN_MAX - 5; a += 1) {
    for (let b = a + 1; b <= MAIN_MAX - 4; b += 1) {
      const pairAB = P[a][b];

      for (let c = b + 1; c <= MAIN_MAX - 3; c += 1) {
        const pairABC = pairAB + P[a][c] + P[b][c];
        const tripleABC = T[idx3(a, b, c)];

        for (let d = c + 1; d <= MAIN_MAX - 2; d += 1) {
          const pairABCD = pairABC + P[a][d] + P[b][d] + P[c][d];
          const tripleABCD = tripleABC + T[idx3(a, b, d)] + T[idx3(a, c, d)] + T[idx3(b, c, d)];
          const quadABCD = Q[idx4(a, b, c, d)];

          for (let e = d + 1; e <= MAIN_MAX - 1; e += 1) {
            const pairABCDE = pairABCD + P[a][e] + P[b][e] + P[c][e] + P[d][e];
            const tripleABCDE =
              tripleABCD + T[idx3(a, b, e)] + T[idx3(a, c, e)] + T[idx3(a, d, e)] + T[idx3(b, c, e)] + T[idx3(b, d, e)] + T[idx3(c, d, e)];
            const quadABCDE =
              quadABCD + Q[idx4(a, b, c, e)] + Q[idx4(a, b, d, e)] + Q[idx4(a, c, d, e)] + Q[idx4(b, c, d, e)];

            for (let f = e + 1; f <= MAIN_MAX; f += 1) {
              const main = [a, b, c, d, e, f];
              const key = resultKey(main);
              if (seenResults.has(key)) continue;

              // Loai bo neu ton tai 5/6 so trung voi mot ky da tung ve (chi khac 1 so).
              if (
                seenFiveSubsets.has(key5(b, c, d, e, f)) ||
                seenFiveSubsets.has(key5(a, c, d, e, f)) ||
                seenFiveSubsets.has(key5(a, b, d, e, f)) ||
                seenFiveSubsets.has(key5(a, b, c, e, f)) ||
                seenFiveSubsets.has(key5(a, b, c, d, f)) ||
                seenFiveSubsets.has(key5(a, b, c, d, e))
              ) {
                continue;
              }

              const pairScore = pairABCDE + P[a][f] + P[b][f] + P[c][f] + P[d][f] + P[e][f];
              const tripleScore =
                tripleABCDE +
                T[idx3(a, b, f)] +
                T[idx3(a, c, f)] +
                T[idx3(a, d, f)] +
                T[idx3(a, e, f)] +
                T[idx3(b, c, f)] +
                T[idx3(b, d, f)] +
                T[idx3(b, e, f)] +
                T[idx3(c, d, f)] +
                T[idx3(c, e, f)] +
                T[idx3(d, e, f)];
              const quadScore =
                quadABCDE +
                Q[idx4(a, b, c, f)] +
                Q[idx4(a, b, d, f)] +
                Q[idx4(a, b, e, f)] +
                Q[idx4(a, c, d, f)] +
                Q[idx4(a, c, e, f)] +
                Q[idx4(a, d, e, f)] +
                Q[idx4(b, c, d, f)] +
                Q[idx4(b, c, e, f)] +
                Q[idx4(b, d, e, f)] +
                Q[idx4(c, d, e, f)];

              const total = w2 * pairScore + w3 * tripleScore + w4 * quadScore;
              const candidate = { main, pairScore, tripleScore, quadScore, total };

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

// Sinh chi tiet cac nhom con (cap / bo ba / bo tu) cua mot bo 6 so, kem so lan
// THO (khong decay) da tung xuat hien cung nhau trong lich su.
function explainMain(main, statistics) {
  const { pairRaw, tripleRaw, quadRaw } = statistics;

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
        triples.push({ group: [main[i], main[j], main[k]], raw: tripleRaw[idx3(main[i], main[j], main[k])] });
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
            raw: quadRaw[idx4(main[i], main[j], main[k], main[l])],
          });
        }
      }
    }
  }

  pairs.sort((x, y) => y.raw - x.raw);
  triples.sort((x, y) => y.raw - x.raw);
  quads.sort((x, y) => y.raw - x.raw);

  return { pairs, triples, quads };
}

function printReport({ draws, topCandidates, statistics, halfLife, weightsConfig, dataFile }) {
  const latest = draws.at(-1);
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
    `\nCong thuc diem: tong = ${w2} x (diem cap) + ${w3} x (diem bo ba) + ${w4} x (diem bo tu).`,
  );
  console.log("Bo con cang lon (bo ba, bo tu) trung nhau cang duoc uu tien manh hon bo cap.");

  if (topCandidates.length === 0) {
    console.log("\nKHONG tim duoc bo nao chua tung xuat hien. Thu kiem tra lai du lieu.");
    return;
  }

  console.log(`\nTop ${topCandidates.length} bo diem cao nhat (chua tung xuat hien):`);
  topCandidates.forEach((candidate, index) => {
    console.log(
      `${index + 1}. ${formatMain(candidate.main)}` +
        ` | tong ${candidate.total.toFixed(2)}` +
        ` (cap ${candidate.pairScore.toFixed(2)}, bo-ba ${candidate.tripleScore.toFixed(2)}, bo-tu ${candidate.quadScore.toFixed(2)})`,
    );
  });

  const winner = topCandidates[0];
  const explanation = explainMain(winner.main, statistics);

  console.log(`\n>>> BO SO DUOC CHON: ${formatMain(winner.main)}`);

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

  console.log("\nLuu y: day la thong ke thuan tuy tren du lieu qua khu. Cac ky quay xo so la");
  console.log("cac su kien DOC LAP - viec mot nhom so tung ve chung nhieu lan KHONG lam tang");
  console.log(
    `xac suat chung xuat hien lai o ky tiep theo. Xac suat ly thuyet van la 1/${THEORETICAL_ODDS.toLocaleString("vi-VN")}` +
      " cho moi bo, khong doi bat ke chien thuat chon so nao.",
  );
}

function main() {
  const poolSize = readNumberOption("pool", DEFAULT_POOL_SIZE);
  const halfLife = readFloatOption("halflife", DEFAULT_HALF_LIFE);
  const w2 = readFloatOption("w2", DEFAULT_W_PAIR);
  const w3 = readFloatOption("w3", DEFAULT_W_TRIPLE);
  const w4 = readFloatOption("w4", DEFAULT_W_QUAD);
  const dataArgument = readStringOption("data", "json/reverb.55.json");
  const dataFile = path.resolve(process.cwd(), dataArgument);

  const rawDraws = JSON.parse(fs.readFileSync(dataFile, "utf8"));
  if (!Array.isArray(rawDraws) || rawDraws.length === 0) {
    throw new Error("File du lieu phai la mot mang khong rong.");
  }

  const draws = rawDraws.map(normalizeDraw);
  const statistics = calculateStatistics(draws, halfLife);
  const weightsConfig = { w2, w3, w4 };
  const topCandidates = findTopCandidates(statistics, poolSize, weightsConfig);

  printReport({ draws, topCandidates, statistics, halfLife, weightsConfig, dataFile: dataArgument });
}

try {
  main();
} catch (error) {
  console.error(`Loi: ${error.message}`);
  process.exitCode = 1;
}