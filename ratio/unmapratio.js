import fs from "fs"

// let data55;
// fs.readFile('./json/data55.json', 'utf8', (err,data) => {
//     if(err) throw err;
//     data55 = JSON.parse("[" + data + "]")
// })
// let length;
// fs.readFile('./json/dataLength.json', 'utf8', (err,data) => {
    //     length = data;
    // })
    
    // console.log(data55[0]);
    
let data45 = JSON.parse("[" + fs.readFileSync('./json/data45.json') + "]")
let data55 = JSON.parse("[" + fs.readFileSync('./json/data55.json') + "]")
let data56 = JSON.parse("[" + fs.readFileSync('./json/data56.json') + "]")
let data35 = JSON.parse("[" + fs.readFileSync('./json/data35.json') + "]")
// worked
const interval_power = 24
const interval_mega = 15
const inverval_super = 20
const interval_lebron = 8


async function ratio57() {
    let arr56 = []
    for await (const [index, obj] of data56.entries()) {
        if((index + 1) % inverval_super === 0) {
            let mapped = obj.stat.map(each => {
                return (each/(index + 1))
            })
            arr56.push({  term: index + 1,
                        ratio: mapped
            })
            
            // let res =   '{\n' + 
            //             '"term": ' + (index + 1) + ',\n' +
            //             '"ratio": ' + JSON.stringify(mapped) +
            //             '\n},\n'
            
        }
    }

    console.log(JSON.stringify(arr56))
    
    fs.writeFileSync('./json/ratioUnmapped56.json', JSON.stringify(arr56))
    // fs.appendFileSync('./json/ratio55.json', "\n]")
    // console.log(data55[1].stat)
}

ratio57();

async function ratio55() {
    let arr55 = []
    for await (const [index, obj] of data55.entries()) {
        if((index + 1) % interval_power === 0) {
            let mapped = obj.stat.map(each => {
                return (each/(index + 1))
            })
            arr55.push({  term: index + 1,
                        ratio: mapped
            })
            
            // let res =   '{\n' + 
            //             '"term": ' + (index + 1) + ',\n' +
            //             '"ratio": ' + JSON.stringify(mapped) +
            //             '\n},\n'
            
        }
    }
    
    fs.writeFileSync('./json/ratioUnmapped55.json', JSON.stringify(arr55))
    // fs.appendFileSync('./json/ratio55.json', "\n]")
    // console.log(data55[1].stat)
}

ratio55();

// let length = fs.readFileSync('./json/dataLength.json')
// fs.writeFileSync('./json/ratio45.json',"[\n")

async function ratio45() {
    let arr45 = []
    for await (const [index, obj] of data45.entries()) {
        if((index + 1) % interval_mega === 0) {
            let mapped = obj.stat.map(each => {
                return (each/(index + 1))
            })

            arr45.push({  term: index + 1,
                        ratio: mapped
            })
            // let mapped = obj.stat
            // let res =   '{\n' + 
            //             '"term": ' + (index + 1) + ',\n' +
            //             '"ratio": ' + JSON.stringify(mapped) +
            //             '\n},\n'
            
        }
    }
    fs.writeFileSync('./json/ratioUnmapped45.json', JSON.stringify(arr45))
    // fs.appendFileSync('./json/ratio45.json', "\n]")
    // console.log(data55[1].stat)
}

ratio45();

async function ratio35() {
    let arr35 = []
    for await (const [index, obj] of data35.entries()) {
        if((index + 1) % interval_mega === 0) {
            let mapped = obj.stat.map(each => {
                return (each/(index + 1))
            })

            arr35.push({  term: index + 1,
                        ratio: mapped
            })
            // let mapped = obj.stat
            // let res =   '{\n' + 
            //             '"term": ' + (index + 1) + ',\n' +
            //             '"ratio": ' + JSON.stringify(mapped) +
            //             '\n},\n'
            
        }
    }
    fs.writeFileSync('./json/ratioUnmapped35.json', JSON.stringify(arr35))
    // fs.appendFileSync('./json/ratio45.json', "\n]")
    // console.log(data55[1].stat)
}

ratio45();
