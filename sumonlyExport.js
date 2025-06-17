import { promises as fs } from 'fs';

const r45 = JSON.parse(fs.readFileSync('./sumonly45'))
const r55 = JSON.parse(fs.readFileSync('./sumonly55'))
const r56 = JSON.parse(fs.readFileSync('./sumonly56'))

export {r45, r55, r56}