import fs from 'fs'

let data = JSON.parse(fs.readFileSync('./json/sumList.super.json'))
let data55 = JSON.parse(fs.readFileSync('./json/sumList.55.json'))
let raw45 = JSON.parse(fs.readFileSync('./json/sumList.45.json'))
let raw35 = JSON.parse(fs.readFileSync('./json/sumList.35.json'))

const res = data.map(each => {
  return each.sum
})
const res55 = data55.map(each => {
  return each.sum
})
const r = raw45.map(each => {
  return each.sum
})
const r35 = raw35.map(each => {
  return each.sum
})

fs.writeFileSync('./json/sumonly.super.json', JSON.stringify(res))
fs.writeFileSync('./json/sumonly55.json', JSON.stringify(res55))
fs.writeFileSync('./json/sumonly45.json', JSON.stringify(r))
fs.writeFileSync('./json/sumonly35.json', JSON.stringify(r35))


