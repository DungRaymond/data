import fs from 'fs';

const data = JSON.parse(fs.readFileSync('./json/reverb.35.json'))

// let temp = [0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0]
// fs.writeFileSync('./json/freq45.json', "{\n\t\"stat\": " + JSON.stringify(temp) + "\n}")

// let arr100 = data45.slice(data45.length - 18, data45.length)
// arr100 = arr100.map(each => {
//   return each.jackpot
// })

// console.log(temp.length);

async function extract() {
  for (let i = 1; i <= 35; i++) {
    if(i < 10) {
      const pivot = "0" + (i - 0);
      fs.writeFileSync('./json/collection35/type' + pivot + '.json', "[")
      let hasFirst = false;
      for await (let each of data) {
        if(!hasFirst){
          if(each.jackpot.includes(pivot)) {
            fs.appendFileSync('./json/collection35/type' + pivot + '.json', "\n\t" + JSON.stringify(each))
            hasFirst = true;
          }
        } else {
          if(each.jackpot.includes(pivot)) {
            fs.appendFileSync('./json/collection35/type' + pivot + '.json', ",\n\t" + JSON.stringify(each))
          }
        }
      }
      fs.appendFileSync('./json/collection35/type' + pivot + '.json',"\n]")
    }
    
    if(i >= 10) {
      const pivot = i + "";
      fs.writeFileSync('./json/collection35/type' + pivot + '.json', "[")
      let hasFirst = false;
      for await (let each of data) {
        if(!hasFirst){
          if(each.jackpot.includes(pivot)) {
            fs.appendFileSync('./json/collection35/type' + pivot + '.json', "\n\t" + JSON.stringify(each))
            hasFirst = true;
          }
        } else {
          if(each.jackpot.includes(pivot)) {
            fs.appendFileSync('./json/collection35/type' + pivot + '.json', ",\n\t" + JSON.stringify(each))
          }
        }
      }
      fs.appendFileSync('./json/collection35/type' + pivot + '.json',"\n]")
    }
  }
  // let k = data.map(each => {
  //   return each.special
  // })
  console.log(data.length)
}
// let k = []
// for(let each of data) {
//   k.push(each.special)
// }
// fs.writeFileSync('./special', k)

extract();


const data45 = JSON.parse(fs.readFileSync('./json/reverb.45.json'))

// let temp = [0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0]
// fs.writeFileSync('./json/freq45.json', "{\n\t\"stat\": " + JSON.stringify(temp) + "\n}")

// let arr100 = data45.slice(data45.length - 18, data45.length)
// arr100 = arr100.map(each => {
//   return each.jackpot
// })

// console.log(temp.length);

async function extract45() {
  for (let i = 1; i <= 45; i++) {
    if(i < 10) {
      const pivot = "0" + (i - 0);
      fs.writeFileSync('./json/collection45/type' + pivot + '.json', "[")
      let hasFirst = false;
      for await (let each of data45) {
        if(!hasFirst){
          if(each.jackpot.includes(pivot)) {
            fs.appendFileSync('./json/collection45/type' + pivot + '.json', "\n\t" + JSON.stringify(each))
            hasFirst = true;
          }
        } else {
          if(each.jackpot.includes(pivot)) {
            fs.appendFileSync('./json/collection45/type' + pivot + '.json', ",\n\t" + JSON.stringify(each))
          }
        }
      }
      fs.appendFileSync('./json/collection45/type' + pivot + '.json',"\n]")
    }
    
    if(i >= 10) {
      const pivot = i + "";
      fs.writeFileSync('./json/collection45/type' + pivot + '.json', "[")
      let hasFirst = false;
      for await (let each of data45) {
        if(!hasFirst){
          if(each.jackpot.includes(pivot)) {
            fs.appendFileSync('./json/collection45/type' + pivot + '.json', "\n\t" + JSON.stringify(each))
            hasFirst = true;
          }
        } else {
          if(each.jackpot.includes(pivot)) {
            fs.appendFileSync('./json/collection45/type' + pivot + '.json', ",\n\t" + JSON.stringify(each))
          }
        }
      }
      fs.appendFileSync('./json/collection45/type' + pivot + '.json',"\n]")
    }
  }

}

