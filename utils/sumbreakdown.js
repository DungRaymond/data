import fs from 'fs';

const r45 = JSON.parse(fs.readFileSync('./json/reverb45.json'))
// const r55 = JSON.parse(fs.readFileSync('./sumonly55'))
// const r56 = JSON.parse(fs.readFileSync('./sumonly56'))

let big = {"145": []};

for(let each of r45) {
  const sum = Number(each.jackpot[0]) + Number(each.jackpot[1]) + 
              Number(each.jackpot[2]) + Number(each.jackpot[3]) + 
              Number(each.jackpot[4]) + Number(each.jackpot[5]);
  if(big[sum] == undefined) {
    big[sum] = [];
    big[sum].push(each.jackpot)
  } else {
    big[sum].push(each.jackpot)
  }
}

fs.writeFileSync('./json/sumbreakdown.json', JSON.stringify(big))

// file này chuyển raw thành tổng và nhóm các bộ số có chung tổng vào 1 array. 
// Biến `big` chứa toàn bộ tổng và các bộ số tạo thành nó và viết vào file sumbreakdown.

