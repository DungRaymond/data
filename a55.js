import fs from 'fs';

const data55 = JSON.parse(fs.readFileSync('./json/reverb55.json'))
const dataCount = JSON.parse(fs.readFileSync('./json/dataLength.json'))

let temp = [0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0]
fs.writeFileSync('./json/data55.json', "{\n\t\"stat\": " + JSON.stringify(temp) + "\n}")
let count = 0;
async function makeAnalytic55(){
  // console.log('here1')
  for await (let each of data55) {
    // console.log('here2')
    // console.log(each.ketqua);
    
    for await (let item of each.jackpot){
      // console.log(item -1);
      let index = item - 1;
      temp[index] += 1;
      // console.log('here3')
    }

    count+= 1;
    fs.appendFileSync('./json/data55.json', ",\n{\n\t\"stat\": " + JSON.stringify(temp) + "\n}")
  }
  dataCount.power = count;
  fs.writeFileSync('./json/dataLength.json', JSON.stringify(dataCount))
}

makeAnalytic55();