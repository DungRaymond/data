import fs from "node:fs";
import path from "node:path";
import { createNetwork, forward, trainNetwork } from "./nn.js";
import { encodeWindow, formatMain, formatNumber, hypergeometricZScore } from "./evaluate.js";
import { readIntOption, readNonNegFloatOption, readFloatOption, readStringOption, readBooleanFlag } from "./options.js";
import { createRng } from "./rng.js";

function normalizeDraw(rawDraw, index, gameCfg) {
  const { mainMin, mainMax, mainCount, hasSpecial, specialMin, specialMax } = gameCfg;
  if (!Array.isArray(rawDraw?.jackpot) || rawDraw.jackpot.length !== mainCount) {
    throw new Error(`Ky tai index ${index} khong co dung ${mainCount} so jackpot.`);
  }
  const main = rawDraw.jackpot.map(Number).sort((a, b) => a - b);
  const uniqueMain = new Set(main);
  if (
    uniqueMain.size !== mainCount ||
    main.some((number) => !Number.isInteger(number) || number < mainMin || number > mainMax)
  ) {
    throw new Error(`Ky tai index ${index} co day so chinh khong hop le.`);
  }
  const draw = { term: String(rawDraw.term ?? ""), date: String(rawDraw.date ?? ""), main };
  if (hasSpecial) {
    const special = Number(rawDraw.special ?? rawDraw.magicnum);
    if (!Number.isInteger(special) || special < specialMin || special > specialMax) {
      throw new Error(`Ky tai index ${index} co so dac biet khong hop le.`);
    }
    draw.special = special;
  }
  return draw;
}

function mainKey(main) {
  return main.join("-");
}

function resultKey(main, special) {
  return special !== undefined ? `${main.join("-")}|${special}` : main.join("-");
}

function idx3(a, b, c, base) {
  return (a * base + b) * base + c;
}

function idx4(a, b, c, d, base) {
  return ((a * base + b) * base + c) * base + d;
}

function idx5(a, b, c, d, e, base) {
  return (((a * base + b) * base + c) * base + d) * base + e;
}

function buildHorizonExamples(draws, window, block, endExclusive, mainMax, mainCount) {
  const examples = [];
  for (let t = window; t + block <= endExclusive; t += 1) {
    const y = new Float64Array(mainMax);
    for (let k = 0; k < block; k += 1) {
      for (const number of draws[t + k].main) y[number - 1] += 1;
    }
    examples.push({ active: encodeWindow(draws, t, window, mainMax, mainCount), y });
  }
  return examples;
}

function computeHotFrequency(draws, asOfIndex, hotWindow, mainMax) {
  const freq = new Array(mainMax).fill(0);
  const start = Math.max(0, asOfIndex - hotWindow);
  for (let idx = start; idx < asOfIndex; idx += 1) {
    for (const number of draws[idx].main) freq[number - 1] += 1;
  }
  return freq;
}

function computeCooldownSet(draws, asOfIndex, cooldown) {
  const excluded = new Set();
  const start = Math.max(0, asOfIndex - cooldown);
  for (let idx = start; idx < asOfIndex; idx += 1) {
    for (const number of draws[idx].main) excluded.add(number);
  }
  return excluded;
}

function minMaxNormalize(values) {
  if (values.length === 0) return [];
  const min = Math.min(...values);
  const max = Math.max(...values);
  const range = max - min;
  return values.map((v) => (range > 0 ? (v - min) / range : 0));
}

