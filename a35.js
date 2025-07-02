import fs from 'fs';

const data35 = JSON.parse(fs.readFileSync('./json/reverb.35.json'))
const dataCount = JSON.parse(fs.readFileSync('./json/dataLength.json'))

let count = 0;
async function makeAnalytic35(){
  let sample = [0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0]
  let temp = []
  temp.push({stat: sample})
  for await (let each of data35) {
    let sample2 = [...sample]
    for await (let item of each.jackpot){
      let index = item - 1;
      sample2[index] += 1;
    }

    count+= 1;
    // fs.appendFileSync('./json/data45.json', ",\n{\n\t\"stat\": " + JSON.stringify(temp) + "\n}")
    sample = sample2;
    temp.push({stat: sample2})
  }
  dataCount.lebron = count;
  fs.writeFileSync('./json/dataLength.json', JSON.stringify(dataCount))
  fs.writeFileSync('./json/data35.json', JSON.stringify(temp))
}

makeAnalytic35();