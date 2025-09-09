import React, { useState, useEffect, useRef } from 'react';
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  BarElement,
  Title,
  Tooltip,
  Legend,
  Filler
} from 'chart.js';
import { Line, Bar } from 'react-chartjs-2';

// Register Chart.js components
ChartJS.register(
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  BarElement,
  Title,
  Tooltip,
  Legend,
  Filler
);

const GaussianSumChart = ({sum, smin, smax,}) => {
  const [chartType, setChartType] = useState('bar');
  const [sumData, setSumData] = useState([]);
  const [inputSum, setInputSum] = useState('');
  const [searchSum, setSearchSum] = useState('');
  const [searchResults, setSearchResults] = useState([]);
  const [startPoint, setStartPoint] = useState('');
  const [endPoint, setEndPoint] = useState('');
  const [appliedStartPoint, setAppliedStartPoint] = useState('');
  const [appliedEndPoint, setAppliedEndPoint] = useState('');
  const [filteredData, setFilteredData] = useState([]);
  const [useRange, setUseRange] = useState(false);
  const [statistics, setStatistics] = useState({
    mean: 0,
    stdDev: 0,
    count: 0,
    min: smin || 47,
    max: smax || 234,
    skewness: 0,
    kurtosis: 0
  });

  // Sample data - replace with your actual sum data
  const [sampleSums] = useState(sum || []);

  // Initialize with sample data
  useEffect(() => {
    setSumData(sampleSums);
  }, []);

  // Filter data based on array indices when useRange is enabled
  useEffect(() => {
  if (useRange && appliedStartPoint && appliedEndPoint) {
    const start = parseInt(appliedStartPoint);
    const end = parseInt(appliedEndPoint);
    if (!isNaN(start) && !isNaN(end) && start >= 1 && end <= sumData.length && start <= end) {
      // Convert to 0-based indexing and slice the array
      const filtered = sumData.slice(start - 1, end);
      setFilteredData(filtered);
    } else {
      setFilteredData(sumData);
    }
  } else {
    setFilteredData(sumData);
  }
}, [sumData, appliedStartPoint, appliedEndPoint, useRange]);

  // Calculate Gaussian distribution statistics including skewness and kurtosis
  useEffect(() => {
    const dataToAnalyze = useRange ? filteredData : sumData;
    if (dataToAnalyze.length === 0) return;

    const n = dataToAnalyze.length;
    const mean = dataToAnalyze.reduce((sum, val) => sum + val, 0) / n;
    const variance = dataToAnalyze.reduce((sum, val) => sum + Math.pow(val - mean, 2), 0) / n;
    const stdDev = Math.sqrt(variance);

    // Calculate skewness (third moment)
    const skewness = dataToAnalyze.reduce((sum, val) => sum + Math.pow((val - mean) / stdDev, 3), 0) / n;

    // Calculate kurtosis (fourth moment)
    const kurtosis = dataToAnalyze.reduce((sum, val) => sum + Math.pow((val - mean) / stdDev, 4), 0) / n;
    const excessKurtosis = kurtosis - 3; // Excess kurtosis (normal distribution has kurtosis = 3)

    setStatistics({
      mean: mean,
      stdDev: stdDev,
      count: n,
      min: Math.min(...dataToAnalyze),
      max: Math.max(...dataToAnalyze),
      skewness: skewness,
      kurtosis: excessKurtosis
    });
  }, [sumData, filteredData, useRange]);

  // Create histogram bins with fixed bin size of 2
  const createHistogramData = () => {
    const dataToAnalyze = useRange ? filteredData : sumData;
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
    dataToAnalyze.forEach(sum => {
      const binIndex = Math.floor((sum - minBin) / binSize);
      if (binIndex >= 0 && binIndex < frequencies.length) {
        frequencies[binIndex]++;
      }
    });

    return { bins, frequencies };
  };

  // Generate theoretical Gaussian curve - Updated for bin size 2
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

  // Generate theoretical Gaussian for bar chart
  const generateGaussianForBars = (bins) => {
    const { mean, stdDev, count } = statistics;
    const binSize = 2;
    
    return bins.map(binStart => {
      // Use the center of the bin for calculation
      const binCenter = binStart + binSize / 2;
      
      // Calculate Gaussian probability density at bin center
      const gaussianValue = (1 / (stdDev * Math.sqrt(2 * Math.PI))) * 
                           Math.exp(-0.5 * Math.pow((binCenter - mean) / stdDev, 2));
      
      // Scale by total count and bin width
      return gaussianValue * count * binSize;
    });
  };

  // Apply range filter for array indices
  const applyRangeFilter = () => {
    const start = parseInt(startPoint);
    const end = parseInt(endPoint);
    
    if (isNaN(start) || isNaN(end)) {
      alert('Please enter valid start and end indices');
      return;
    }
    
    if (start < 1 || end > sumData.length) {
      alert(`Indices must be between 1 and ${sumData.length}`);
      return;
    }
    
    if (start > end) {
      alert('Start index must be less than or equal to end index');
      return;
    }
    
    setAppliedStartPoint(startPoint);
    setAppliedEndPoint(endPoint);
    setUseRange(true);
  };

  // Clear range filter
  const clearRangeFilter = () => {
    setUseRange(false);
    setStartPoint('');
    setEndPoint('');
    setAppliedStartPoint('');
    setAppliedEndPoint('');
  };

  // Sum search function
  const searchForSum = () => {
    const searchValue = parseInt(searchSum);
    if (isNaN(searchValue)) {
      setSearchResults([]);
      return;
    }

    const dataToSearch = useRange ? filteredData : sumData;
    const indices = [];
    dataToSearch.forEach((sum, index) => {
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

  const { bins, frequencies } = createHistogramData();
  const gaussianCurve = generateGaussianCurve();
  const gaussianBars = generateGaussianForBars(bins);

  const chartData = {
    labels: chartType === 'line' ? gaussianCurve.labels : bins.map(bin => `${bin}-${bin + 1}`),
    datasets: [
      {
        label: 'Actual Data Frequency',
        data: chartType === 'line' ? 
          // For line chart, map Gaussian curve labels to histogram frequencies
          gaussianCurve.labels.map(x => {
            const binIndex = Math.floor((x - bins[0]) / 2);
            return binIndex >= 0 && binIndex < frequencies.length ? frequencies[binIndex] : 0;
          }) : frequencies,
        backgroundColor: 'rgba(54, 162, 235, 0.7)',
        borderColor: 'rgba(54, 162, 235, 1)',
        borderWidth: 2,
        fill: chartType === 'line',
        tension: 0.4,
        type: chartType === 'line' ? 'line' : 'bar'
      },
      {
        label: 'Theoretical Gaussian Curve',
        data: chartType === 'line' ? gaussianCurve.points : gaussianBars,
        backgroundColor: 'rgba(255, 99, 132, 0.2)',
        borderColor: 'rgba(255, 99, 132, 1)',
        borderWidth: 3,
        type: 'line',
        fill: false,
        tension: 0.4,
        pointRadius: chartType === 'line' ? 0 : 2
      }
    ]
  };

  const chartOptions = {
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
        display: false,
        text: `Gaussian Distribution Analysis${useRange ? ` (Elements: ${appliedStartPoint}-${appliedEndPoint})` : ''}`,
        font: {
          size: 18,
          weight: 'bold'
        },
        padding: 20
      },
      tooltip: {
        callbacks: {
          title: function(context) {
            return chartType === 'line' ? 
              `Sum: ${context[0].label}` : 
              `Range: ${context[0].label}`;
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
          display: false,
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
    const newData = [...sumData, sum];
    setSumData(newData);
    setInputSum('');
    
    // Force update of filtered data if using range
    if (useRange && appliedStartPoint && appliedEndPoint) {
      const start = parseInt(appliedStartPoint);
      const end = parseInt(appliedEndPoint);
      if (!isNaN(start) && !isNaN(end) && start >= 1 && end <= newData.length && start <= end) {
        setFilteredData(newData.slice(start - 1, end));
      }
    }
    
    // Clear any search results as data has changed
    setSearchResults([]);
    setSearchSum('');
  }
};

const removeLastSum = () => {
  if (sumData.length > 0) {
    const newData = sumData.slice(0, -1);
    setSumData(newData);
    
    // If we're using range filtering, check if we need to adjust the range
    if (useRange && appliedEndPoint) {
      const currentEndPoint = parseInt(appliedEndPoint);
      if (currentEndPoint > newData.length) {
        // Adjust the end point if it's now beyond the data length
        const newEndPoint = newData.length.toString();
        setAppliedEndPoint(newEndPoint);
        setEndPoint(newEndPoint);
        // Update filtered data with new range
        if (appliedStartPoint) {
          const start = parseInt(appliedStartPoint);
          if (start >= 1 && start <= newData.length) {
            setFilteredData(newData.slice(start - 1, newData.length));
          }
        }
      } else {
        // Update filtered data with existing range
        const start = parseInt(appliedStartPoint);
        const end = parseInt(appliedEndPoint);
        if (!isNaN(start) && !isNaN(end) && start >= 1 && end <= newData.length && start <= end) {
          setFilteredData(newData.slice(start - 1, end));
        }
      }
    }
    
    // Clear any search results as data has changed
    setSearchResults([]);
    setSearchSum('');
  }
};

const remove10LastSum = () => {
  if (sumData.length > 0) {
    // Calculate how many items to remove (up to 10, but not more than what's available)
    const itemsToRemove = Math.min(10, sumData.length);
    // Remove the calculated number of items from the end
    const newData = sumData.slice(0, sumData.length - itemsToRemove);
    setSumData(newData);
    
    // If we're using range filtering, check if we need to adjust the range
    if (useRange && appliedEndPoint) {
      const currentEndPoint = parseInt(appliedEndPoint);
      if (currentEndPoint > newData.length) {
        // Adjust the end point if it's now beyond the data length
        const newEndPoint = newData.length.toString();
        setAppliedEndPoint(newEndPoint);
        setEndPoint(newEndPoint);
        // Update filtered data with new range
        if (appliedStartPoint) {
          const start = parseInt(appliedStartPoint);
          if (start >= 1 && start <= newData.length) {
            setFilteredData(newData.slice(start - 1, newData.length));
          }
        }
      } else {
        // Update filtered data with existing range
        const start = parseInt(appliedStartPoint);
        const end = parseInt(appliedEndPoint);
        if (!isNaN(start) && !isNaN(end) && start >= 1 && end <= newData.length && start <= end) {
          setFilteredData(newData.slice(start - 1, end));
        }
      }
    }
    
    // Clear any search results as data has changed
    setSearchResults([]);
    setSearchSum('');
  }
};

  const clearData = () => {
    setSumData([]);
    setUseRange(false);
    setStartPoint('');
    setEndPoint('');
    setAppliedStartPoint('');
    setAppliedEndPoint('');
  };

  const resetToSample = () => {
    setSumData(sampleSums);
    setUseRange(false);
    setStartPoint('');
    setEndPoint('');
    setAppliedStartPoint('');
    setAppliedEndPoint('');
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

  const handleRangeKeyPress = (e) => {
    if (e.key === 'Enter') {
      applyRangeFilter();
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
    inputHalf: {
      width: '48%',
      padding: '8px',
      margin: '5px 1%',
      border: '1px solid #ccc',
      borderRadius: '4px',
      fontSize: '14px'
    },
    select: {
      width: '100%',
      padding: '8px',
      margin: '10px 0',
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
    buttonWarning: {
      padding: '8px 16px',
      margin: '5px',
      backgroundColor: '#ff9800',
      color: 'white',
      border: 'none',
      borderRadius: '4px',
      cursor: 'pointer',
      fontSize: '14px'
    },
    chip: {
      display: 'inline-block',
      padding: '4px 8px',
      margin: '2px',
      backgroundColor: '#e3f2fd',
      border: '1px solid #1976d2',
      borderRadius: '16px',
      fontSize: '12px',
      color: '#1976d2'
    },
    chipContainer: {
      display: 'flex',
      flexWrap: 'wrap',
      gap: '4px',
      marginTop: '10px'
    },
    searchResults: {
      backgroundColor: '#e8f5e8',
      padding: '10px',
      borderRadius: '4px',
      border: '1px solid #4caf50',
      marginTop: '10px'
    },
    rangeStatus: {
      backgroundColor: '#fff3e0',
      padding: '10px',
      borderRadius: '4px',
      border: '1px solid #ff9800',
      marginTop: '10px',
      fontSize: '14px'
    },
    description: {
      marginTop: '20px',
      padding: '20px',
      backgroundColor: '#f9f9f9',
      borderRadius: '8px',
      border: '1px solid #ddd'
    }
  };

  return (
    <div style={styles.container}>
      <div style={styles.header}>
        <h1 style={styles.title}>Gaussian Distribution Analysis</h1>
        {/* <p style={styles.subtitle}>Sum of 6 distinct numbers from 1 to 55</p> */}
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
            <label>Chart Type:</label>
            <select 
              style={styles.select}
              value={chartType}
              onChange={(e) => setChartType(e.target.value)}
            >
              <option value="bar">Bar Chart</option>
              <option value="line">Line Chart</option>
            </select>
          </div>

          <div style={{ marginTop: '20px' }}>
            <label>Array Index Range (1-{sumData.length}):</label>
            <div style={{ display: 'flex', gap: '5px' }}>
              <input
                style={styles.inputHalf}
                type="number"
                min="1"
                max={sumData.length}
                value={startPoint}
                onChange={(e) => setStartPoint(e.target.value)}
                onKeyPress={handleRangeKeyPress}
                placeholder="Start Index"
              />
              <input
                style={styles.inputHalf}
                type="number"
                min="1"
                max={sumData.length}
                value={endPoint}
                onChange={(e) => setEndPoint(e.target.value)}
                onKeyPress={handleRangeKeyPress}
                placeholder="End Index"
              />
            </div>
            <button style={styles.buttonWarning} onClick={applyRangeFilter}>
              Apply Range
            </button>
            <button style={styles.buttonSecondary} onClick={clearRangeFilter}>
              Clear Range
            </button>
            
            {useRange && (
              <div style={styles.rangeStatus}>
                <strong>Index Range Active:</strong> {startPoint} - {endPoint}
                <br />
                <small>Analyzing elements {startPoint} to {endPoint} ({filteredData.length} of {sumData.length} elements)</small>
              </div>
            )}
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
                  {useRange && <div>Within elements {startPoint} - {endPoint}</div>}
                </div>
              </div>
            )}
            
            {searchSum && searchResults.length === 0 && parseInt(searchSum) && (
              <div style={{...styles.searchResults, backgroundColor: '#ffebee', borderColor: '#f44336'}}>
                <strong>Sum {searchSum} not found in {useRange ? 'selected elements' : 'data'}</strong>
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
            {/* <button 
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
            </button> */}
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
          {chartType === 'line' ? (
            <Line data={chartData} options={chartOptions} />
          ) : (
            <Bar data={chartData} options={chartOptions} />
          )}
        </div>
      </div>
    </div>
  );
};

export default GaussianSumChart;