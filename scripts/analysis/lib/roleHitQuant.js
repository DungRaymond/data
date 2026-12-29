/**
 * Pure zero-I/O causal quantification of DOM ("Trội") vs COV ("Chìm") hits
 * across recent draws (pool/market) and persistent tickets.
 */

function comb(n, k) {
  if (k < 0 || k > n) return 0;
  if (k === 0 || k === n) return 1;
  let res = 1;
  for (let i = 1; i <= k; i += 1) {
    res = (res * (n - i + 1)) / i;
  }
  return res;
}

function normalizeSizes(blockSizes) {
  if (Array.isArray(blockSizes)) return blockSizes.filter((n) => Number.isInteger(n) && n > 0);
  if (Number.isInteger(blockSizes) && blockSizes > 0) return [blockSizes];
  return [];
}

function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

/**
 * Compute causal binary DOM (1) / COV (0) roles at `endExclusive`
 * matching `buildBlockWeightModel`'s `latestDomRaw >= latestDefRaw` classification.
 */
export function computeCausalHotRolesAt(
  draws,
  endExclusive,
  blockSizes,
  N,
  m,
  scheme = "partition",
) {
  const out = new Uint8Array(N + 1);
  const sizes = normalizeSizes(blockSizes);
  if (endExclusive <= 0 || scheme === "stage1" || sizes.length === 0) {
    for (let i = 1; i <= N; i += 1) out[i] = 1;
    return out;
  }

  const domRaw = new Float64Array(N + 1);
  const defRaw = new Float64Array(N + 1);

  for (const B of sizes) {
    const start = Math.max(0, endExclusive - B);
    const Lb = Math.max(1, endExclusive - start);
    const e1 = Lb * (m / N);
    const sqrtE1 = Math.sqrt(Math.max(1, e1));
    const cb = new Int32Array(N + 1);

    for (let t = start; t < endExclusive; t += 1) {
      const main = draws[t].main;
      for (let j = 0; j < main.length; j += 1) {
        cb[main[j]] += 1;
      }
    }

    for (let i = 1; i <= N; i += 1) {
      domRaw[i] += Math.max(0, cb[i] - e1) / sqrtE1;
      defRaw[i] += Math.max(0, e1 - cb[i]) / sqrtE1;
    }
  }

  for (let i = 1; i <= N; i += 1) {
    out[i] = domRaw[i] >= defRaw[i] ? 1 : 0;
  }
  return out;
}

/**
 * Strictly causal quantification of DOM vs COV hits over `draws[evalStart .. endExclusive - 1]`.
 */
