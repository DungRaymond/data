let arr = [];
function waitUI() {
  return new Promise(resolve => {
    setTimeout(() => {
      resolve('resolved');
    }, 500);
  });
}

// 6/45 

async function lott(a, b) {
  let gameIndicator = document.getElementsByTagName('select')[0]
    for(let i = a; i > b; i--) {
      
      let chonkyquay = document.getElementsByTagName('select')[1];
      // let doso = document.getElementsByClassName('choi_ngay')[13];
      chonkyquay.options[i].selected = true;
      // doso.click();
      DoSearch(true);
      const waitres = await waitUI();
      let ngayquay = document.getElementsByTagName('td')[0];
      let kyquay = document.getElementsByTagName('a')[99];
      let bongtron = document.getElementsByTagName('span');
      let result = {
        date : ngayquay.innerHTML,
        term: kyquay.innerHTML,
        jackpot: [
          bongtron[114].innerHTML,
          bongtron[115].innerHTML,
          bongtron[116].innerHTML,
          bongtron[117].innerHTML,
          bongtron[118].innerHTML,
          bongtron[119].innerHTML
        ]
      };
      console.log(kyquay.innerHTML)
      result.jackpot ? arr.push(result) : console.log("-");
  
    }
    return arr;
  }


async function printArr(a, b) {
  if(b !== undefined) {
    let res = await lott(a, b);  
  } else {
    if(a == 1) {
      let res = await lott(a, 0);  
    } else if(a == 2) {
      let res = await lott(a, 1);
    }
    
  }
  
  let temp = JSON.stringify(arr);
  temp = temp.slice(1, temp.length - 1);
  temp = temp.replaceAll("},","},\n");
  console.log(",\n" + temp);
}

printArr(1);