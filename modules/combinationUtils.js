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

export function filterJackpotsByCombinations(
  jackpotResults = [],
  jackpotResult = [],
  combinations = SIX_NUMBER_TRIPLES,
  resultField = "jackpot",
) {
  return combinations.map((combination) => {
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