function buildPool(nnScores, draws, asOfIndex, hotWindow, cooldown, poolSize, nnWeight, hotWeight, mainMax) {
  const hotFreq = computeHotFrequency(draws, asOfIndex, hotWindow, mainMax);
  const excluded = computeCooldownSet(draws, asOfIndex, cooldown);

  const eligible = [];
  for (let i = 0; i < nnScores.length; i += 1) {
    if (!excluded.has(i + 1)) eligible.push(i);
  }

  if (eligible.length < poolSize) {
    console.log(
      `  [canh bao] Chi con ${eligible.length} so hop le sau khi loai ${excluded.size} so vua ra trong ${cooldown} ky gan nhat` +
        ` (< poolsize=${poolSize}). Dung het so hop le hien co.`,
    );
  }

  const nnNorm = minMaxNormalize(eligible.map((i) => nnScores[i]));
  const hotNorm = minMaxNormalize(eligible.map((i) => hotFreq[i]));
  const scored = eligible.map((i, idx) => ({
    number: i + 1,
    nnScore: nnScores[i],
    hotFreq: hotFreq[i],
    blended: nnWeight * nnNorm[idx] + hotWeight * hotNorm[idx],
  }));

  scored.sort((a, b) => b.blended - a.blended || b.hotFreq - a.hotFreq || a.number - b.number);
  return scored.slice(0, Math.min(poolSize, scored.length));
}

function calculateClusterStatistics(draws, halfLife, endExclusive, gameCfg) {
  const { mainMax, mainCount, hasSpecial, specialMax } = gameCfg;
  const base = mainMax + 1;
  const pairCounts = Array.from({ length: base }, () => new Float64Array(base));
  const pairRaw = Array.from({ length: base }, () => new Int32Array(base));
  const tripleCounts = new Float64Array(base ** 3);
  const tripleRaw = new Int32Array(base ** 3);
  const quadCounts = new Float64Array(base ** 4);
  const quadRaw = new Int32Array(base ** 4);
  const mainSpecialPairs = hasSpecial ? Array.from({ length: base }, () => new Float64Array(specialMax + 1)) : null;
  const mainOnlyRaw = new Map();
  const seenResults = new Set();
  const quintSeen = !hasSpecial ? new Set() : null;

  for (let index = 0; index < endExclusive; index += 1) {
    const age = endExclusive - 1 - index;
    const weight = halfLife > 0 ? Math.pow(0.5, age / halfLife) : 1;
    const m = draws[index].main;
    const special = draws[index].special;

    for (let i = 0; i < mainCount; i += 1) {
      if (hasSpecial) mainSpecialPairs[m[i]][special] += weight;
      for (let j = i + 1; j < mainCount; j += 1) {
        pairCounts[m[i]][m[j]] += weight;
        pairRaw[m[i]][m[j]] += 1;
      }
    }
    for (let i = 0; i < mainCount; i += 1) {
      for (let j = i + 1; j < mainCount; j += 1) {
        for (let k = j + 1; k < mainCount; k += 1) {
          const key = idx3(m[i], m[j], m[k], base);
          tripleCounts[key] += weight;
          tripleRaw[key] += 1;
        }
      }
    }
    for (let i = 0; i < mainCount; i += 1) {
      for (let j = i + 1; j < mainCount; j += 1) {
        for (let k = j + 1; k < mainCount; k += 1) {
          for (let l = k + 1; l < mainCount; l += 1) {
            const key = idx4(m[i], m[j], m[k], m[l], base);
            quadCounts[key] += weight;
            quadRaw[key] += 1;
          }
        }
      }
    }
    if (quintSeen) {
      for (let i = 0; i < mainCount; i += 1)
        for (let j = i + 1; j < mainCount; j += 1)
          for (let k = j + 1; k < mainCount; k += 1)
            for (let l = k + 1; l < mainCount; l += 1)
              for (let p = l + 1; p < mainCount; p += 1)
                quintSeen.add(idx5(m[i], m[j], m[k], m[l], m[p], base));
    }

    const mk = mainKey(m);
    mainOnlyRaw.set(mk, (mainOnlyRaw.get(mk) || 0) + 1);
    seenResults.add(resultKey(m, special));
  }

  return { pairCounts, pairRaw, tripleCounts, tripleRaw, quadCounts, quadRaw, mainSpecialPairs, mainOnlyRaw, seenResults, quintSeen };
}

function combinations(array, k) {
  const result = [];
  const combo = [];
  function backtrack(start) {
    if (combo.length === k) {
      result.push(combo.slice());
      return;
    }
    for (let i = start; i < array.length; i += 1) {
      combo.push(array[i]);
      backtrack(i + 1);
      combo.pop();
    }
  }
  backtrack(0);
  return result;
}

