import fs from "fs"

const raw35 = JSON.parse(fs.readFileSync('./json/reverb.35.json'));

let specialOnly = [];
for(let i = 0; i < raw35.length; i++) {
  specialOnly.push(raw35[i].special)
}

console.log(specialOnly)