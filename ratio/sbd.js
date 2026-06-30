import fs from 'fs';
const r55 = JSON.parse(fs.readFileSync('./json/reverb.55.json'))


let ringedsum55 = 195;
let ringedsum45 = 138

let big55 = {};
let sums55 = {}

for(let each of r55) {
  const sum = Number(each.jackpot[0]) + Number(each.jackpot[1]) + 
              Number(each.jackpot[2]) + Number(each.jackpot[3]) + 
              Number(each.jackpot[4]) + Number(each.jackpot[5]);
  if(big55[sum] == undefined) {
    big55[sum] = [];
    big55[sum].push(each.jackpot)
    sums55[sum] = []
    sums55[sum].push({term: each.term, jackpot: each.jackpot})
  } else {
    big55[sum].push(each.jackpot)
    sums55[sum].push({term: each.term, jackpot: each.jackpot})
  }
}

// console.log(sums.length)

fs.writeFileSync('./json/sumbreakdown55.json', JSON.stringify(big55))
fs.writeFileSync('./ringed.json', JSON.stringify(sums55))

// file này chuyển raw thành tổng và nhóm các bộ số có chung tổng vào 1 array. 
// Biến `big` chứa toàn bộ tổng và các bộ số tạo thành nó và viết vào file sumbreakdown.


let bigSuper = {};
let sumsSuper = {}

for(let each of r55) {
  const sum = Number(each.ketqua[0]) + Number(each.ketqua[1]) +
              Number(each.ketqua[2]) + Number(each.ketqua[3]) +
              Number(each.ketqua[4]) + Number(each.ketqua[5]) +
              Number(each.ketqua[6]);
  if(bigSuper[sum] == undefined) {
    bigSuper[sum] = [];
    bigSuper[sum].push(each.ketqua)
    sumsSuper[sum] = []
    sumsSuper[sum].push({term: each.term, ketqua: each.ketqua})
  } else {
    bigSuper[sum].push(each.ketqua)
    sumsSuper[sum].push({term: each.term, ketqua: each.ketqua})
  }
}

fs.writeFileSync('./json/sumbreakdown.super.json', JSON.stringify(bigSuper))
fs.writeFileSync('./ringed.super.json', JSON.stringify(sumsSuper))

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

// console.log(sums45.length)

fs.writeFileSync('./json/sumbreakdown45.json', JSON.stringify(big45))
fs.writeFileSync('./ringed4.json', JSON.stringify(sums45))

// file này chuyển raw thành tổng và nhóm các bộ số có chung tổng vào 1 array. 
// Biến `big` chứa toàn bộ tổng và các bộ số tạo thành nó và viết vào file sumbreakdown.

const r35 = JSON.parse(fs.readFileSync('./json/reverb.35.json'))

let big35 = {};
let sums35 = {}

for(let each of r35) {
  const sum = Number(each.jackpot[0]) + Number(each.jackpot[1]) + 
              Number(each.jackpot[2]) + Number(each.jackpot[3]) + 
              Number(each.jackpot[4]);
  if(big35[sum] == undefined) {
    big35[sum] = [];
    big35[sum].push(each.jackpot)
    sums35[sum] = []
    sums35[sum].push({term: each.term, jackpot: each.jackpot})
    // if(sum == ringedsum45) {
    //   sums45.push({term: each.term, jackpot: each.jackpot})
    // }
    sums35
  } else {
    big35[sum].push(each.jackpot)
    sums35[sum].push({term: each.term, jackpot: each.jackpot})
    // if(sum == ringedsum45) {
    //   sums45.push({term: each.term, jackpot: each.jackpot})
    // }
  }
}

// console.log(sums45.length)

fs.writeFileSync('./json/sumbreakdown35.json', JSON.stringify(big35))
fs.writeFileSync('./ringed3.json', JSON.stringify(sums35))

// file này chuyển raw thành tổng và nhóm các bộ số có chung tổng vào 1 array. 
// Biến `big` chứa toàn bộ tổng và các bộ số tạo thành nó và viết vào file sumbreakdown.

