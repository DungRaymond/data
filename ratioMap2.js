import fs from 'fs'

const readRatio45 = fs.readFileSync('./json/ratio45.json')
const ratio45 = JSON.parse('[' + readRatio45.slice(0,-2) + ']')
const readRatio55 = JSON.stringify(fs.readFileSync('./json/ratio55.json'))
const ratio55 = JSON.parse('[' + readRatio55.slice(0,-2) + ']')

async function vertTrans() {
  let mapped45 = ratio45.map(each => {
    return each.ratio
  })
  fs.writeFileSync('./temp', mapped45)
  // for await (const [index, each] of el.ratio.entries()) {
  //   matrix45['number' + (index - 0 + 1)].push({'term': el.term, 'ratio': each})
  // }
  
}

// fs.writeFileSync('./temp', ratio45)


vertTrans()
