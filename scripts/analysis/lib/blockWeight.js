/**
 * Stage 1 (full history) + Stage 2 (100 & 200 draw blocks) weighting engine
 * balancing dominant frequency ("DOM") and coverage deficit ("COV") within blocks.
 */

export const RECOMMENDED_BLOCK_CONFIG = {
  535: { scheme: "recent", blockSizes: [200] },
  645: { scheme: "partition", blockSizes: [200] },
  655: { scheme: "partition", blockSizes: [200] },
};

/**
 * Encode a sorted combination of integers into a safe integer key (`base = domainMax + 1`).
 */
export function encodeComboIntKey(combo, base) {
  let key = 0;
  for (let i = 0; i < combo.length; i += 1) {
    key = key * base + combo[i];
  }
  return key;
}

function isSortedAsc(arr) {
  for (let i = 1; i < arr.length; i += 1) {
    if (arr[i] < arr[i - 1]) return false;
  }
  return true;
}

function createZeroMatrix(N) {
  return Array.from({ length: N + 1 }, () => new Float64Array(N + 1));
}

/**
 * Create an incremental Stage 1 accumulator (`c1`, `pair1`, `seenIntKeys`) for fast walk-forward.
 */
export function createStage1Accumulator(N) {
  return {
    c1: new Float64Array(N + 1),
    pair1: createZeroMatrix(N),
    seenIntKeys: new Set(),
  };
}

/**
 * Incrementally add one draw's numbers into a Stage 1 accumulator.
 */
export function addDrawToStage1(acc, nums, base) {
  for (let i = 0; i < nums.length; i += 1) {
    const u = nums[i];
    acc.c1[u] += 1;
    for (let j = i + 1; j < nums.length; j += 1) {
      const v = nums[j];
      if (u < v) acc.pair1[u][v] += 1;
      else acc.pair1[v][u] += 1;
    }
  }
  if (nums.length > 1) {
    const sorted = isSortedAsc(nums) ? nums : [...nums].sort((a, b) => a - b);
    acc.seenIntKeys.add(encodeComboIntKey(sorted, base));
  }
}

/**
 * Min-max normalize 1-based array `values[1..N]` into `[0, 1]` (`0.5` if flat).
 */
export function minMaxNorm1Based(values, N) {
  let min = Infinity;
  let max = -Infinity;
  for (let i = 1; i <= N; i += 1) {
    const v = values[i];
    if (v < min) min = v;
    if (v > max) max = v;
  }
  const out = new Float64Array(N + 1);
  const range = max - min;
  if (!(range > 0)) {
    for (let i = 1; i <= N; i += 1) out[i] = 0.5;
    return out;
  }
  for (let i = 1; i <= N; i += 1) {
    out[i] = (values[i] - min) / range;
  }
  return out;
}

/**
 * Min-max normalize upper-triangular pair matrix `matrix[1..N][1..N]` into symmetric `[0, 1]`.
 */
export function minMaxNormPairs(matrix, N) {
  let min = Infinity;
  let max = -Infinity;
  for (let i = 1; i <= N; i += 1) {
    for (let j = i + 1; j <= N; j += 1) {
      const v = matrix[i][j];
      if (v < min) min = v;
      if (v > max) max = v;
    }
  }
  const out = createZeroMatrix(N);
  const range = max - min;
  if (!(range > 0)) {
    for (let i = 1; i <= N; i += 1) {
      for (let j = i + 1; j <= N; j += 1) {
        out[i][j] = 0.5;
        out[j][i] = 0.5;
      }
    }
    return out;
  }
  for (let i = 1; i <= N; i += 1) {
    for (let j = i + 1; j <= N; j += 1) {
      const norm = (matrix[i][j] - min) / range;
      out[i][j] = norm;
      out[j][i] = norm;
    }
  }
  return out;
}

/**
 * Build contiguous blocks of size `blockSize` ending at `endExclusive`.
 * `blockIdx = 0` is always the most recent block.
 */
