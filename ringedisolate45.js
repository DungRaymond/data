// file.js

import fs from 'fs';

// Get command line args
const args = process.argv;
const pIndex = args.indexOf('-p');

// Validate and extract parameter
if (pIndex === -1 || !args[pIndex + 1]) {
  console.error('Please provide a value with -p');
  process.exit(1);
}

const p = args[pIndex + 1];

// Read and parse JSON file
const d = JSON.parse(fs.readFileSync('./ringed4.json', 'utf-8'));

// Print the value for the provided key
console.log(d[p]);
console.log(d[p].length)
