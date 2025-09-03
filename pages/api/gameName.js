import fs from 'fs';
// import { promises as fs } from 'fs';

const dataCount = JSON.parse(fs.readFileSync('./json/dataLength.json'))

export default async function handler(req, res) {
  try {
      
  
      const jsonData = dataCount;
  
      res.status(200).json(jsonData);
    } catch (error) {
      res.status(500).json({ error: 'Internal Server Error', details: error.message });
    }
}