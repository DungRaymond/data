import dynamic from "next/dynamic";
import Head from "next/head";
import { useRouter } from "next/router";
import { useMemo, useState } from "react";
import { Line } from "react-chartjs-2";
import {
  Box,
  Button,
  Container,
  Grid,
  TextField,
  Typography,
} from "@mui/material";
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  Title,
  Tooltip,
  Legend,
} from "chart.js";

ChartJS.register(
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  Title,
  Tooltip,
  Legend,
);

const GaussianDefaultChart = dynamic(() => import("./GaussianChart"), {
  ssr: false,
});
const GaussianMegaChart = dynamic(() => import("./GaussianMegaChart"), {
  ssr: false,
});

const postJson = (url, message) =>
  fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ message }),
  }).then((res) => {
    if (!res.ok) throw new Error(`Request failed: ${url}`);
    return res.json();
  });

const clampRange = (start, end, length) => {
  const safeStart = Math.max(0, Math.min(Number(start) || 0, Math.max(0, length - 1)));
  const safeEnd = Math.max(safeStart + 1, Math.min(Number(end) || length, length));
  return [safeStart, safeEnd];
};

const toSeries = (rows, key) =>
  (rows || []).map((row) => ({
    x: row.term,
    y: row[key],
  }));

const buildLineData = (points, label, threshold) => ({
  labels: points.map((point) => point.x),
  datasets: [
    {
      label,
      data: points.map((point) => point.y),
      fill: false,
      borderColor: "rgba(75, 192, 192, 1)",
      backgroundColor: "rgba(75, 192, 192, 0.4)",
      tension: 0.25,
      pointRadius: points.length > 250 ? 0 : 2,
    },
    {
      label: `Threshold (${threshold})`,
      data: points.map(() => threshold),
      fill: false,
      borderColor: "rgba(255, 0, 0, 1)",
      backgroundColor: "rgba(255, 0, 0, 0.1)",
      borderWidth: 2,
      borderDash: [5, 5],
      pointRadius: 0,
      tension: 0,
    },
  ],
});

const chartOptions = {
  responsive: true,
  maintainAspectRatio: false,
  animation: false,
  normalized: true,
  plugins: {
    legend: { position: "top" },
    title: { display: false },
  },
  scales: {
    x: { ticks: { maxTicksLimit: 18 } },
    y: { beginAtZero: true },
  },
};

export function GameKmeanPage({ data, avgData, onlysum, error, config }) {
  const router = useRouter();
  const homePath = config.homePath || config.routePrefix || "/";
  const defaultStart = Math.max(0, data.length - config.defaultWindow);
  const [sumInput, setSumInput] = useState([defaultStart, data.length]);
  const [avgInput, setAvgInput] = useState([0, Math.min(config.avgWindow, avgData.length)]);
  const [sumRange, setSumRange] = useState([defaultStart, data.length]);
  const [avgRange, setAvgRange] = useState([0, Math.min(config.avgWindow, avgData.length)]);
  const [showGaussian, setShowGaussian] = useState(false);

  const sumSlice = useMemo(
    () => data.slice(sumRange[0], sumRange[1]),
    [data, sumRange],
  );
  const avgSlice = useMemo(
    () => avgData.slice(avgRange[0], avgRange[1]),
    [avgData, avgRange],
  );
  const sumChartData = useMemo(
    () => buildLineData(sumSlice, "Sum", config.threshold),
    [sumSlice, config.threshold],
  );
  const avgChartData = useMemo(
    () => buildLineData(avgSlice, "Average Sum", config.threshold),
    [avgSlice, config.threshold],
  );
  const gaussianSum = useMemo(
    () => onlysum.slice(Math.max(0, onlysum.length - config.gaussianWindow)),
    [onlysum, config.gaussianWindow],
  );

  const GaussianChart =
    config.gaussianChart === "mega" ? GaussianMegaChart : GaussianDefaultChart;

  const applySumRange = () => {
    setSumRange(clampRange(sumInput[0], sumInput[1], data.length));
  };

  const applyAvgRange = () => {
    setAvgRange(clampRange(avgInput[0], avgInput[1], avgData.length));
  };

  if (error) {
    return (
      <Container maxWidth="lg" sx={{ mt: 4 }}>
        <Typography color="error">Error: {error}</Typography>
      </Container>
    );
  }

  if (!data.length) {
    return (
      <Container maxWidth="lg" sx={{ mt: 4 }}>
        <Typography>No data available</Typography>
      </Container>
    );
  }

  return (
    <>
      <Head>
        <title>{config.title}</title>
      </Head>

      <Container
        maxWidth={false}
        sx={{
          mt: { xs: 1.5, md: 3 },
          px: { xs: 1, sm: 2, md: 3 },
          pb: 6,
          bgcolor: "#f8fafc",
          minHeight: "100vh",
        }}
      >
        <Grid
          container
          spacing={1.5}
          alignItems="center"
          sx={{
            mb: 2,
            p: 1.5,
            border: "1px solid #e2e8f0",
            borderRadius: 1,
            bgcolor: "white",
          }}
        >
          <Grid item xs={12} sm="auto">
            <Button className="pure-material-button-contained" onClick={() => router.push(homePath)}>
              Back
            </Button>
          </Grid>
          <Grid item xs={12} sm>
            <Typography
              variant="h5"
              sx={{ fontSize: { xs: "1.15rem", sm: "1.5rem" }, fontWeight: 700 }}
            >
              {config.heading}
            </Typography>
          </Grid>
          <Grid item xs={12} sm="auto">
            <Button
              variant="contained"
              fullWidth
              onClick={() => setShowGaussian((value) => !value)}
            >
              {showGaussian ? "Hide Gaussian" : "Show Gaussian"}
            </Button>
          </Grid>
        </Grid>

        {showGaussian && (
          <Box
            sx={{
              mb: 3,
              p: { xs: 1, sm: 2 },
              border: "1px solid #e2e8f0",
              borderRadius: 1,
              bgcolor: "white",
              overflowX: "auto",
            }}
          >
            <GaussianChart
              sum={gaussianSum}
              smin={config.gaussianMin}
              smax={config.gaussianMax}
            />
          </Box>
        )}

        <ChartSection
          title="Sum Of Each Draw"
          total={data.length}
          range={sumRange}
          input={sumInput}
          setInput={setSumInput}
          applyRange={applySumRange}
          chartData={sumChartData}
          chartOptions={chartOptions}
        />

        <ChartSection
          title="Average Of Sum"
          total={avgData.length}
          range={avgRange}
          input={avgInput}
          setInput={setAvgInput}
          applyRange={applyAvgRange}
          chartData={avgChartData}
          chartOptions={chartOptions}
        />
      </Container>
    </>
  );
}

