import { getGameConfig } from "./lib/gameConfig.js";
import { runPoolNnCli } from "./lib/poolnn.js";

try {
  runPoolNnCli(getGameConfig("535"), {
    defaultPoolSize: 14,
    recentFreqWindow: 6,
    hotCounts: [2, 3],
  });
} catch (error) {
  console.error(`Loi: ${error.message}`);
  process.exitCode = 1;
}
