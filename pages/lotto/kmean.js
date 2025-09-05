import React, { useState, useMemo } from 'react';
import { Line } from 'react-chartjs-2';
import { Container, Typography, Box, Slider, TextField, Button, Grid } from '@mui/material';
import Head from 'next/head'

import GaussianSumChart from '../../modules/GaussianChart';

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
                        method: "POST",
                        headers: {
                          "Content-Type": "application/json"
                        },
                        body: JSON.stringify({ message: "lotto" })
                      })
                        .then((res) => {
                          if (!res.ok) {
                            throw new Error("Network response was not ok");
                          }
                          return res.json();
                        })
                        .then((data) => {
                          return data
                        })
                        .catch((error) => {
                          console.error("Fetch error:", error);
                        });
    const fullsumavg = await fetch(process.env.basepath + "api/getavgsum", {
                        method: "POST",
                        headers: {
                          "Content-Type": "application/json"
                        },
                        body: JSON.stringify({ message: "lotto" })
                      })
                        .then((res) => {
                          if (!res.ok) {
                            throw new Error("Network response was not ok");
                          }
                          return res.json();
                        })
                        .then((data) => {
                          return data
                        })
                        .catch((error) => {
                          console.error("Fetch error:", error);
                        });
    const onlysumlist = await fetch(process.env.basepath + "api/getonlysum", {
                        method: "POST",
                        headers: {
                          "Content-Type": "application/json"
                        },
                        body: JSON.stringify({ message: "lotto" })
                      })
                        .then((res) => {
                          if (!res.ok) {
                            throw new Error("Network response was not ok");
                          }
                          return res.json();
                        })
                        .then((data) => {
                          return data
                        })
                        .catch((error) => {
                          console.error("Fetch error:", error);
                        });

    let sumData = fullsum;
    let sumAvgData = fullsumavg;
    onlysum = onlysumlist;
    
    if (!Array.isArray(sumData)) {
      throw new Error('Invalid data format');
    }
    
    data = sumData.map(each => {
      return {x: each.term, y: each.sum}
    });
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
  // State for range selection
  const [rangeType, setRangeType] = useState('all'); // 'all', 'latest', 'custom', 'slider'
  const [customStart, setCustomStart] = useState('');
  const [customEnd, setCustomEnd] = useState('');
  const [latestCount, setLatestCount] = useState(50);
  const [sliderRange, setSliderRange] = useState([0, data?.length - 1 || 0]);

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

  // Filtered data based on selection
  const filteredData = useMemo(() => {
    if (rangeType === 'all') {
      return data;
    } else if (rangeType === 'latest') {
      return data.slice(-latestCount);
    } else if (rangeType === 'custom') {
      if (customStart && customEnd) {
        const startIndex = data.findIndex(item => item.x >= customStart);
        const endIndex = data.findIndex(item => item.x > customEnd);
        if (startIndex !== -1) {
          return data.slice(startIndex, endIndex === -1 ? undefined : endIndex);
        }
      }
      return data;
    } else if (rangeType === 'slider') {
      return data.slice(sliderRange[0], sliderRange[1] + 1);
    }
    return data;
  }, [data, rangeType, customStart, customEnd, latestCount, sliderRange]);

  // Prepare data for Chart.js
  const chartData = {
    labels: filteredData.map(point => point.x),
    datasets: [
      {
        label: 'Example Series',
        data: filteredData.map(point => point.y),
        fill: false,
        borderColor: 'rgba(75,192,192,1)',
        backgroundColor: 'rgba(75,192,192,0.4)',
        tension: 0.3,
      },
      {
        label: 'Threshold (91)',
        data: filteredData.map(() => 91),
        fill: false,
        borderColor: 'rgba(255, 0, 0, 1)',
        backgroundColor: 'rgba(255, 0, 0, 0.1)',
        borderWidth: 2,
        borderDash: [5, 5],
        pointRadius: 0,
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
      {
        label: 'Threshold (91)',
        data: avgData.map(() => 91),
        fill: false,
        borderColor: 'rgba(255, 0, 0, 1)',
        backgroundColor: 'rgba(255, 0, 0, 0.1)',
        borderWidth: 2,
        borderDash: [5, 5],
        pointRadius: 0,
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

  // Handle slider change
  const handleSliderChange = (event, newValue) => {
    setSliderRange(newValue);
  };

  // Quick preset buttons
  const handlePresetClick = (preset) => {
    switch (preset) {
      case 'last10':
        setRangeType('latest');
        setLatestCount(10);
        break;
      case 'last50':
        setRangeType('latest');
        setLatestCount(50);
        break;
      case 'last100':
        setRangeType('latest');
        setLatestCount(100);
        break;
      case 'all':
        setRangeType('all');
        break;
      default:
        break;
    }
  };

  return (
    <>
      <Head>
        <title>Lotto kmean</title>
      </Head>
    <Container maxWidth="100vw" sx={{ mt: 4 }}>
      <GaussianSumChart sum={onlysum} />
      
      <Typography variant="h4" gutterBottom>
        Line Chart showing Sum Of Each Draw
      </Typography>
      
      {/* Range Selection Controls */}
      <Box sx={{ mb: 4, p: 3, border: '1px solid #e0e0e0', borderRadius: 2, backgroundColor: '#f9f9f9' }}>
        <Typography variant="h6" gutterBottom>
          Data Range Selection
        </Typography>
        
        {/* Quick Preset Buttons */}
        <Box sx={{ mb: 3 }}>
          <Typography variant="subtitle2" gutterBottom>
            Quick Presets:
          </Typography>
          <Grid container spacing={1}>
            <Grid item>
              <Button 
                variant={rangeType === 'all' ? 'contained' : 'outlined'} 
                size="small"
                onClick={() => handlePresetClick('all')}
              >
                All Data
              </Button>
            </Grid>
            <Grid item>
              <Button 
                variant={rangeType === 'latest' && latestCount === 10 ? 'contained' : 'outlined'} 
                size="small"
                onClick={() => handlePresetClick('last10')}
              >
                Last 10
              </Button>
            </Grid>
            <Grid item>
              <Button 
                variant={rangeType === 'latest' && latestCount === 50 ? 'contained' : 'outlined'} 
                size="small"
                onClick={() => handlePresetClick('last50')}
              >
                Last 50
              </Button>
            </Grid>
            <Grid item>
              <Button 
                variant={rangeType === 'latest' && latestCount === 100 ? 'contained' : 'outlined'} 
                size="small"
                onClick={() => handlePresetClick('last100')}
              >
                Last 100
              </Button>
            </Grid>
          </Grid>
        </Box>

        {/* Latest N entries */}
        <Box sx={{ mb: 3 }}>
          <Typography variant="subtitle2" gutterBottom>
            Show Latest N Entries:
          </Typography>
          <Grid container spacing={2} alignItems="center">
            <Grid item>
              <Button 
                variant={rangeType === 'latest' ? 'contained' : 'outlined'}
                onClick={() => setRangeType('latest')}
              >
                Latest
              </Button>
            </Grid>
            <Grid item>
              <TextField
                type="number"
                size="small"
                value={latestCount}
                onChange={(e) => setLatestCount(Math.max(1, parseInt(e.target.value) || 1))}
                sx={{ width: 100 }}
                inputProps={{ min: 1, max: data.length }}
              />
            </Grid>
            <Grid item>
              <Typography variant="caption">
                entries (max: {data.length})
              </Typography>
            </Grid>
          </Grid>
        </Box>

        {/* Slider Range Selection */}
        <Box sx={{ mb: 3 }}>
          <Typography variant="subtitle2" gutterBottom>
            Slider Range Selection:
          </Typography>
          <Grid container spacing={2} alignItems="center">
            <Grid item>
              <Button 
                variant={rangeType === 'slider' ? 'contained' : 'outlined'}
                onClick={() => setRangeType('slider')}
              >
                Use Slider
              </Button>
            </Grid>
            <Grid item xs>
              <Slider
                value={sliderRange}
                onChange={handleSliderChange}
                valueLabelDisplay="auto"
                min={0}
                max={data.length - 1}
                valueLabelFormat={(value) => data[value]?.x || value}
                sx={{ mx: 2 }}
              />
            </Grid>
          </Grid>
          <Typography variant="caption" sx={{ ml: 2 }}>
            Range: {data[sliderRange[0]]?.x} to {data[sliderRange[1]]?.x} ({sliderRange[1] - sliderRange[0] + 1} entries)
          </Typography>
        </Box>

        {/* Custom Range */}
        <Box sx={{ mb: 2 }}>
          <Typography variant="subtitle2" gutterBottom>
            Custom Range (by term/date):
          </Typography>
          <Grid container spacing={2} alignItems="center">
            <Grid item>
              <Button 
                variant={rangeType === 'custom' ? 'contained' : 'outlined'}
                onClick={() => setRangeType('custom')}
              >
                Custom
              </Button>
            </Grid>
            <Grid item>
              <TextField
                label="Start"
                size="small"
                value={customStart}
                onChange={(e) => setCustomStart(e.target.value)}
                placeholder="e.g., 2024-01"
              />
            </Grid>
            <Grid item>
              <TextField
                label="End"
                size="small"
                value={customEnd}
                onChange={(e) => setCustomEnd(e.target.value)}
                placeholder="e.g., 2024-12"
              />
            </Grid>
          </Grid>
        </Box>

        {/* Current Selection Info */}
        <Typography variant="body2" color="primary" sx={{ fontWeight: 'bold' }}>
          Currently showing: {filteredData.length} of {data.length} data points
          {filteredData.length > 0 && (
            <> (from {filteredData[0].x} to {filteredData[filteredData.length - 1].x})</>
          )}
        </Typography>
      </Box>

      <Line data={chartData} options={options} />

      <hr/>
      <hr/>

      <Typography variant="h4" gutterBottom>
        Line Chart showing Average Of Sum
      </Typography>
      <Line data={chartAvgData} options={options} />
    </Container>
    </>
  );
}