export function buildBlocks(endExclusive, blockSize, scheme = "partition") {
  if (endExclusive <= 0) return [];
  if (scheme === "recent") {
    return [{ start: Math.max(0, endExclusive - blockSize), end: endExclusive, blockIdx: 0 }];
  }

  const minPartial = Math.min(20, Math.floor(blockSize / 2));
  const blocks = [];
  let cursor = endExclusive;
  let idx = 0;

  while (cursor > 0) {
    const start = Math.max(0, cursor - blockSize);
    const len = cursor - start;
    if (blocks.length > 0 && len < minPartial) break;
    blocks.push({ start, end: cursor, blockIdx: idx });
    cursor = start;
    idx += 1;
  }
  return blocks;
}

function computeSingleDomainStage1And2(
  draws,
  endExclusive,
  N,
  m,
  getNumbers,
  blockSizes,
  scheme,
  precomputedStage1 = null,
) {
  const base = N + 1;
  let stage1Acc = precomputedStage1;
  if (!stage1Acc) {
    stage1Acc = createStage1Accumulator(N);
    for (let t = 0; t < endExclusive; t += 1) {
      addDrawToStage1(stage1Acc, getNumbers(draws[t]), base);
    }
  }

  const stage1Num = minMaxNorm1Based(stage1Acc.c1, N);
  const stage1Pair = m > 1 ? minMaxNormPairs(stage1Acc.pair1, N) : null;

  if (scheme === "stage1" || !blockSizes || blockSizes.length === 0) {
    return {
      seenIntKeys: stage1Acc.seenIntKeys,
      stage1Num,
      stage1Pair,
      stage2Dom: null,
      stage2Def: null,
      latestDomRaw: null,
      latestDefRaw: null,
      stage2PairDom: null,
      stage2PairDef: null,
    };
  }

  const accDom = new Float64Array(N + 1);
  const accDef = new Float64Array(N + 1);
  const accLatestDomRaw = new Float64Array(N + 1);
  const accLatestDefRaw = new Float64Array(N + 1);
  const accPairDom = m > 1 ? createZeroMatrix(N) : null;
  const accPairDef = m > 1 ? createZeroMatrix(N) : null;

  for (const B of blockSizes) {
    const blocks = buildBlocks(endExclusive, B, scheme);
    const numBlocks = blocks.length;

    const domAccum = new Float64Array(N + 1);
    const coverCount = new Float64Array(N + 1);
    const domLatest = new Float64Array(N + 1);
    const defLatest = new Float64Array(N + 1);

    const pairDomAccum = m > 1 ? createZeroMatrix(N) : null;
    const pairCoverCount = m > 1 ? createZeroMatrix(N) : null;
    const pairDefLatest = m > 1 ? createZeroMatrix(N) : null;
    let totalBlockWeight = 0;

    for (let b = 0; b < numBlocks; b += 1) {
      const { start, end } = blocks[b];
      const Lb = Math.max(1, end - start);
      const wb = Math.pow(0.65, b);
      totalBlockWeight += wb;

      const cb = new Float64Array(N + 1);
      const pairb = m > 1 ? createZeroMatrix(N) : null;

      for (let t = start; t < end; t += 1) {
        const nums = getNumbers(draws[t]);
        for (let i = 0; i < nums.length; i += 1) {
          const u = nums[i];
          cb[u] += 1;
          if (pairb) {
            for (let j = i + 1; j < nums.length; j += 1) {
              const v = nums[j];
              if (u < v) pairb[u][v] += 1;
              else pairb[v][u] += 1;
            }
          }
        }
      }

      const e1 = Lb * (m / N);
      const sqrtE1 = Math.sqrt(Math.max(1, e1));
      const coverThresh = Math.floor(e1);

      for (let i = 1; i <= N; i += 1) {
        const domVal = Math.max(0, cb[i] - e1) / sqrtE1;
        domAccum[i] += wb * domVal;
        if (cb[i] >= coverThresh) coverCount[i] += 1;
        if (b === 0) {
          domLatest[i] = domVal;
          defLatest[i] = Math.max(0, e1 - cb[i]) / sqrtE1;
        }
      }

      if (pairb) {
        const e2 = Lb * ((m * (m - 1)) / (N * (N - 1)));
        const sqrtE2 = Math.sqrt(Math.max(1, e2));
        const denomE2 = Math.max(1e-6, e2);

        for (let i = 1; i <= N; i += 1) {
          for (let j = i + 1; j <= N; j += 1) {
            const pDom = Math.max(0, pairb[i][j] - e2) / sqrtE2;
            pairDomAccum[i][j] += wb * pDom;
            if (pairb[i][j] >= 1) pairCoverCount[i][j] += 1;
            if (b === 0) {
              pairDefLatest[i][j] = Math.max(0, 1 - pairb[i][j] / denomE2);
            }
          }
        }
      }
    }

    const rawDomB = new Float64Array(N + 1);
    const rawDefB = new Float64Array(N + 1);
    for (let i = 1; i <= N; i += 1) {
      accLatestDomRaw[i] += domLatest[i];
      accLatestDefRaw[i] += defLatest[i];
      const wDom = domAccum[i] / Math.max(1e-12, totalBlockWeight);
      if (scheme === "recent" || numBlocks === 1) {
        rawDomB[i] = wDom;
        rawDefB[i] = defLatest[i];
      } else {
        const covRate = coverCount[i] / numBlocks;
        rawDomB[i] = 0.75 * wDom + 0.25 * covRate;
        rawDefB[i] = defLatest[i] * (0.5 + 0.5 * covRate);
      }
    }

    const normDomB = minMaxNorm1Based(rawDomB, N);
    const normDefB = minMaxNorm1Based(rawDefB, N);
    for (let i = 1; i <= N; i += 1) {
      accDom[i] += normDomB[i];
      accDef[i] += normDefB[i];
    }

    if (m > 1) {
      const rawPairDomB = createZeroMatrix(N);
      const rawPairDefB = createZeroMatrix(N);
      for (let i = 1; i <= N; i += 1) {
        for (let j = i + 1; j <= N; j += 1) {
          const wPDom = pairDomAccum[i][j] / Math.max(1e-12, totalBlockWeight);
          if (scheme === "recent" || numBlocks === 1) {
            rawPairDomB[i][j] = wPDom;
            rawPairDefB[i][j] = pairDefLatest[i][j];
          } else {
            const pCovRate = pairCoverCount[i][j] / numBlocks;
            rawPairDomB[i][j] = 0.75 * wPDom + 0.25 * pCovRate;
            rawPairDefB[i][j] = pairDefLatest[i][j] * (0.5 + 0.5 * pCovRate);
          }
        }
      }
      const normPDomB = minMaxNormPairs(rawPairDomB, N);
      const normPDefB = minMaxNormPairs(rawPairDefB, N);
      for (let i = 1; i <= N; i += 1) {
        for (let j = i + 1; j <= N; j += 1) {
          accPairDom[i][j] += normPDomB[i][j];
          accPairDef[i][j] += normPDefB[i][j];
        }
      }
    }
  }

  const nSizes = blockSizes.length;
  for (let i = 1; i <= N; i += 1) {
    accDom[i] /= nSizes;
    accDef[i] /= nSizes;
    accLatestDomRaw[i] /= nSizes;
    accLatestDefRaw[i] /= nSizes;
  }
  if (m > 1) {
    for (let i = 1; i <= N; i += 1) {
      for (let j = i + 1; j <= N; j += 1) {
        accPairDom[i][j] /= nSizes;
        accPairDom[j][i] = accPairDom[i][j];
        accPairDef[i][j] /= nSizes;
        accPairDef[j][i] = accPairDef[i][j];
      }
    }
  }

  return {
    seenIntKeys: stage1Acc.seenIntKeys,
    stage1Num,
    stage1Pair,
    stage2Dom: accDom,
    stage2Def: accDef,
    latestDomRaw: accLatestDomRaw,
    latestDefRaw: accLatestDefRaw,
    stage2PairDom: accPairDom,
    stage2PairDef: accPairDef,
  };
}

