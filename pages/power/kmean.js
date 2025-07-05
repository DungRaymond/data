import React from 'react';
import { Line } from 'react-chartjs-2';
import { Container, Typography } from '@mui/material';
import axios from 'axios'
import fs from 'fs'
// import GaussianSumChart from '../../modules/GaussianPowerChart';
// import GaussianSum30Chart from '../../modules/GaussianPower30Latest'
import GaussianSumChart from '../../modules/GaussianChart';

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
  let onlysum = [];
  let error = null;
  
  try {
    const fullsum = await fetch(process.env.basepath + "api/getfullsumlist", {
                        method: "POST", // Use POST method
                        headers: {
                          "Content-Type": "application/json" // Specify content type
                        },
                        body: JSON.stringify({ message: "power" }) // Send the message "mega" in the request body
                      })
                        .then((res) => {
                          if (!res.ok) {
                            throw new Error("Network response was not ok");
                          }
                          return res.json(); // Parse the response JSON
                        })
                        .then((data) => {
                          return data
                        })
                        .catch((error) => {
                          console.error("Fetch error:", error); // Handle any fetch errors
                        });
    const fullsumavg = await fetch(process.env.basepath + "api/getavgsum", {
                        method: "POST", // Use POST method
                        headers: {
                          "Content-Type": "application/json" // Specify content type
                        },
                        body: JSON.stringify({ message: "power" }) // Send the message "mega" in the request body
                      })
                        .then((res) => {
                          if (!res.ok) {
                            throw new Error("Network response was not ok");
                          }
                          return res.json(); // Parse the response JSON
                        })
                        .then((data) => {
                          return data
                        })
                        .catch((error) => {
                          console.error("Fetch error:", error); // Handle any fetch errors
                        });;
    const onlysumlist = await fetch(process.env.basepath + "api/getonlysum", {
                        method: "POST", // Use POST method
                        headers: {
                          "Content-Type": "application/json" // Specify content type
                        },
                        body: JSON.stringify({ message: "power" }) // Send the message "mega" in the request body
                      })
                        .then((res) => {
                          if (!res.ok) {
                            throw new Error("Network response was not ok");
                          }
                          return res.json(); // Parse the response JSON
                        })
                        .then((data) => {
                          return data
                        })
                        .catch((error) => {
                          console.error("Fetch error:", error); // Handle any fetch errors
                        });;
    let sumData = fullsum;
    let sumAvgData = fullsumavg;
    onlysum = onlysumlist;
    // console.log(onlysum)
    
    if (!Array.isArray(sumData)) {
      throw new Error('Invalid data format');
    }
    
    let trimmed = sumData.slice(1000, revLength.power);
    data = trimmed.map(each => {
      return {x: each.term, y: each.sum}
    });
    let trimmedAvg = sumAvgData.slice(1000, revLength.power);
    // let trimmedAvg = sumAvgData
    avgData = trimmedAvg.map(each => {
      return {x: each.term, y: each.sumAvg}
    });

  } catch (err) {
    console.error(err);
    error = err.message;
  }
  
  return {
    props: {
      data,
      avgData,
      onlysum,
      error
    }
  };
}

export default function ChartPage({ data, avgData, onlysum, error }) {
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
        label: 'Threshold (168)',
        data: data.map(() => 168), // Same length as main data, all values = 168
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
        label: 'Threshold (168)',
        data: avgData.map(() => 168), // Same length as main data, all values = 168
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
          <GaussianSumChart sum={onlysum} smin={52} smax={288} />
          {/* <GaussianSum30Chart sum={onlysum} /> */}
          {/* <Typography variant="h4" gutterBottom>
            Line Chart showing Average Of Sum
          </Typography> */}
          {/* <Line data={chartAvgData} options={options} /> */}
    
          <hr/>
          <hr/>
    
          <Typography variant="h4" gutterBottom>
            Line Chart showing Sum Of Each Draw
          </Typography>
          <Line data={chartData} options={options} />
        </Container>
  );
}