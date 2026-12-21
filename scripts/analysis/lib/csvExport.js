import fs from "node:fs";
import path from "node:path";

const WEEKDAY_LABELS = ["CN", "T2", "T3", "T4", "T5", "T6", "T7"];

/**
 * Parse a `"DD/MM/YYYY"` draw date string into UTC ISO date and weekday (`0=CN .. 6=T7`).
 */
export function parseDrawDate(dateStr) {
  const match = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(String(dateStr ?? "").trim());
  if (!match) {
    throw new Error(`Ngay khong dung dinh dang DD/MM/YYYY: "${dateStr}"`);
  }
  const dd = Number(match[1]);
  const mm = Number(match[2]);
  const yyyy = Number(match[3]);
  const utc = new Date(Date.UTC(yyyy, mm - 1, dd));
  if (
    utc.getUTCFullYear() !== yyyy ||
    utc.getUTCMonth() !== mm - 1 ||
    utc.getUTCDate() !== dd
  ) {
    throw new Error(`Ngay khong hop le: "${dateStr}"`);
  }
  const isoDate = `${String(yyyy).padStart(4, "0")}-${String(mm).padStart(2, "0")}-${String(dd).padStart(2, "0")}`;
  const weekday = utc.getUTCDay();
  return { isoDate, weekday, weekdayLabel: WEEKDAY_LABELS[weekday] };
}

/**
 * Load and validate normalized draw records for `gameCfg` from JSON.
 */
export function loadNormalizedGameDraws(gameCfg, dataPath) {
  const resolved = path.resolve(process.cwd(), dataPath ?? gameCfg.defaultData);
  const rawDraws = JSON.parse(fs.readFileSync(resolved, "utf8"));
  const { mainMin, mainMax, mainCount, hasSpecial, specialMin, specialMax } = gameCfg;

  return rawDraws.map((raw, idx) => {
    if (!Array.isArray(raw?.jackpot) || raw.jackpot.length !== mainCount) {
      throw new Error(`Ky tai index ${idx} khong co dung ${mainCount} so jackpot.`);
    }
    const main = raw.jackpot.map(Number).sort((a, b) => a - b);
    const uniqueMain = new Set(main);
    if (
      uniqueMain.size !== mainCount ||
      main.some((n) => !Number.isInteger(n) || n < mainMin || n > mainMax)
    ) {
      throw new Error(`Ky tai index ${idx} co day so chinh khong hop le.`);
    }

    let special;
    if (hasSpecial) {
      special = Number(raw.special);
      if (!Number.isInteger(special) || special < specialMin || special > specialMax) {
        throw new Error(`Ky tai index ${idx} co so dac biet khong hop le.`);
      }
    }

    const extra = raw.magicnum !== undefined ? Number(raw.magicnum) : special;
    const dateInfo = parseDrawDate(raw.date);

    return {
      term: String(raw.term ?? ""),
      date: String(raw.date ?? ""),
      isoDate: dateInfo.isoDate,
      weekday: dateInfo.weekday,
      weekdayLabel: dateInfo.weekdayLabel,
      main,
      ...(special !== undefined ? { special } : {}),
      ...(extra !== undefined && Number.isInteger(extra) ? { extra } : {}),
    };
  });
}

function formatNum(n) {
  return String(n).padStart(2, "0");
}

/**
 * Export normalized draws to `vietlott_<code >.csv` inside `outDir`.
 */
export function exportGameToCsv(gameCfg, draws, outDir = "data/csv") {
  const resolvedDir = path.resolve(process.cwd(), outDir);
  fs.mkdirSync(resolvedDir, { recursive: true });
  const filePath = path.join(resolvedDir, `vietlott_${gameCfg.code}.csv`);

  const lines = ["date,iso_date,weekday,term,game,main_numbers,extra_number"];
  for (const d of draws) {
    const mainStr = d.main.map(formatNum).join("-");
    const extraStr = d.extra !== undefined ? formatNum(d.extra) : "";
    lines.push(
      `${d.date},${d.isoDate},${d.weekdayLabel},${d.term},${gameCfg.code},${mainStr},${extraStr}`,
    );
  }
  fs.writeFileSync(filePath, `${lines.join("\n")}\n`, "utf8");
  return { filePath, rowCount: draws.length };
}
