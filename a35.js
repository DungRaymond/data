import fs from 'fs';

const data35 = JSON.parse(fs.readFileSync('./json/reverb.35.json'))
const dataCount = JSON.parse(fs.readFileSync('./json/dataLength.json'))

let count35 = 0;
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

    count35+= 1;
    // fs.appendFileSync('./json/data45.json', ",\n{\n\t\"stat\": " + JSON.stringify(temp) + "\n}")
    sample = sample2;
    temp.push({stat: sample2})
  }
  dataCount.lebron = count35;
  fs.writeFileSync('./json/dataLength.json', JSON.stringify(dataCount))
  fs.writeFileSync('./json/data35.json', JSON.stringify(temp))


  let specialOnly = [];
  for(let i = 0; i < data35.length; i++) {
    specialOnly.push(data35[i].special)
  }
  fs.writeFileSync('./json/special35.json', JSON.stringify(specialOnly))
}

makeAnalytic35();


const data45 = JSON.parse(fs.readFileSync('./json/reverb.45.json'))

let count45 = 0;
async function makeAnalytic45(){
  let sample = [0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0]
  let temp = []
  temp.push({stat: sample})
  for await (let each of data45) {
    let sample2 = [...sample]
    for await (let item of each.jackpot){
      let index = item - 1;
      sample2[index] += 1;
    }

    count45+= 1;
    // fs.appendFileSync('./json/data45.json', ",\n{\n\t\"stat\": " + JSON.stringify(temp) + "\n}")
    sample = sample2;
    temp.push({stat: sample2})
  }
  dataCount.mega = count45;
  fs.writeFileSync('./json/dataLength.json', JSON.stringify(dataCount))
  fs.writeFileSync('./json/data45.json', JSON.stringify(temp))
}

makeAnalytic45();


const data55 = JSON.parse(fs.readFileSync('./json/reverb.55.json'))

let count55 = 0;
async function makeAnalytic55(){
  let sample = [0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0]
  let temp = []
  temp.push({stat: sample})
  for await (let each of data55) {
    let sample2 = [...sample]
    for await (let item of each.jackpot){
      let index = item - 1;
      sample2[index] += 1;
    }

    count55+= 1;
    // fs.appendFileSync('./json/data45.json', ",\n{\n\t\"stat\": " + JSON.stringify(temp) + "\n}")
    sample = sample2;
    temp.push({stat: sample2})
  }
  dataCount.power = count55;
  fs.writeFileSync('./json/dataLength.json', JSON.stringify(dataCount))
  fs.writeFileSync('./json/data55.json', JSON.stringify(temp))
}

makeAnalytic55();

const data56 = JSON.parse(fs.readFileSync('./json/reverb.55.json'))
// const dataCount = JSON.parse(fs.readFileSync('./json/dataLength.json'))

// let count = 0;
async function makeAnalytic56(){
  let sample = [0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0]
  let temp = []
  temp.push({stat: sample})
  for await (let each of data56) {
    let sample2 = [...sample]
    for await (let item of each.ketqua){
      let index = item - 1;
      sample2[index] += 1;
    }

    // count+= 1;
    // fs.appendFileSync('./json/data45.json', ",\n{\n\t\"stat\": " + JSON.stringify(temp) + "\n}")
    sample = sample2;
    temp.push({stat: sample2})
  }
  // dataCount.power = count;
  // fs.writeFileSync('./json/dataLength.json', JSON.stringify(dataCount))
  fs.writeFileSync('./json/data56.json', JSON.stringify(temp))
}

makeAnalytic56();