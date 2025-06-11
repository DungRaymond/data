import fs from 'fs';

const data55 = JSON.parse(fs.readFileSync('./json/reverb55.json'))

let temp = [0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0]
fs.writeFileSync('./json/data56.json', "{\n\t\"stat\": " + JSON.stringify(temp) + "\n}")
async function makeAnalytic56(){
  for await (let each of data55) {
    for await (let item of each.ketqua){
      let index = item - 1;
      temp[index] += 1;
    }

    fs.appendFileSync('./json/data56.json', ",\n{\n\t\"stat\": " + JSON.stringify(temp) + "\n}")
  }
}

makeAnalytic56();