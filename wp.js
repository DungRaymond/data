// Your draw history
// const data = [
//     "09","08","09","07","05","07","01","09","08","06","08","03","05","07","10","07",
//     "06","08","08","12","12","12","05","08","01","08","07","06","10","08","03","05",
//     "06","02","09","02","07","01","02","09","11","11","10","01","03","05","05","02",
//     "05","08","07","01","07","11","08","06","08","01","11","05","08","03","02","03",
//     "06","02","09","11","11","10","12","09","10","11","01","10","04","09","07","11",
//     "06","11","10","12","07","03","03","01","05","11","01","12","10","03","08","04"
// ];
import fs from 'fs'
const data = JSON.parse(fs.readFileSync('./json/special35.json'))

// Step 1: Frequency count (equivalent to Counter)
const freq = {};
data.forEach(num => {
    freq[num] = (freq[num] || 0) + 1;
});

// Step 2: Recency (how many draws since last occurrence)
const recency = {};
Object.keys(freq).forEach(num => {
    const lastIndex = data.lastIndexOf(num);
    recency[num] = data.length - 1 - lastIndex; // 0 if it appeared last draw
});

// Step 3: Weighted score (tune weights as desired)
// More frequency and longer absence both increase the score
const scores = {};
Object.keys(freq).forEach(num => {
    scores[num] = freq[num] * 0.7 + recency[num] * 0.3;
});

// Step 4: Sort by score
const prediction = Object.entries(scores)
    .sort((a, b) => b[1] - a[1]); // Sort by score descending

// Show top candidates
prediction.forEach(([num, score]) => {
    console.log(`Number: ${num}, Frequency: ${freq[num]}, Recency: ${recency[num]}, Score: ${score.toFixed(2)}`);
});