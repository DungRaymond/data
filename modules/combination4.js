import {
  filterJackpotsByCombinations,
  generateTripleIndexCombinations,
} from "./combinationUtils";

export default function isInclude4(jackpotResults, jackpotResult) {
  return filterJackpotsByCombinations(
    jackpotResults,
    jackpotResult,
    generateTripleIndexCombinations(jackpotResult.length),
  );
}
