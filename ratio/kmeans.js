import fs from 'fs'

let rev45 = JSON.parse(fs.readFileSync('./json/reverb.45.json'))
let rev55 = JSON.parse(fs.readFileSync('./json/reverb.55.json'))
let rev35 = JSON.parse(fs.readFileSync('./json/reverb.35.json'))


let arr35 = rev35.map(each => {
    return {term: each.term, sum: Number(each.jackpot[0]) + Number(each.jackpot[1]) + Number(each.jackpot[2]) + 
                                    Number(each.jackpot[3]) + Number(each.jackpot[4])}
})
let sum35 = 0;
let arr535 = [];
for(let [index, obj] of arr35.entries()) {
    sum35 += Number(obj.sum);
    arr535.push({term: obj.term, sumAvg: sum35/(Number(index) + 1)})
}

fs.writeFileSync('./json/sumList.35.json', JSON.stringify(arr35))
fs.writeFileSync('./json/sumAvg35.json', JSON.stringify(arr535))


let arr = rev45.map(each => {
    return {term: each.term, sum: Number(each.jackpot[0]) + Number(each.jackpot[1]) + Number(each.jackpot[2]) + 
                                    Number(each.jackpot[3]) + Number(each.jackpot[4]) + Number(each.jackpot[5])}
})
let sum45 = 0;
let arr2 = [];
for(let [index, obj] of arr.entries()) {
    sum45 += Number(obj.sum);
    arr2.push({term: obj.term, sumAvg: sum45/(Number(index) + 1)})
}

fs.writeFileSync('./json/sumList.45.json', JSON.stringify(arr))
fs.writeFileSync('./json/sumAvg45.json', JSON.stringify(arr2))

let ar = rev55.map(each => {
    return {term: each.term, sum:   Number(each.ketqua[0]) + Number(each.ketqua[1]) + 
                                    Number(each.ketqua[2]) + Number(each.ketqua[3]) + Number(each.ketqua[4]) + 
                                    Number(each.ketqua[5]) + Number(each.ketqua[6])}
})
let sumSuper = 0;
let ar2 = [];
for(let [index, obj] of ar.entries()) {
    sumSuper += Number(obj.sum);
    ar2.push({term: obj.term, sumAvg: sumSuper/(Number(index) + 1)})
}

fs.writeFileSync('./json/sumList.super.json', JSON.stringify(ar))
fs.writeFileSync('./json/sumAvg.super.json', JSON.stringify(ar2))

let a = rev55.map(each => {
    return {term: each.term, sum:   Number(each.jackpot[0]) + Number(each.jackpot[1]) + 
                                    Number(each.jackpot[2]) + Number(each.jackpot[3]) + 
                                    Number(each.jackpot[4]) + Number(each.jackpot[5])}
})
let sum55 = 0;
let a2 = [];
for(let [index, obj] of a.entries()) {
    sum55 += Number(obj.sum);
    a2.push({term: obj.term, sumAvg: sum55/(Number(index) + 1)})
}

fs.writeFileSync('./json/sumList.55.json', JSON.stringify(a))
fs.writeFileSync('./json/sumAvg55.json', JSON.stringify(a2))
