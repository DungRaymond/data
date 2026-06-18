import React, { useMemo } from 'react';
import { Box, Paper } from '@mui/material';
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

const calculateLinearRegression = (data) => {
  const filteredData = data.filter((point) => point.x > 0);
  const n = filteredData.length;

  if (n < 2) return { slope: 0, intercept: 0 };

  const sumX = filteredData.reduce((sum, point) => sum + point.x, 0);
  const sumY = filteredData.reduce((sum, point) => sum + point.y, 0);
  const sumXY = filteredData.reduce((sum, point) => sum + point.x * point.y, 0);
  const sumXX = filteredData.reduce((sum, point) => sum + point.x * point.x, 0);
  const denominator = n * sumXX - sumX * sumX;

  if (!denominator) return { slope: 0, intercept: sumY / n };

  const slope = (n * sumXY - sumX * sumY) / denominator;
  const intercept = (sumY - slope * sumX) / n;

  return { slope, intercept };
};

function LineChartWithTrend({ parsedData = [] }) {
  const chartData = useMemo(() => {
    const { slope, intercept } = calculateLinearRegression(parsedData);
    const trendData = parsedData.map((point) => slope * point.x + intercept);

    return {
      labels: parsedData.map((point) => `Term ${point.x}`),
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
  }, [parsedData]);

  const options = useMemo(() => ({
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
  }), []);

  return (
    <Box sx={{ p: 2, maxWidth: 900, mx: 'auto' }}>
      <Paper elevation={3} sx={{ p: 2, borderRadius: 2 }}>
        <Box sx={{ height: 400 }}>
          <Chart type="line" data={chartData} options={options} />
        </Box>
      </Paper>
    </Box>
  );
}

export default LineChartWithTrend;
