import fs from 'fs'

let data = JSON.parse(fs.readFileSync('./json/sumList56.json'))

const res = data.map(each => {
  return each.sum
})

fs.writeFileSync('./sumonly56', JSON.stringify(res))