function scoreMainCombo(main, stats, weightsConfig, base) {
  const { pairCounts, tripleCounts, quadCounts } = stats;
  const { w2, w3, w4 } = weightsConfig;
  let pairScore = 0;
  let tripleScore = 0;
  let quadScore = 0;
  for (let i = 0; i < main.length; i += 1) {
    for (let j = i + 1; j < main.length; j += 1) pairScore += pairCounts[main[i]][main[j]];
  }
  for (let i = 0; i < main.length; i += 1) {
    for (let j = i + 1; j < main.length; j += 1) {
      for (let k = j + 1; k < main.length; k += 1) tripleScore += tripleCounts[idx3(main[i], main[j], main[k], base)];
    }
  }
  for (let i = 0; i < main.length; i += 1) {
    for (let j = i + 1; j < main.length; j += 1) {
      for (let k = j + 1; k < main.length; k += 1) {
        for (let l = k + 1; l < main.length; l += 1) quadScore += quadCounts[idx4(main[i], main[j], main[k], main[l], base)];
      }
    }
  }
  return { pairScore, tripleScore, quadScore, total: w2 * pairScore + w3 * tripleScore + w4 * quadScore };
}

function hasNearDuplicate(main, quintSeen, maxOverlap, mainCount, base) {
  if (!quintSeen || maxOverlap >= mainCount - 1) return false;
  return combinations(main, 5).some(([a, b, c, d, e]) => quintSeen.has(idx5(a, b, c, d, e, base)));
}

function pickBestCombo(net, draws, asOfIndex, window, poolSize, clusterStats, weightsConfig, maxOverlap, poolConfig, gameCfg, poolnnOpts) {
  const { mainMax, mainCount, hasSpecial, specialMin, specialMax } = gameCfg;
  const base = mainMax + 1;
  const inputWindow = encodeWindow(draws, asOfIndex, window, mainMax, mainCount);
  const { out } = forward(net, inputWindow);
  const { hotWindow, cooldown, nnWeight, hotWeight } = poolConfig;
  const pool = buildPool(out, draws, asOfIndex, hotWindow, cooldown, poolSize, nnWeight, hotWeight, mainMax);

  const recentFreq = computeHotFrequency(draws, asOfIndex, poolnnOpts.recentFreqWindow, mainMax);
  const hotPool = new Set(
    [...pool]
      .sort((a, b) => recentFreq[b.number - 1] - recentFreq[a.number - 1] || a.number - b.number)
      .slice(0, Math.ceil(pool.length / 2))
      .map((p) => p.number),
  );
  const coldPool = new Set(pool.map((p) => p.number).filter((number) => !hotPool.has(number)));
  const allCombos = combinations(
    pool.map((p) => p.number).sort((a, b) => a - b),
    mainCount,
  ).filter((combo) => poolnnOpts.hotCounts.some((hc) => combo.filter((n) => hotPool.has(n)).length === hc));

  let best = null;
  let skippedSeen = 0;
  let skippedNearDup = 0;
  for (const combo of allCombos) {
    if (hasSpecial) {
      if (clusterStats.mainOnlyRaw.has(mainKey(combo))) {
        skippedSeen += 1;
        continue;
      }
      const hotNumbers = combo.filter((n) => hotPool.has(n)).sort((a, b) => a - b);
      const coldNumbers = combo.filter((n) => coldPool.has(n)).sort((a, b) => a - b);
      const { pairScore, tripleScore, quadScore, total: mainScore } = scoreMainCombo(combo, clusterStats, weightsConfig, base);
      for (let special = specialMin; special <= specialMax; special += 1) {
        if (clusterStats.seenResults.has(resultKey(combo, special))) {
          skippedNearDup += 1;
          continue;
        }
        const specialScore = combo.reduce((sum, num) => sum + clusterStats.mainSpecialPairs[num][special], 0);
        const total = mainScore + specialScore;
        if (!best || total > best.total) {
          best = { main: combo, special, hotNumbers, coldNumbers, hotCount: hotNumbers.length, pairScore, tripleScore, quadScore, specialScore, total };
        }
      }
    } else {
      if (clusterStats.seenResults.has(resultKey(combo))) {
        skippedSeen += 1;
        continue;
      }
      if (hasNearDuplicate(combo, clusterStats.quintSeen, maxOverlap, mainCount, base)) {
        skippedNearDup += 1;
        continue;
      }
      const hotNumbers = combo.filter((n) => hotPool.has(n)).sort((a, b) => a - b);
      const coldNumbers = combo.filter((n) => coldPool.has(n)).sort((a, b) => a - b);
      const scored = scoreMainCombo(combo, clusterStats, weightsConfig, base);
      if (!best || scored.total > best.total) {
        best = { main: combo, ...scored, hotCount: hotNumbers.length, hotNumbers, coldNumbers };
      }
    }
  }
  return { pool, best, skippedSeen, skippedNearDup, comboCount: allCombos.length };
}

