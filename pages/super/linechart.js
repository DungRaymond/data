import { Box, Grid, TextField } from "@mui/material";
import LineChartWithTrend from "../../modules/RatioDotsLineChart.js";
import { useState } from "react";

const MAX_NUMBER = 55;
const DEFAULT_CHARTS = [23, 18, 43, 3, 28, 30, 30, 30, 30, 30, 30, 30];

function Page({ parsedData }) {
  const [chartData, setChartData] = useState(() =>
    DEFAULT_CHARTS.map((defaultValue) => ({
      numberInput: defaultValue,
      lineData: parsedData.parsed[defaultValue] || [],
    })),
  );

  const handleInputChange = (index, event) => {
    if (event.key !== "Enter") return;

    const value = Number.parseInt(event.target.value, 10);
    if (value < 1 || value > MAX_NUMBER) return;

    const arrayIndex = value - 1;
    setChartData((prev) =>
      prev.map((item, itemIndex) =>
        itemIndex === index
          ? {
              numberInput: arrayIndex,
              lineData: parsedData.parsed[arrayIndex] || [],
            }
          : item,
      ),
    );
  };

  const ChartComponent = ({ index, data }) => (
    <Grid item xs={12} md={6}>
      <Box sx={{ p: 2, border: "1px solid #e0e0e0", borderRadius: 2 }}>
        <TextField
          fullWidth
          type="number"
          label={`Chart ${index + 1} Input`}
          defaultValue={data.numberInput + 1}
          onKeyDown={(event) => handleInputChange(index, event)}
          sx={{ mb: 2 }}
          inputProps={{ min: 1, max: MAX_NUMBER }}
        />
        <LineChartWithTrend parsedData={data.lineData} />
      </Box>
    </Grid>
  );

  return (
    <Box sx={{ p: 2 }}>
      <Grid container spacing={3}>
        {chartData.map((data, index) => (
          <ChartComponent
            key={`${data.numberInput}-${index}`}
            index={index}
            data={data}
          />
        ))}
      </Grid>
    </Box>
  );
}

export default Page;

export async function getServerSideProps() {
  let parsedData = {
    unparsed: [],
    parsed: [],
  };

  try {
    const response = await fetch(process.env.basepath + "api/getratio", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ message: "super" }),
    });

    if (!response.ok) {
      throw new Error("Network response was not ok");
    }

    const data = await response.json();
    parsedData.parsed = data.map((item) =>
      item.ratios.map((ratio) => ({
        x: ratio.term,
        y: ratio.ratio,
      })),
    );
    parsedData.unparsed = data;
  } catch (error) {
    console.error("Fetch error:", error);
  }

  return {
    props: { parsedData },
  };
}
