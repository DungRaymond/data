import {
  filterJackpotsByCombinations,
  SEVEN_NUMBER_TRIPLES,
} from "./combinationUtils";

export default function isInclude(jackpotResults, jackpotResult, resultField = "jackpot") {
  return filterJackpotsByCombinations(
    jackpotResults,
    jackpotResult,
    SEVEN_NUMBER_TRIPLES,
    resultField,
  );
}
