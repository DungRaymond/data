import React, { useState, useEffect } from 'react';
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  Title,
  Tooltip,
  Legend,
  Filler
} from 'chart.js';
import { Line } from 'react-chartjs-2';

// Register Chart.js components for Line chart
ChartJS.register(
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  Title,
  Tooltip,
  Legend,
  Filler
);

const GaussianLineChart = ({sum}) => {
  const [sumData, setSumData] = useState([]);
  const [inputSum, setInputSum] = useState('');
  const [searchSum, setSearchSum] = useState('');
  const [searchResults, setSearchResults] = useState([]);
  const [statistics, setStatistics] = useState({
    mean: 0,
    stdDev: 0,
    count: 0,
    min: 47,
    max: 234,
    skewness: 0,
    kurtosis: 0
  });

  // Sample data
  const [sampleSums] = useState(sum || []);

  // Initialize with sample data
  useEffect(() => {
    setSumData(sampleSums);
  }, []);

  // Calculate statistics
  useEffect(() => {
    if (sumData.length === 0) return;

    const n = sumData.length;
    const mean = sumData.reduce((sum, val) => sum + val, 0) / n;
    const variance = sumData.reduce((sum, val) => sum + Math.pow(val - mean, 2), 0) / n;
    const stdDev = Math.sqrt(variance);

    // Calculate skewness (third moment)
    const skewness = sumData.reduce((sum, val) => sum + Math.pow((val - mean) / stdDev, 3), 0) / n;

    // Calculate kurtosis (fourth moment)
    const kurtosis = sumData.reduce((sum, val) => sum + Math.pow((val - mean) / stdDev, 4), 0) / n;
    const excessKurtosis = kurtosis - 3;

    setStatistics({
      mean: mean,
      stdDev: stdDev,
      count: n,
      min: Math.min(...sumData),
      max: Math.max(...sumData),
      skewness: skewness,
      kurtosis: excessKurtosis
    });
  }, [sumData]);

  // Create histogram data for line chart
  const createHistogramDataForLine = () => {
    const binSize = 2;
    const minBin = Math.floor(statistics.min / binSize) * binSize;
    const maxBin = Math.ceil(statistics.max / binSize) * binSize;
    const bins = [];
    const frequencies = [];

    // Create bins
    for (let i = minBin; i <= maxBin; i += binSize) {
      bins.push(i);
      frequencies.push(0);
    }

    // Count frequencies
    sumData.forEach(sum => {
      const binIndex = Math.floor((sum - minBin) / binSize);
      if (binIndex >= 0 && binIndex < frequencies.length) {
        frequencies[binIndex]++;
      }
    });

    return { bins, frequencies };
  };

  // Generate theoretical Gaussian curve for line chart
  const generateGaussianCurve = () => {
    const points = [];
    const labels = [];
    const { mean, stdDev, count } = statistics;
    const binSize = 2;
    
    // Generate points for the theoretical curve
    for (let x = statistics.min; x <= statistics.max; x += 1) {
      // Standard Gaussian probability density function
      const gaussianValue = (1 / (stdDev * Math.sqrt(2 * Math.PI))) * 
                           Math.exp(-0.5 * Math.pow((x - mean) / stdDev, 2));
      
      // Scale by total count and bin width to match histogram
      const scaledValue = gaussianValue * count * binSize;
      
      points.push(scaledValue);
      labels.push(x);
    }
    
    return { labels, points };
  };

  // Sum search function
  const searchForSum = () => {
    const searchValue = parseInt(searchSum);
    if (isNaN(searchValue)) {
      setSearchResults([]);
      return;
    }

    const indices = [];
    sumData.forEach((sum, index) => {
      if (sum === searchValue) {
        indices.push(index);
      }
    });

    setSearchResults(indices);
  };

  const clearSearch = () => {
    setSearchSum('');
    setSearchResults([]);
  };

  const { bins, frequencies } = createHistogramDataForLine();
  const gaussianCurve = generateGaussianCurve();

  // Line chart specific data
  const lineChartData = {
    labels: gaussianCurve.labels,
    datasets: [
      {
        label: 'Actual Data Frequency',
        data: gaussianCurve.labels.map(x => {
          const binIndex = Math.floor((x - bins[0]) / 2);
          return binIndex >= 0 && binIndex < frequencies.length ? frequencies[binIndex] : 0;
        }),
        backgroundColor: 'rgba(54, 162, 235, 0.3)',
        borderColor: 'rgba(54, 162, 235, 1)',
        borderWidth: 2,
        fill: true,
        tension: 0.4,
        type: 'line'
      },
      {
        label: 'Theoretical Gaussian Curve',
        data: gaussianCurve.points,
        backgroundColor: 'rgba(255, 99, 132, 0.2)',
        borderColor: 'rgba(255, 99, 132, 1)',
        borderWidth: 3,
        type: 'line',
        fill: false,
        tension: 0.4,
        pointRadius: 0
      }
    ]
  };

  // Line chart specific options
  const lineChartOptions = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: {
        position: 'top',
        labels: {
          font: {
            size: 14
          }
        }
      },
      title: {
        display: true,
        text: 'Gaussian Distribution of Sum Values - Line Chart View',
        font: {
          size: 18,
          weight: 'bold'
        },
        padding: 20
      },
      tooltip: {
        callbacks: {
          title: function(context) {
            return `Sum: ${context[0].label}`;
          },
          label: function(context) {
            return `${context.dataset.label}: ${context.parsed.y.toFixed(2)}`;
          }
        }
      }
    },
    scales: {
      x: {
        title: {
          display: true,
          text: 'Sum Values',
          font: {
            size: 14,
            weight: 'bold'
          }
        },
        grid: {
          color: 'rgba(0, 0, 0, 0.1)'
        }
      },
      y: {
        title: {
          display: true,
          text: 'Frequency',
          font: {
            size: 14,
            weight: 'bold'
          }
        },
        beginAtZero: true,
        grid: {
          color: 'rgba(0, 0, 0, 0.1)'
        }
      }
    }
  };

  const addSum = () => {
    const sum = parseInt(inputSum);
    if (sum >= 64 && sum <= 304 && !isNaN(sum)) {
      setSumData([...sumData, sum]);
      setInputSum('');
    }
  };

  const removeLastSum = () => {
    if (sumData.length > 0) {
      setSumData(sumData.slice(0, -1));
    }
  };

  const remove10LastSum = () => {
    if (sumData.length > 0) {
      setSumData(sumData.slice(0, -10));
    }
  };

  const clearData = () => {
    setSumData([]);
  };

  const resetToSample = () => {
    setSumData(sampleSums);
  };

  const handleKeyPress = (e) => {
    if (e.key === 'Enter') {
      addSum();
    }
  };

  const handleSearchKeyPress = (e) => {
    if (e.key === 'Enter') {
      searchForSum();
    }
  };

  const styles = {
    container: {
      maxWidth: '1800px',
      margin: '0 auto',
      padding: '20px',
      fontFamily: 'Arial, sans-serif'
    },
    header: {
      textAlign: 'center',
      marginBottom: '30px'
    },
    title: {
      color: '#1976d2',
      fontSize: '2.5rem',
      marginBottom: '10px'
    },
    subtitle: {
      color: '#666',
      fontSize: '1.1rem'
    },
    grid: {
      display: 'grid',
      gridTemplateColumns: '300px 1fr',
      gap: '20px',
      alignItems: 'start'
    },
    sidebar: {
      backgroundColor: '#f5f5f5',
      padding: '20px',
      borderRadius: '8px',
      border: '1px solid #ddd'
    },
    chartContainer: {
      backgroundColor: 'white',
      padding: '20px',
      borderRadius: '8px',
      border: '1px solid #ddd',
      height: '500px'
    },
    statItem: {
      margin: '8px 0',
      fontSize: '14px'
    },
    input: {
      width: '100%',
      padding: '8px',
      margin: '5px 0',
      border: '1px solid #ccc',
      borderRadius: '4px',
      fontSize: '14px'
    },
    button: {
      padding: '8px 16px',
      margin: '5px',
      backgroundColor: '#1976d2',
      color: 'white',
      border: 'none',
      borderRadius: '4px',
      cursor: 'pointer',
      fontSize: '14px'
    },
    buttonDanger: {
      padding: '8px 16px',
      margin: '5px',
      backgroundColor: '#f44336',
      color: 'white',
      border: 'none',
      borderRadius: '4px',
      cursor: 'pointer',
      fontSize: '14px'
    },
    buttonSecondary: {
      padding: '8px 16px',
      margin: '5px',
      backgroundColor: '#f5f5f5',
      color: '#333',
      border: '1px solid #ccc',
      borderRadius: '4px',
      cursor: 'pointer',
      fontSize: '14px'
    },
    buttonSearch: {
      padding: '8px 16px',
      margin: '5px',
      backgroundColor: '#4caf50',
      color: 'white',
      border: 'none',
      borderRadius: '4px',
      cursor: 'pointer',
      fontSize: '14px'
    },
    searchResults: {
      backgroundColor: '#e8f5e8',
      padding: '10px',
      borderRadius: '4px',
      border: '1px solid #4caf50',
      marginTop: '10px'
    }
  };

  return (
    <div style={styles.container}>
      <div style={styles.header}>
        <h1 style={styles.title}>Gaussian Distribution Analysis - Line Chart</h1>
        <p style={styles.subtitle}>Sum of 6 distinct numbers from 1 to 55</p>
      </div>

      <div style={styles.grid}>
        <div style={styles.sidebar}>
          <h3>Statistics</h3>
          <div style={styles.statItem}>
            <strong>Sample Size:</strong> {statistics.count}
          </div>
          <div style={styles.statItem}>
            <strong>Mean:</strong> {statistics.mean.toFixed(2)}
          </div>
          <div style={styles.statItem}>
            <strong>Std Dev:</strong> {statistics.stdDev.toFixed(2)}
          </div>
          <div style={styles.statItem}>
            <strong>Range:</strong> {statistics.min} - {statistics.max}
          </div>
          <div style={styles.statItem}>
            <strong>Skewness:</strong> {statistics.skewness.toFixed(3)}
            <div style={{ fontSize: '11px', color: '#666', marginTop: '2px' }}>
              {Math.abs(statistics.skewness) < 0.5 ? 'Approximately symmetric' :
               statistics.skewness > 0.5 ? 'Right-skewed (positive)' :
               'Left-skewed (negative)'}
            </div>
          </div>
          <div style={styles.statItem}>
            <strong>Kurtosis:</strong> {statistics.kurtosis.toFixed(3)}
            <div style={{ fontSize: '11px', color: '#666', marginTop: '2px' }}>
              {Math.abs(statistics.kurtosis) < 0.5 ? 'Normal tail behavior' :
               statistics.kurtosis > 0.5 ? 'Heavy tails (leptokurtic)' :
               'Light tails (platykurtic)'}
            </div>
          </div>

          <div style={{ marginTop: '20px' }}>
            <label>Search Sum:</label>
            <input
              style={styles.input}
              type="number"
              value={searchSum}
              onChange={(e) => setSearchSum(e.target.value)}
              onKeyPress={handleSearchKeyPress}
              placeholder="Enter sum to search"
            />
            <button style={styles.buttonSearch} onClick={searchForSum}>
              Search
            </button>
            <button style={styles.buttonSecondary} onClick={clearSearch}>
              Clear
            </button>
            
            {searchResults.length > 0 && (
              <div style={styles.searchResults}>
                <strong>Found {searchResults.length} occurrence(s) of sum {searchSum}</strong>
                <div style={{ fontSize: '12px', color: '#666', marginTop: '5px' }}>
                  Positions: {searchResults.map(i => i + 1).join(', ')}
                </div>
              </div>
            )}
            
            {searchSum && searchResults.length === 0 && parseInt(searchSum) && (
              <div style={{...styles.searchResults, backgroundColor: '#ffebee', borderColor: '#f44336'}}>
                <strong>Sum {searchSum} not found in data</strong>
              </div>
            )}
          </div>

          <div style={{ marginTop: '20px' }}>
            <label>Add Sum (64-304):</label>
            <input
              style={styles.input}
              type="number"
              min="64"
              max="304"
              value={inputSum}
              onChange={(e) => setInputSum(e.target.value)}
              onKeyPress={handleKeyPress}
              placeholder="Enter sum value"
            />
            <button style={styles.button} onClick={addSum}>
              Add Sum
            </button>
            <button 
              style={styles.buttonDanger} 
              onClick={removeLastSum}
              disabled={sumData.length === 0}
            >
              Remove Last
            </button>
            <button 
              style={styles.buttonDanger} 
              onClick={remove10LastSum}
              disabled={sumData.length === 0}
            >
              Remove 10 Last
            </button>
          </div>

          <div style={{ marginTop: '20px' }}>
            <button style={styles.buttonSecondary} onClick={resetToSample}>
              Reset Sample Data
            </button>
            <button style={styles.buttonSecondary} onClick={clearData}>
              Clear All Data
            </button>
          </div>
        </div>

        <div style={styles.chartContainer}>
          <Line data={lineChartData} options={lineChartOptions} />
        </div>
      </div>
    </div>
  );
};

export default GaussianLineChart;