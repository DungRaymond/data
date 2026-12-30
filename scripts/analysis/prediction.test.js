import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { GAMES, parseDrawHtml, parseResultsTableHtml } from "../../getResultData/vietlott.js";
import { getGameConfig } from "./lib/gameConfig.js";
import { createRng } from "./lib/rng.js";
import { parseDrawDate } from "./lib/csvExport.js";
import {
  buildBlockWeightModel,
  createStage1Accumulator,
  addDrawToStage1,
  computeActivePeriodHighlights,
} from "./lib/blockWeight.js";
import { predictLegacySpecial535 } from "./lib/special535.js";
import {
  computeCausalHotRolesAt,
  computePoolRoleHitQuant,
  backfillTicketRoleHits,
  summarizeTicketRoleHits,
} from "./lib/roleHitQuant.js";
import {
  reevaluateHitNumbers,
  initOrUpdateGameTicket,
  parseBlocksOption,
  buildPredictionsPayload,
  writePredictionsJson,
} from "./persistentTicket.js";
import predictionsApiHandler from "../../pages/api/predictions.js";

function makeSyntheticDraws(gameCode, count, seed = 42) {
  const cfg = getGameConfig(gameCode);
  const rng = createRng(seed);
  const draws = [];
  for (let i = 0; i < count; i += 1) {
    const dt = new Date(Date.UTC(2026, 0, 1 + i));
    const date = `${String(dt.getUTCDate()).padStart(2, "0")}/${String(dt.getUTCMonth() + 1).padStart(2, "0")}/${dt.getUTCFullYear()}`;
    const pool = Array.from({ length: cfg.mainMax }, (_, k) => k + 1);
    for (let j = 0; j < cfg.mainCount; j += 1) {
      const idx = j + Math.floor(rng() * (pool.length - j));
      [pool[j], pool[idx]] = [pool[idx], pool[j]];
    }
    draws.push({
      term: String(i + 1).padStart(5, "0"),
      date,
      ...parseDrawDate(date),
      main: pool.slice(0, cfg.mainCount).sort((a, b) => a - b),
      ...(cfg.hasSpecial ? { special: 1 + Math.floor(rng() * cfg.specialMax) } : {}),
    });
  }
  return draws;
}

test("vietlott.parseDrawHtml: parses valid draws, sorts jackpot, and rejects invalid balls", () => {
  const lottoHtml = `
    <div>Kỳ quay thưởng <b>#01081</b> ngày <b>21/12/2026</b></div>
    <span class="bong_tron">22</span>
    <span class="bong_tron">03</span>
    <span class="bong_tron">15</span>
    <span class="bong_tron">10</span>
    <span class="bong_tron">34</span>
    <span class="bong_tron">07</span>
  `;
  const parsedLotto = parseDrawHtml(lottoHtml, GAMES.lotto);
  assert.equal(parsedLotto.term, "01081");
  assert.equal(parsedLotto.date, "21/12/2026");
  assert.deepEqual(parsedLotto.jackpot, ["03", "10", "15", "22", "34"]);
  assert.equal(parsedLotto.special, "07");
  assert.deepEqual(parsedLotto.ketqua, ["03", "10", "15", "22", "34", "07"]);

  const badRangeHtml = `
    <div>Kỳ quay thưởng <b>#01081</b> ngày <b>21/12/2026</b></div>
    <span class="bong_tron">01</span>
    <span class="bong_tron">02</span>
    <span class="bong_tron">03</span>
    <span class="bong_tron">04</span>
    <span class="bong_tron">36</span>
    <span class="bong_tron">07</span>
  `;
  assert.throws(() => parseDrawHtml(badRangeHtml, GAMES.lotto), /Invalid main numbers/);

  const dupPowerHtml = `
    <div>Kỳ quay thưởng <b>#01440</b> ngày <b>22/12/2026</b></div>
    <span class="bong_tron">01</span>
    <span class="bong_tron">02</span>
    <span class="bong_tron">03</span>
    <span class="bong_tron">04</span>
    <span class="bong_tron">05</span>
    <span class="bong_tron">06</span>
    <span class="bong_tron">06</span>
  `;
  assert.throws(() => parseDrawHtml(dupPowerHtml, GAMES.power), /Invalid magicnum/);
});

