export function generateTripleIndexCombinations(count) {
  const combinations = [];

  for (let first = 0; first < count - 2; first += 1) {
    for (let second = first + 1; second < count - 1; second += 1) {
      for (let third = second + 1; third < count; third += 1) {
        combinations.push([first, second, third]);
      }
    }
  }

  return combinations;
}

export const SIX_NUMBER_TRIPLES = generateTripleIndexCombinations(6);
export const SEVEN_NUMBER_TRIPLES = generateTripleIndexCombinations(7);

const TRIPLE_CACHE = new Map([
  [6, SIX_NUMBER_TRIPLES],
  [7, SEVEN_NUMBER_TRIPLES],
]);

function getTripleCombinationsForLength(length) {
  if (!TRIPLE_CACHE.has(length)) {
    TRIPLE_CACHE.set(length, generateTripleIndexCombinations(length));
  }
  return TRIPLE_CACHE.get(length);
}

export function filterJackpotsByCombinations(
  jackpotResults = [],
  jackpotResult = [],
  combinations = null,
  resultField = "jackpot",
) {
  if (!Array.isArray(jackpotResult) || jackpotResult.length < 3) {
    return [];
  }

  const len = jackpotResult.length;
  const expectedCount = (len * (len - 1) * (len - 2)) / 6;
  const useProvided =
    Array.isArray(combinations) &&
    combinations.length === expectedCount &&
    combinations.every(
      (combo) =>
        Array.isArray(combo) &&
        combo.length === 3 &&
        combo.every((idx) => Number.isInteger(idx) && idx >= 0 && idx < len),
    );
  const activeCombinations = useProvided
    ? combinations
    : getTripleCombinationsForLength(len);

  return activeCombinations.map((combination) => {
    const selectedNumbers = combination.map((index) => jackpotResult[index]);
    const filtered = jackpotResults.filter((item) =>
      selectedNumbers.every((number) => item?.[resultField]?.includes(number)),
    );

    return {
      comb: selectedNumbers,
      filtered,
    };
  });
}
