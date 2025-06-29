import fs from 'fs';
const r55 = JSON.parse(fs.readFileSync('./json/reverb.55.json'))


let ringedsum55 = 195;
let ringedsum45 = 138

let big = {};
let sums = []

for(let each of r55) {
  const sum = Number(each.jackpot[0]) + Number(each.jackpot[1]) + 
              Number(each.jackpot[2]) + Number(each.jackpot[3]) + 
              Number(each.jackpot[4]) + Number(each.jackpot[5]);
  if(big[sum] == undefined) {
    big[sum] = [];
    big[sum].push(each.jackpot)
    if(sum == ringedsum55) {
      sums.push({term: each.term, jackpot: each.jackpot})
    }
  } else {
    big[sum].push(each.jackpot)
    if(sum == ringedsum55) {
      sums.push({term: each.term, jackpot: each.jackpot})
    }
  }
}

// console.log(sums.length)

fs.writeFileSync('./json/sumbreakdown55.json', JSON.stringify(big))
fs.writeFileSync('./ringed.json', JSON.stringify(sums))

// file này chuyển raw thành tổng và nhóm các bộ số có chung tổng vào 1 array. 
// Biến `big` chứa toàn bộ tổng và các bộ số tạo thành nó và viết vào file sumbreakdown.


const r45 = JSON.parse(fs.readFileSync('./json/reverb.45.json'))

let big45 = {};
let sums45 = {}

for(let each of r45) {
  const sum = Number(each.jackpot[0]) + Number(each.jackpot[1]) + 
              Number(each.jackpot[2]) + Number(each.jackpot[3]) + 
              Number(each.jackpot[4]) + Number(each.jackpot[5]);
  if(big45[sum] == undefined) {
    big45[sum] = [];
    big45[sum].push(each.jackpot)
    sums45[sum] = []
    sums45[sum].push({term: each.term, jackpot: each.jackpot})
    // if(sum == ringedsum45) {
    //   sums45.push({term: each.term, jackpot: each.jackpot})
    // }
    sums45
  } else {
    big45[sum].push(each.jackpot)
    sums45[sum].push({term: each.term, jackpot: each.jackpot})
    // if(sum == ringedsum45) {
    //   sums45.push({term: each.term, jackpot: each.jackpot})
    // }
  }
}

console.log(sums45.length)

fs.writeFileSync('./json/sumbreakdown45.json', JSON.stringify(big45))
fs.writeFileSync('./ringed4.json', JSON.stringify(sums45))

// file này chuyển raw thành tổng và nhóm các bộ số có chung tổng vào 1 array. 
// Biến `big` chứa toàn bộ tổng và các bộ số tạo thành nó và viết vào file sumbreakdown.