export function computePoolRoleHitQuant(
  draws,
  endExclusive,
  blockSizes,
  evalWindow,
  N,
  m,
  options = {},
) {
  const sizes = normalizeSizes(blockSizes);
  const activeSizes = sizes.length > 0 ? sizes : [50];
  const H = Math.max(1, evalWindow ?? activeSizes[0]);
  const scheme = options.scheme ?? "partition";
  const coreKs =
    m % 2 === 1
      ? [Math.max(1, Math.floor(m / 2)), Math.min(m - 1, Math.ceil(m / 2))]
      : [Math.max(1, m / 2 - 1), m / 2, Math.min(m - 1, m / 2 + 1)];
  const coreSet = new Set(coreKs);
  const defaultTargetDom = Math.ceil(m / 2);
  const defaultSplit = `${defaultTargetDom}/${m - defaultTargetDom}`;

  if (endExclusive <= 1 || scheme === "stage1") {
    const flatBalance = new Float64Array(m + 1);
    flatBalance.fill(1);
    return {
      windowSize: 0,
      domHits: 0,
      covHits: 0,
      totalBalls: 0,
      domHitShare: 0.5,
      covHitShare: 0.5,
      domHitSharePct: 50,
      covHitSharePct: 50,
      expectedDomHits: 0,
      expectedCovHits: 0,
      domLift: 1,
      covLift: 1,
      currentPoolDom: N,
      currentPoolCov: 0,
      splitCounts: new Array(m + 1).fill(0),
      expectedSplitCounts: new Array(m + 1).fill(0),
      mixedDraws: 0,
      dominantSplit: defaultSplit,
      targetDom: defaultTargetDom,
      targetSplit: defaultSplit,
      splits: [],
      splitBalance: flatBalance,
    };
  }

  const evalStart = Math.max(1, endExclusive - H);
  const counters = activeSizes.map((B) => {
    const cb = new Int32Array(N + 1);
    const initStart = Math.max(0, evalStart - B);
    for (let u = initStart; u < evalStart; u += 1) {
      const main = draws[u].main;
      for (let j = 0; j < main.length; j += 1) {
        cb[main[j]] += 1;
      }
    }
    return { B, cb };
  });

  let evaluatedDraws = 0;
  let domHits = 0;
  let covHits = 0;
  let expectedDomHits = 0;
  let expectedCovHits = 0;
  const splitCounts = new Int32Array(m + 1);
  const expectedSplitCounts = new Float64Array(m + 1);
  const denom = comb(N, m);
  const isDomBuf = new Uint8Array(N + 1);
  const domRawBuf = new Float64Array(N + 1);
  const defRawBuf = new Float64Array(N + 1);

  function computeRolesFromCounters() {
    return (t) => {
      domRawBuf.fill(0);
      defRawBuf.fill(0);
      for (let s = 0; s < counters.length; s += 1) {
        const { B, cb } = counters[s];
        const Lb = Math.max(1, t - Math.max(0, t - B));
        const e1 = Lb * (m / N);
        const sqrtE1 = Math.sqrt(Math.max(1, e1));
        for (let i = 1; i <= N; i += 1) {
          domRawBuf[i] += Math.max(0, cb[i] - e1) / sqrtE1;
          defRawBuf[i] += Math.max(0, e1 - cb[i]) / sqrtE1;
        }
      }
      let kDomPool = 0;
      for (let i = 1; i <= N; i += 1) {
        const hot = domRawBuf[i] >= defRawBuf[i] ? 1 : 0;
        isDomBuf[i] = hot;
        if (hot) kDomPool += 1;
      }
      return kDomPool;
    };
  }

  const evalRolesAt = computeRolesFromCounters();

  for (let t = evalStart; t < endExclusive; t += 1) {
    const kDomPool = evalRolesAt(t);
    const main = draws[t].main;
    let kHot = 0;
    for (let j = 0; j < main.length; j += 1) {
      if (isDomBuf[main[j]]) kHot += 1;
    }

    evaluatedDraws += 1;
    domHits += kHot;
    covHits += m - kHot;
    expectedDomHits += m * (kDomPool / N);
    expectedCovHits += m * ((N - kDomPool) / N);
    splitCounts[kHot] += 1;
    if (denom > 0) {
      for (let k = 0; k <= m; k += 1) {
        expectedSplitCounts[k] += (comb(kDomPool, k) * comb(N - kDomPool, m - k)) / denom;
      }
    }

    for (let s = 0; s < counters.length; s += 1) {
      const { B, cb } = counters[s];
      for (let j = 0; j < main.length; j += 1) {
        cb[main[j]] += 1;
      }
      if (t - B >= 0) {
        const oldMain = draws[t - B].main;
        for (let j = 0; j < oldMain.length; j += 1) {
          cb[oldMain[j]] -= 1;
        }
      }
    }
  }

  const currentPoolDom = evalRolesAt(endExclusive);
  const totalBalls = evaluatedDraws * m;
  const domHitShare = totalBalls > 0 ? domHits / totalBalls : 0.5;
  const covHitShare = totalBalls > 0 ? covHits / totalBalls : 0.5;
  const domLift = expectedDomHits > 0 ? (domHits + 5) / (expectedDomHits + 5) : 1;
  const covLift = expectedCovHits > 0 ? (covHits + 5) / (expectedCovHits + 5) : 1;

  const mixedDraws = evaluatedDraws - splitCounts[0] - splitCounts[m];
  const zDeficit = new Float64Array(m + 1);
  const splitBalance = new Float64Array(m + 1);
  let targetDom = coreKs[0];
  let bestZ = -Infinity;
  let maxRaw = 0;

  for (let k = 1; k < m; k += 1) {
    zDeficit[k] =
      (expectedSplitCounts[k] - splitCounts[k]) / Math.sqrt(Math.max(1, expectedSplitCounts[k]));
  }

  for (const k of coreKs) {
    if (
      zDeficit[k] > bestZ + 1e-12 ||
      (Math.abs(zDeficit[k] - bestZ) <= 1e-12 &&
        (expectedSplitCounts[k] > expectedSplitCounts[targetDom] + 1e-12 ||
          (Math.abs(expectedSplitCounts[k] - expectedSplitCounts[targetDom]) <= 1e-12 &&
            Math.abs(k - m / 2) < Math.abs(targetDom - m / 2))))
    ) {
      bestZ = zDeficit[k];
      targetDom = k;
    }
    const raw = Math.exp(0.65 * clamp(zDeficit[k], -2.5, 2.5));
    splitBalance[k] = raw;
    if (raw > maxRaw) maxRaw = raw;
  }

  for (let k = 1; k < m; k += 1) {
    if (coreSet.has(k)) {
      splitBalance[k] = maxRaw > 0 ? splitBalance[k] / maxRaw : 1;
    } else {
      splitBalance[k] = 0.15;
    }
  }

  const splits = [];
  for (let k = 1; k < m; k += 1) {
    splits.push({
      dom: k,
      cov: m - k,
      label: `${k}/${m - k}`,
      isCore: coreSet.has(k),
      count: splitCounts[k],
      expected: Number(expectedSplitCounts[k].toFixed(2)),
      diff: Number((splitCounts[k] - expectedSplitCounts[k]).toFixed(2)),
      zDeficit: Number(zDeficit[k].toFixed(2)),
      pct: mixedDraws > 0 ? Number(((100 * splitCounts[k]) / mixedDraws).toFixed(1)) : 0,
      balanceWeight: Number(splitBalance[k].toFixed(4)),
    });
  }

  const sortedSplits = [...splits].sort(
    (a, b) =>
      b.count - a.count ||
      b.balanceWeight - a.balanceWeight ||
      Math.abs(a.dom - m / 2) - Math.abs(b.dom - m / 2),
  );
  const dominantSplit = sortedSplits[0]?.label ?? defaultSplit;

  return {
    windowSize: evaluatedDraws,
    domHits,
    covHits,
    totalBalls,
    domHitShare,
    covHitShare,
    domHitSharePct: Number((domHitShare * 100).toFixed(1)),
    covHitSharePct: Number((covHitShare * 100).toFixed(1)),
    expectedDomHits: Number(expectedDomHits.toFixed(2)),
    expectedCovHits: Number(expectedCovHits.toFixed(2)),
    domLift: Number(domLift.toFixed(4)),
    covLift: Number(covLift.toFixed(4)),
    currentPoolDom,
    currentPoolCov: N - currentPoolDom,
    splitCounts: Array.from(splitCounts),
    expectedSplitCounts: Array.from(expectedSplitCounts, (v) => Number(v.toFixed(2))),
    mixedDraws,
    dominantSplit,
    targetDom,
    targetSplit: `${targetDom}/${m - targetDom}`,
    splits,
    splitBalance,
  };
}

