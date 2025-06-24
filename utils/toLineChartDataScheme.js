import fs from 'fs'

let a = fs.readFileSync('./json/ratio45.json')
let b = fs.readFileSync('./json/ratio55.json')


let ratioDatas = JSON.parse(a);
// console.log(ratioDatas[1].ratios);

let toParse = ratioDatas[1].ratios
let parsed = toParse.map(each => {
    return {x: each.term, y: each.ratio}
})
// console.log(parsed);


fs.writeFileSync('./temp', JSON.stringify(parsed))