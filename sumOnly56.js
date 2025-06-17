import fs from 'fs'

let data = JSON.parse(fs.readFileSync('./json/sumList56.json'))
let data55 = JSON.parse(fs.readFileSync('./json/sumList55.json'))

const res = data.map(each => {
  return each.sum
})
const res55 = data55.map(each => {
  return each.sum
})

fs.writeFileSync('./sumonly56', JSON.stringify(res))
fs.writeFileSync('./sumonly55', JSON.stringify(res55))

let raw45 = JSON.parse(fs.readFileSync('./json/sumList45.json'))

const r = raw45.map(each => {
  return each.sum
})

fs.writeFileSync('./sumonly45', JSON.stringify(r))