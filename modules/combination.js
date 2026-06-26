import {
  filterJackpotsByCombinations,
  SIX_NUMBER_TRIPLES,
} from "./combinationUtils";

export default function isInclude(jackpotResults, jackpotResult, resultField = "jackpot") {
  return filterJackpotsByCombinations(
    jackpotResults,
    jackpotResult,
    SIX_NUMBER_TRIPLES,
    resultField,
  );
}
