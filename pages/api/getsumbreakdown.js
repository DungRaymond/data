import path from 'path';
import { promises as fs } from 'fs';

export default async function handler(req, res) {
  try {
    const jsonDirectory = path.join(process.cwd(), 'json');

    const { message } = req.body;

    let fileName;
    if (message === 'mega') {
      fileName = 'sumbreakdown45.json';
    } else if (message === 'power') {
      fileName = 'sumbreakdown55.json';
    } else if (message === 'super') {
      fileName = 'sumbreakdown.super.json';
    } else if (message === 'lotto') {
      fileName = 'sumbreakdown35.json';
    } else {
      return res.status(400).json({ error: 'Invalid message value' });
    }

    const fileContent = await fs.readFile(path.join(jsonDirectory, fileName), 'utf8');
    const jsonData = JSON.parse(fileContent);

    res.status(200).json(jsonData);
  } catch (error) {
    res.status(500).json({ error: 'Internal Server Error', details: error.message });
  }
}