test("vietlott.parseResultsTableHtml: parses new ket-qua.html tables, skips pending rows, and validates balls", () => {
  const lottoTableHtml = `
    <table><tbody><tr><td>Cơ cấu giải thưởng</td></tr></tbody></table>
    <table>
      <tbody>
        <tr>
          <th scope="row"><span>#01093</span></th>
          <td>Chủ nhật, Ngày 27.12.2026</td>
          <td><span class="mg-balls"><span class="mg-ball">--</span><span class="mg-ball">--</span><span class="mg-ball">--</span><span class="mg-ball">--</span><span class="mg-ball">--</span><span class="mg-ball mg-ball--sp">--</span></span></td>
        </tr>
        <tr>
          <th scope="row"><span>#01092</span></th>
          <td>Thứ 7, Ngày 26.12.2026</td>
          <td><span class="mg-balls"><span class="mg-ball">27</span><span class="mg-ball">10</span><span class="mg-ball">25</span><span class="mg-ball">11</span><span class="mg-ball">14</span><i class="mg-balls__sep"></i><span class="mg-ball mg-ball--sp">01</span></span></td>
        </tr>
      </tbody>
    </table>
  `;
  const parsedLotto = parseResultsTableHtml(lottoTableHtml, GAMES.lotto);
  assert.equal(parsedLotto.length, 1);
  assert.equal(parsedLotto[0].term, "01092");
  assert.equal(parsedLotto[0].date, "26/12/2026");
  assert.deepEqual(parsedLotto[0].jackpot, ["10", "11", "14", "25", "27"]);
  assert.equal(parsedLotto[0].special, "01");

  const megaTableHtml = `
    <table>
      <tbody>
        <tr>
          <th scope="row"><span>#01606</span></th>
          <td>Thứ 6, Ngày 25.12.2026</td>
          <td><span class="mg-balls"><span class="mg-ball">39</span><span class="mg-ball">08</span><span class="mg-ball">17</span><span class="mg-ball">27</span><span class="mg-ball">14</span><span class="mg-ball">24</span></span></td>
        </tr>
      </tbody>
    </table>
  `;
  const parsedMega = parseResultsTableHtml(megaTableHtml, GAMES.mega);
  assert.equal(parsedMega.length, 1);
  assert.equal(parsedMega[0].term, "01606");
  assert.deepEqual(parsedMega[0].jackpot, ["08", "14", "17", "24", "27", "39"]);

  const dupPowerTableHtml = `
    <table>
      <tbody>
        <tr>
          <th scope="row"><span>#01442</span></th>
          <td>Thứ 7, Ngày 26.12.2026</td>
          <td><span class="mg-balls"><span class="mg-ball">07</span><span class="mg-ball">20</span><span class="mg-ball">21</span><span class="mg-ball">44</span><span class="mg-ball">45</span><span class="mg-ball">51</span><span class="mg-ball mg-ball--sp">45</span></span></td>
        </tr>
      </tbody>
    </table>
  `;
  assert.throws(() => parseResultsTableHtml(dupPowerTableHtml, GAMES.power), /Invalid magicnum/);
});

