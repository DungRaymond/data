import fs from 'fs'

// Generator for combinations of k elements from arr
function* combinations(arr, k, start = 0, combo = []) {
  if (combo.length === k) {
    yield combo;
    return;
  }
  for (let i = start; i <= arr.length - (k - combo.length); i++) {
    yield* combinations(arr, k, i + 1, combo.concat(arr[i]));
  }
}

// Check if array has 4 or more consecutive numbers
function hasFourConsecutive(nums) {
  let consecutiveCount = 1;
  for (let i = 1; i < nums.length; i++) {
    if (nums[i] === nums[i - 1] + 1) {
      consecutiveCount++;
      if (consecutiveCount >= 4) return true;
    } else {
      consecutiveCount = 1;
    }
  }
  return false;
}

async function generateForSum(targetSum) {
  const numbers = Array.from({ length: 55 }, (_, i) => i + 1);
  const k = 7;

  const stream = fs.createWriteStream('magicSumList.txt', { encoding: 'utf8' });
  stream.write(`All 7-number combinations from 1 to 55 with sum = ${targetSum}, excluding any with 4+ consecutive numbers\n\n`);

  let count = 0;
  for (const combo of combinations(numbers, k)) {
    if (hasFourConsecutive(combo)) continue;

    const sum = combo.reduce((a, b) => a + b, 0);
    if (sum === targetSum) {
      stream.write(`[${combo.join(', ')}]\n`);
      count++;
      if (count % 10000 === 0) {
        console.log(`Written ${count} valid combinations so far...`);
      }
    }
  }

  stream.end(() => {
    console.log(`Finished writing ${count} valid combinations with sum = ${targetSum} to magicSumList.txt`);
  });
}

// Replace 150 below with your desired sum between 64 and 304
generateForSum(150);
