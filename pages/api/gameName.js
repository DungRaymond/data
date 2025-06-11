import fs from 'fs';
// import { promises as fs } from 'fs';

const dataCount = JSON.parse(fs.readFileSync('./json/dataLength.json'))

export default async function handler(req, res) {
  res.status(200).json(dataCount)
}