test("blockWeight: causality, partition role classification, and incremental Stage 1 parity", () => {
  const cfg645 = getGameConfig("645");
  const draws = makeSyntheticDraws("645", 80, 909);

  const acc = createStage1Accumulator(cfg645.mainMax);
  const base = cfg645.mainMax + 1;
  for (let t = 0; t < 75; t += 1) addDrawToStage1(acc, draws[t].main, base);

  for (const scheme of ["stage1", "recent", "partition"]) {
    const standalone = buildBlockWeightModel(draws, cfg645, {
      endExclusive: 75,
      scheme,
      blockSizes: [25, 50],
      skipSpecial: true,
    });
    const incremental = buildBlockWeightModel(draws, cfg645, {
      endExclusive: 75,
      scheme,
      blockSizes: [25, 50],
      skipSpecial: true,
      precomputedStage1: acc,
    });
    assert.deepEqual(incremental.numberScores, standalone.numberScores);
    assert.deepEqual(Array.from(incremental.isHotRole), Array.from(standalone.isHotRole));
    assert.deepEqual(incremental.selectOptimalCombos(3), standalone.selectOptimalCombos(3));
  }

  const seen = new Set(draws.slice(0, 75).map((d) => d.main.join("-")));
  const best = buildBlockWeightModel(draws, cfg645, {
    endExclusive: 75,
    scheme: "partition",
    blockSizes: [50],
    skipSpecial: true,
  }).selectOptimalCombos(1)[0];
  assert.equal(best.numbers.length, 6);
  assert.equal(seen.has(best.numbers.join("-")), false);
  assert.ok(best.hotNumbers.length >= 1 && best.covNumbers.length >= 1);
});

test("blockWeight: active-period triplet dominance boosts planted triplet and stays strictly causal", () => {
  const cfg535 = getGameConfig("535");
  const draws = makeSyntheticDraws("535", 60, 1234);
  // Plant triplet [2, 14, 28] 6 times inside draws[40..49] and a different triplet [3, 19, 31] only in future draws[50..59]
  for (let i = 40; i < 46; i += 1) {
    draws[i] = { ...draws[i], main: [2, 14, 28, 30 + (i % 3), 33 + (i % 2)].sort((a, b) => a - b) };
  }
  for (let i = 50; i < 60; i += 1) {
    draws[i] = { ...draws[i], main: [3, 19, 31, 4, 9].sort((a, b) => a - b) };
  }

  const hl = computeActivePeriodHighlights(draws, 50, 50, cfg535.mainMax, cfg535.mainCount);
  assert.equal(hl.windowSize, 50);
  assert.ok(hl.topTriplets.length >= 1);
  assert.deepEqual(hl.topTriplets[0].numbers, [2, 14, 28]);
  assert.ok(hl.topTriplets[0].count >= 6);
  // Future triplet [3, 19, 31] must NOT leak into endExclusive=50
  assert.equal(hl.topTriplets.some((t) => t.numbers.join("-") === "3-19-31"), false);

  const mNoTrip = buildBlockWeightModel(draws, cfg535, {
    endExclusive: 50,
    scheme: "recent",
    blockSizes: [50],
    tripletWindow: 50,
    tripletWeight: 0,
    skipSpecial: true,
  });
  const mWithTrip = buildBlockWeightModel(draws, cfg535, {
    endExclusive: 50,
    scheme: "recent",
    blockSizes: [50],
    tripletWindow: 50,
    tripletWeight: 0.25,
    skipSpecial: true,
  });
  const comboWithPlanted = [2, 14, 28, 31, 35];
  const comboWithoutPlanted = [1, 14, 28, 31, 35];
  const diffNoTrip =
    mNoTrip.scoreCombo(comboWithPlanted) - mNoTrip.scoreCombo(comboWithoutPlanted);
  const diffWithTrip =
    mWithTrip.scoreCombo(comboWithPlanted) - mWithTrip.scoreCombo(comboWithoutPlanted);
  assert.ok(diffWithTrip > diffNoTrip);
});

test("special535: predictLegacySpecial535 returns deterministic special ball in 1..12", () => {
  const cfg535 = getGameConfig("535");
  const draws = makeSyntheticDraws("535", 70, 55);
  const p1 = predictLegacySpecial535(draws, cfg535, { seed: 1 });
  const p2 = predictLegacySpecial535(draws, cfg535, { seed: 1 });
  assert.deepEqual(p1, p2);
  assert.ok(Number.isInteger(p1.number) && p1.number >= 1 && p1.number <= 12);
  assert.ok(p1.score > 0 && p1.score <= 1);
});

