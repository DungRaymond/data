import { readFile, writeFile } from "fs/promises";
import path from "path";
import { fileURLToPath } from "url";

const ROOT_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const JSON_DIR = path.join(ROOT_DIR, "json");
const BASE_URL = "https://vietlott.vn";

export const GAMES = {
  lotto: {
    name: "lotto",
    code: "535",
    key: "60f74d75",
    webPart: "Game535ResultDetailWebPart",
    reverbFile: "reverb.35.json",
    jackpotSize: 5,
    extraField: "special",
  },
  mega: {
    name: "mega",
    code: "645",
    key: "24503e76",
    webPart: "Game645ResultDetailWebPart",
    reverbFile: "reverb.45.json",
    jackpotSize: 6,
  },
  power: {
    name: "power",
    code: "655",
    key: "8a687a09",
    webPart: "Game655ResultDetailWebPart",
    reverbFile: "reverb.55.json",
    jackpotSize: 6,
    extraField: "magicnum",
  },
};

export const GAME_ALIASES = {
  "35": "lotto",
  "535": "lotto",
  lotto: "lotto",
  "45": "mega",
  "645": "mega",
  mega: "mega",
  "55": "power",
  "655": "power",
  power: "power",
};

const padTerm = (term) => String(term).padStart(5, "0");
const normalizeNumber = (value) => String(Number(value)).padStart(2, "0");
const stripTags = (html) => html.replace(/<[^>]+>/g, "").trim();

async function fetchText(url, options) {
  const response = await fetch(url, options);
  if (!response.ok) {
    throw new Error(`Request failed ${response.status}: ${url}`);
  }
  return response.text();
}

async function readJson(fileName) {
  const content = await readFile(path.join(JSON_DIR, fileName), "utf8");
  return JSON.parse(content);
}

async function writeJson(fileName, data) {
  const lines = data.map((draw) => JSON.stringify(draw));
  await writeFile(path.join(JSON_DIR, fileName), `[\n${lines.join(",\n")}\n]\n`);
}

function parseDrawHtml(html, config) {
  const termMatch = html.match(/Kỳ quay thưởng\s*<b>#?(\d+)<\/b>\s*ngày\s*<b>([^<]+)<\/b>/i);
  if (!termMatch) {
    throw new Error(`Cannot parse draw term/date for ${config.name}`);
  }

  const balls = [...html.matchAll(/<span\s+class="[^"]*\bbong_tron\b[^"]*"[^>]*>(\d+)<\/span>/gi)]
    .map((match) => normalizeNumber(stripTags(match[1])));

  const expectedCount = config.extraField ? config.jackpotSize + 1 : config.jackpotSize;
  if (balls.length < expectedCount) {
    throw new Error(
      `Cannot parse enough balls for ${config.name} term ${termMatch[1]}: found ${balls.length}`,
    );
  }

  const jackpot = balls.slice(0, config.jackpotSize);
  const drawInfo = {
    date: termMatch[2].trim(),
    term: padTerm(termMatch[1]),
  };

  if (config.extraField) {
    const extra = balls[config.jackpotSize];
    return {
      ...drawInfo,
      ketqua: [...jackpot, extra],
      jackpot,
      [config.extraField]: extra,
    };
  }

  return { ...drawInfo, jackpot };
}

async function fetchLatestDraw(config) {
  const html = await fetchText(`${BASE_URL}/vi/trung-thuong/ket-qua-trung-thuong/${config.code}`);
  return parseDrawHtml(html, config);
}

async function fetchDrawByTerm(config, term) {
  const url = `${BASE_URL}/ajaxpro/Vietlott.PlugIn.WebParts.${config.webPart},Vietlott.PlugIn.WebParts.ashx`;
  const body = {
    ORenderInfo: {
      SiteId: "main.frontend.vi",
      SiteLang: "vi",
    },
    Key: config.key,
    DrawId: padTerm(term),
  };

  const text = await fetchText(url, {
    method: "POST",
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "X-AjaxPro-Method": "ServerSideDrawResult",
    },
    body: JSON.stringify(body),
  });
  const payload = JSON.parse(text);
  if (payload.value?.Error) {
    throw new Error(payload.value.InfoMessage || `Vietlott returned an error for ${config.name}`);
  }

  return parseDrawHtml(payload.value?.RetExtraParam1 || "", config);
}

function sortAndDedupeDraws(draws) {
  const byTerm = new Map();
  draws.forEach((draw) => byTerm.set(draw.term, draw));
  return [...byTerm.values()].sort((a, b) => Number(a.term) - Number(b.term));
}

export async function updateGame(gameName, options = {}) {
  const config = GAMES[GAME_ALIASES[gameName] || gameName];
  if (!config) {
    throw new Error(`Unknown game: ${gameName}`);
  }

  const current = await readJson(config.reverbFile);
  const existingTerms = new Set(current.map((draw) => draw.term));
  const latest = await fetchLatestDraw(config);
  const latestTerm = Number(latest.term);
  const missing = [];
  const maxFetch = options.maxFetch || Number.POSITIVE_INFINITY;

  for (let term = latestTerm; term > 0 && missing.length < maxFetch; term -= 1) {
    const termId = padTerm(term);
    if (existingTerms.has(termId)) break;

    const draw = termId === latest.term ? latest : await fetchDrawByTerm(config, termId);
    missing.push(draw);
  }

  const nextData = sortAndDedupeDraws([...current, ...missing]);
  if (!options.dryRun && missing.length) {
    await writeJson(config.reverbFile, nextData);
  }

  return {
    game: config.name,
    file: path.join("json", config.reverbFile),
    currentCount: current.length,
    nextCount: nextData.length,
    latestTerm: latest.term,
    added: missing.reverse(),
  };
}

export async function updateGames(gameNames, options = {}) {
  const names = gameNames.length ? gameNames : ["lotto", "mega", "power"];
  const results = [];

  for (const name of names) {
    results.push(await updateGame(name, options));
  }

  return results;
}
