import fs from "fs";
import path from "path";
import { getGameConfig } from "../scripts/analysis/lib/gameConfig.js";
import {
  buildBlockWeightModel,
  RECOMMENDED_BLOCK_CONFIG,
} from "../scripts/analysis/lib/blockWeight.js";
import { updateTicketStateInMemory } from "../scripts/analysis/lib/ticketEngine.js";

const GAME_META = [
  {
    code: "535",
    slug: "lotto",
    title: "Lotto 5/35",
    subtitle: "5 số chính (1–35) + 1 số đặc biệt (1–12)",
    schedule: "2 kỳ/ngày · 13:00 & 21:00",
    dataFile: "json/reverb.35.json",
  },
  {
    code: "645",
    slug: "mega",
    title: "Mega 6/45",
    subtitle: "6 số chính (1–45)",
    schedule: "T4 · T6 · CN",
    dataFile: "json/reverb.45.json",
  },
  {
    code: "655",
    slug: "power",
    title: "Power 6/55",
    subtitle: "6 số chính (1–55)",
    schedule: "T3 · T5 · T7",
    dataFile: "json/reverb.55.json",
  },
];

const TICKET_FILE = "json/persistent-tickets.json";

let cachedSignature = null;
let cachedResult = null;

function fileStatSignature(filePath) {
  try {
    const st = fs.statSync(filePath);
    return `${st.mtimeMs}:${st.size}`;
  } catch {
    return "missing";
  }
}

function loadDrawsFromDisk(gameCfg, dataFile) {
  const fullPath = path.join(process.cwd(), dataFile);
  const rawDraws = JSON.parse(fs.readFileSync(fullPath, "utf8"));
  const { mainMin, mainMax, mainCount, hasSpecial, specialMin, specialMax } = gameCfg;

  return rawDraws.map((raw, idx) => {
    if (!Array.isArray(raw?.jackpot) || raw.jackpot.length !== mainCount) {
      throw new Error(`Invalid draw at index ${idx} for ${gameCfg.code}`);
    }
    const main = raw.jackpot.map(Number).sort((a, b) => a - b);
    if (
      new Set(main).size !== mainCount ||
      main.some((n) => !Number.isInteger(n) || n < mainMin || n > mainMax)
    ) {
      throw new Error(`Invalid main numbers at index ${idx} for ${gameCfg.code}`);
    }
    let special = null;
    if (hasSpecial) {
      special = Number(raw.special);
      if (!Number.isInteger(special) || special < specialMin || special > specialMax) {
        throw new Error(`Invalid special number at index ${idx} for ${gameCfg.code}`);
      }
    }
    return {
      term: String(raw.term ?? "").trim(),
      date: String(raw.date ?? "").trim(),
      main,
      ...(hasSpecial ? { special } : {}),
    };
  });
}

function loadTicketStateReadOnly() {
  const fullPath = path.join(process.cwd(), TICKET_FILE);
  if (!fs.existsSync(fullPath)) return {};
  try {
    const parsed = JSON.parse(fs.readFileSync(fullPath, "utf8"));
    return parsed && typeof parsed === "object" ? parsed : {};
  } catch {
    return {};
  }
}

function formatNumber(n) {
  return String(n).padStart(2, "0");
}

function formatLastEvent(event) {
  if (!event) return null;
  const decisions = Array.isArray(event.decisions) ? event.decisions : [];
  const replaced = decisions
    .filter((d) => d.action === "REPLACE")
    .map((d) => `${formatNumber(d.num)} → ${formatNumber(d.replacement)}`);
  const kept = decisions
    .filter((d) => d.action === "KEEP")
    .map((d) => formatNumber(d.num));

  return {
    term: event.term,
    date: event.date,
    hits: Array.isArray(event.hits) ? event.hits.map(formatNumber) : [],
    spHit: Boolean(event.spHit),
    mainChanged: Boolean(event.mainChanged),
    replaced,
    kept,
  };
}

