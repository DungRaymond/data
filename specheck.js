import fs from 'fs'

function countSpecialWithNumbers(filePath, chosenNumbers) {
    // Read and parse JSON
    const data = JSON.parse(fs.readFileSync(filePath, 'utf8'));

    // Initialize special counts (1–12)
    const specialCount = {};
    for (let i = 1; i <= 12; i++) {
        specialCount[i] = 0;
    }

    // Loop through each record
    data.forEach(entry => {
        // Check if any of the chosen numbers appear in jackpot
        const hasMatch = chosenNumbers.some(num =>
            entry.jackpot.includes(num)
        );

        if (hasMatch) {
            const specialNum = Number(entry.special);
            if (specialNum >= 1 && specialNum <= 12) {
                specialCount[specialNum]++;
            }
        }
    });

    return specialCount;
}

// Example usage
const chosen = [12,24,14,18,29]; // 5 numbers
const result = countSpecialWithNumbers('./json/reverb.35.json', chosen);
console.log(result);