function explainCombo(main, stats, base) {
  const { pairRaw, tripleRaw, quadRaw } = stats;
  const pairs = [];
  const triples = [];
  const quads = [];
  for (let i = 0; i < main.length; i += 1)
    for (let j = i + 1; j < main.length; j += 1) pairs.push({ group: [main[i], main[j]], raw: pairRaw[main[i]][main[j]] });
  for (let i = 0; i < main.length; i += 1)
    for (let j = i + 1; j < main.length; j += 1)
      for (let k = j + 1; k < main.length; k += 1)
        triples.push({ group: [main[i], main[j], main[k]], raw: tripleRaw[idx3(main[i], main[j], main[k], base)] });
  for (let i = 0; i < main.length; i += 1)
    for (let j = i + 1; j < main.length; j += 1)
      for (let k = j + 1; k < main.length; k += 1)
        for (let l = k + 1; l < main.length; l += 1)
          quads.push({ group: [main[i], main[j], main[k], main[l]], raw: quadRaw[idx4(main[i], main[j], main[k], main[l], base)] });
  pairs.sort((a, b) => b.raw - a.raw);
  triples.sort((a, b) => b.raw - a.raw);
  quads.sort((a, b) => b.raw - a.raw);
  return { pairs, triples, quads };
}

function trainPoolNet(draws, window, hidden, epochs, lr, block, endExclusive, label, gameCfg, randFn) {
  const examples = buildHorizonExamples(draws, window, block, endExclusive, gameCfg.mainMax, gameCfg.mainCount);
  const net = createNetwork(window * gameCfg.mainMax, hidden, gameCfg.mainMax, gameCfg.mainMax, 0.3, randFn);
  trainNetwork(net, examples, epochs, lr, `${label} (ky 1..${endExclusive})`, randFn);
  return net;
}

function frequencyFixedCombo(draws, trainEnd, gameCfg) {
  const counts = new Int32Array(gameCfg.mainMax + 1);
  for (let i = 0; i < trainEnd; i += 1) {
    for (const n of draws[i].main) counts[n] += 1;
  }
  const items = [];
  for (let n = gameCfg.mainMin; n <= gameCfg.mainMax; n += 1) items.push({ n, count: counts[n] });
  items.sort((a, b) => b.count - a.count || a.n - b.n);
  return items.slice(0, gameCfg.mainCount).map((x) => x.n);
}

/**
 * Shared CLI entry for `pick{535,645,655}-poolnn.js` using `lib/nn.js` and `lib/rng.js`.
 */