test("ticketEngine: reevaluateHitNumbers, multi-draw 535 special catch-up, and parseBlocksOption", () => {
  const scores = Array.from({ length: 35 }, (_, i) => ({
    number: i + 1,
    score: (35 - i) / 35,
  }));
  const res = reevaluateHitNumbers([1, 10, 20, 30, 35], [35], scores, new Set(), {
    keepMargin: 0.002,
  });
  assert.equal(res.changed, true);
  assert.deepEqual(res.nextNumbers, [1, 2, 10, 20, 30]);

  const cfg535 = getGameConfig("535");
  const draws = makeSyntheticDraws("535", 65, 777);
  const state = {};
  const initDraws = draws.slice(0, 60);
  const res1 = initOrUpdateGameTicket("535", state, { draws: initDraws });
  const missPool = Array.from({ length: 35 }, (_, k) => k + 1).filter(
    (n) => !res1.ticket.numbers.includes(n),
  );

  const draw61 = {
    ...draws[60],
    main: missPool.slice(0, 5).sort((a, b) => a - b),
    special: (res1.ticket.special % 12) + 1,
  };
  const prefix61 = [...initDraws, draw61];
  const expectedSpFor62 = predictLegacySpecial535(prefix61, cfg535).number;
  const draw62 = {
    ...draws[61],
    main: missPool.slice(5, 10).sort((a, b) => a - b),
    special: expectedSpFor62,
  };

  const res2 = initOrUpdateGameTicket("535", state, { draws: [...prefix61, draw62] });
  assert.equal(res2.replayedDraws, 2);
  assert.equal(res2.ticket.totalSpecialHits, 1);
  assert.equal(res2.ticket.specialMode, "legacy-nn-fresh");
  assert.equal(res2.ticket.special, predictLegacySpecial535([...prefix61, draw62], cfg535).number);

  assert.equal(parseBlocksOption(""), undefined);
  assert.deepEqual(parseBlocksOption("100,200"), [100, 200]);
  assert.throws(() => parseBlocksOption("abc"), /--blocks/);
  assert.throws(() => parseBlocksOption("100,-5"), /--blocks/);
});

