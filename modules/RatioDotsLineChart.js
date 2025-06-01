import React, { useEffect, useRef } from 'react';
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

function LineChartWithTrend({parsedData}) {
  // Sample data - you can replace this with your actual data
  // const realData = [
  //   { x: 1, y: 12 },
  //   { x: 2, y: 19 },
  //   { x: 3, y: 15 },
  //   { x: 4, y: 25 },
  //   { x: 5, y: 22 },
  //   { x: 6, y: 30 },
  //   { x: 7, y: 28 },
  //   { x: 8, y: 35 },
  //   { x: 9, y: 32 },
  //   { x: 10, y: 40 },
  // ];
  const realData = parsedData;

  // ANCHOR: Calculate linear regression for trend line v1
  // const calculateLinearRegression = (data) => {
  //   const n = data.length;
  //   const sumX = data.reduce((sum, point) => sum + point.x, 0);
  //   const sumY = data.reduce((sum, point) => sum + point.y, 0);
  //   const sumXY = data.reduce((sum, point) => sum + point.x * point.y, 0);
  //   const sumXX = data.reduce((sum, point) => sum + point.x * point.x, 0);

  //   const slope = (n * sumXY - sumX * sumY) / (n * sumXX - sumX * sumX);
  //   const intercept = (sumY - slope * sumX) / n;

  //   return { slope, intercept };
  // };

  // ANCHOR: Calculate linear regression excluding first 20 data points
  const calculateLinearRegression = (data) => {
    // Filter out first 20 data points
    const filteredData = data.filter(point => point.x > 580);
    
    const n = filteredData.length;
    const sumX = filteredData.reduce((sum, point) => sum + point.x, 0);
    const sumY = filteredData.reduce((sum, point) => sum + point.y, 0);
    const sumXY = filteredData.reduce((sum, point) => sum + point.x * point.y, 0);
    const sumXX = filteredData.reduce((sum, point) => sum + point.x * point.x, 0);

    const slope = (n * sumXY - sumX * sumY) / (n * sumXX - sumX * sumX);
    const intercept = (sumY - slope * sumX) / n;

    return { slope, intercept };
  };

  const { slope, intercept } = calculateLinearRegression(realData);

  // Generate trend line data
  const trendData = realData.map(point => ({
    x: point.x,
    y: slope * point.x + intercept
  }));

  const chartData = {
    labels: realData.map(point => `Term ${point.x}`),
    datasets: [
      {
        label: 'Real Data',
        data: realData.map(point => point.y),
        borderColor: 'rgb(59, 130, 246)',
        backgroundColor: 'rgba(59, 130, 246, 0.8)',
        pointBackgroundColor: 'rgba(59, 130, 246, 1)',
        pointBorderColor: 'white',
        pointBorderWidth: 2,
        pointRadius: 8,
        pointHoverRadius: 10,
        showLine: false, // Only show dots, no connecting line
        tension: 0,
      },
      {
        label: 'Linear Trend',
        data: trendData.map(point => point.y),
        borderColor: 'rgb(239, 68, 68)',
        backgroundColor: 'rgba(239, 68, 68, 0.1)',
        pointRadius: 0, // No dots for trend line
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
          padding: 20,
          font: {
            size: 14
          }
        }
      },
      title: {
        display: true,
        text: 'Data Points with Linear Trend Line',
        font: {
          size: 18,
          weight: 'bold'
        },
        padding: 20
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
          label: function(context) {
            const label = context.dataset.label || '';
            const value = context.parsed.y.toFixed(2);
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
          font: {
            size: 14,
            weight: 'bold'
          }
        },
        grid: {
          color: 'rgba(0, 0, 0, 0.1)',
        }
      },
      y: {
        display: true,
        title: {
          display: true,
          text: 'Y Values',
          font: {
            size: 14,
            weight: 'bold'
          }
        },
        grid: {
          color: 'rgba(0, 0, 0, 0.1)',
        }
      }
    },
    interaction: {
      mode: 'nearest',
      axis: 'x',
      intersect: false
    }
  };

  return (
    <Box sx={{ p: 3, maxWidth: 1200, mx: 'auto' }}>
      <Paper elevation={3} sx={{ p: 3, borderRadius: 2 }}>
        <Typography variant="h4" component="h1" gutterBottom align="center" sx={{ mb: 3 }}>
          Line Chart with Data Points and Linear Trend
        </Typography>
        
        <Box sx={{ height: 500, mb: 3 }}>
          <Chart type="line" data={chartData} options={options} />
        </Box>

        <Box sx={{ mt: 3, p: 2, backgroundColor: 'rgba(0, 0, 0, 0.02)', borderRadius: 1 }}>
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
};

export default LineChartWithTrend;