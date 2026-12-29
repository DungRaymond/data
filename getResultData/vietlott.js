import { readFile, rename, writeFile } from "fs/promises";
import path from "path";
import { fileURLToPath } from "url";

const ROOT_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const JSON_DIR = path.join(ROOT_DIR, "json");
const BASE_URL = "https://vietlott.vn";
const FETCH_TIMEOUT_MS = 20000;
const FETCH_RETRIES = 2;

export const GAMES = {
  lotto: {
    name: "lotto",
    code: "535",
    slug: "lotto-5-35",
    reverbFile: "reverb.35.json",
    jackpotSize: 5,
    maxNumber: 35,
    extraField: "special",
    extraMax: 12,
    extraMustBeDistinct: false,
  },
  mega: {
    name: "mega",
    code: "645",
    slug: "mega-6-45",
    reverbFile: "reverb.45.json",
    jackpotSize: 6,
    maxNumber: 45,
  },
  power: {
    name: "power",
    code: "655",
    slug: "power-6-55",
    reverbFile: "reverb.55.json",
    jackpotSize: 6,
    maxNumber: 55,
    extraField: "magicnum",
    extraMax: 55,
    extraMustBeDistinct: true,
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

async function fetchText(url, options = {}) {
  for (let attempt = 0; attempt <= FETCH_RETRIES; attempt += 1) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);

    try {
      const response = await fetch(url, { ...options, signal: controller.signal });
      if (!response.ok) {
        const err = new Error(`Request failed ${response.status}: ${url}`);
        err.statusCode = response.status;
        throw err;
      }
      return await response.text();
    } catch (error) {
      const retryable =
        error.name === "AbortError" ||
        !error.statusCode ||
        error.statusCode === 429 ||
        error.statusCode >= 500;
      if (!retryable || attempt === FETCH_RETRIES) {
        if (error.name === "AbortError") {
          throw new Error(`Request timed out after ${FETCH_TIMEOUT_MS}ms: ${url}`);
        }
        throw error;
      }
      await new Promise((resolve) => setTimeout(resolve, 300 * (attempt + 1)));
    } finally {
      clearTimeout(timer);
    }
  }
  throw new Error(`Request failed: ${url}`);
}

async function readJson(fileName) {
  const content = await readFile(path.join(JSON_DIR, fileName), "utf8");
  return JSON.parse(content);
}

async function writeJson(fileName, data) {
  const targetPath = path.join(JSON_DIR, fileName);
  const tmpPath = `${targetPath}.tmp`;
  const lines = data.map((draw) => JSON.stringify(draw));
  await writeFile(tmpPath, `[\n${lines.join(",\n")}\n]\n`, "utf8");
  await rename(tmpPath, targetPath);
}

function buildDrawRecord(termRaw, dateRaw, mainNums, extraNum, config) {
  const drawDate = String(dateRaw || "").trim().replace(/\./g, "/");
  if (!/^\d{2}\/\d{2}\/\d{4}$/.test(drawDate)) {
    throw new Error(`Invalid draw date "${dateRaw}" for ${config.name} term ${termRaw}`);
  }

  if (
    mainNums.length !== config.jackpotSize ||
    mainNums.some((n) => !Number.isInteger(n) || n < 1 || n > config.maxNumber) ||
    new Set(mainNums).size !== config.jackpotSize
  ) {
    throw new Error(
      `Invalid main numbers [${mainNums.join(",")}] for ${config.name} term ${termRaw}`,
    );
  }

  const sortedMain = [...mainNums].sort((a, b) => a - b);
  const jackpot = sortedMain.map(normalizeNumber);
  const drawInfo = {
    date: drawDate,
    term: padTerm(termRaw),
  };

  if (config.extraField) {
    if (
      !Number.isInteger(extraNum) ||
      extraNum < 1 ||
      extraNum > config.extraMax ||
      (config.extraMustBeDistinct && sortedMain.includes(extraNum))
    ) {
      throw new Error(
        `Invalid ${config.extraField} "${extraNum}" for ${config.name} term ${termRaw}`,
      );
    }
    const extra = normalizeNumber(extraNum);
    return {
      ...drawInfo,
      ketqua: [...jackpot, extra],
      jackpot,
      [config.extraField]: extra,
    };
  }

  return { ...drawInfo, jackpot };
}

