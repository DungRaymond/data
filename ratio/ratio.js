import fs from 'fs'

const readRatio35 = JSON.parse(fs.readFileSync('./json/ratioUnmapped35.json'))
// const ratio45 = JSON.parse('[' + readRatio45.slice(0,-2) + ']')
const readRatio45 = JSON.parse(fs.readFileSync('./json/ratioUnmapped45.json'))
// const ratio45 = JSON.parse('[' + readRatio45.slice(0,-2) + ']')
const readRatio55 = JSON.parse(fs.readFileSync('./json/ratioUnmapped55.json'))
// const ratio55 = JSON.parse('[' + readRatio55.slice(0,-2) + ']')
const readRatioSuper = JSON.parse(fs.readFileSync('./json/ratioUnmapped.super.json'))

async function vert35() {
  let res35 = []
  for(let i = 1; i <= 35; i++) {
    res35.push({number: i, ratios: []})
  }
  for await(let [index, each] of readRatio35.entries()) {
    for await(let [id, i] of each.ratio.entries()) {
      // console.log(each.term);
      if(each.term > 0) {
        res35[id].ratios.push({term: each.term, ratio: i})
      }
    }
    
  }
  fs.writeFileSync('./json/ratio35.json', JSON.stringify(res35))
}

vert35()

async function vert45() {
  let res45 = []
  for(let i = 1; i <= 45; i++) {
    res45.push({number: i, ratios: []})
  }
  for await(let [index, each] of readRatio45.entries()) {
    for await(let [id, i] of each.ratio.entries()) {
      // console.log(each.term);
      if(each.term > 440) {
        res45[id].ratios.push({term: each.term, ratio: i})
      }
    }
    
  }
  fs.writeFileSync('./json/ratio45.json', JSON.stringify(res45))
}

vert45()

async function vert55() {
  let res55 = []
  for(let i = 1; i <= 55; i++) {
    res55.push({number: i, ratios: []})
  }
  for await(let [index, each] of readRatio55.entries()) {
    for await(let [id, i] of each.ratio.entries()) {
      // console.log(i);
      if(each.term > 440) {
        res55[id].ratios.push({term: each.term, ratio: i})

      }
    }
    
  }
  fs.writeFileSync('./json/ratio55.json', JSON.stringify(res55))
}

vert55()

async function vertSuper() {
  let resSuper = []
  for(let i = 1; i <= 55; i++) {
    resSuper.push({number: i, ratios: []})
  }
  for await(let [index, each] of readRatioSuper.entries()) {
    for await(let [id, i] of each.ratio.entries()) {
      // console.log(i);
      if(each.term > 375) {
        resSuper[id].ratios.push({term: each.term, ratio: i})

      }
    }
    
  }
  fs.writeFileSync('./json/ratio.super.json', JSON.stringify(resSuper))
}

vertSuper()

