import { getGameConfig } from "./lib/gameConfig.js";
import { runRetrainCli } from "./lib/evaluate.js";

try {
  await runRetrainCli(getGameConfig("645"));
} catch (error) {
  console.error(`Loi: ${error.message}`);
  process.exitCode = 1;
}
