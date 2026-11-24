import { getGameConfig } from "./lib/gameConfig.js";
import { runPoolNnCli } from "./lib/poolnn.js";

try {
  runPoolNnCli(getGameConfig("655"), {
    defaultPoolSize: 16,
    recentFreqWindow: 10,
    hotCounts: [2, 3, 4],
    defaultMaxOverlap: 4,
  });
} catch (error) {
  console.error(`Loi: ${error.message}`);
  process.exitCode = 1;
}
