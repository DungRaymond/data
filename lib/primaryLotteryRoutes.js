import dataLength from "../json/dataLength.json";
import { getPrimaryLotteryViewData } from "./lotteryData";

const PAGE_CACHE_CONTROL =
  "public, s-maxage=300, stale-while-revalidate=3600";

export const PRIMARY_GAME_CONFIG = {
  lotto: {
    code: "535",
    stats: {
      message: "lotto",
      title: "Lotto Statistics",
      maxNumber: 35,
      pickLimit: 10,
      firstOffset: 0,
      secondOffset: 0,
      lastWindow: 15,
      resultField: "ketqua",
      chartWidth: "2040px",
      chartHeight: "46vh",
      aspectRatio: 1,
      totalColor: "rgb(24, 61, 61, 0.8)",
      lastColor: "rgb(154, 59, 59, 0.9)",
      hideTotal: false,
    },
    combo: {
      message: "lotto",
      title: "Lotto combo",
      maxNumber: 35,
      comboCount: 5,
      defaultSum: 85.5,
    },
    frequency: {
      message: "lotto",
      title: "Lotto Frequency",
      defaultSum: 85.5,
      maxNumber: 35,
    },
    filter: {
      message: "lotto",
      title: "Lotto Filter",
      maxNumber: 35,
      inputCount: 5,
      minimumMatches: 3,
    },
    kmean: {
      message: "lotto",
      title: "Lotto Kmean",
      heading: "Lotto Sum Analysis",
      threshold: 91,
      defaultWindow: 240,
      avgWindow: 200,
      gaussianWindow: 420,
      gaussianMin: 47,
      gaussianMax: 234,
    },
  },
  mega: {
    code: "645",
    stats: {
      message: "mega",
      title: "Mega Statistics",
      maxNumber: 45,
      pickLimit: 15,
      firstOffset: 15,
      secondOffset: 23,
      lastWindow: 30,
      resultField: "jackpot",
      chartWidth: "1680px",
      chartHeight: "50vh",
      aspectRatio: 4,
      totalColor: "rgba(47, 94, 249, 0.9)",
      lastColor: "rgba(208, 9, 241, 1)",
      hideTotal: true,
    },
    combo: {
      message: "mega",
      title: "Combo Mega",
      maxNumber: 45,
      comboCount: 6,
      defaultSum: 137,
    },
    frequency: {
      message: "mega",
      title: "Mega Frequency",
      defaultSum: 137,
      maxNumber: 45,
    },
    filter: {
      message: "mega",
      title: "Mega Filter",
      maxNumber: 45,
      inputCount: 6,
      minimumMatches: 3,
    },
    kmean: {
      message: "mega",
      title: "Mega Kmean",
      heading: "Mega Sum Analysis",
      threshold: 138,
      defaultWindow: 260,
      avgWindow: 200,
      gaussianWindow: 420,
      gaussianMin: 47,
      gaussianMax: 234,
    },
  },
  power: {
    code: "655",
    stats: {
      message: "power",
      title: "Power Statistics",
      maxNumber: 55,
      pickLimit: 18,
      firstOffset: 21,
      secondOffset: 31,
      lastWindow: 18,
      resultField: "jackpot",
      chartWidth: "2040px",
      chartHeight: "46vh",
      aspectRatio: 1,
      totalColor: "rgb(24, 61, 61, 0.8)",
      lastColor: "rgb(154, 59, 59, 0.9)",
      hideTotal: false,
    },
    combo: {
      message: "power",
      title: "Combo Power",
      maxNumber: 55,
      comboCount: 6,
      defaultSum: 175,
    },
    frequency: {
      message: "power",
      title: "Power Frequency",
      defaultSum: 175,
      maxNumber: 55,
    },
    filter: {
      message: "power",
      title: "Power Filter",
      maxNumber: 55,
      inputCount: 6,
      minimumMatches: 3,
    },
    kmean: {
      message: "power",
      title: "Power Kmean",
      heading: "Power Sum Analysis",
      threshold: 168,
      defaultWindow: 260,
      avgWindow: 200,
      gaussianWindow: 420,
      gaussianMin: 52,
      gaussianMax: 288,
    },
  },
  super: {
    code: "655",
    stats: {
      message: "super",
      title: "Super Statistics",
      maxNumber: 55,
      pickLimit: 18,
      firstOffset: 21,
      secondOffset: 31,
      lastWindow: 39,
      resultField: "ketqua",
      chartWidth: "2040px",
      chartHeight: "46vh",
      aspectRatio: 1,
      totalColor: "rgb(24, 61, 61, 0.8)",
      lastColor: "rgb(154, 59, 59, 0.9)",
      hideTotal: false,
    },
    combo: {
      message: "super",
      title: "Combo Super",
      maxNumber: 55,
      comboCount: 7,
      searchCount: 7,
      defaultSum: 175,
      resultField: "ketqua",
    },
    frequency: {
      message: "super",
      title: "Super Frequency",
      defaultSum: 175,
      maxNumber: 55,
    },
    kmean: {
      message: "super",
      title: "Super Kmean",
      heading: "Super Sum Analysis",
      threshold: 196,
      defaultWindow: 260,
      avgWindow: 200,
      gaussianWindow: 420,
      gaussianMin: 28,
      gaussianMax: 385,
    },
  },
};

export function primaryConfig(game, view, routePrefix = "/graph") {
  const gameConfig = PRIMARY_GAME_CONFIG[game];
  if (!gameConfig?.[view]) return null;

  const isLegacy = routePrefix === "/graph/legacy" || routePrefix === "/legacy";

  return {
    ...gameConfig[view],
    code: gameConfig.code,
    route: game,
    routePrefix,
    hasFilter: Boolean(gameConfig.filter),
    homePath: routePrefix || "/graph",
    homeLabel: isLegacy ? "← Legacy" : "← Graph",
    numbersField: game === "super" ? "ketqua" : "jackpot",
  };
}

export function legacyPath(game, view) {
  if (view !== "stats") {
    if (view === "filter" && !PRIMARY_GAME_CONFIG[game]?.filter) {
      return "/graph/legacy";
    }
    return `/graph/legacy/${game}/${view}`;
  }
  const length = dataLength[game] || 0;
  const window = PRIMARY_GAME_CONFIG[game]?.stats.lastWindow || 30;
  return `/graph/legacy/${game}/0-${Math.max(0, length - window)}-${length}`;
}

export async function getPrimaryServerSideProps(game, view, context) {
  const config = primaryConfig(game, view);
  if (!config) return { notFound: true };

  const startedAt = Date.now();
  const fallbackPath = legacyPath(game, view);
  const fallbackLabel = "Mở bản Legacy";

  try {
    const viewData = await getPrimaryLotteryViewData(config.message, view);
    const props = {
      config,
      legacyPath: fallbackPath,
      fallbackLabel,
      ...viewData,
    };

    context?.res?.setHeader("Cache-Control", PAGE_CACHE_CONTROL);
    context?.res?.setHeader(
      "Server-Timing",
      `lottery-data;dur=${Date.now() - startedAt}`,
    );

    return { props };
  } catch (error) {
    console.error(`Primary ${game}/${view} route error:`, error);
    context?.res?.setHeader("Cache-Control", "private, no-store");
    context?.res?.setHeader("Retry-After", "30");
    return {
      props: {
        config,
        error: "SUPABASE_UNAVAILABLE",
        legacyPath: fallbackPath,
        fallbackLabel,
      },
    };
  }
}
