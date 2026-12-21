import Head from "next/head";
import { useMemo, useState } from "react";

const normalizeNumber = (value) => {
  const trimmed = String(value || "").trim();
  if (!trimmed) return null;
  return trimmed.padStart(2, "0");
};

const generateTriplets = (numbers) => {
  const triplets = [];
  for (let i = 0; i < numbers.length - 2; i += 1) {
    for (let j = i + 1; j < numbers.length - 1; j += 1) {
      for (let k = j + 1; k < numbers.length; k += 1) {
        triplets.push([numbers[i], numbers[j], numbers[k]].sort());
      }
    }
  }
  return triplets;
};

const tripletKey = (triplet) => triplet.join("-");

const parseLooseJson = (text) => {
  try {
    return JSON.parse(text);
  } catch {
    const fixedJson = text.replace(/(\w+):/g, '"$1":').replace(/'/g, '"');
    return JSON.parse(fixedJson);
  }
};

const findMatches = (draws, inputNumbers) => {
  const inputTriplets = generateTriplets(inputNumbers);
  const inputSet = new Set(inputTriplets.map(tripletKey));
  const matches = [];

  draws.forEach((entry) => {
    if (!Array.isArray(entry.jackpot)) return;

    const jackpot = entry.jackpot
      .map((number) => normalizeNumber(number))
      .filter(Boolean);
    generateTriplets(jackpot).forEach((triplet) => {
      if (inputSet.has(tripletKey(triplet))) {
        matches.push({
          triplet,
          term: entry.term,
          fullJackpot: jackpot,
        });
      }
    });
  });

  return { matches, inputTriplets };
};

export function TripletCheckerPage({ config }) {
  const [jsonData, setJsonData] = useState(
    JSON.stringify(config.sampleData, null, 2),
  );
  const [numbers, setNumbers] = useState(
    Array(config.inputCount || 6).fill(""),
  );
  const [result, setResult] = useState(null);

  const inputNumbers = useMemo(
    () => numbers.map(normalizeNumber).filter(Boolean),
    [numbers],
  );

  const checkTriplets = () => {
    try {
      const text = jsonData.trim();
      if (!text) {
        setResult({ type: "error", message: "Please enter JSON data." });
        return;
      }
      if (inputNumbers.length < 3) {
        setResult({
          type: "error",
          message: "Please enter at least 3 numbers to form triplets.",
        });
        return;
      }

      const parsedData = parseLooseJson(text);
      const { matches, inputTriplets } = findMatches(parsedData, inputNumbers);
      setResult({ type: "success", matches, inputTriplets });
    } catch (error) {
      setResult({ type: "error", message: error.message });
    }
  };

  return (
    <>
      <Head>
        <title>{config.title}</title>
      </Head>

      <main className="container">
        <div className="top-nav">
          <a className="back-link" href={config.homePath || "/graph/legacy"}>
            {config.homeLabel || "← Legacy"}
          </a>
        </div>
        <h1>{config.title}</h1>

        <label htmlFor="jsonData">JSON Data</label>
        <textarea
          id="jsonData"
          rows={8}
          value={jsonData}
          onChange={(event) => setJsonData(event.target.value)}
        />

        <div className="numbers">
          {numbers.map((value, index) => (
            <label key={index}>
              Number {index + 1}
              <input
                type="text"
                maxLength={2}
                value={value}
                onChange={(event) => {
                  const next = [...numbers];
                  next[index] = event.target.value.replace(/\D/g, "").slice(0, 2);
                  setNumbers(next);
                }}
              />
            </label>
          ))}
        </div>

        <button type="button" onClick={checkTriplets}>
          Check for Triplet Matches
        </button>

        {result && (
          <section className={`result ${result.type}`}>
            {result.type === "error" ? (
              <p>{result.message}</p>
            ) : result.matches.length ? (
              <>
                <h2>Found {result.matches.length} match(es)</h2>
                {result.matches.map((match, index) => (
                  <article className="match" key={`${match.term}-${index}`}>
                    <strong>[{match.triplet.join(", ")}]</strong>
                    <span>Term: {match.term}</span>
                    <span>Jackpot: [{match.fullJackpot.join(", ")}]</span>
                  </article>
                ))}
                <p>Your numbers: [{inputNumbers.join(", ")}]</p>
                <p>Generated {result.inputTriplets.length} possible triplets.</p>
              </>
            ) : (
              <>
                <h2>No triplet matches found</h2>
                <p>Your numbers: [{inputNumbers.join(", ")}]</p>
                <p>Generated {result.inputTriplets.length} possible triplets.</p>
              </>
            )}
          </section>
        )}
      </main>

      <style jsx>{`
        .container {
          max-width: 860px;
          margin: 0 auto;
          padding: clamp(12px, 3vw, 28px);
          font-family: Arial, sans-serif;
          min-height: 100vh;
        }
        .top-nav {
          margin-bottom: 14px;
        }
        .back-link {
          display: inline-block;
          border-radius: 6px;
          padding: 8px 14px;
          background: #475569;
          color: #ffffff;
          font-weight: 700;
          text-decoration: none;
        }
        .back-link:hover {
          background: #334155;
        }
        h1 {
          margin: 0 0 18px;
          font-size: clamp(24px, 6vw, 38px);
          line-height: 1.1;
        }
        textarea,
        input {
          box-sizing: border-box;
          width: 100%;
          border: 1px solid #cbd5e1;
          border-radius: 6px;
          padding: 10px;
          font: inherit;
        }
        textarea {
          margin: 8px 0 18px;
          font-family: monospace;
          min-height: 180px;
          resize: vertical;
        }
        .numbers {
          display: grid;
          grid-template-columns: repeat(auto-fit, minmax(110px, 1fr));
          gap: 12px;
          margin-bottom: 18px;
        }
        label {
          display: grid;
          gap: 6px;
          font-weight: 700;
        }
        button {
          width: 100%;
          border: 0;
          border-radius: 6px;
          padding: 14px;
          background: #1976d2;
          color: white;
          cursor: pointer;
          font-weight: 700;
        }
        .result {
          margin-top: 22px;
          border-radius: 8px;
          padding: 16px;
          background: #f8fafc;
          border: 1px solid #e2e8f0;
        }
        .error {
          background: #fee2e2;
          border-color: #ef4444;
        }
        .match {
          display: grid;
          gap: 4px;
          margin: 10px 0;
          padding: 12px;
          border-radius: 6px;
          background: #dcfce7;
          overflow-wrap: anywhere;
        }
        @media (max-width: 560px) {
          textarea {
            min-height: 150px;
          }
          .numbers {
            grid-template-columns: repeat(2, minmax(0, 1fr));
          }
        }
      `}</style>
    </>
  );
}
