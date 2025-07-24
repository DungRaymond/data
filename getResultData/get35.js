
var selectElement = document.getElementById('drpSelectGame');

// Get selected value
var selectedValue = selectElement.value;

// Get selected option text
var selectedText = selectElement.options[selectElement.selectedIndex].text;
let arr = [];

switch(selectedText) {
  case 'Mega 6/45':
    console.log('mega');
    break;
  case 'Power 6/55':
    console.log('power')
    break;
  case 'LOTTO 5/35':
    function waitUI() {
      return new Promise(resolve => {
        setTimeout(() => {
          resolve('resolved');
        }, 500);
      });
    }

    async function lott(a, b) {
      let chonkyquay = document.getElementsByTagName('select')[1];
      for(let i = a; i > b; i--) {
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
    }


    break;
    default:
      console.log('no game selected');
      break;
    }
    
    async function printArr(a, b) {
      if(b !== undefined) {
        let res = await lott(a, b);  
      } else {
        if(a == 2) {
          let res = await lott(a, 1);  
        } else {
          let res = await lott(a, 0);
        }
      }
      let temp = JSON.stringify(arr)
      temp = temp.slice(1, temp.length - 1);
      temp = temp.replaceAll("},","},\n");
      console.log(",\n" + temp);
    }

    printArr(2,1);