extract45();


const data55 = JSON.parse(fs.readFileSync('./json/reverb.55.json'))

// let temp = [0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0]
// fs.writeFileSync('./json/freq45.json', "{\n\t\"stat\": " + JSON.stringify(temp) + "\n}")

// let arr100 = data5545.slice(data5545.length - 18, data5545.length)
// arr100 = arr100.map(each => {
//   return each.ketqua
// })

// console.log(temp.length);

async function extract55() {
  for (let i = 1; i <= 55; i++) {
    if(i < 10) {
      const pivot = "0" + (i - 0);
      fs.writeFileSync('./json/collection55/type' + pivot + '.json', "[")
      let hasFirst = false;
      for await (let each of data55) {
        if(!hasFirst){
          if(each.jackpot.includes(pivot)) {
            fs.appendFileSync('./json/collection55/type' + pivot + '.json', "\n\t" + JSON.stringify(each))
            hasFirst = true;
          }
        } else {
          if(each.jackpot.includes(pivot)) {
            fs.appendFileSync('./json/collection55/type' + pivot + '.json', ",\n\t" + JSON.stringify(each))
          }
        }
      }
      fs.appendFileSync('./json/collection55/type' + pivot + '.json',"\n]")
    }
    
    if(i >= 10) {
      const pivot = i + "";
      fs.writeFileSync('./json/collection55/type' + pivot + '.json', "[")
      let hasFirst = false;
      for await (let each of data55) {
        if(!hasFirst){
          if(each.jackpot.includes(pivot)) {
            fs.appendFileSync('./json/collection55/type' + pivot + '.json', "\n\t" + JSON.stringify(each))
            hasFirst = true;
          }
        } else {
          if(each.jackpot.includes(pivot)) {
            fs.appendFileSync('./json/collection55/type' + pivot + '.json', ",\n\t" + JSON.stringify(each))
          }
        }
      }
      fs.appendFileSync('./json/collection55/type' + pivot + '.json',"\n]")
    }
  }

}

extract55();



const dataSuper = JSON.parse(fs.readFileSync('./json/reverb.55.json'))

// let temp = [0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0]
// fs.writeFileSync('./json/freq45.json', "{\n\t\"stat\": " + JSON.stringify(temp) + "\n}")

// let arr100 = dataSuper45.slice(dataSuper45.length - 18, dataSuper45.length)
// arr100 = arr100.map(each => {
//   return each.ketqua
// })

// console.log(temp.length);

async function extractSuper() {
  for (let i = 1; i <= 55; i++) {
    if(i < 10) {
      const pivot = "0" + (i - 0);
      fs.writeFileSync('./json/collectionSuper/type' + pivot + '.json', "[")
      let hasFirst = false;
      for await (let each of dataSuper) {
        if(!hasFirst){
          if(each.ketqua.includes(pivot)) {
            fs.appendFileSync('./json/collectionSuper/type' + pivot + '.json', "\n\t" + JSON.stringify(each))
            hasFirst = true;
          }
        } else {
          if(each.ketqua.includes(pivot)) {
            fs.appendFileSync('./json/collectionSuper/type' + pivot + '.json', ",\n\t" + JSON.stringify(each))
          }
        }
      }
      fs.appendFileSync('./json/collectionSuper/type' + pivot + '.json',"\n]")
    }
    
    if(i >= 10) {
      const pivot = i + "";
      fs.writeFileSync('./json/collectionSuper/type' + pivot + '.json', "[")
      let hasFirst = false;
      for await (let each of dataSuper) {
        if(!hasFirst){
          if(each.ketqua.includes(pivot)) {
            fs.appendFileSync('./json/collectionSuper/type' + pivot + '.json', "\n\t" + JSON.stringify(each))
            hasFirst = true;
          }
        } else {
          if(each.ketqua.includes(pivot)) {
            fs.appendFileSync('./json/collectionSuper/type' + pivot + '.json', ",\n\t" + JSON.stringify(each))
          }
        }
      }
      fs.appendFileSync('./json/collectionSuper/type' + pivot + '.json',"\n]")
    }
  }

}

extractSuper();
