import { Button, Grid, Box, TextField, Typography } from "@mui/material";
import LineChartWithTrend from "../../modules/RatioDotsLineChart.js";
import axios from "axios";
import { useState } from "react";

function Page({ parsedData }) {
  // Initialize state for 12 charts
  const [chartData, setChartData] = useState(() => {
    const initialData = [23, 18, 43, 3, 28, 30, 30, 30, 30, 30, 30, 30];
    return initialData.map((defaultValue, index) => ({
      numberInput: defaultValue,
      lineData: parsedData.parsed[defaultValue] || []
    }));
  });

  const handleInputChange = (index, event) => {
    if (event.key === 'Enter') {
      const value = parseInt(event.target.value);
      if (value >= 1 && value <= 45) {
        const arrayIndex = value - 1;
        setChartData(prev => prev.map((item, i) => 
          i === index 
            ? { 
                numberInput: arrayIndex, 
                lineData: parsedData.parsed[arrayIndex] || [] 
              }
            : item
        ));
      }
    }
  };

  const ChartComponent = ({ index, data }) => (
    <Grid item xs={12} md={6} key={index}>
      <Box sx={{ p: 2, border: '1px solid #e0e0e0', borderRadius: 2 }}>
        <TextField
          fullWidth
          type="number"
          label={`Chart ${index + 1} Input`}
          defaultValue={data.numberInput + 1}
          onKeyDown={(event) => handleInputChange(index, event)}
          sx={{ mb: 2 }}
          inputProps={{ min: 1, max: 45 }}
        />
        <LineChartWithTrend parsedData={data.lineData} />
        {/* <Typography variant="h6" sx={{ mt: 1 }}>
          Showing {index + 1}: {data.numberInput + 1}
        </Typography> */}
      </Box>
    </Grid>
  );

  return (
    <Box sx={{ p: 2 }}>
      <Grid container spacing={3}>
        {chartData.map((data, index) => (
          <ChartComponent key={index} index={index} data={data} />
        ))}
      </Grid>
    </Box>
  );
}

export default Page;

export async function getServerSideProps(context) {
  let parsedData = {
    unparsed: [],
    parsed: []
  };
  
  try {
    const response = await fetch(process.env.basepath + "api/getratio", {
      method: "POST",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify({ message: "lebron" })
    });

    if (!response.ok) {
      throw new Error("Network response was not ok");
    }

    const data = await response.json();
    
    // Transform the data
    parsedData.parsed = data.map(item => 
      item.ratios.map(ratio => ({
        x: ratio.term,
        y: ratio.ratio
      }))
    );
    
    console.log(parsedData.parsed);
    
  } catch (error) {
    console.error("Fetch error:", error);
  }

  return {
    props: { parsedData }
  };
}