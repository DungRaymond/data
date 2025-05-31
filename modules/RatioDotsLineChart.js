import React, { useEffect, useRef } from 'react';
import * as Chart from 'chart.js';

const LineChartWithTrend = (ratioData) => {
  const canvasRef = useRef(null);
  const chartRef = useRef(null);

  // Sample data - you can replace this with your actual data
  const realData = [{"x":24,"y":0.041666666666666664},{"x":48,"y":0.10416666666666667},{"x":72,"y":0.125},{"x":96,"y":0.125},{"x":120,"y":0.125},{"x":144,"y":0.11805555555555555},{"x":168,"y":0.10714285714285714},{"x":192,"y":0.11458333333333333},{"x":216,"y":0.10648148148148148},{"x":240,"y":0.10833333333333334},{"x":264,"y":0.10606060606060606},{"x":288,"y":0.10416666666666667},{"x":312,"y":0.10897435897435898},{"x":336,"y":0.10714285714285714},{"x":360,"y":0.10555555555555556},{"x":384,"y":0.1015625},{"x":408,"y":0.10049019607843138},{"x":432,"y":0.09953703703703703},{"x":456,"y":0.10526315789473684},{"x":480,"y":0.10416666666666667},{"x":504,"y":0.10714285714285714},{"x":528,"y":0.10606060606060606},{"x":552,"y":0.10869565217391304},{"x":576,"y":0.1076388888888889},{"x":600,"y":0.105},{"x":624,"y":0.10737179487179487},{"x":648,"y":0.10493827160493827},{"x":672,"y":0.10267857142857142},{"x":696,"y":0.10344827586206896},{"x":720,"y":0.10277777777777777},{"x":744,"y":0.10215053763440861},{"x":768,"y":0.1015625},{"x":792,"y":0.10101010101010101},{"x":816,"y":0.1017156862745098},{"x":840,"y":0.10238095238095238},{"x":864,"y":0.10185185185185185},{"x":888,"y":0.10022522522522523},{"x":912,"y":0.10087719298245613},{"x":936,"y":0.10042735042735043},{"x":960,"y":0.09895833333333333},{"x":984,"y":0.09959349593495935},{"x":1008,"y":0.09821428571428571},{"x":1032,"y":0.09689922480620156},{"x":1056,"y":0.09659090909090909},{"x":1080,"y":0.09814814814814815},{"x":1104,"y":0.09873188405797101},{"x":1128,"y":0.09840425531914894},{"x":1152,"y":0.09722222222222222},{"x":1176,"y":0.0977891156462585}];

  // Calculate linear regression for trend line
  const calculateLinearRegression = (data) => {
    const n = data.length;
    const sumX = data.reduce((sum, point) => sum + point.x, 0);
    const sumY = data.reduce((sum, point) => sum + point.y, 0);
    const sumXY = data.reduce((sum, point) => sum + point.x * point.y, 0);
    const sumXX = data.reduce((sum, point) => sum + point.x * point.x, 0);

    const slope = (n * sumXY - sumX * sumY) / (n * sumXX - sumX * sumX);
    const intercept = (sumY - slope * sumX) / n;

    return { slope, intercept };
  };

  useEffect(() => {
    if (!canvasRef.current) return;

    // Destroy existing chart if it exists
    if (chartRef.current) {
      chartRef.current.destroy();
    }

    const ctx = canvasRef.current.getContext('2d');
    const { slope, intercept } = calculateLinearRegression(realData);

    // Generate trend line data
    const trendData = realData.map(point => ({
      x: point.x,
      y: slope * point.x + intercept
    }));

    // Register Chart.js components
    Chart.Chart.register(
      Chart.CategoryScale,
      Chart.LinearScale,
      Chart.PointElement,
      Chart.LineElement,
      Chart.Title,
      Chart.Tooltip,
      Chart.Legend
    );

    const chartData = {
      labels: realData.map(point => `Point ${point.x}`),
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

    chartRef.current = new Chart.Chart(ctx, {
      type: 'line',
      data: chartData,
      options: options
    });

    // Cleanup function
    return () => {
      if (chartRef.current) {
        chartRef.current.destroy();
      }
    };
  }, []);

  const containerStyle = {
    padding: '24px',
    maxWidth: '1200px',
    margin: '0 auto',
    fontFamily: 'Arial, sans-serif'
  };

  const paperStyle = {
    padding: '24px',
    borderRadius: '8px',
    boxShadow: '0 4px 6px rgba(0, 0, 0, 0.1)',
    backgroundColor: 'white'
  };

  const titleStyle = {
    fontSize: '24px',
    fontWeight: 'bold',
    textAlign: 'center',
    marginBottom: '24px',
    color: '#333'
  };

  const chartContainerStyle = {
    height: '500px',
    marginBottom: '24px',
    position: 'relative'
  };

  const infoBoxStyle = {
    marginTop: '24px',
    padding: '16px',
    backgroundColor: 'rgba(0, 0, 0, 0.02)',
    borderRadius: '4px',
    border: '1px solid rgba(0, 0, 0, 0.1)'
  };

  const infoTitleStyle = {
    fontSize: '18px',
    fontWeight: 'bold',
    marginBottom: '8px',
    color: '#333'
  };

  const infoTextStyle = {
    fontSize: '14px',
    color: '#666'
  };

  const { slope, intercept } = calculateLinearRegression(realData);

  return (
    <div style={containerStyle}>
      <div style={paperStyle}>
        <h1 style={titleStyle}>
          Line Chart with Data Points and Linear Trend
        </h1>
        
        <div style={chartContainerStyle}>
          <canvas ref={canvasRef} />
        </div>

        <div style={infoBoxStyle}>
          <h3 style={infoTitleStyle}>
            Linear Regression Details:
          </h3>
          <p style={infoTextStyle}>
            Slope: {slope.toFixed(4)} | Intercept: {intercept.toFixed(4)} | 
            Equation: y = {slope.toFixed(4)}x + {intercept.toFixed(4)}
          </p>
        </div>
      </div>
    </div>
  );
};

export default LineChartWithTrend;