/**
 * Compute (and mtime-cache) the recommended persistent unseen number sets
 * for 535, 645, and 655 without mutating any JSON files on disk.
 */
export function getRecommendationsData() {
  const root = process.cwd();
  const sig = [
    ...GAME_META.map((g) => fileStatSignature(path.join(root, g.dataFile))),
    fileStatSignature(path.join(root, TICKET_FILE)),
  ].join("|");

  if (cachedSignature === sig && cachedResult) {
    return cachedResult;
  }

  const baseState = loadTicketStateReadOnly();
  const workingState = JSON.parse(JSON.stringify(baseState));

  const games = GAME_META.map((meta) => {
    const gameCfg = getGameConfig(meta.code);
    const draws = loadDrawsFromDisk(gameCfg, meta.dataFile);
    const rec = RECOMMENDED_BLOCK_CONFIG[meta.code] ?? {
      scheme: "partition",
      blockSizes: [200],
    };

    let updateRes;
    try {
      updateRes = updateTicketStateInMemory(meta.code, workingState, draws);
    } catch {
      updateRes = updateTicketStateInMemory(meta.code, workingState, draws, {
        reset: true,
      });
    }

    const ticket = updateRes.ticket;
    const scheme = ticket.scheme ?? rec.scheme;
    const blockSizes = ticket.blockSizes ?? rec.blockSizes;

    const model = buildBlockWeightModel(draws, gameCfg, {
      scheme,
      blockSizes,
      skipSpecial: true,
    });

    const primaryKey = ticket.numbers.join("-");
    const numbers = ticket.numbers.map((n) => ({
      value: n,
      label: formatNumber(n),
      role: model.isHotRole[n] ? "DOM" : "COV",
    }));

    const topCombos = model.selectOptimalCombos(4);
    const alternatives = topCombos
      .filter((c) => c.numbers.join("-") !== primaryKey)
      .slice(0, 2)
      .map((c) => ({
        numbers: c.numbers.map((n) => ({
          value: n,
          label: formatNumber(n),
          role: model.isHotRole[n] ? "DOM" : "COV",
        })),
        score: Number(c.score.toFixed(4)),
      }));

    const latestDraw = draws[draws.length - 1];
    const lastEvent =
      Array.isArray(ticket.events) && ticket.events.length > 0
        ? formatLastEvent(ticket.events[ticket.events.length - 1])
        : null;

    return {
      code: meta.code,
      slug: meta.slug,
      title: meta.title,
      subtitle: meta.subtitle,
      schedule: meta.schedule,
      graphHref: `/graph/${meta.slug}/stats`,
      totalDraws: draws.length,
      latestDraw: {
        term: latestDraw.term,
        date: latestDraw.date,
        main: latestDraw.main.map(formatNumber),
        special:
          latestDraw.special !== undefined ? formatNumber(latestDraw.special) : null,
      },
      scheme,
      blockSizes,
      status: updateRes.status,
      replayedDraws: updateRes.replayedDraws,
      numbers,
      comboScore: Number(model.scoreCombo(ticket.numbers).toFixed(4)),
      special:
        gameCfg.hasSpecial && ticket.special != null
          ? {
              value: ticket.special,
              label: formatNumber(ticket.special),
              prob: ticket.specialProb ?? null,
              mode: ticket.specialMode || "legacy-nn-fresh",
            }
          : null,
      stats: {
        createdAtTerm: ticket.createdAtTerm,
        lastEvaluatedTerm: ticket.lastEvaluatedTerm,
        drawsHeld: ticket.drawsHeld ?? 0,
        totalMainHits: ticket.totalMainHits ?? 0,
        totalSpecialHits: ticket.totalSpecialHits ?? 0,
        replacementsCount: ticket.replacementsCount ?? 0,
      },
      lastEvent,
      alternatives,
    };
  });

  cachedSignature = sig;
  cachedResult = {
    generatedAt: new Date().toISOString(),
    games,
  };
  return cachedResult;
}
