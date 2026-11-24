/**
 * Shared default training hyperparameters and per-game configuration table.
 */
export const HONEST_MODEL_NOTICE =
  "Luu y: walk-forward (xem docs/results_phase2_1.md) cho thay mo hinh khong khac ngau nhien; day chi la cong cu minh hoa.";

export const DEFAULT_HYPERPARAMS = {
  window: 1,
  hidden: 64,
  epochs: 30,
  epochs2: 50,
  lr: 0.02,
  start: 100,
  minMatch: 2,
  seed: 1,
  runs: 1,
};

export const GAME_CONFIGS = {
  535: {
    code: "535",
    logGame: "35",
    gameName: "LOTTO 5/35",
    acceptedGameNames: [
      "LOTTO 5/35",
      "LOTTO 5/35 (NN train 2 giai doan: train toan bo -> chon ky trung >= N so -> train lai)",
    ],
    mainMin: 1,
    mainMax: 35,
    mainCount: 5,
    specialMin: 1,
    specialMax: 12,
    hasSpecial: true,
    minDrawsTrain: 900,
    theoreticalOdds: 3_895_584,
    defaultData: "json/reverb.35.json",
    defaultModel: "models/pick535-retrain.json",
    defaultHoldout: 200,
    lockedTestFrom: "00878",
    lockedTestCount: 150,
    walkForwardStart: 400,
    printFooterOdds: false,
  },
  645: {
    code: "645",
    logGame: "45",
    gameName: "MEGA 6/45 (NN train 2 giai doan: train toan bo -> chon ky trung >= N so -> train lai)",
    acceptedGameNames: [
      "MEGA 6/45 (NN train 2 giai doan: train toan bo -> chon ky trung >= N so -> train lai)",
    ],
    mainMin: 1,
    mainMax: 45,
    mainCount: 6,
    hasSpecial: false,
    minDrawsTrain: 0,
    theoreticalOdds: 8_145_060,
    defaultData: "json/reverb.45.json",
    defaultModel: "models/pick45-retrain.json",
    defaultHoldout: 300,
    lockedTestFrom: "01393",
    lockedTestCount: 200,
    walkForwardStart: 500,
    printFooterOdds: false,
  },
  655: {
    code: "655",
    logGame: "55",
    gameName: "POWER 6/55 (NN train 2 giai doan: train toan bo -> chon ky trung >= N so -> train lai)",
    acceptedGameNames: [
      "POWER 6/55 (NN train 2 giai doan: train toan bo -> chon ky trung >= N so -> train lai)",
    ],
    mainMin: 1,
    mainMax: 55,
    mainCount: 6,
    hasSpecial: false,
    minDrawsTrain: 0,
    theoreticalOdds: 28_989_675,
    defaultData: "json/reverb.55.json",
    defaultModel: "models/pick55-retrain.json",
    defaultHoldout: 300,
    lockedTestFrom: "01228",
    lockedTestCount: 200,
    walkForwardStart: 500,
    printFooterOdds: true,
  },
};

/**
 * Look up a game configuration by code ("535", "645", or "655").
 */
export function getGameConfig(code) {
  const cfg = GAME_CONFIGS[code];
  if (!cfg) throw new Error(`Khong ho tro ma game: ${code}`);
  return cfg;
}