test("roleHitQuant: causal pool quantification, role parity with blockWeight, and ticket hit backfill", () => {
  const cfg645 = getGameConfig("645");
  const draws = makeSyntheticDraws("645", 90, 321);

  for (const [scheme, blockSizes] of [
    ["recent", [50]],
    ["partition", [50]],
    ["partition", [25, 50]],
  ]) {
    const rolesCausal = computeCausalHotRolesAt(
      draws,
      70,
      blockSizes,
      cfg645.mainMax,
      cfg645.mainCount,
      scheme,
    );
    const model = buildBlockWeightModel(draws, cfg645, {
      endExclusive: 70,
      scheme,
      blockSizes,
      skipSpecial: true,
    });
    assert.deepEqual(Array.from(rolesCausal), Array.from(model.isHotRole));
  }

  const quantBefore = computePoolRoleHitQuant(
    draws,
    50,
    [40],
    40,
    cfg645.mainMax,
    cfg645.mainCount,
    { scheme: "recent" },
  );
  // Mutate future draws[50..89] and ensure endExclusive=50 stays identical (strict causality)
  const mutatedDraws = draws.map((d, idx) =>
    idx >= 50 ? { ...d, main: [1, 2, 3, 4, 5, 6] } : d,
  );
  const quantAfterFuture = computePoolRoleHitQuant(
    mutatedDraws,
    50,
    [40],
    40,
    cfg645.mainMax,
    cfg645.mainCount,
    { scheme: "recent" },
  );
  assert.equal(quantBefore.domHits, quantAfterFuture.domHits);
  assert.equal(quantBefore.covHits, quantAfterFuture.covHits);
  assert.deepEqual(quantBefore.splitCounts, quantAfterFuture.splitCounts);

  // Backfill roleHitStats on a pre-existing ticket without roleHitStats
  const state = {};
  const initDraws = draws.slice(0, 60);
  const res1 = initOrUpdateGameTicket("645", state, { draws: initDraws });
  const res2 = initOrUpdateGameTicket("645", state, { draws: draws.slice(0, 75) });
  delete res2.ticket.roleHitStats;
  for (const ev of res2.ticket.events) delete ev.hitRoles;

  const backfilled = backfillTicketRoleHits(res2.ticket, draws.slice(0, 75), cfg645);
  assert.equal(backfilled.domHits + backfilled.covHits, res2.ticket.totalMainHits);
  assert.equal(
    backfilled.domExposed + backfilled.covExposed,
    res2.ticket.drawsHeld * cfg645.mainCount,
  );
  assert.equal(backfilled.trackedDraws, res2.ticket.drawsHeld);
  const summary = summarizeTicketRoleHits(backfilled, cfg645.mainMax, cfg645.mainCount);
  assert.equal(summary.totalHits, res2.ticket.totalMainHits);

  // Guard: existing roleHitStats must NEVER be overwritten even if an event lacks hitRoles
  res2.ticket.roleHitStats = {
    trackedDraws: 99,
    domHits: 12,
    covHits: 8,
    domExposed: 300,
    covExposed: 294,
  };
  if (res2.ticket.events.length > 0) {
    delete res2.ticket.events[0].hitRoles;
  }
  const preserved = backfillTicketRoleHits(res2.ticket, draws.slice(0, 75), cfg645);
  assert.equal(preserved.trackedDraws, 99);
  assert.equal(preserved.domHits, 12);
  if (res2.ticket.events.length > 0) {
    assert.ok(Array.isArray(res2.ticket.events[0].hitRoles));
  }
});

test("roleHitQuant: selects most under-represented core split (2/4, 3/3, 4/2 or 2/3, 3/2)", () => {
  const cfg645 = getGameConfig("645");
  const baseDraws = makeSyntheticDraws("645", 90, 6451);
  // Warm up 50 draws, then skew last 40 draws heavily to 4/2 so 2/4 or 3/3 is under-represented
  const skewed = baseDraws.map((d) => ({ ...d, main: [...d.main] }));
  for (let t = 50; t < 90; t += 1) {
    const roles = computeCausalHotRolesAt(skewed, t, [50], cfg645.mainMax, cfg645.mainCount, "recent");
    const doms = [];
    const covs = [];
    for (let i = 1; i <= cfg645.mainMax; i += 1) {
      if (roles[i]) doms.push(i);
      else covs.push(i);
    }
    if (doms.length >= 4 && covs.length >= 2) {
      skewed[t] = { ...skewed[t], main: [...doms.slice(0, 4), ...covs.slice(0, 2)].sort((a, b) => a - b) };
    }
  }
  const quant645 = computePoolRoleHitQuant(
    skewed,
    90,
    [50],
    50,
    cfg645.mainMax,
    cfg645.mainCount,
    { scheme: "recent" },
  );
  assert.ok([2, 3].includes(quant645.targetDom));
  assert.equal(quant645.splitBalance[quant645.targetDom], 1);
  assert.equal(quant645.splitBalance[1], 0.15);
  assert.equal(quant645.splitBalance[5], 0.15);

  const model645 = buildBlockWeightModel(skewed, cfg645, {
    endExclusive: 90,
    scheme: "recent",
    blockSizes: [50],
    skipSpecial: true,
  });
  const top645 = model645.selectOptimalCombos(1)[0];
  assert.equal(top645.hotNumbers.length, quant645.targetDom);

  const cfg535 = getGameConfig("535");
  const draws535 = makeSyntheticDraws("535", 100, 5351);
  const quant535 = computePoolRoleHitQuant(
    draws535,
    100,
    [75],
    75,
    cfg535.mainMax,
    cfg535.mainCount,
    { scheme: "partition" },
  );
  assert.ok([2, 3].includes(quant535.targetDom));
  assert.equal(quant535.splitBalance[1], 0.15);
  assert.equal(quant535.splitBalance[4], 0.15);
});

