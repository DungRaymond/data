var selectElement = document.getElementById('drpSelectGame');var selectedValue = selectElement.value;var selectedText = selectElement.options[selectElement.selectedIndex].text;let arr = [];
function waitUI() {
  return new Promise(resolve => {setTimeout(() => {resolve('resolved');}, 500);});}
async function lott(a,b) {
  switch(selectedText) {
    case 'Mega 6/45':
      for(let i = a; i > b; i--) {let chonkyquay = document.getElementsByTagName('select')[1];chonkyquay.options[i].selected = true;DoSearch(true);const waitres = await waitUI();let ngayquay = document.getElementsByTagName('td')[0];let kyquay = document.getElementsByTagName('a')[104];let bongtron45 = document.getElementsByTagName('span');let result = {date : ngayquay.innerHTML,term: kyquay.innerHTML,jackpot: [bongtron45[114].innerHTML,bongtron45[115].innerHTML,bongtron45[116].innerHTML,bongtron45[117].innerHTML,bongtron45[118].innerHTML,bongtron45[119].innerHTML]};console.log(kyquay.innerHTML);result.jackpot ? arr.push(result) : console.log("-");}return arr;break;
    case 'Power 6/55':
      let bongtron55 = document.getElementsByTagName('span');
      const obj55=[bongtron55[96].innerHTML,bongtron55[97].innerHTML,bongtron55[98].innerHTML,bongtron55[99].innerHTML,bongtron55[100].innerHTML,bongtron55[101].innerHTML,bongtron55[103].innerHTML]
    for(let i = a; i > b; i--) {
        let chonkyquay = document.getElementsByTagName('select')[1];chonkyquay.options[i].selected = true;DoSearch(true);const waitres = await waitUI();let ngayquay = document.getElementsByTagName('td')[0];let kyquay = document.getElementsByTagName('a')[101];let result = {date : ngayquay.innerHTML,term: kyquay.innerHTML,ketqua: [...obj55],jackpot: [...obj55].slice(0,5),magicnum: bongtron55[103].innerHTML};console.log(kyquay.innerHTML);result.ketqua ? arr.push(result) : console.log("-");}
      return arr;break;
    case 'LOTTO 5/35':
    let bongtron35 = document.getElementsByTagName('span');const obj35 = [bongtron35[114].innerHTML,bongtron35[115].innerHTML,bongtron35[116].innerHTML,bongtron35[117].innerHTML,bongtron35[118].innerHTML,bongtron35[120].innerHTML]
      for(let i = a; i > b; i--) {
        let chonkyquay = document.getElementsByTagName('select')[1];chonkyquay.options[i].selected = true;DoSearch(true);const waitres = await waitUI();let ngayquay = document.getElementsByTagName('td')[0];let kyquay = document.getElementsByTagName('a')[104];let result = {date : ngayquay.innerHTML,term: kyquay.innerHTML,ketqua: [...obj35],jackpot: [...obj35].slice(0,5),special: bongtron35[120].innerHTML};console.log(kyquay.innerHTML);result.ketqua ? arr.push(result) : console.log("-");
      }return arr;break;
      default:console.log('no game selected');break;
      }
}

    
    async function printArr(a,b) {
      let res;
      if(b !== undefined) {res = await lott(a, b); } else {
        switch(a) {
          case 21:res = await lott(2,1);break;case 32:res = await lott(3,2);break;case 43:res = await lott(4,3);break;case 54:res = await lott(5,4);break;case 65:res = await lott(6,5);break;case 76:res = await lott(7,6);break;case 87:res = await lott(8,7);break;case 98:res = await lott(9,8);break;
          default:res = await lott(a,0);}};
          let temp = JSON.stringify(arr);temp = temp.slice(1, temp.length - 1);temp = temp.replaceAll("},","},\n");console.log(",\n" + temp);
    }
    printArr(1)