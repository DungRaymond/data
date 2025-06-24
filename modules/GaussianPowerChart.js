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

const GaussianSumChart = ({sum}) => {
  const [chartType, setChartType] = useState('line');
  const [sumData, setSumData] = useState([]);
  const [inputSum, setInputSum] = useState('');
  const [statistics, setStatistics] = useState({
    mean: 0,
    stdDev: 0,
    count: 0,
    min: 52,
    max: 288,
    skewness: 0,
    kurtosis: 0
  });

  // Sample data - replace with your actual sum data
  const [sampleSums] = useState(sum);

  // Initialize with sample data
  useEffect(() => {
    setSumData(sampleSums);
  }, []);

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

  // Create histogram bins
  const createHistogramData = () => {
    const binSize = 8;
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
    const { mean, stdDev } = statistics;
    
    for (let x = statistics.min; x <= statistics.max; x += 3) {
      const y = (1 / (stdDev * Math.sqrt(2 * Math.PI))) * 
                Math.exp(-0.5 * Math.pow((x - mean) / stdDev, 2));
      points.push(y * sumData.length * 3); // Scale to match histogram
      labels.push(x);
    }
    
    return { labels, points };
  };

  const { bins, frequencies } = createHistogramData();
  const gaussianCurve = generateGaussianCurve();

  const chartData = {
    labels: chartType === 'line' ? gaussianCurve.labels : bins.map(bin => `${bin}-${bin + 7}`),
    datasets: [
      {
        label: 'Actual Data Frequency',
        data: chartType === 'line' ? 
          gaussianCurve.labels.map(x => {
            const binIndex = Math.floor((x - bins[0]) / 8);
            return frequencies[binIndex] || 0;
          }) : frequencies,
        backgroundColor: 'rgba(54, 162, 235, 0.7)',
        borderColor: 'rgba(54, 162, 235, 1)',
        borderWidth: 2,
        fill: chartType === 'line',
        tension: 0.4
      },
      {
        label: 'Theoretical Gaussian Curve',
        data: chartType === 'line' ? gaussianCurve.points : 
          bins.map(bin => {
            const x = bin + 4; // Center of bin
            const y = (1 / (statistics.stdDev * Math.sqrt(2 * Math.PI))) * 
                     Math.exp(-0.5 * Math.pow((x - statistics.mean) / statistics.stdDev, 2));
            return y * sumData.length * 8; // Scale to match histogram
          }),
        backgroundColor: 'rgba(255, 99, 132, 0.2)',
        borderColor: 'rgba(255, 99, 132, 1)',
        borderWidth: 3,
        type: 'line',
        fill: false,
        tension: 0.4,
        pointRadius: 2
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
        text: 'Gaussian Distribution of Sum Values (7 Distinct Numbers from 1-55)',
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

          <div>
            <h4>Recent Sums:</h4>
            <div style={styles.chipContainer}>
              {sumData.slice(-30).map((sum, index) => (
                <span key={index} style={styles.chip}>
                  {sum}
                </span>
              ))}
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

      {/* <div style={styles.description}>
        <h3>About This Analysis</h3>
        <p>
          This chart visualizes the Gaussian (normal) distribution of sums created by selecting 7 distinct numbers from 1 to 55. 
          The <strong style={{color: '#2196f3'}}>blue area/bars</strong> show the actual frequency distribution of your data, 
          while the <strong style={{color: '#f44336'}}>red line</strong> shows the theoretical Gaussian curve based on your data's mean and standard deviation.
        </p>
        <p>
          <strong>Key insights:</strong> The minimum possible sum is 28 (1+2+3+4+5+6+7) and the maximum is 329 (49+50+51+52+53+54+55). 
          However, your real data shows a range of 64-304, which suggests there may be additional constraints or this represents a subset of possible combinations.
          Most combinations will cluster around the mean value, creating the characteristic bell curve shape of a normal distribution.
        </p>
        <p>
          <strong>Statistical Interpretation:</strong>
        </p>
        <ul style={{ marginLeft: '20px' }}>
          <li><strong>Skewness:</strong> Measures asymmetry. Values near 0 indicate symmetry, positive values indicate right tail, negative values indicate left tail.</li>
          <li><strong>Kurtosis:</strong> Measures tail heaviness compared to normal distribution. Values near 0 are normal, positive values have heavier tails, negative values have lighter tails.</li>
          <li><strong>Perfect Gaussian:</strong> Would have skewness = 0 and excess kurtosis = 0.</li>
        </ul>
      </div> */}
    </div>
  );
};

export default GaussianSumChart;