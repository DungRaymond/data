'use client';

import { useState, useEffect } from 'react';
import Head from 'next/head';

export default function JackpotTripletChecker() {
  const [jsonData, setJsonData] = useState(`[
  { term: '00024', jackpot: [ '07', '08', '27', '36', '44', '53' ] },
  { term: '00068', jackpot: [ '01', '07', '31', '35', '46', '55' ] },
  { term: '00259', jackpot: [ '03', '15', '18', '35', '50', '54' ] },
  { term: '00296', jackpot: [ '03', '14', '34', '35', '40', '49' ] },
  { term: '00300', jackpot: [ '04', '05', '14', '46', '52', '54' ] },
  { term: '00409', jackpot: [ '01', '14', '18', '43', '49', '50' ] },
  { term: '00703', jackpot: [ '05', '11', '32', '35', '40', '52' ] },
  { term: '00724', jackpot: [ '11', '17', '25', '29', '45', '48' ] },
  { term: '00762', jackpot: [ '19', '28', '29', '30', '33', '36' ] },
  { term: '00844', jackpot: [ '12', '16', '29', '31', '39', '48' ] },
  { term: '00894', jackpot: [ '07', '23', '26', '31', '35', '53' ] },
  { term: '00948', jackpot: [ '12', '20', '26', '33', '40', '44' ] },
  { term: '00964', jackpot: [ '09', '13', '21', '28', '50', '54' ] },
  { term: '01023', jackpot: [ '01', '21', '23', '33', '43', '54' ] },
  { term: '01184', jackpot: [ '03', '17', '19', '41', '45', '50' ] },
  { term: '01190', jackpot: [ '06', '09', '13', '44', '49', '54' ] },
  { term: '01221', jackpot: [ '05', '26', '28', '29', '33', '54' ] }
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