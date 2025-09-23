import fs from 'fs'

// Configuration
const mustHave = [26,32,18];
const excluded = new Set([51,41,29,25,21,8,43,19]);
const totalSum = 193;
const totalCount = 6;

// Create candidate pool
const pool = [];
for (let i = 1; i <= 55; i++) {
  if (!excluded.has(i) && !mustHave.includes(i)) {
    pool.push(i);
  }
}

// Helper: get combinations
function getCombinations(arr, k) {
  const results = [];

  function backtrack(start, path) {
    if (path.length === k) {
      results.push([...path]);
      return;
    }
    for (let i = start; i < arr.length; i++) {
      path.push(arr[i]);
      backtrack(i + 1, path);
      path.pop();
    }
  }

  backtrack(0, []);
  return results;
}

// Find valid sets
const needed = totalCount - mustHave.length;
const combos = getCombinations(pool, needed);
const validSets = combos
  .map(c => [...mustHave, ...c])
  .filter(set => set.reduce((a, b) => a + b, 0) === totalSum);

// Save results
// fs.writeFileSync('results.json', JSON.stringify(validSets, null, 2));
const formatted = validSets.map(set => JSON.stringify(set)).join('\n');
fs.writeFileSync('results.txt', formatted);
console.log(`Saved ${validSets.length} valid sets to results.txt`);