/**
 * Build a strictly causal Stage 1 + Stage 2 (100/200 blocks) weighting model using `draws[0 .. endExclusive - 1]`.
 */
export function buildBlockWeightModel(draws, gameCfg, options = {}) {
  const endExclusive = options.endExclusive ?? draws.length;
  if (endExclusive <= 0) {
    throw new Error("buildBlockWeightModel: can it nhat 1 ky du lieu.");
  }

  const defaultCfg = RECOMMENDED_BLOCK_CONFIG[gameCfg.code] ?? {
    scheme: "partition",
    blockSizes: [100, 200],
  };
  const scheme = options.scheme ?? defaultCfg.scheme;
  const blockSizes = scheme === "stage1" ? [] : (options.blockSizes ?? defaultCfg.blockSizes);

  const N = gameCfg.mainMax;
  const m = gameCfg.mainCount;
  const base = N + 1;
  const isStage1Only = blockSizes.length === 0 || scheme === "stage1";

  const mainStats = computeSingleDomainStage1And2(
    draws,
    endExclusive,
    N,
    m,
    (d) => d.main,
    blockSizes,
    scheme,
    options.precomputedStage1 ?? null,
  );

  const isHotRole = new Uint8Array(N + 1);
  const hotRoleScore = new Float64Array(N + 1);
  const covRoleScore = new Float64Array(N + 1);
  const roleScore = new Float64Array(N + 1);
  const pairWeight = createZeroMatrix(N);

  for (let i = 1; i <= N; i += 1) {
    if (isStage1Only) {
      isHotRole[i] = 1;
      hotRoleScore[i] = mainStats.stage1Num[i];
      covRoleScore[i] = mainStats.stage1Num[i];
      roleScore[i] = mainStats.stage1Num[i];
    } else {
      hotRoleScore[i] = 0.35 * mainStats.stage1Num[i] + 0.65 * mainStats.stage2Dom[i];
      covRoleScore[i] = 0.35 * mainStats.stage1Num[i] + 0.65 * mainStats.stage2Def[i];
      // Role strictly reflects whether number `i` is >= expected count (DOM) or in deficit (COV) in the current block.
      isHotRole[i] = mainStats.latestDomRaw[i] >= mainStats.latestDefRaw[i] ? 1 : 0;
      roleScore[i] = isHotRole[i] ? hotRoleScore[i] : covRoleScore[i];
    }
  }

  for (let i = 1; i <= N; i += 1) {
    for (let j = i + 1; j <= N; j += 1) {
      const pw = isStage1Only
        ? mainStats.stage1Pair[i][j]
        : 0.35 * mainStats.stage1Pair[i][j] +
          0.35 * mainStats.stage2PairDom[i][j] +
          0.3 * mainStats.stage2PairDef[i][j];
      pairWeight[i][j] = pw;
      pairWeight[j][i] = pw;
    }
  }

  const theoreticalMean = (m * (N + 1)) / 2;
  const theoreticalStd = Math.sqrt((m * (N - m) * (N + 1)) / 12);
  const numPairsInCombo = (m * (m - 1)) / 2;
  const minDiff = m % 2 === 1 ? 0.5 : 0;

  function scoreCombo(combo) {
    let sumRole = 0;
    let sumVal = 0;
    let kHot = 0;
    for (let i = 0; i < m; i += 1) {
      const u = combo[i];
      sumRole += roleScore[u];
      sumVal += u;
      if (isHotRole[u]) kHot += 1;
    }
    const meanRole = sumRole / m;

    let sumPair = 0;
    for (let i = 0; i < m; i += 1) {
      for (let j = i + 1; j < m; j += 1) {
        sumPair += pairWeight[combo[i]][combo[j]];
      }
    }
    const meanPair = sumPair / numPairsInCombo;

    let balanceScore = 1;
    if (!isStage1Only) {
      const dev = Math.max(0, Math.abs(kHot - m / 2) - minDiff);
      balanceScore = Math.max(0, 1 - dev / (m / 2));
    }

    const zSum = theoreticalStd > 0 ? (sumVal - theoreticalMean) / theoreticalStd : 0;
    const sumFactor = Math.exp(-0.15 * zSum * zSum);
    return (0.5 * meanRole + 0.35 * meanPair + 0.15 * balanceScore) * (0.9 + 0.1 * sumFactor);
  }

  function selectOptimalCombos(topK = 5) {
    const startPool = m === 5 ? 14 : 16;
    const domSorted = [];
    const covSorted = [];
    for (let i = 1; i <= N; i += 1) {
      if (isHotRole[i]) domSorted.push({ number: i, score: hotRoleScore[i] });
      else covSorted.push({ number: i, score: covRoleScore[i] });
    }
    domSorted.sort((a, b) => b.score - a.score || a.number - b.number);
    covSorted.sort((a, b) => b.score - a.score || a.number - b.number);

    const allSorted = Array.from({ length: N }, (_, idx) => ({
      number: idx + 1,
      score: roleScore[idx + 1],
    })).sort((a, b) => b.score - a.score || a.number - b.number);

    for (let poolSize = startPool; poolSize <= N; poolSize += 2) {
      let poolNums;
      if (isStage1Only || domSorted.length === 0 || covSorted.length === 0) {
        poolNums = allSorted.slice(0, poolSize).map((x) => x.number);
      } else {
        const half = Math.floor(poolSize / 2);
        const pickedSet = new Set();
        for (let i = 0; i < Math.min(half, domSorted.length); i += 1) {
          pickedSet.add(domSorted[i].number);
        }
        for (let i = 0; i < Math.min(half, covSorted.length); i += 1) {
          pickedSet.add(covSorted[i].number);
        }
        for (const item of allSorted) {
          if (pickedSet.size >= poolSize) break;
          pickedSet.add(item.number);
        }
        poolNums = [...pickedSet];
      }

      poolNums.sort((a, b) => a - b);
      const hasBothRoles =
        !isStage1Only &&
        poolNums.some((n) => isHotRole[n]) &&
        poolNums.some((n) => !isHotRole[n]);

      const candidates = [];
      const cur = [];
      function search(startIdx) {
        if (cur.length === m) {
          if (hasBothRoles) {
            let kHot = 0;
            for (let i = 0; i < m; i += 1) {
              if (isHotRole[cur[i]]) kHot += 1;
            }
            if (kHot < 1 || kHot > m - 1) return;
          }
          if (mainStats.seenIntKeys.has(encodeComboIntKey(cur, base))) return;

          const score = scoreCombo(cur);
          if (candidates.length < topK || score > candidates[candidates.length - 1].score) {
            const nums = cur.slice();
            candidates.push({
              numbers: nums,
              score,
              hotNumbers: nums.filter((n) => isHotRole[n]),
              covNumbers: nums.filter((n) => !isHotRole[n]),
            });
            candidates.sort(
              (a, b) => b.score - a.score || a.numbers.join("-").localeCompare(b.numbers.join("-")),
            );
            if (candidates.length > topK) candidates.length = topK;
          }
          return;
        }
        const limit = poolNums.length - (m - cur.length);
        for (let i = startIdx; i <= limit; i += 1) {
          cur.push(poolNums[i]);
          search(i + 1);
          cur.pop();
        }
      }

      search(0);
      if (candidates.length > 0) return candidates;
    }

    throw new Error("Khong tim thay to hop chua xuat hien.");
  }

  const numberScores = Array.from({ length: N }, (_, idx) => {
    const n = idx + 1;
    return {
      number: n,
      score: roleScore[n],
      role: isHotRole[n] ? "DOM" : "COV",
      stage1: mainStats.stage1Num[n],
      dom: mainStats.stage2Dom ? mainStats.stage2Dom[n] : 0,
      def: mainStats.stage2Def ? mainStats.stage2Def[n] : 0,
    };
  }).sort((a, b) => b.score - a.score || a.number - b.number);

  let specialScores = null;
  if (gameCfg.hasSpecial && options.skipSpecial !== true) {
    const spN = gameCfg.specialMax;
    const spStats = computeSingleDomainStage1And2(
      draws,
      endExclusive,
      spN,
      1,
      (d) => [d.special],
      blockSizes,
      scheme,
    );
    specialScores = Array.from({ length: spN }, (_, idx) => {
      const n = idx + 1;
      if (isStage1Only) {
        return { number: n, score: spStats.stage1Num[n], role: "DOM" };
      }
      const isHot = spStats.latestDomRaw[n] >= spStats.latestDefRaw[n];
      const sc =
        0.35 * spStats.stage1Num[n] +
        0.65 * (isHot ? spStats.stage2Dom[n] : spStats.stage2Def[n]);
      return { number: n, score: sc, role: isHot ? "DOM" : "COV" };
    }).sort((a, b) => b.score - a.score || a.number - b.number);
  }

  return {
    scheme,
    blockSizes,
    endExclusive,
    seenIntKeys: mainStats.seenIntKeys,
    isHotRole,
    roleScore,
    numberScores,
    specialScores,
    scoreCombo,
    selectOptimalCombos,
  };
}
