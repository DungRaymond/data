// Function to find all combinations of 7 numbers that sum to target
function findSevenNumberCombinations(numbers, targetSum = 209) {
  const results = [];
  const n = numbers.length;
  
  // Recursive function to generate combinations
  function backtrack(start, currentCombination, currentSum, remaining) {
    // Base case: if we have 7 numbers
    if (currentCombination.length === 7) {
      if (currentSum === targetSum) {
        results.push([...currentCombination]);
      }
      return;
    }
    
    // Pruning: if remaining slots can't be filled or sum is impossible
    if (remaining === 0 || 
        currentCombination.length + (n - start) < 7 ||
        currentSum > targetSum) {
      return;
    }
    
    // Try each number starting from 'start' index
    for (let i = start; i < n; i++) {
      currentCombination.push(numbers[i]);
      backtrack(i + 1, currentCombination, currentSum + numbers[i], remaining - 1);
      currentCombination.pop();
    }
  }
  
  backtrack(0, [], 0, 7);
  return results;
}

// Optimized version for large arrays (stops at first solution)
function findFirstSevenNumberCombination(numbers, targetSum = 209) {
  const n = numbers.length;
  
  function backtrack(start, currentCombination, currentSum) {
    // Base case: if we have 7 numbers
    if (currentCombination.length === 7) {
      return currentSum === targetSum ? [...currentCombination] : null;
    }
    
    // Pruning
    if (currentCombination.length + (n - start) < 7 || currentSum > targetSum) {
      return null;
    }
    
    // Try each number starting from 'start' index
    for (let i = start; i < n; i++) {
      currentCombination.push(numbers[i]);
      const result = backtrack(i + 1, currentCombination, currentSum + numbers[i]);
      if (result) return result; // Return first valid combination found
      currentCombination.pop();
    }
    
    return null;
  }
  
  return backtrack(0, [], 0);
}

// Function to check if a specific combination sums to target
function checkCombinationSum(combination, targetSum = 209) {
  if (combination.length !== 7) {
    return {
      valid: false,
      message: `Invalid: Need exactly 7 numbers, got ${combination.length}`,
      sum: combination.reduce((a, b) => a + b, 0)
    };
  }
  
  const sum = combination.reduce((a, b) => a + b, 0);
  return {
    valid: sum === targetSum,
    message: sum === targetSum ? 
      `✓ Valid: ${combination.join(' + ')} = ${sum}` : 
      `✗ Invalid: ${combination.join(' + ')} = ${sum} (target: ${targetSum})`,
    sum: sum,
    combination: combination
  };
}

// Utility function to generate random test data
function generateTestArray(min = 1, max = 55, size = null) {
  const numbers = [];
  const actualMax = size || (max - min + 1);
  
  for (let i = min; i <= Math.min(max, min + actualMax - 1); i++) {
    numbers.push(i);
  }
  
  return numbers;
}

// Example usage and testing
console.log("=== 7-Number Sum Finder (Target: 209) ===\n");

// REPLACE THIS WITH YOUR STACK OF NUMBERS
const yourNumberStack = [49,44,51,9,11,14,33,12,40,21,29,1,52,45,34,42,43,31,3,41,46,5,38,13,47,30,24,18,20,50,15];

// Alternative examples of how to set your number stack:
// const yourNumberStack = [12, 25, 33, 41, 7, 19, 28, 36, 44, 8, 17, 23, 39, 45, 11, 29, 37, 43, 6, 14, 22, 30, 38, 46, 9, 18, 24, 32, 40, 48];
// const yourNumberStack = [5, 10, 15, 20, 25, 30, 35, 40, 45, 50, 55, 13, 26, 39, 52];
// const yourNumberStack = generateTestArray(1, 55); // Use this if you want 1-55 range

console.log(`Searching in your number stack (${yourNumberStack.length} numbers)...`);
console.log("Your numbers:", yourNumberStack);

// Find first combination (faster for large datasets)
const firstResult = findFirstSevenNumberCombination(yourNumberStack, 209);
if (firstResult) {
  console.log("First combination found:", firstResult);
  console.log("Sum:", firstResult.reduce((a, b) => a + b, 0));
} else {
  console.log("No combination found that sums to 209");
}

// Find ALL combinations (may take longer with large datasets)
console.log("\nFinding all possible combinations...");
const allResults = findSevenNumberCombinations(yourNumberStack, 209);
console.log(`Found ${allResults.length} total combinations that sum to 209`);

// Display first few combinations if any found
if (allResults.length > 0) {
  console.log("First few combinations:");
  allResults.slice(0, 5).forEach((combo, index) => {
    console.log(`  ${index + 1}: [${combo.join(', ')}] = ${combo.reduce((a, b) => a + b, 0)}`);
  });
  if (allResults.length > 5) {
    console.log(`  ... and ${allResults.length - 5} more combinations`);
  }
}

// Test with a smaller range for demonstration
const smallRange = generateTestArray(25, 35);
console.log("\nSearching in smaller range 25-35...");
const smallResults = findSevenNumberCombinations(smallRange, 209);
console.log(`Found ${smallResults.length} combinations in smaller range`);

// Test specific combinations
console.log("\n=== Testing Specific Combinations ===");

const testCombinations = [
  [25, 26, 27, 28, 29, 30, 34], // Sum: 199
  [26, 27, 28, 29, 30, 31, 38], // Sum: 209
  [20, 25, 28, 30, 32, 35, 39], // Sum: 209
];

testCombinations.forEach((combo, index) => {
  const result = checkCombinationSum(combo, 209);
  console.log(`Test ${index + 1}: ${result.message}`);
});

// Performance test function
function performanceTest() {
  console.log("\n=== Performance Test ===");
  const start = performance.now();
  
  // Test with different array sizes
  const testSizes = [20, 30, 40, 50];
  
  testSizes.forEach(size => {
    const testArray = generateTestArray(1, size);
    const testStart = performance.now();
    const result = findFirstSevenNumberCombination(testArray, 209);
    const testEnd = performance.now();
    
    console.log(`Array size ${size}: ${result ? 'Found' : 'Not found'} (${(testEnd - testStart).toFixed(2)}ms)`);
  });
  
  const end = performance.now();
  console.log(`Total performance test time: ${(end - start).toFixed(2)}ms`);
}

// Run performance test
performanceTest();

// Export functions for use in other modules
if (typeof module !== 'undefined' && module.exports) {
  module.exports = {
    findSevenNumberCombinations,
    findFirstSevenNumberCombination,
    checkCombinationSum,
    generateTestArray
  };
}