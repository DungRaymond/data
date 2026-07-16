import { fetchLotteryRows } from './supabaseRest.js';

const GAME_CONFIG = {
  lotto: { code: '535', maxNumber: 35, ratioInterval: 1, ratioAfter: 0 },
  mega: { code: '645', maxNumber: 45, ratioInterval: 15, ratioAfter: 440 },
  power: { code: '655', maxNumber: 55, ratioInterval: 25, ratioAfter: 440 },
  super: { code: '655', maxNumber: 55, ratioInterval: 20, ratioAfter: 375 },
};

const DATA_CACHE_TTL = 4 * 60 * 1000;
const rowsCache = new Map();

const padNumber = (number) => String(Number(number)).padStart(2, '0');
const padTerm = (term) => String(Number(term)).padStart(5, '0');

function formatDate(date) {
  const [year, month, day] = String(date).slice(0, 10).split('-');
  return `${day}/${month}/${year}`;
}

function configFor(message) {
  const config = GAME_CONFIG[message];
  if (!config) {
    const error = new Error('Invalid message value');
    error.statusCode = 400;
    throw error;
  }
  return config;
}

function drawNumbers(message, row) {
  const main = row.main_numbers.map(Number);
  return message === 'super' ? [...main, Number(row.extra_number)] : main;
}

function rawLog(rows) {
  return rows.map((row) => {
    const jackpot = row.main_numbers.map(padNumber);
    const base = {
      date: formatDate(row.draw_date),
      term: padTerm(row.term),
    };

    if (row.game_code === '535') {
      const special = padNumber(row.extra_number);
      return { ...base, ketqua: [...jackpot, special], jackpot, special };
    }

    if (row.game_code === '655') {
      const magicnum = padNumber(row.extra_number);
      return { ...base, ketqua: [...jackpot, magicnum], jackpot, magicnum };
    }

    return { ...base, jackpot };
  });
}

function countLog(message, rows) {
  const { maxNumber } = configFor(message);
  let stat = Array(maxNumber).fill(0);
  const result = [{ stat: [...stat] }];

  rows.forEach((row) => {
    stat = [...stat];
    drawNumbers(message, row).forEach((number) => {
      stat[number - 1] += 1;
    });
    result.push({ stat });
  });

  return result;
}

function duoList(message, rows) {
  const { maxNumber } = configFor(message);
  const matrix = Array.from({ length: maxNumber }, () => Array(maxNumber).fill(0));

  rows.forEach((row) => {
    const numbers = drawNumbers(message, row);
    numbers.forEach((pivot) => {
      numbers.forEach((number) => {
        matrix[pivot - 1][number - 1] += 1;
      });
    });
  });

  return matrix.map((counts, pivotIndex) => ({
    modePivot: padNumber(pivotIndex + 1),
    modeList: counts.map((count, numberIndex) => ({
      number: padNumber(numberIndex + 1),
      count,
    })),
  }));
}

function ratioList(message, rows) {
  const { maxNumber, ratioInterval, ratioAfter } = configFor(message);
  const counts = countLog(message, rows);
  const result = Array.from({ length: maxNumber }, (_, index) => ({
    number: index + 1,
    ratios: [],
  }));

  counts.forEach(({ stat }, index) => {
    const term = index + 1;
    if (term % ratioInterval !== 0 || term <= ratioAfter) return;

    stat.forEach((count, numberIndex) => {
      result[numberIndex].ratios.push({ term, ratio: count / term });
    });
  });

  return result;
}

function sumList(message, rows) {
  return rows.map((row) => ({
    term: padTerm(row.term),
    sum: drawNumbers(message, row).reduce((total, number) => total + number, 0),
  }));
}

function averageSumList(message, rows) {
  let total = 0;
  return sumList(message, rows).map((item, index) => {
    total += item.sum;
    return { term: item.term, sumAvg: total / (index + 1) };
  });
}

function sumBreakdown(message, rows) {
  const result = {};

  rows.forEach((row) => {
    const numbers = drawNumbers(message, row);
    const sum = numbers.reduce((total, number) => total + number, 0);
    result[sum] ||= [];
    result[sum].push(numbers.map(padNumber));
  });

  return result;
}

export function buildLotteryPayload(operation, message, rows) {
  switch (operation) {
    case 'getrawlog':
      return rawLog(rows);
    case 'getcountlog':
      return countLog(message, rows);
    case 'getduo':
      return duoList(message, rows);
    case 'getratio':
      return ratioList(message, rows);
    case 'getavgsum':
      return averageSumList(message, rows);
    case 'getfullsumlist':
      return sumList(message, rows);
    case 'getonlysum':
      return sumList(message, rows).map(({ sum }) => sum);
    case 'getsumbreakdown':
      return sumBreakdown(message, rows);
    default: {
      const error = new Error('Unknown test API operation');
      error.statusCode = 404;
      throw error;
    }
  }
}

export function buildProcessedLotteryData(message, rows) {
  const fullsumlist = sumList(message, rows);
  let runningTotal = 0;

  return {
    getrawlog: rawLog(rows),
    getcountlog: countLog(message, rows),
    getduo: duoList(message, rows),
    getratio: ratioList(message, rows),
    getavgsum: fullsumlist.map((item, index) => {
      runningTotal += item.sum;
      return { term: item.term, sumAvg: runningTotal / (index + 1) };
    }),
    getfullsumlist: fullsumlist,
    getonlysum: fullsumlist.map(({ sum }) => sum),
    getsumbreakdown: sumBreakdown(message, rows),
  };
}

function cachePromise(cache, key, factory) {
  const cached = cache.get(key);

  if (cached && Date.now() - cached.createdAt < DATA_CACHE_TTL) {
    return cached.data;
  }

  const pending = Promise.resolve().then(factory);
  cache.set(key, { createdAt: Date.now(), data: pending });

  pending.catch(() => {
    if (cache.get(key)?.data === pending) cache.delete(key);
  });

  return pending;
}

function getLotteryRows(gameCode) {
  return cachePromise(rowsCache, gameCode, async () => {
    const rows = await fetchLotteryRows(gameCode);

    if (!rows.length) {
      const error = new Error(`No Supabase rows found for game ${gameCode}`);
      error.statusCode = 503;
      throw error;
    }

    const invalidRow = rows.find(
      (row) =>
        !Number.isInteger(Number(row.term)) ||
        !row.draw_date ||
        !Array.isArray(row.main_numbers) ||
        !row.main_numbers.length,
    );

    if (invalidRow) {
      const error = new Error(`Invalid Supabase row for game ${gameCode}`);
      error.statusCode = 502;
      throw error;
    }

    return rows;
  });
}

export async function getPrimaryLotteryViewData(message, view) {
  const config = configFor(message);
  const rows = await getLotteryRows(config.code);

  if (view === 'frequency') {
    return { sumBreakdown: sumBreakdown(message, rows) };
  }

  return { draws: rawLog(rows) };
}
