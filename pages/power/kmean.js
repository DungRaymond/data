import React, { useState, useEffect } from 'react';
import { Line } from 'react-chartjs-2';
import { Container, Typography, Box, TextField, Button, Grid } from '@mui/material';
import axios from 'axios'
// import fs from 'fs'
// import GaussianSumChart from '../../modules/GaussianPowerChart';
// import GaussianSum30Chart from '../../modules/GaussianPower30Latest'
import GaussianSumChart from '../../modules/GaussianChart';
import Head from 'next/head'

// const revLength = JSON.parse(fs.readFileSync('./json/dataLength.json'))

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
    
    // let trimmed = sumData.slice(1000, revLength.power);
    data = sumData.map(each => {
      return {x: each.term, y: each.sum}
    });
    // let trimmedAvg = sumAvgData.slice(1000, revLength.power);
    // let trimmedAvg = sumAvgData
    avgData = sumAvgData.map(each => {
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
  // Separate input state from actual chart range state
  const [sumChartInputStart, setSumChartInputStart] = useState(1100);
  const [sumChartInputEnd, setSumChartInputEnd] = useState(data ? data.length : 0);
  // const [sumChartInputEnd, setSumChartInputEnd] = useState(200)
  const [avgChartInputStart, setAvgChartInputStart] = useState(0);
  // const [avgChartInputEnd, setAvgChartInputEnd] = useState(avgData ? avgData.length : 0);
  const [avgChartInputEnd, setAvgChartInputEnd] = useState(200)

  // Actual chart range state (used for rendering charts)
  const [sumChartStart, setSumChartStart] = useState(1100);
  const [sumChartEnd, setSumChartEnd] = useState(data ? data.length : 0);
  // const [sumChartEnd, setSumChartEnd] = useState(200)
  const [avgChartStart, setAvgChartStart] = useState(0);
  // const [avgChartEnd, setAvgChartEnd] = useState(avgData ? avgData.length : 0);
  const [avgChartEnd, setAvgChartEnd] = useState(200)

  // Update input and chart end values when data changes
  useEffect(() => {
    if (data) {
      setSumChartInputEnd(data.length);
      setSumChartEnd(data.length);
      // setSumChartInputEnd(200);
      // setSumChartEnd(200);
    }
  }, [data]);

  useEffect(() => {
    if (avgData) {
      // setAvgChartInputEnd(avgData.length);
      // setAvgChartEnd(avgData.length);
      setAvgChartInputEnd(200);
      setAvgChartEnd(200);
    }
  }, [avgData]);

  if (error) {
    return (
      <Container maxWidth="lg" sx={{ mt: 4 }}>
        <Typography color="error">Error: {error}</Typography>
      </Container>
    );
  }

   // Handle range updates for sum chart
  const handleSumRangeUpdate = () => {
    const start = Math.max(0, Math.min(sumChartInputStart, data.length - 1));
    const end = Math.max(start + 1, Math.min(sumChartInputEnd, data.length));
    setSumChartStart(start);
    setSumChartEnd(end);
  };

  // Handle range updates for avg chart
  const handleAvgRangeUpdate = () => {
    const start = Math.max(0, Math.min(avgChartInputStart, avgData.length - 1));
    const end = Math.max(start + 1, Math.min(avgChartInputEnd, avgData.length));
    setAvgChartStart(start);
    setAvgChartEnd(end);
  };

  // Get sliced data for sum chart (now uses the actual chart range, not input)
  const getSlicedSumData = () => {
    return data.slice(sumChartStart, sumChartEnd);
  };

  // Get sliced data for avg chart (now uses the actual chart range, not input)
  const getSlicedAvgData = () => {
    return avgData.slice(avgChartStart, avgChartEnd);
  };

  if (!data || data.length === 0) {
    return (
      <Container maxWidth="lg" sx={{ mt: 4 }}>
        <Typography>No data available</Typography>
      </Container>
    );
  }

  // Prepare data for Chart.js
  const chartData = {
    labels: getSlicedSumData().map(point => point.x),
    datasets: [
      {
        label: 'Example Series',
        data: getSlicedSumData().map(point => point.y),
        fill: false,
        borderColor: 'rgba(75,192,192,1)',
        backgroundColor: 'rgba(75,192,192,0.4)',
        tension: 0.3,
      },
      // Red line at y=138
      {
        label: 'Threshold (168)',
        data: getSlicedSumData().map(() => 168), // Same length as main data, all values = 168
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
    labels: getSlicedAvgData().map(point => point.x),
    datasets: [
      {
        label: 'Expectation Series',
        data: getSlicedAvgData().map(point => point.y),
        fill: false,
        borderColor: 'rgba(75,192,192,1)',
        backgroundColor: 'rgba(75,192,192,0.4)',
        tension: 0.3,
      },
      // Red line at y=196
      {
        label: 'Threshold (168)',
        data: getSlicedAvgData().map(() => 168), // Same length as main data, all values = 168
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
    <>
    
      <Head>
        <title>Mega kmean</title>
      </Head>
    <Container maxWidth="100vw" sx={{ mt: 4 }}>
          <GaussianSumChart sum={onlysum} smin={52} smax={288} />
          <GaussianSumChart sum={onlysum} smin={52} smax={288} />
          {/* <GaussianSum30Chart sum={onlysum} /> */}
          {/* <Typography variant="h4" gutterBottom>
            Line Chart showing Average Of Sum
          </Typography> */}
          {/* <Line data={chartAvgData} options={options} /> */}
          {/* <GaussianSixNumbersChart sum={onlysum.slice(1180, onlysum.length)}/> */}
      
          {/* Sum Chart Section */}
          <Box sx={{ mb: 4 }}>
            <Typography variant="h4" gutterBottom>
              Line Chart showing Sum Of Each Draw
            </Typography>
            
            {/* Range Controls for Sum Chart */}
            <Box sx={{ mb: 2, p: 2, border: '1px solid #ccc', borderRadius: 1 }}>
              <Typography variant="h6" gutterBottom>
                Data Range Control (Total: {data.length} records)
              </Typography>
              <Grid container spacing={2} alignItems="center">
                <Grid item xs={12} sm={3}>
                  <TextField
                    label="Start Index"
                    type="number"
                    value={sumChartInputStart}
                    onChange={(e) => setSumChartInputStart(parseInt(e.target.value) || 0)}
                    inputProps={{ min: 0, max: data.length - 1 }}
                    fullWidth
                    size="small"
                  />
                </Grid>
                <Grid item xs={12} sm={3}>
                  <TextField
                    label="End Index"
                    type="number"
                    value={sumChartInputEnd}
                    onChange={(e) => setSumChartInputEnd(parseInt(e.target.value) || data.length)}
                    inputProps={{ min: 1, max: data.length }}
                    fullWidth
                    size="small"
                  />
                </Grid>
                <Grid item xs={12} sm={3}>
                  <Button 
                    variant="contained" 
                    onClick={handleSumRangeUpdate}
                    fullWidth
                  >
                    Update Range
                  </Button>
                </Grid>
                <Grid item xs={12} sm={3}>
                  <Typography variant="body2" color="text.secondary">
                    Showing: {sumChartEnd - sumChartStart} records
                  </Typography>
                </Grid>
              </Grid>
            </Box>
            <Line data={chartData} options={options} />
        </Box>

        
    
          <hr/>
          <hr/>
    
          {/* Average Chart Section */}
          <Box sx={{ mb: 4 }}>
            <Typography variant="h4" gutterBottom>
              Line Chart showing Average Of Sum
            </Typography>
            
            {/* Range Controls for Average Chart */}
            <Box sx={{ mb: 2, p: 2, border: '1px solid #ccc', borderRadius: 1 }}>
              <Typography variant="h6" gutterBottom>
                Data Range Control (Total: {avgData.length} records)
              </Typography>
              <Grid container spacing={2} alignItems="center">
                <Grid item xs={12} sm={3}>
                  <TextField
                    label="Start Index"
                    type="number"
                    value={avgChartInputStart}
                    onChange={(e) => setAvgChartInputStart(parseInt(e.target.value) || 0)}
                    inputProps={{ min: 0, max: avgData.length - 1 }}
                    fullWidth
                    size="small"
                  />
                </Grid>
                <Grid item xs={12} sm={3}>
                  <TextField
                    label="End Index"
                    type="number"
                    value={avgChartInputEnd}
                    onChange={(e) => setAvgChartInputEnd(parseInt(e.target.value) || avgData.length)}
                    inputProps={{ min: 1, max: avgData.length }}
                    fullWidth
                    size="small"
                  />
                </Grid>
                <Grid item xs={12} sm={3}>
                  <Button 
                    variant="contained" 
                    onClick={handleAvgRangeUpdate}
                    fullWidth
                  >
                    Update Range
                  </Button>
                </Grid>
                <Grid item xs={12} sm={3}>
                  <Typography variant="body2" color="text.secondary">
                    Showing: {avgChartEnd - avgChartStart} records
                  </Typography>
                </Grid>
              </Grid>
            </Box>
            
            <Line data={chartAvgData} options={options} />
          </Box>
        </Container>
    </>
  );
}