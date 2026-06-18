import {
  filterJackpotsByCombinations,
  SIX_NUMBER_TRIPLES,
} from "./combinationUtils";

export default function isInclude(jackpotResults, jackpotResult) {
  return filterJackpotsByCombinations(
    jackpotResults,
    jackpotResult,
    SIX_NUMBER_TRIPLES,
  );
}
