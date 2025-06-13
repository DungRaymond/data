function findSixNumbersSum136(numbers) {
    const results = [];
    const n = numbers.length;
    
    // Generate all combinations of 6 numbers from the array
    function generateCombinations(arr, start, combo, target) {
        // If we have 6 numbers, check if they sum to target
        if (combo.length === 6) {
            const sum = combo.reduce((a, b) => a + b, 0);
            if (sum === target) {
                results.push([...combo]);
            }
            return;
        }
        
        // Generate combinations recursively
        for (let i = start; i < arr.length; i++) {
            combo.push(arr[i]);
            generateCombinations(arr, i + 1, combo, target);
            combo.pop();
        }
    }
    
    generateCombinations(numbers, 0, [], 136);
    return results;
}

// Example usage:
import fs from 'fs';
const numberArray = [19,44,27,4,37,15,32,35,43,23,29];

let output = "";
output += `Array: [${numberArray.join(', ')}]\n`;
output += "Finding combinations of 6 numbers that sum to 136...\n\n";

const combinations = findSixNumbersSum136(numberArray);

// Unsorted results, don't use
if (combinations.length > 0) {
    // output += `Found ${combinations.length} combination(s):\n`;
    // combinations.forEach((combo, index) => {
    //     const sum = combo.reduce((a, b) => a + b, 0);
    //     output += `${index + 1}: [${combo.join(', ')}] = ${sum}\n`;
    // });
} else {
    output += "No combinations found that sum to 136\n";
}

// Alternative optimized version with early termination
function findSixNumbersSum136Optimized(numbers) {
    const results = [];
    const sortedNumbers = [...numbers].sort((a, b) => a - b);
    
    function backtrack(start, combo, currentSum, target) {
        // Early termination conditions
        if (currentSum > target) return;
        if (combo.length === 6) {
            if (currentSum === target) {
                results.push([...combo]);
            }
            return;
        }
        
        const remaining = 6 - combo.length;
        
        for (let i = start; i < sortedNumbers.length; i++) {
            // Skip if we don't have enough numbers left
            if (sortedNumbers.length - i < remaining) break;
            
            // Skip if minimum possible sum exceeds target
            const minSum = currentSum + sortedNumbers[i] * remaining;
            if (minSum > target) break;
            
            // Skip if maximum possible sum is less than target
            const maxSum = currentSum + sortedNumbers.slice(-remaining).reduce((a, b) => a + b, 0);
            if (maxSum < target) continue;
            
            combo.push(sortedNumbers[i]);
            backtrack(i + 1, combo, currentSum + sortedNumbers[i], target);
            combo.pop();
        }
    }
    
    backtrack(0, [], 0, 136);
    return results;
}

output += "\n--- Using Optimized Version ---\n";
const optimizedResults = findSixNumbersSum136Optimized(numberArray);
output += `Optimized version found ${optimizedResults.length} combination(s)\n`;
optimizedResults.forEach((combo, index) => {
    const sum = combo.reduce((a, b) => a + b, 0);
    output += `${index + 1}: [${combo.join(', ')}] = ${sum}\n`;
});

// Write all output to file named 'abc'
fs.writeFileSync('abc', output);
console.log("Results written to file 'abc'");