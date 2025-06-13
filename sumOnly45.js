import fs from 'fs'

let data = JSON.parse(fs.readFileSync('./json/sumList45.json'))

const res = data.map(each => {
  return each.sum
})

fs.writeFileSync('./sumonly45', JSON.stringify(res))