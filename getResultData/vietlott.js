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
    key: "60f74d75",
    webPart: "Game535ResultDetailWebPart",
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
    key: "24503e76",
    webPart: "Game645ResultDetailWebPart",
    reverbFile: "reverb.45.json",
    jackpotSize: 6,
    maxNumber: 45,
  },
  power: {
    name: "power",
    code: "655",
    key: "8a687a09",
    webPart: "Game655ResultDetailWebPart",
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

export function parseDrawHtml(html, config) {
  const termMatch = html.match(/Kỳ quay thưởng\s*<b>#?(\d+)<\/b>\s*ngày\s*<b>([^<]+)<\/b>/i);
  if (!termMatch) {
    throw new Error(`Cannot parse draw term/date for ${config.name}`);
  }

  const drawDate = termMatch[2].trim();
  if (!/^\d{2}\/\d{2}\/\d{4}$/.test(drawDate)) {
    throw new Error(`Invalid draw date "${drawDate}" for ${config.name} term ${termMatch[1]}`);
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
  if (
    mainNums.some((n) => !Number.isInteger(n) || n < 1 || n > config.maxNumber) ||
    new Set(mainNums).size !== config.jackpotSize
  ) {
    throw new Error(
      `Invalid main numbers [${mainNums.join(",")}] for ${config.name} term ${termMatch[1]}`,
    );
  }

  const sortedMain = [...mainNums].sort((a, b) => a - b);
  const jackpot = sortedMain.map(normalizeNumber);
  const drawInfo = {
    date: drawDate,
    term: padTerm(termMatch[1]),
  };

  if (config.extraField) {
    const extraNum = rawBalls[config.jackpotSize];
    if (
      !Number.isInteger(extraNum) ||
      extraNum < 1 ||
      extraNum > config.extraMax ||
      (config.extraMustBeDistinct && sortedMain.includes(extraNum))
    ) {
      throw new Error(
        `Invalid ${config.extraField} "${extraNum}" for ${config.name} term ${termMatch[1]}`,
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
