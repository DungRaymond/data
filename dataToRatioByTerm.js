import fs from "fs"

// let sData;
// fs.readFile('./json/data55.json', 'utf8', (err,data) => {
//     if(err) throw err;
//     sData = JSON.parse("[" + data + "]")
// })
// let length;
// fs.readFile('./json/dataLength.json', 'utf8', (err,data) => {
//     length = data;
// })

// console.log(sData[0]);

let sData = JSON.parse("[" + fs.readFileSync('./json/data55.json') + "]")
let fData = JSON.parse("[" + fs.readFileSync('./json/data56.json') + "]")
let length = fs.readFileSync('./json/dataLength.json')
// fs.writeFileSync('./json/ratio55.json',"[\n")
const interval_power = 24
const interval_mega = 15
const interval_magic = 20


async function ratio57() {
    let arr = []
    for await (const [index, obj] of fData.entries()) {
        if((index + 1) % interval_magic === 0) {
            let mapped = obj.stat.map(each => {
                return (each/(index + 1))
            })
            arr.push({  term: index + 1,
                        ratio: mapped
            })
            
            // let res =   '{\n' + 
            //             '"term": ' + (index + 1) + ',\n' +
            //             '"ratio": ' + JSON.stringify(mapped) +
            //             '\n},\n'
            
        }
    }
    
    fs.writeFileSync('./json/ratioUnmapped56.json', JSON.stringify(arr))
    // fs.appendFileSync('./json/ratio55.json', "\n]")
    // console.log(sData[1].stat)
}

ratio57();

async function ratio55() {
    let arr = []
    for await (const [index, obj] of sData.entries()) {
        if((index + 1) % interval_power === 0) {
            let mapped = obj.stat.map(each => {
                return (each/(index + 1))
            })
            arr.push({  term: index + 1,
                        ratio: mapped
            })
            
            // let res =   '{\n' + 
            //             '"term": ' + (index + 1) + ',\n' +
            //             '"ratio": ' + JSON.stringify(mapped) +
            //             '\n},\n'
            
        }
    }
    
    fs.writeFileSync('./json/ratioUnmapped55.json', JSON.stringify(arr))
    // fs.appendFileSync('./json/ratio55.json', "\n]")
    // console.log(sData[1].stat)
}

ratio55();

let dData = JSON.parse("[" + fs.readFileSync('./json/data45.json') + "]")
// let length = fs.readFileSync('./json/dataLength.json')
// fs.writeFileSync('./json/ratio45.json',"[\n")

async function ratio45() {
    let arr = []
    for await (const [index, obj] of dData.entries()) {
        if((index + 1) % interval_mega === 0) {
            let mapped = obj.stat.map(each => {
                return (each/(index + 1))
            })

            arr.push({  term: index + 1,
                        ratio: mapped
            })
            // let mapped = obj.stat
            // let res =   '{\n' + 
            //             '"term": ' + (index + 1) + ',\n' +
            //             '"ratio": ' + JSON.stringify(mapped) +
            //             '\n},\n'
            
        }
    }
    fs.writeFileSync('./json/ratioUnmapped45.json', JSON.stringify(arr))
    // fs.appendFileSync('./json/ratio45.json', "\n]")
    // console.log(sData[1].stat)
}

ratio45();
