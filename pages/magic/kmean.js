import React from 'react';
import { Line } from 'react-chartjs-2';
import { Container, Typography } from '@mui/material';
import axios from 'axios'
import fs from 'fs'
import GaussianSumChart from "../../modules/GaussianMagicChart.js";
import GaussianSumLatest from '../../modules/GaussianMagic30Latest.js';

const revLength = JSON.parse(fs.readFileSync('./json/dataLength.json'))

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
  let avgData = [];
  let error = null;
  
  try {
    const response = await axios.get(process.env.basepath + `/api/apikmeans56`);
    const responseAvg = await axios.get(process.env.basepath + `/api/apikmeansSumAvg56`);
    let sumData = JSON.parse(response.data);
    let sumAvgData = JSON.parse(responseAvg.data);
    
    if (!Array.isArray(sumData)) {
      throw new Error('Invalid data format');
    }
    
    let trimmedAvg = sumAvgData.slice(385, revLength.power);
    // let trimmedAvg = sumAvgData
    avgData = trimmedAvg.map(each => {
      return {x: each.term, y: each.sumAvg}
    });
    let trimmed = sumData.slice(900, revLength.power);
    // let trimmed = sumData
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
      avgData,
      error
    }
  };
}

// ANCHOR Page goes here

export default function ChartPage({ data, avgData, error }) {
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
      // Red line at y=196
      {
        label: 'Threshold (196)',
        data: data.map(() => 196), // Same length as main data, all values = 196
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
  const chartAvgData = {
    labels: avgData.map(point => point.x),
    datasets: [
      {
        label: 'Expectation Series',
        data: avgData.map(point => point.y),
        fill: false,
        borderColor: 'rgba(75,192,192,1)',
        backgroundColor: 'rgba(75,192,192,0.4)',
        tension: 0.3,
      },
      // Red line at y=196
      {
        label: 'Threshold (196)',
        data: avgData.map(() => 196), // Same length as main data, all values = 196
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
        beginAtZero: false,
      },
    },
  };

  return (
    <Container maxWidth="100vw" sx={{ mt: 4 }}>
      <GaussianSumChart />
      <GaussianSumLatest />
      <Typography variant="h4" gutterBottom>
        Line Chart showing Average Of Sum
      </Typography>
      <Line data={chartAvgData} options={options} />

      <hr/>
      <hr/>

      <Typography variant="h4" gutterBottom>
        Line Chart showing Sum Of Each Draw
      </Typography>
      <Line data={chartData} options={options} />
    </Container>
  );
}