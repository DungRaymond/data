
var selectElement = document.getElementById('drpSelectGame');

// Get selected value
var selectedValue = selectElement.value;

// Get selected option text
var selectedText = selectElement.options[selectElement.selectedIndex].text;
let arr = [];
function waitUI() {
  return new Promise(resolve => {
    setTimeout(() => {
      resolve('resolved');
    }, 500);
  });
}
async function lott(a,b) {

  switch(selectedText) {
    case 'Mega 6/45':
    
      for(let i = a; i > b; i--) {
        
        let chonkyquay = document.getElementsByTagName('select')[1];
        // let doso = document.getElementsByClassName('choi_ngay')[13];
        chonkyquay.options[i].selected = true;
        // doso.click();
        DoSearch(true);
        const waitres = await waitUI();
        let ngayquay = document.getElementsByTagName('td')[0];
        let kyquay = document.getElementsByTagName('a')[104];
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
      break;
    case 'Power 6/55':
    
      for(let i = a; i > b; i--) {
        let chonkyquay = document.getElementsByTagName('select')[1];
        // let doso = document.getElementsByClassName('choi_ngay')[11];
        chonkyquay.options[i].selected = true;
        // doso.click();
        DoSearch(true);
        const waitres = await waitUI();
        let ngayquay = document.getElementsByTagName('td')[0];
        let kyquay = document.getElementsByTagName('a')[101];
        let bongtron = document.getElementsByTagName('span');
        let result = {
          date : ngayquay.innerHTML,
          term: kyquay.innerHTML,
          ketqua: [
            bongtron[96].innerHTML,
            bongtron[97].innerHTML,
            bongtron[98].innerHTML,
            bongtron[99].innerHTML,
            bongtron[100].innerHTML,
            bongtron[101].innerHTML,
            bongtron[103].innerHTML
          ],
          jackpot: [
            bongtron[96].innerHTML,
            bongtron[97].innerHTML,
            bongtron[98].innerHTML,
            bongtron[99].innerHTML,
            bongtron[100].innerHTML,
            bongtron[101].innerHTML,
          ],
          magicnum: bongtron[103].innerHTML
        };
        console.log(kyquay.innerHTML)
        result.ketqua ? arr.push(result) : console.log("-");
      }
      
      return arr;
      break;
    case 'LOTTO 5/35':
    console.log('here')
      for(let i = a; i > b; i--) {
        let chonkyquay = document.getElementsByTagName('select')[1];
        // let doso = document.getElementsByClassName('choi_ngay')[11];
        chonkyquay.options[i].selected = true;
        // doso.click();
        DoSearch(true);
        const waitres = await waitUI();
        let ngayquay = document.getElementsByTagName('td')[0];
        let kyquay = document.getElementsByTagName('a')[104];
        let bongtron = document.getElementsByTagName('span');
        let result = {
          date : ngayquay.innerHTML,
          term: kyquay.innerHTML,
          ketqua: [
            bongtron[114].innerHTML,
            bongtron[115].innerHTML,
            bongtron[116].innerHTML,
            bongtron[117].innerHTML,
            bongtron[118].innerHTML,
            bongtron[120].innerHTML
          ],
          jackpot: [
            bongtron[114].innerHTML,
            bongtron[115].innerHTML,
            bongtron[116].innerHTML,
            bongtron[117].innerHTML,
            bongtron[118].innerHTML,
          ],
          special: bongtron[120].innerHTML
        };
        console.log(kyquay.innerHTML)
        result.ketqua ? arr.push(result) : console.log("-");
      }
      
      return arr;
  
      break;
      default:
        console.log('no game selected');
        break;
      }
}

    
    async function printArr(a,b) {
      let res;
      if(b !== undefined) {
        res = await lott(a, b);  
      } else {
        switch(a) {
          case 21:
            res = await lott(2,1); 
            break;
          case 32:
            res = await lott(3,2);
            break;
          case 43:
            res = await lott(4,3);
            break;
          case 54:
            res = await lott(5,4);
            break;
          case 65:
            res = await lott(6,5);
            break;
          case 76:
            res = await lott(7,6);
            break;
          case 87:
            res = await lott(8,7);
            break;
          case 98:
            res = await lott(9,8);
            break;
          default:
            res = await lott(a,0)
        }
      }
      let temp = JSON.stringify(arr)
      temp = temp.slice(1, temp.length - 1);
      temp = temp.replaceAll("},","},\n");
      console.log(",\n" + temp);
    }
    
    printArr(4,1)