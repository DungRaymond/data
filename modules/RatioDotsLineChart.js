import React from 'react';
import { Box, Typography, Paper } from '@mui/material';
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  Title,
  Tooltip,
  Legend,
} from 'chart.js';
import { Chart } from 'react-chartjs-2';

// Register Chart.js components
ChartJS.register(
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  Title,
  Tooltip,
  Legend
);

function LineChartWithTrend({ parsedData }) {
  // Calculate linear regression excluding first data point (x > 0)
  const calculateLinearRegression = (data) => {
    const filteredData = data.filter(point => point.x > 0);
    const n = filteredData.length;
    
    if (n < 2) return { slope: 0, intercept: 0 };
    
    const sumX = filteredData.reduce((sum, point) => sum + point.x, 0);
    const sumY = filteredData.reduce((sum, point) => sum + point.y, 0);
    const sumXY = filteredData.reduce((sum, point) => sum + point.x * point.y, 0);
    const sumXX = filteredData.reduce((sum, point) => sum + point.x * point.x, 0);

    const slope = (n * sumXY - sumX * sumY) / (n * sumXX - sumX * sumX);
    const intercept = (sumY - slope * sumX) / n;

    return { slope, intercept };
  };

  const { slope, intercept } = calculateLinearRegression(parsedData);

  // Generate trend line data
  const trendData = parsedData.map(point => slope * point.x + intercept);

  const chartData = {
    labels: parsedData.map(point => `Term ${point.x}`),
    datasets: [
      {
        label: 'Real Data',
        data: parsedData.map(point => point.y),
        borderColor: 'rgb(59, 130, 246)',
        backgroundColor: 'rgba(59, 130, 246, 0.8)',
        pointBackgroundColor: 'rgba(59, 130, 246, 1)',
        pointBorderColor: 'white',
        pointBorderWidth: 2,
        pointRadius: 8,
        pointHoverRadius: 10,
        showLine: false,
        tension: 0,
      },
      {
        label: 'Linear Trend',
        data: trendData,
        borderColor: 'rgb(239, 68, 68)',
        backgroundColor: 'rgba(239, 68, 68, 0.1)',
        pointRadius: 0,
        pointHoverRadius: 0,
        borderWidth: 3,
        tension: 0,
        fill: false,
      }
    ],
  };

  const options = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: {
        position: 'top',
        labels: {
          usePointStyle: true,
          padding: 15,
          font: { size: 12 }
        }
      },
      title: {
        display: true,
        text: 'Data Points with Linear Trend Line',
        font: { size: 16, weight: 'bold' },
        padding: 15
      },
      tooltip: {
        mode: 'index',
        intersect: false,
        backgroundColor: 'rgba(0, 0, 0, 0.8)',
        titleColor: 'white',
        bodyColor: 'white',
        borderColor: 'rgba(255, 255, 255, 0.2)',
        borderWidth: 1,
        cornerRadius: 8,
        displayColors: true,
        callbacks: {
          label: (context) => {
            const label = context.dataset.label || '';
            const value = context.parsed.y.toFixed(4);
            return `${label}: ${value}`;
          }
        }
      }
    },
    scales: {
      x: {
        display: true,
        title: {
          display: true,
          text: 'X Values',
          font: { size: 12, weight: 'bold' }
        },
        grid: { color: 'rgba(0, 0, 0, 0.1)' }
      },
      y: {
        display: true,
        title: {
          display: true,
          text: 'Y Values',
          font: { size: 12, weight: 'bold' }
        },
        grid: { color: 'rgba(0, 0, 0, 0.1)' }
      }
    },
    interaction: {
      mode: 'nearest',
      axis: 'x',
      intersect: false
    }
  };

  return (
    <Box sx={{ p: 2, maxWidth: 600, mx: 'auto' }}>
      <Paper elevation={3} sx={{ p: 2, borderRadius: 2 }}>
        <Typography variant="h5" component="h1" gutterBottom align="center" sx={{ mb: 2 }}>
          Line Chart with Data Points and Linear Trend
        </Typography>
        
        <Box sx={{ height: 250, mb: 2 }}>
          <Chart type="line" data={chartData} options={options} />
        </Box>

        <Box sx={{ mt: 2, p: 2, backgroundColor: 'rgba(0, 0, 0, 0.02)', borderRadius: 1 }}>
          <Typography variant="h6" gutterBottom>
            Linear Regression Details:
          </Typography>
          <Typography variant="body2" color="text.secondary">
            Slope: {slope.toFixed(4)} | Intercept: {intercept.toFixed(4)} | 
            Equation: y = {slope.toFixed(4)}x + {intercept.toFixed(4)}
          </Typography>
        </Box>
      </Paper>
    </Box>
  );
}

export default LineChartWithTrend;