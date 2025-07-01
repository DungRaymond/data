import fs from 'fs'

const d = JSON.parse(fs.readFileSync('./ringed.json'))

console.log(d["165"])