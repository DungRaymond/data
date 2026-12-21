import { getGameConfig } from "./lib/gameConfig.js";
import { runRetrainCli } from "./lib/evaluate.js";
import { createSpecialHooks } from "./lib/special535.js";

const gameCfg = getGameConfig("535");
const specialHooks = createSpecialHooks(gameCfg);

try {
  await runRetrainCli(gameCfg, specialHooks);
} catch (error) {
  console.error(`Loi: ${error.message}`);
  process.exitCode = 1;
}