function ChartSection({
  title,
  total,
  range,
  input,
  setInput,
  applyRange,
  chartData,
  chartOptions,
}) {
  return (
    <Box
      sx={{
        mb: 3,
        p: { xs: 1, sm: 2 },
        border: "1px solid #e2e8f0",
        borderRadius: 1,
        bgcolor: "white",
      }}
    >
      <Typography
        variant="h5"
        gutterBottom
        sx={{ fontSize: { xs: "1.1rem", sm: "1.5rem" }, fontWeight: 700 }}
      >
        {title}
      </Typography>
      <Box sx={{ mb: 2, p: { xs: 1, sm: 2 }, border: "1px solid #e2e8f0", borderRadius: 1 }}>
        <Grid container spacing={2} alignItems="center">
          <Grid item xs={12} sm={3}>
            <TextField
              label="Start Index"
              type="number"
              value={input[0]}
              onChange={(event) => setInput([event.target.value, input[1]])}
              inputProps={{ min: 0, max: Math.max(0, total - 1) }}
              fullWidth
              size="small"
            />
          </Grid>
          <Grid item xs={12} sm={3}>
            <TextField
              label="End Index"
              type="number"
              value={input[1]}
              onChange={(event) => setInput([input[0], event.target.value])}
              inputProps={{ min: 1, max: total }}
              fullWidth
              size="small"
            />
          </Grid>
          <Grid item xs={12} sm={3}>
            <Button variant="contained" onClick={applyRange} fullWidth>
              Update Range
            </Button>
          </Grid>
          <Grid item xs={12} sm={3}>
            <Typography variant="body2" color="text.secondary">
              Showing {range[1] - range[0]} / {total} records
            </Typography>
          </Grid>
        </Grid>
      </Box>
      <Box sx={{ width: "100%", overflowX: "auto", WebkitOverflowScrolling: "touch" }}>
        <Box sx={{ height: { xs: 320, sm: 440 }, minWidth: { xs: 720, md: "100%" } }}>
          <Line data={chartData} options={chartOptions} />
        </Box>
      </Box>
    </Box>
  );
}

export async function getKmeanServerSideProps(config, loadData) {
  try {
    let fullsum;
    let fullsumavg;
    let onlysum;

    if (loadData) {
      ({ fullsum, fullsumavg, onlysum } = await loadData());
    } else {
      const base = process.env.basepath;
      [fullsum, fullsumavg, onlysum] = await Promise.all([
        postJson(`${base}api/getfullsumlist`, config.message),
        postJson(`${base}api/getavgsum`, config.message),
        postJson(`${base}api/getonlysum`, config.message),
      ]);
    }

    const limit = config.dataLimit || fullsum.length;
    return {
      props: {
        data: toSeries(fullsum.slice(0, limit), "sum"),
        avgData: toSeries(fullsumavg.slice(0, limit), "sumAvg"),
        onlysum: (onlysum || []).slice(0, limit),
        error: null,
      },
    };
  } catch (error) {
    console.error(error);
    return {
      props: {
        data: [],
        avgData: [],
        onlysum: [],
        error: error.message,
      },
    };
  }
}
