import fs from "fs"

// const data = JSON.parse(fs.readFileSync('./json/reverb45.json'))

// const arr = data.map((item) => {
//   return item.jackpot
// })

// fs.writeFileSync("./jackpotOnly", JSON.stringify(arr))


const data = JSON.parse(fs.readFileSync('./jackpotOnly'))

console.log(data[5]);
