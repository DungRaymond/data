import React from 'react';
import { Line } from 'react-chartjs-2';
import { Container, Typography } from '@mui/material';
import axios from 'axios'

// Import Chart.js components and register them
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

ChartJS.register(
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  Title,
  Tooltip,
  Legend
);

export async function getServerSideProps() {
  let data = [];
  let error = null;
  
  try {
    const response = await axios.get(process.env.basepath + `/api/apikmeans45`);
    let sumData = JSON.parse(response.data);
    
    if (!Array.isArray(sumData)) {
      throw new Error('Invalid data format');
    }
    
    let trimmed = sumData.slice(1199, 1362);
    data = trimmed.map(each => {
      return {x: each.term, y: each.sum}
    });

  } catch (err) {
    console.error(err);
    error = err.message;
  }
  
  return {
    props: {
      data,
      error
    }
  };
}

export default function ChartPage({ data, error }) {
  if (error) {
    return (
      <Container maxWidth="lg" sx={{ mt: 4 }}>
        <Typography color="error">Error: {error}</Typography>
      </Container>
    );
  }

  if (!data || data.length === 0) {
    return (
      <Container maxWidth="lg" sx={{ mt: 4 }}>
        <Typography>No data available</Typography>
      </Container>
    );
  }

  // Prepare data for Chart.js
  const chartData = {
    labels: data.map(point => point.x),
    datasets: [
      {
        label: 'Example Series',
        data: data.map(point => point.y),
        fill: false,
        borderColor: 'rgba(75,192,192,1)',
        backgroundColor: 'rgba(75,192,192,0.4)',
        tension: 0.3,
      },
      // Red line at y=138
      {
        label: 'Threshold (138)',
        data: data.map(() => 138), // Same length as main data, all values = 138
        fill: false,
        borderColor: 'rgba(255, 0, 0, 1)', // Red color
        backgroundColor: 'rgba(255, 0, 0, 0.1)',
        borderWidth: 2,
        borderDash: [5, 5], // Dashed line
        pointRadius: 0, // No points on the line
        tension: 0,
      },
    ],
  };

  const options = {
    responsive: true,
    plugins: {
      legend: {
        position: 'top',
      },
      title: {
        display: true,
        text: 'Server-side Rendered Line Chart with Chart.js & React',
      },
    },
    scales: {
      x: {
        title: {
          display: true,
          text: 'X Axis',
        },
      },
      y: {
        title: {
          display: true,
          text: 'Y Axis',
        },
        beginAtZero: true,
      },
    },
  };

  return (
    <Container maxWidth="100vw" sx={{ mt: 4 }}>
      <Typography variant="h4" gutterBottom>
        Chart.js Line Chart with Next.js, React 18 & MUI
      </Typography>
      <Line data={chartData} options={options} />
    </Container>
  );
}