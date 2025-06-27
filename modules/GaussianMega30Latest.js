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

const GaussianSumChart = ({sum = []}) => {
  const [chartType, setChartType] = useState('line');
  const [sumData, setSumData] = useState([]);
  const [inputSum, setInputSum] = useState('');
  const [searchSum, setSearchSum] = useState('');
  const [statistics, setStatistics] = useState({
    mean: 0,
    stdDev: 0,
    count: 0,
    min: 47,
    max: 234,
    skewness: 0,
    kurtosis: 0
  });

  // Sample data - replace with your actual sum data
  const [sampleSums] = useState(sum.length > 1200 ? sum.slice(1200, sum.length) : [165, 178, 142, 189, 156, 173, 198, 145, 167, 184, 159, 176, 192, 148, 171, 187, 163, 180, 195, 152, 174, 188, 161, 177, 194]);

  // Initialize with sample data
  useEffect(() => {
    setSumData(sampleSums);
  }, [sampleSums]);

  // Calculate Gaussian distribution statistics including skewness and kurtosis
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
    const excessKurtosis = kurtosis - 3; // Excess kurtosis (normal distribution has kurtosis = 3)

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

  // Filter sums based on search
  const filteredSums = sumData.filter(sum => 
    searchSum === '' || sum.toString().includes(searchSum)
  );

  // Create histogram bins with fixed bin size of 2
  const createHistogramData = () => {
    const binSize = 2; // Fixed bin size of 2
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

  // Generate theoretical Gaussian curve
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
        display: true,
        text: 'Gaussian Distribution of Sum Values - Bin Size 2',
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
      setSumData(sumData.slice(0, -15));
    }
  };

  const clearData = () => {
    setSumData([]);
  };

  const resetToSample = () => {
    setSumData(sampleSums);
  };

  const clearSearch = () => {
    setSearchSum('');
  };

  const handleKeyPress = (e) => {
    if (e.key === 'Enter') {
      addSum();
    }
  };

  const handleSearchKeyPress = (e) => {
    if (e.key === 'Escape') {
      clearSearch();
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
    searchInput: {
      width: '100%',
      padding: '8px',
      margin: '5px 0',
      border: '2px solid #4caf50',
      borderRadius: '4px',
      fontSize: '14px',
      backgroundColor: '#f9fff9'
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
    buttonSuccess: {
      padding: '8px 16px',
      margin: '5px',
      backgroundColor: '#4caf50',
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
    chipHighlight: {
      display: 'inline-block',
      padding: '4px 8px',
      margin: '2px',
      backgroundColor: '#fff3cd',
      border: '2px solid #ffc107',
      borderRadius: '16px',
      fontSize: '12px',
      color: '#856404',
      fontWeight: 'bold'
    },
    chipContainer: {
      display: 'flex',
      flexWrap: 'wrap',
      gap: '4px',
      marginTop: '10px',
      maxHeight: '200px',
      overflowY: 'auto',
      padding: '5px',
      border: '1px solid #ddd',
      borderRadius: '4px',
      backgroundColor: 'white'
    },
    searchContainer: {
      position: 'relative'
    },
    searchInfo: {
      fontSize: '12px',
      color: '#666',
      marginTop: '5px',
      fontStyle: 'italic'
    }
  };

  return (
    <div style={styles.container}>
      <div style={styles.header}>
        <h1 style={styles.title}>Gaussian Distribution Analysis</h1>
        <p style={styles.subtitle}>Fixed Bin Size 2 - Sum of 6 distinct numbers from 1 to 55</p>
      </div>

      <div style={styles.grid}>
        <div style={styles.sidebar}>
          <h3>Statistics</h3>
          <div style={styles.statItem}>
            <strong>Sample Size:</strong> {statistics.count}
          </div>
          <div style={styles.statItem}>
            <strong>Bin Size:</strong> 2 (Fixed)
          </div>
          <div style={styles.statItem}>
            <strong>Number of Bins:</strong> {bins.length}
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
              <option value="line">Line Chart</option>
              <option value="bar">Bar Chart</option>
            </select>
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

          <div style={{ marginTop: '20px' }}>
            <div style={styles.searchContainer}>
              <label>Search Sums:</label>
              <input
                style={styles.searchInput}
                type="text"
                value={searchSum}
                onChange={(e) => setSearchSum(e.target.value)}
                onKeyPress={handleSearchKeyPress}
                placeholder="Enter sum to search (e.g., 175)"
              />
              {searchSum && (
                <button style={styles.buttonSuccess} onClick={clearSearch}>
                  Clear Search
                </button>
              )}
              {searchSum && (
                <div style={styles.searchInfo}>
                  Showing {filteredSums.length} of {sumData.length} sums
                  {filteredSums.length === 0 && ' (no matches)'}
                  <br />
                  Press Escape to clear search
                </div>
              )}
            </div>
          </div>

          <div>
            <h4>Recent Sums:</h4>
            <div style={styles.chipContainer}>
              {(searchSum ? filteredSums : sumData).map((sum, index) => {
                const isHighlighted = searchSum && sum.toString().includes(searchSum);
                return (
                  <span 
                    key={searchSum ? `${sum}-${index}` : index} 
                    style={isHighlighted ? styles.chipHighlight : styles.chip}
                  >
                    {sum}
                  </span>
                );
              })}
              {searchSum && filteredSums.length === 0 && (
                <div style={{ 
                  padding: '10px', 
                  color: '#666', 
                  fontStyle: 'italic',
                  width: '100%',
                  textAlign: 'center'
                }}>
                  No sums found matching "{searchSum}"
                </div>
              )}
            </div>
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