test("buildPredictionsPayload & GET /api/predictions: valid unseen sets and cached API response", async () => {
  const ticketPath = path.resolve(process.cwd(), "json", "persistent-tickets.json");
  const state = JSON.parse(fs.readFileSync(ticketPath, "utf8"));
  const payload = buildPredictionsPayload(state);

  assert.equal(payload.games.length, 3);
  assert.deepEqual(
    payload.games.map((g) => g.code),
    ["535", "645", "655"],
  );

  for (const game of payload.games) {
    const cfg = getGameConfig(game.code);
    assert.equal(game.numbers.length, cfg.mainCount);
    assert.ok(game.alternatives.length >= 1);
    assert.ok(game.periodHighlights && game.periodHighlights.topPairs.length >= 1);
    assert.ok(game.roleHitQuant && game.roleHitQuant.pool && game.roleHitQuant.ticket);
    assert.ok(game.roleHitQuant.pool.targetSplit);
    if (cfg.hasSpecial) {
      assert.ok(game.special && game.special.value >= 1 && game.special.value <= 12);
    } else {
      assert.equal(game.special, null);
    }
    const rawDraws = JSON.parse(
      fs.readFileSync(path.resolve(process.cwd(), cfg.defaultData), "utf8"),
    );
    const hist = new Set(
      rawDraws.map((d) => d.jackpot.map(Number).sort((a, b) => a - b).join("-")),
    );
    const mainKey = game.numbers.map((b) => b.value).sort((a, b) => a - b).join("-");
    assert.equal(hist.has(mainKey), false);
    for (const alt of game.alternatives) {
      const altKey = alt.numbers.map((b) => b.value).sort((a, b) => a - b).join("-");
      assert.equal(hist.has(altKey), false);
      assert.notEqual(altKey, mainKey);
    }
  }

  function createMockRes() {
    return {
      statusCode: 200,
      headers: {},
      body: null,
      setHeader(name, value) {
        this.headers[name] = value;
      },
      status(code) {
        this.statusCode = code;
        return this;
      },
      json(data) {
        this.body = data;
        return this;
      },
    };
  }

  const resPost = createMockRes();
  await predictionsApiHandler({ method: "POST" }, resPost);
  assert.equal(resPost.statusCode, 405);
  assert.equal(resPost.headers.Allow, "GET");

  if (fs.existsSync(path.resolve(process.cwd(), "json", "predictions.json"))) {
    const resGet1 = createMockRes();
    await predictionsApiHandler({ method: "GET" }, resGet1);
    assert.equal(resGet1.statusCode, 200);
    assert.equal(resGet1.body.games.length, 3);

    const resGet2 = createMockRes();
    await predictionsApiHandler({ method: "GET" }, resGet2);
    assert.equal(resGet2.statusCode, 200);
    assert.equal(resGet2.body, resGet1.body);
  }
});

test("writePredictionsJson: skips disk write when games payload is unchanged", () => {
  const ticketPath = path.resolve(process.cwd(), "json", "persistent-tickets.json");
  const state = JSON.parse(fs.readFileSync(ticketPath, "utf8"));
  const tmpOut = path.join(os.tmpdir(), `predictions-idempotent-${process.pid}-${Date.now()}.json`);
  try {
    const first = writePredictionsJson(state, tmpOut);
    const stat1 = fs.statSync(tmpOut);
    const second = writePredictionsJson(state, tmpOut);
    const stat2 = fs.statSync(tmpOut);
    assert.equal(second.generatedAt, first.generatedAt);
    assert.equal(stat2.mtimeMs, stat1.mtimeMs);
  } finally {
    if (fs.existsSync(tmpOut)) fs.unlinkSync(tmpOut);
  }
});