export function runPoolNnCli(gameCfg, poolnnOpts) {
  const window = readIntOption("window", 18, 1);
  const block = readIntOption("block", 15, 1);
  const hidden = readIntOption("hidden", 64, 1);
  const epochs = readIntOption("epochs", 1200, 1);
  const lr = readFloatOption("lr", 0.02);
  const holdout = readIntOption("holdout", 1, 0);
  const seed = readIntOption("seed", 1, 0);
  const poolSize = readIntOption("poolsize", poolnnOpts.defaultPoolSize, gameCfg.mainCount);
  const halfLife = readNonNegFloatOption("halflife", 50);
  const w2 = readNonNegFloatOption("w2", 1);
  const w3 = readNonNegFloatOption("w3", 8);
  const w4 = readNonNegFloatOption("w4", 40);
  const maxOverlap = readIntOption("maxoverlap", poolnnOpts.defaultMaxOverlap ?? 4, 0);
  const hotWindow = readIntOption("hotwindow", 30, 0);
  const cooldown = readIntOption("cooldown", 4, 0);
  const nnWeight = readNonNegFloatOption("nnweight", 1);
  const hotWeight = readNonNegFloatOption("hotweight", 1);
  const finalTest = readBooleanFlag("final-test");
  const dataArgument = readStringOption("data", gameCfg.defaultData);
  const dataFile = path.resolve(process.cwd(), dataArgument);

  const rawDraws = JSON.parse(fs.readFileSync(dataFile, "utf8"));
  if (!Array.isArray(rawDraws) || rawDraws.length === 0) throw new Error("File du lieu phai la mot mang khong rong.");
  const draws = rawDraws.map((raw, idx) => normalizeDraw(raw, idx, gameCfg));

  if (draws.length < window + block * (holdout + 1) + 10) {
    throw new Error("Khong du du lieu: can it nhat window + block*(holdout+1) + 10 ky.");
  }
  if (poolSize < gameCfg.mainCount) throw new Error(`--poolsize phai >= ${gameCfg.mainCount}.`);

  const titlePrefix = gameCfg.code === "535" ? "LOTTO 5/35" : gameCfg.code === "645" ? "MEGA 6/45" : "POWER 6/55";
  console.log(`PHAN TICH & CHON BO CO DINH DE CHOI LAP LAI - ${titlePrefix} (NN backprop + pool)`);
  console.log(`Nguon: ${dataArgument}`);
  console.log(`Du lieu: ${draws.length} ky, den ky ${draws.at(-1).term} ngay ${draws.at(-1).date}`);
  console.log(`Seed: ${seed}`);
  console.log(`Muc tieu: 1 bo CO DINH (${gameCfg.mainCount} chinh${gameCfg.hasSpecial ? " + 1 dac biet" : ""}) de choi lap lai trong ${block} ky lien tiep.`);
  console.log(`Kien truc: input ${window}x${gameCfg.mainMax} -> hidden ${hidden} (sigmoid) -> output ${gameCfg.mainMax} (LINEAR, hoi quy 0..${block})`);

  const weightsConfig = { w2, w3, w4 };
  const poolConfig = { hotWindow, cooldown, nnWeight, hotWeight };
  const randomBaselinePerDraw = (gameCfg.mainCount * gameCfg.mainCount) / gameCfg.mainMax;
  const randomBaselineTotal = randomBaselinePerDraw * block;

  if (holdout > 0) {
    const lockedIndex = gameCfg.lockedTestFrom ? draws.findIndex((d) => d.term === gameCfg.lockedTestFrom) : -1;
    const btEnd = finalTest || lockedIndex === -1 ? draws.length : lockedIndex;
    const trainEnd = btEnd - block;
    if (trainEnd < window + block + 10) {
      console.log(`\n--block=${block} qua lon truoc test khoa, bo qua backtest.`);
    } else {
      console.log(
        `\n=== BACKTEST NGOAI MAU (KET LUAN CHINH): giu lai ${block} ky ${lockedIndex !== -1 && !finalTest ? "truoc test khoa " : "cuoi "}(ky ${draws[trainEnd].term}..${draws[btEnd - 1].term}) ===`,
      );
      const btNet = trainPoolNet(draws, window, hidden, epochs, lr, block, trainEnd, "backtest", gameCfg, createRng(seed));
      const btStats = calculateClusterStatistics(draws, halfLife, trainEnd, gameCfg);
      const btRes = pickBestCombo(btNet, draws, trainEnd, window, poolSize, btStats, weightsConfig, maxOverlap, poolConfig, gameCfg, poolnnOpts);

      if (!btRes.best) {
        console.log("\n[backtest] KHONG tim duoc to hop hop le trong pool luc backtest.");
      } else {
        const combo = btRes.best.main;
        const freqCombo = frequencyFixedCombo(draws, trainEnd, gameCfg);
        let totalMatches = 0;
        let freqTotalMatches = 0;
        let totalSpecial = 0;
        console.log(
          `\n[backtest] Bo NN chon: ${formatMain(combo)}${gameCfg.hasSpecial ? ` | DB ${formatNumber(btRes.best.special)}` : ""}` +
            ` | Bo Tan suat: ${formatMain(freqCombo)}`,
        );
        for (let k = 0; k < block; k += 1) {
          const actual = draws[trainEnd + k];
          const m = combo.filter((n) => actual.main.includes(n)).length;
          const fm = freqCombo.filter((n) => actual.main.includes(n)).length;
          totalMatches += m;
          freqTotalMatches += fm;
          if (gameCfg.hasSpecial && actual.special === btRes.best.special) totalSpecial += 1;
        }
        const nnAvg = totalMatches / block;
        const freqAvg = freqTotalMatches / block;
        const z = hypergeometricZScore(nnAvg, block, gameCfg.mainMax, gameCfg.mainCount);
        console.log(
          `[backtest] Ket qua ${block} ky: Ngau nhien=${randomBaselineTotal.toFixed(2)} (${randomBaselinePerDraw.toFixed(3)}/ky)` +
            ` | Tan suat=${freqTotalMatches} (${freqAvg.toFixed(3)}/ky)` +
            ` | PoolNN=${totalMatches} (${nnAvg.toFixed(3)}/ky, z=${z.toFixed(2)})`,
        );
        if (gameCfg.hasSpecial) {
          console.log(`[backtest] So dac biet trung: ${totalSpecial}/${block} (ngau nhien: ${(block / gameCfg.specialMax).toFixed(2)})`);
        }
        if (Math.abs(z) < 2) {
          console.log("[backtest] => Ket qua ngoai mau khong khac ngau nhien dang ke (|z| < 2).");
        }
      }
    }
  } else {
    console.log("\n--holdout=0: bo qua backtest, chi tinh du doan thuc te cho tuong lai.");
  }

  console.log(`\n=== DU DOAN THUC TE cho ${block} ky tiep theo (dung toan bo ${draws.length} ky da co) ===`);
  const fullNet = trainPoolNet(draws, window, hidden, epochs, lr, block, draws.length, "thuc te", gameCfg, createRng(seed));
  const fullStats = calculateClusterStatistics(draws, halfLife, draws.length, gameCfg);
  const fullResult = pickBestCombo(fullNet, draws, draws.length, window, poolSize, fullStats, weightsConfig, maxOverlap, poolConfig, gameCfg, poolnnOpts);

  console.log(
    `\nPool du doan (${poolSize} so): ` +
      fullResult.pool
        .map((p) => `${formatNumber(p.number)}(blend ${p.blended.toFixed(2)}, nn=${p.nnScore.toFixed(1)}, nong=${p.hotFreq})`)
        .join(", "),
  );
  if (!fullResult.best) {
    console.log("\nKHONG tim duoc to hop hop le nao trong pool (thu tang --poolsize).");
    return;
  }

  const best = fullResult.best;
  console.log(
    `\n>>> BO SO DE CHOI LAP LAI TRONG ${block} KY TOI: ${formatMain(best.main)}${gameCfg.hasSpecial ? ` | DB ${formatNumber(best.special)}` : ""}` +
      ` | tong diem ${best.total.toFixed(2)} (cap ${best.pairScore.toFixed(2)}, bo-ba ${best.tripleScore.toFixed(2)}, bo-tu ${best.quadScore.toFixed(2)})`,
  );
  console.log(`Phan bo: ${best.hotNumbers.length} nong [${formatMain(best.hotNumbers)}] + ${best.coldNumbers.length} lanh [${formatMain(best.coldNumbers)}]`);

  const explanation = explainCombo(best.main, fullStats, gameCfg.mainMax + 1);
  console.log("\nCac bo BA da tung ve chung (tho):");
  explanation.triples.forEach(({ group, raw }) => console.log(`  ${formatMain(group)} : ${raw} lan`));
  console.log("\nCac bo TU da tung ve chung:");
  explanation.quads.forEach(({ group, raw }) => console.log(`  ${formatMain(group)} : ${raw} lan`));
}