export function createTicketRoleHitTracker() {
  return {
    trackedDraws: 0,
    domHits: 0,
    covHits: 0,
    domExposed: 0,
    covExposed: 0,
  };
}

export function recordTicketDrawRoleHits(tracker, ticketNumbers, actualMain, isHotRoleBeforeDraw) {
  const actualSet = new Set(actualMain);
  let domHitCount = 0;
  let covHitCount = 0;
  const hitRoles = [];

  tracker.trackedDraws += 1;
  for (let i = 0; i < ticketNumbers.length; i += 1) {
    const num = ticketNumbers[i];
    const isDom = Boolean(isHotRoleBeforeDraw[num]);
    if (isDom) tracker.domExposed += 1;
    else tracker.covExposed += 1;

    if (actualSet.has(num)) {
      if (isDom) {
        domHitCount += 1;
        tracker.domHits += 1;
        hitRoles.push({ num, role: "DOM" });
      } else {
        covHitCount += 1;
        tracker.covHits += 1;
        hitRoles.push({ num, role: "COV" });
      }
    }
  }

  return { domHitCount, covHitCount, hitRoles };
}

export function summarizeTicketRoleHits(tracker, N, m) {
  const safe = tracker || createTicketRoleHitTracker();
  const baselineRate = N > 0 ? m / N : 0;
  const domHits = safe.domHits ?? 0;
  const covHits = safe.covHits ?? 0;
  const totalHits = domHits + covHits;
  const domExposed = safe.domExposed ?? 0;
  const covExposed = safe.covExposed ?? 0;

  return {
    trackedDraws: safe.trackedDraws ?? 0,
    baselineRatePct: Number((baselineRate * 100).toFixed(2)),
    totalHits,
    domHits,
    covHits,
    domHitSharePct: totalHits > 0 ? Number(((100 * domHits) / totalHits).toFixed(1)) : 0,
    covHitSharePct: totalHits > 0 ? Number(((100 * covHits) / totalHits).toFixed(1)) : 0,
    domExposed,
    covExposed,
    domRatePct: domExposed > 0 ? Number(((100 * domHits) / domExposed).toFixed(2)) : 0,
    covRatePct: covExposed > 0 ? Number(((100 * covHits) / covExposed).toFixed(2)) : 0,
    domLift:
      domExposed > 0 && baselineRate > 0
        ? Number((domHits / (domExposed * baselineRate)).toFixed(2))
        : 1,
    covLift:
      covExposed > 0 && baselineRate > 0
        ? Number((covHits / (covExposed * baselineRate)).toFixed(2))
        : 1,
  };
}

