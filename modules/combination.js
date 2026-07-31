import {
  filterJackpotsByCombinations,
  generateTripleIndexCombinations,
} from "./combinationUtils";

export default function isInclude(jackpotResults, jackpotResult, resultField = "jackpot") {
  return filterJackpotsByCombinations(
    jackpotResults,
    jackpotResult,
    generateTripleIndexCombinations(jackpotResult.length),
    resultField,
  );
}
