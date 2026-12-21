import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { fetchLotteryRows, upsertLotteryRows } from '../lib/supabaseRest.js';

const ROOT_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const BATCH_SIZE = 500;
const RECENT_TERM_COUNT = 100;

const SOURCES = [
  {
    code: '535',
    file: 'reverb.35.json',
    mainCount: 5,
    maxNumber: 35,
    extraField: 'special',
    extraMax: 12,
    extraMustBeDistinct: false,
  },
  {
    code: '645',
    file: 'reverb.45.json',
    mainCount: 6,
    maxNumber: 45,
  },
  {
    code: '655',
    file: 'reverb.55.json',
    mainCount: 6,
    maxNumber: 55,
    extraField: 'magicnum',
    extraMax: 55,
    extraMustBeDistinct: true,
  },
];

function loadEnvFile(fileName) {
  const filePath = path.join(ROOT_DIR, fileName);
  if (!fs.existsSync(filePath)) return;

  fs.readFileSync(filePath, 'utf8')
    .split(/\r?\n/)
    .forEach((line) => {
      const match = line.match(/^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)\s*$/);
      if (!match || process.env[match[1]]) return;
      const value = match[2].replace(/^(['"])(.*)\1$/, '$2');
      process.env[match[1]] = value;
    });
}

function parseDate(value, context) {
  const match = String(value).match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
  if (!match) throw new Error(`${context}: invalid date ${value}`);

  const [, day, month, year] = match;
  const iso = `${year}-${month}-${day}`;
  const date = new Date(`${iso}T00:00:00Z`);
  if (
    Number.isNaN(date.getTime())
    || date.getUTCFullYear() !== Number(year)
    || date.getUTCMonth() + 1 !== Number(month)
    || date.getUTCDate() !== Number(day)
  ) {
    throw new Error(`${context}: invalid date ${value}`);
  }
  return iso;
}

function mapDraw(source, draw, index) {
  const context = `${source.file}[${index}]`;
  const term = Number(draw.term);
  const mainNumbers = draw.jackpot?.map(Number);
  const extraNumber = source.extraField ? Number(draw[source.extraField]) : null;

  if (!Number.isInteger(term) || term <= 0) {
    throw new Error(`${context}: invalid term ${draw.term}`);
  }
  if (!Array.isArray(mainNumbers) || mainNumbers.length !== source.mainCount) {
    throw new Error(`${context}: invalid jackpot length`);
  }
  if (
    mainNumbers.some((number) => !Number.isInteger(number) || number < 1 || number > source.maxNumber)
  ) {
    throw new Error(`${context}: jackpot contains an invalid number`);
  }
  if (new Set(mainNumbers).size !== source.mainCount) {
    throw new Error(`${context}: jackpot contains duplicate numbers`);
  }
  const sorted = [...mainNumbers].sort((a, b) => a - b);
  if (sorted.some((number, numberIndex) => number !== mainNumbers[numberIndex])) {
    throw new Error(`${context}: jackpot must be sorted`);
  }
  if (
    source.extraField
    && (!Number.isInteger(extraNumber) || extraNumber < 1 || extraNumber > source.extraMax)
  ) {
    throw new Error(`${context}: invalid ${source.extraField}`);
  }
  if (source.extraMustBeDistinct && mainNumbers.includes(extraNumber)) {
    throw new Error(`${context}: ${source.extraField} duplicates a jackpot number`);
  }

  return {
    game_code: source.code,
    term,
    draw_date: parseDate(draw.date, context),
    main_numbers: mainNumbers,
    extra_number: extraNumber,
  };
}

async function migrateSource(source, migrateAll = false) {
  const filePath = path.join(ROOT_DIR, 'json', source.file);
  const raw = JSON.parse(fs.readFileSync(filePath, 'utf8'));
  const rows = raw.map((draw, index) => mapDraw(source, draw, index));
  if (!rows.length) {
    return { game: source.code, rows: 0 };
  }

  const terms = new Set(rows.map(({ term }) => term));
  if (terms.size !== rows.length) {
    throw new Error(`${source.file}: duplicate terms found`);
  }

  const latestTerm = Math.max(...rows.map(({ term }) => term));
  const recentRows = migrateAll
    ? rows
    : rows.filter((row) => row.term > latestTerm - RECENT_TERM_COUNT);

  for (let offset = 0; offset < recentRows.length; offset += BATCH_SIZE) {
    await upsertLotteryRows(recentRows.slice(offset, offset + BATCH_SIZE));
  }

  const storedRows = await fetchLotteryRows(source.code);
  const storedByTerm = new Map(storedRows.map((row) => [Number(row.term), row]));
  const missingOrChanged = recentRows.filter((row) => {
    const stored = storedByTerm.get(row.term);
    const storedExtra = stored?.extra_number == null ? null : Number(stored.extra_number);
    const rowExtra = row.extra_number == null ? null : Number(row.extra_number);
    return !stored
      || stored.draw_date !== row.draw_date
      || storedExtra !== rowExtra
      || JSON.stringify(stored.main_numbers.map(Number)) !== JSON.stringify(row.main_numbers);
  });

  if (missingOrChanged.length) {
    throw new Error(`${source.code}: ${missingOrChanged.length} rows failed verification`);
  }

  return { game: source.code, rows: recentRows.length };
}

loadEnvFile('.env.local');
loadEnvFile('.env');

const migrateAll = process.argv.includes('--all');
const results = [];
for (const source of SOURCES) {
  results.push(await migrateSource(source, migrateAll));
}

console.log(JSON.stringify({ migrated: results }, null, 2));