/**
 * Reconstruct `ticket.roleHitStats` and `ev.hitRoles` for an existing persistent ticket
 * without resetting its state or history.
 */
export function backfillTicketRoleHits(ticket, draws, gameCfg) {
  if (ticket.roleHitStats && typeof ticket.roleHitStats.domExposed === "number") {
    const events = Array.isArray(ticket.events) ? ticket.events : [];
    const missingEvents = events.filter((ev) => !Array.isArray(ev.hitRoles));
    if (missingEvents.length > 0) {
      const termIndex = new Map(draws.map((d, idx) => [d.term, idx]));
      for (const ev of missingEvents) {
        const idx = termIndex.get(ev.term);
        if (idx === undefined) continue;
        const rolesAtT = computeCausalHotRolesAt(
          draws,
          idx,
          ticket.blockSizes,
          gameCfg.mainMax,
          gameCfg.mainCount,
          ticket.scheme,
        );
        ev.hitRoles = (ev.hits || []).map((num) => ({
          num,
          role: rolesAtT[num] ? "DOM" : "COV",
        }));
      }
    }
    return ticket.roleHitStats;
  }

  const createdIdx = draws.findIndex((d) => d.term === ticket.createdAtTerm);
  const lastIdx = draws.findIndex((d) => d.term === ticket.lastEvaluatedTerm);
  if (createdIdx === -1 || lastIdx === -1 || lastIdx < createdIdx) {
    ticket.roleHitStats = createTicketRoleHitTracker();
    return ticket.roleHitStats;
  }

  const eventByTerm = new Map((ticket.events || []).map((ev) => [ev.term, ev]));
  const ticketBeforeDraw = new Map();
  const curSet = new Set(ticket.numbers);

  for (let t = lastIdx; t >= createdIdx + 1; t -= 1) {
    const ev = eventByTerm.get(draws[t].term);
    if (ev && Array.isArray(ev.decisions)) {
      for (let i = ev.decisions.length - 1; i >= 0; i -= 1) {
        const d = ev.decisions[i];
        if (d.action === "REPLACE") {
          curSet.delete(d.replacement);
          curSet.add(d.num);
        }
      }
    }
    ticketBeforeDraw.set(t, [...curSet].sort((a, b) => a - b));
  }

  const tracker = createTicketRoleHitTracker();
  for (let t = createdIdx + 1; t <= lastIdx; t += 1) {
    const rolesAtT = computeCausalHotRolesAt(
      draws,
      t,
      ticket.blockSizes,
      gameCfg.mainMax,
      gameCfg.mainCount,
      ticket.scheme,
    );
    const { hitRoles } = recordTicketDrawRoleHits(
      tracker,
      ticketBeforeDraw.get(t),
      draws[t].main,
      rolesAtT,
    );
    const ev = eventByTerm.get(draws[t].term);
    if (ev) {
      ev.hitRoles = hitRoles;
    }
  }

  ticket.roleHitStats = tracker;
  return tracker;
}
