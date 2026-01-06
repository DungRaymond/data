'use client';

import { useState, useEffect } from 'react';
import Head from 'next/head';

export default function JackpotTripletChecker() {
  const [jsonData, setJsonData] = useState(`[
  { term: '00007', jackpot: [ '07', '10', '25', '27', '29', '40' ] },
  { term: '00050', jackpot: [ '10', '17', '22', '23', '30', '36' ] },
  { term: '00107', jackpot: [ '06', '12', '23', '25', '29', '43' ] },
  { term: '00148', jackpot: [ '01', '07', '10', '38', '40', '42' ] },
  { term: '00241', jackpot: [ '02', '07', '14', '28', '42', '45' ] },
  { term: '00252', jackpot: [ '03', '07', '15', '27', '41', '45' ] },
  { term: '00276', jackpot: [ '10', '20', '24', '27', '28', '29' ] },
  { term: '00281', jackpot: [ '09', '15', '20', '30', '31', '33' ] },
  { term: '00424', jackpot: [ '08', '10', '26', '28', '32', '34' ] },
  { term: '00428', jackpot: [ '07', '11', '21', '25', '30', '44' ] },
  { term: '00448', jackpot: [ '02', '05', '12', '35', '41', '43' ] },
  { term: '00563', jackpot: [ '02', '19', '23', '27', '29', '38' ] },
  { term: '00619', jackpot: [ '04', '09', '19', '29', '36', '41' ] },
  { term: '00668', jackpot: [ '09', '16', '17', '24', '32', '40' ] },
  { term: '00685', jackpot: [ '10', '16', '24', '26', '30', '32' ] },
  { term: '00703', jackpot: [ '03', '13', '18', '21', '39', '44' ] },
  { term: '00830', jackpot: [ '02', '05', '12', '33', '41', '45' ] },
  { term: '00981', jackpot: [ '02', '12', '13', '33', '36', '42' ] },
  { term: '00982', jackpot: [ '08', '12', '20', '26', '35', '37' ] },
  { term: '01092', jackpot: [ '06', '08', '14', '29', '39', '42' ] },
  { term: '01252', jackpot: [ '04', '08', '27', '28', '35', '36' ] },
  { term: '01266', jackpot: [ '06', '23', '24', '25', '26', '34' ] },
  { term: '01313', jackpot: [ '08', '16', '22', '27', '31', '34' ] },
  { term: '01352', jackpot: [ '13', '15', '17', '22', '28', '43' ] },
  { term: '01358', jackpot: [ '05', '14', '23', '24', '28', '44' ] },
  { term: '01423', jackpot: [ '02', '11', '24', '31', '32', '38' ] },
  { term: '01432', jackpot: [ '03', '10', '15', '27', '41', '42' ] }
]`);
  const [numbers, setNumbers] = useState(['', '', '', '', '', '']);
  const [results, setResults] = useState('');

  // Utility function to normalize numbers (add leading zero if needed)
  const normalizeNumber = (num) => {
    if (!num) return null;
    const trimmed = num.trim();
    if (trimmed === '') return null;
    return trimmed.padStart(2, '0');
  };

  // Generate all possible triplets from an array
  const generateTriplets = (numbers) => {
    const triplets = [];
    for (let i = 0; i < numbers.length - 2; i++) {
      for (let j = i + 1; j < numbers.length - 1; j++) {
        for (let k = j + 1; k < numbers.length; k++) {
          triplets.push([numbers[i], numbers[j], numbers[k]].sort());
        }
      }
    }
    return triplets;
  };

  // Check if two sorted arrays are equal
  const arraysEqual = (arr1, arr2) => {
    return arr1.length === arr2.length && arr1.every((val, i) => val === arr2[i]);
  };

  const handleNumberChange = (index, value) => {
    // Remove non-digits and limit to 2 digits
    const cleanValue = value.replace(/\D/g, '').slice(0, 2);
    const newNumbers = [...numbers];
    newNumbers[index] = cleanValue;
    setNumbers(newNumbers);
  };

  const checkTriplets = () => {
    try {
      // Get and parse JSON data
      const jsonText = jsonData.trim();
      if (!jsonText) {
        setResults('<div class="error">Please enter JSON data.</div>');
        return;
      }

      let parsedjsonData;
      try {
        parsedjsonData = JSON.parse(jsonText);
      } catch (e) {
        // Try to fix common JSON formatting issues
        try {
          // Fix unquoted property names
          const fixedJson = jsonText
            .replace(/(\w+):/g, '"$1":')  // Add quotes around property names
            .replace(/'/g, '"');          // Replace single quotes with double quotes
          parsedjsonData = JSON.parse(fixedJson);
        } catch (e2) {
          setResults('<div class="error">Invalid JSON format. Please ensure property names are quoted, e.g., {"term": "00090", "jackpot": ["04", "16"]}</div>');
          return;
        }
      }

      // Get input numbers and normalize them
      const inputNumbers = [];
      numbers.forEach(num => {
        const normalizedNum = normalizeNumber(num);
        if (normalizedNum) {
          inputNumbers.push(normalizedNum);
        }
      });

      if (inputNumbers.length < 3) {
        setResults('<div class="error">Please enter at least 3 numbers to form triplets.</div>');
        return;
      }

      // Generate all possible triplets from input numbers
      const inputTriplets = generateTriplets(inputNumbers);

      // Generate all triplets from jackpot data
      const jackpotTriplets = [];
      parsedjsonData.forEach(entry => {
        if (entry.jackpot && Array.isArray(entry.jackpot)) {
          const normalizedJackpot = entry.jackpot.map(num => normalizeNumber(num.toString()));
          const triplets = generateTriplets(normalizedJackpot);
          triplets.forEach(triplet => {
            jackpotTriplets.push({
              triplet: triplet,
              term: entry.term,
              fullJackpot: normalizedJackpot
            });
          });
        }
      });

      // Find matches
      const matches = [];
      inputTriplets.forEach(inputTriplet => {
        jackpotTriplets.forEach(jackpotData => {
          if (arraysEqual(inputTriplet, jackpotData.triplet)) {
            matches.push({
              triplet: inputTriplet,
              term: jackpotData.term,
              fullJackpot: jackpotData.fullJackpot
            });
          }
        });
      });

      // Display results
      if (matches.length > 0) {
        let html = `<h3>🎉 Found ${matches.length} Match(es)!</h3>`;
        matches.forEach(match => {
          html += `
            <div class="match">
              <strong>Triplet Match:</strong> [${match.triplet.join(', ')}]<br>
              <strong>Term:</strong> ${match.term}<br>
              <strong>Full Jackpot:</strong> [${match.fullJackpot.join(', ')}]
            </div>
          `;
        });

        html += `<p><strong>Your input numbers:</strong> [${inputNumbers.join(', ')}]</p>`;
        html += `<p><strong>Generated ${inputTriplets.length} possible triplets from your input</strong></p>`;

        setResults(html);
      } else {
        setResults(`
          <div class="no-match">
            <h3>No triplet matches found</h3>
            <p><strong>Your numbers:</strong> [${inputNumbers.join(', ')}]</p>
            <p>Generated ${inputTriplets.length} possible triplets, but none matched any jackpot triplets.</p>
          </div>
        `);
      }

    } catch (error) {
      setResults(`<div class="error">Error: ${error.message}</div>`);
    }
  };

  return (
    <>
      <Head>
        <title>Jackpot Triplet Checker</title>
        <meta name="viewport" content="width=device-width, initial-scale=1.0" />
      </Head>

      <style jsx>{`
        body {
          font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif;
          max-width: 800px;
          margin: 0 auto;
          padding: 20px;
          background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
          min-height: 100vh;
          color: white;
        }
        
        .container {
          background: rgba(255, 255, 255, 0.1);
          backdrop-filter: blur(10px);
          border-radius: 20px;
          padding: 30px;
          box-shadow: 0 8px 32px rgba(0, 0, 0, 0.1);
          border: 1px solid rgba(255, 255, 255, 0.2);
        }
        
        h1 {
          text-align: center;
          margin-bottom: 30px;
          text-shadow: 2px 2px 4px rgba(0, 0, 0, 0.3);
        }
        
        .input-section {
          margin-bottom: 30px;
        }
        
        .json-input {
          margin-bottom: 20px;
        }
        
        textarea {
          width: 100%;
          padding: 15px;
          border-radius: 10px;
          border: 2px solid rgba(255, 255, 255, 0.3);
          background: rgba(255, 255, 255, 0.9);
          color: #333;
          font-family: 'Courier New', monospace;
          resize: vertical;
          box-sizing: border-box;
        }
        
        .numbers-input {
          display: grid;
          grid-template-columns: repeat(auto-fit, minmax(120px, 1fr));
          gap: 15px;
          margin-bottom: 20px;
        }
        
        .number-input {
          display: flex;
          flex-direction: column;
          align-items: center;
        }
        
        .number-input label {
          margin-bottom: 5px;
          font-weight: bold;
          text-shadow: 1px 1px 2px rgba(0, 0, 0, 0.3);
        }
        
        .number-input input {
          width: 80px;
          padding: 10px;
          border-radius: 8px;
          border: 2px solid rgba(255, 255, 255, 0.3);
          background: rgba(255, 255, 255, 0.9);
          color: #333;
          text-align: center;
          font-size: 16px;
          font-weight: bold;
        }
        
        .check-btn {
          width: 100%;
          padding: 15px;
          background: linear-gradient(45deg, #ff6b6b, #ee5a24);
          border: none;
          border-radius: 10px;
          color: white;
          font-size: 18px;
          font-weight: bold;
          cursor: pointer;
          transition: all 0.3s ease;
          text-transform: uppercase;
          letter-spacing: 1px;
          box-shadow: 0 4px 15px rgba(0, 0, 0, 0.2);
        }
        
        .check-btn:hover {
          transform: translateY(-2px);
          box-shadow: 0 6px 20px rgba(0, 0, 0, 0.3);
        }
        
        .results {
          margin-top: 30px;
          padding: 20px;
          background: rgba(255, 255, 255, 0.1);
          border-radius: 15px;
          border: 1px solid rgba(255, 255, 255, 0.2);
        }
        
        :global(.match) {
          background: linear-gradient(45deg, #00b894, #00a085);
          padding: 15px;
          margin: 10px 0;
          border-radius: 10px;
          box-shadow: 0 4px 15px rgba(0, 0, 0, 0.1);
        }
        
        :global(.no-match) {
          background: linear-gradient(45deg, #636e72, #2d3436);
          padding: 15px;
          margin: 10px 0;
          border-radius: 10px;
          text-align: center;
        }
        
        :global(.error) {
          background: linear-gradient(45deg, #d63031, #e17055);
          padding: 15px;
          margin: 10px 0;
          border-radius: 10px;
        }
      `}</style>

      <style jsx global>{`
        body {
          font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif;
          margin: 0;
          padding: 20px;
          background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
          min-height: 100vh;
          color: white;
        }
        
        #__next {
          max-width: 800px;
          margin: 0 auto;
        }
      `}</style>

      <div className="container">
        <h1>🎰 Jackpot Triplet Checker</h1>
        
        <div className="input-section">
          <div className="json-input">
            <label htmlFor="jsonData"><strong>JSON Data:</strong></label>
            <textarea
              id="jsonData"
              rows={8}
              placeholder="Paste your JSON data here..."
              value={jsonData}
              onChange={(e) => setJsonData(e.target.value)}
            />
          </div>
          
          <div className="numbers-input">
            {[1, 2, 3, 4, 5, 6].map((num, index) => (
              <div key={num} className="number-input">
                <label htmlFor={`num${num}`}>Number {num}</label>
                <input
                  type="text"
                  id={`num${num}`}
                  maxLength={2}
                  value={numbers[index]}
                  onChange={(e) => handleNumberChange(index, e.target.value)}
                />
              </div>
            ))}
          </div>
          
          <button className="check-btn" onClick={checkTriplets}>
            Check for Triplet Matches
          </button>
        </div>
        
        {results && (
          <div 
            className="results" 
            dangerouslySetInnerHTML={{ __html: results }}
          />
        )}
      </div>
    </>
  );
}