export function parseDrawHtml(html, config) {
  const termMatch = html.match(/Kỳ quay thưởng\s*<b>#?(\d+)<\/b>\s*ngày\s*<b>([^<]+)<\/b>/i);
  if (!termMatch) {
    throw new Error(`Cannot parse draw term/date for ${config.name}`);
  }

  const rawBalls = [...html.matchAll(/<span\s+class="[^"]*\bbong_tron\b[^"]*"[^>]*>(\d+)<\/span>/gi)]
    .map((match) => Number(stripTags(match[1])));

  const expectedCount = config.extraField ? config.jackpotSize + 1 : config.jackpotSize;
  if (rawBalls.length < expectedCount) {
    throw new Error(
      `Cannot parse enough balls for ${config.name} term ${termMatch[1]}: found ${rawBalls.length}`,
    );
  }

  const mainNums = rawBalls.slice(0, config.jackpotSize);
  const extraNum = config.extraField ? rawBalls[config.jackpotSize] : undefined;
  return buildDrawRecord(termMatch[1], termMatch[2], mainNums, extraNum, config);
}

export function parseResultsTableHtml(html, config) {
  const tbodyMatches = [...html.matchAll(/<tbody\b[^>]*>([\s\S]*?)<\/tbody>/gi)];
  if (tbodyMatches.length === 0) {
    throw new Error(`Cannot find results table for ${config.name}`);
  }
  const targetTbody =
    tbodyMatches.find((m) => /\bmg-ball\b|\bmg-kq__id\b/i.test(m[1])) ?? tbodyMatches[0];

  const rows = [...targetTbody[1].matchAll(/<tr\b[^>]*>([\s\S]*?)<\/tr>/gi)];
  const draws = [];

  for (const rowMatch of rows) {
    const tr = rowMatch[1];
    const termMatch =
      tr.match(/<th\b[^>]*>[\s\S]*?#(\d+)[\s\S]*?<\/th>/i) || tr.match(/#(\d{4,6})/);
    if (!termMatch) {
      throw new Error(`Cannot parse draw term for ${config.name}`);
    }
    const term = termMatch[1];

    const dateMatch = tr.match(/(\d{2})[./](\d{2})[./](\d{4})/);
    if (!dateMatch) {
      throw new Error(`Cannot parse draw date for ${config.name} term ${term}`);
    }
    const drawDate = `${dateMatch[1]}/${dateMatch[2]}/${dateMatch[3]}`;

    const ballMatches = [
      ...tr.matchAll(/<span\s+class="([^"]*\bmg-ball\b[^"]*)"[^>]*>([^<]*)<\/span>/gi),
    ];
    if (!ballMatches.length) continue;

    const hasPendingBall = ballMatches.some((m) => !/^\d+$/.test(stripTags(m[2])));
    if (hasPendingBall) continue;

    const mainRaw = [];
    const spRaw = [];
    for (const match of ballMatches) {
      const cls = match[1];
      const val = stripTags(match[2]);
      if (/\bmg-ball--sp\b/.test(cls)) {
        spRaw.push(val);
      } else {
        mainRaw.push(val);
      }
    }

    const expectedSp = config.extraField ? 1 : 0;
    if (mainRaw.length !== config.jackpotSize || spRaw.length !== expectedSp) {
      throw new Error(
        `Cannot parse enough balls for ${config.name} term ${term}: found ${mainRaw.length} main, ${spRaw.length} special`,
      );
    }

    draws.push(
      buildDrawRecord(
        term,
        drawDate,
        mainRaw.map(Number),
        config.extraField ? Number(spRaw[0]) : undefined,
        config,
      ),
    );
  }

  return draws;
}

async function fetchResultsPage(config, page = 1) {
  const suffix = page > 1 ? `?page=${page}` : "";
  const html = await fetchText(`${BASE_URL}/vi/san-pham/${config.slug}/ket-qua.html${suffix}`);
  return parseResultsTableHtml(html, config);
}

export function sortAndDedupeDraws(draws) {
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
  const missing = [];
  const seenMissing = new Set();
  const maxFetch = options.maxFetch || Number.POSITIVE_INFINITY;
  let latest = null;
  let hitExisting = false;

  for (let page = 1; !hitExisting && missing.length < maxFetch; page += 1) {
    const rows = await fetchResultsPage(config, page);
    if (page === 1 && !rows.length) {
      throw new Error(`No draws found on page 1 for ${config.name}`);
    }
    if (!rows.length) break;
    if (!latest) latest = rows[0];

    let addedOnPage = 0;
    for (const draw of rows) {
      if (existingTerms.has(draw.term)) {
        hitExisting = true;
        break;
      }
      if (!seenMissing.has(draw.term)) {
        seenMissing.add(draw.term);
        missing.push(draw);
        addedOnPage += 1;
        if (missing.length >= maxFetch) break;
      }
    }

    if (addedOnPage === 0) break;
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
