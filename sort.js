import fs from 'fs';

// Đọc dữ liệu từ file jackpot.json
let rawData = fs.readFileSync('645unsorted');
let data = JSON.parse(rawData);

// Sắp xếp theo trường "term" tăng dần
data.sort((a, b) => a.term - b.term);

// Ghi lại dữ liệu đã sắp xếp ra file mới
fs.writeFileSync('jackpot_sorted.json', JSON.stringify(data, null, 2));

console.log('Đã sắp xếp xong và lưu vào jackpot_sorted.json');
