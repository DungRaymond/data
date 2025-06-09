import fs from 'fs'

let rev45 = JSON.parse(fs.readFileSync('./json/reverb45.json'))


let arr = rev45.map(each => {
    return {term: each.term, sum: Number(each.jackpot[0]) + Number(each.jackpot[1]) + Number(each.jackpot[2]) + Number(each.jackpot[3]) + Number(each.jackpot[4]) + Number(each.jackpot[5])}
})

fs.writeFileSync('./json/sumList.json', JSON.stringify(arr))