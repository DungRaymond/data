import fs from 'fs';
import path from 'path';
import { isDeepStrictEqual } from 'util';
import { fileURLToPath } from 'url';
import {
  buildLotteryPayload,
  buildProcessedLotteryData,
} from '../lib/lotteryData.js';

const ROOT_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

const GAMES = {
  lotto: { code: '535', raw: 'reverb.35.json', extraField: 'special' },
  mega: { code: '645', raw: 'reverb.45.json' },
  power: { code: '655', raw: 'reverb.55.json', extraField: 'magicnum' },
  super: { code: '655', raw: 'reverb.55.json', extraField: 'magicnum' },
};

const EXPECTED_FILES = {
  getrawlog: {
    lotto: 'reverb.35.json',
    mega: 'reverb.45.json',
    power: 'reverb.55.json',
    super: 'reverb.55.json',
  },
  getcountlog: {
    lotto: 'data35.json',
    mega: 'data45.json',
    power: 'data55.json',
    super: 'data.super.json',
  },
  getduo: {
    lotto: 'modeList35.json',
    mega: 'modeList45.json',
    power: 'modeList55.json',
    super: 'modeList.super.json',
  },
  getratio: {
    lotto: 'ratio35.json',
    mega: 'ratio45.json',
    power: 'ratio55.json',
    super: 'ratio.super.json',
  },
  getavgsum: {
    lotto: 'sumAvg35.json',
    mega: 'sumAvg45.json',
    power: 'sumAvg55.json',
    super: 'sumAvg.super.json',
  },
  getfullsumlist: {
    lotto: 'sumList.35.json',
    mega: 'sumList.45.json',
    power: 'sumList.55.json',
    super: 'sumList.super.json',
  },
  getonlysum: {
    lotto: 'sumonly35.json',
    mega: 'sumonly45.json',
    power: 'sumonly55.json',
    super: 'sumonly.super.json',
  },
  getsumbreakdown: {
    lotto: 'sumbreakdown35.json',
    mega: 'sumbreakdown45.json',
    power: 'sumbreakdown55.json',
    super: 'sumbreakdown.super.json',
  },
};

function readJson(fileName) {
  return JSON.parse(fs.readFileSync(path.join(ROOT_DIR, 'json', fileName), 'utf8'));
}

function databaseRows(game) {
  const config = GAMES[game];
  return readJson(config.raw).map((draw) => ({
    game_code: config.code,
    term: Number(draw.term),
    draw_date: draw.date.split('/').reverse().join('-'),
    main_numbers: draw.jackpot.map(Number),
    extra_number: config.extraField ? Number(draw[config.extraField]) : null,
  }));
}

const failures = [];
const processedByGame = Object.fromEntries(
  Object.keys(GAMES).map((game) => [
    game,
    buildProcessedLotteryData(game, databaseRows(game)),
  ]),
);

for (const [operation, files] of Object.entries(EXPECTED_FILES)) {
  for (const [game, fileName] of Object.entries(files)) {
    const actual = buildLotteryPayload(operation, game, databaseRows(game));
    const processed = processedByGame[game][operation];
    const expected = readJson(fileName);
    if (
      !isDeepStrictEqual(actual, expected) ||
      !isDeepStrictEqual(processed, expected)
    ) {
      failures.push(`${operation}:${game}`);
    }
  }
}

if (failures.length) {
  throw new Error(`Transform mismatches: ${failures.join(', ')}`);
}

console.log('All Supabase transforms match the current JSON API payloads.');
