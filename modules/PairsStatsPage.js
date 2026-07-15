import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  BarElement,
  Title,
  Tooltip,
  Legend,
} from "chart.js";
import { Button, Grid } from "@mui/material";
import Head from "next/head";
import { useRouter } from "next/router";
import { useEffect, useState } from "react";
import { Bar } from "react-chartjs-2";

ChartJS.register(CategoryScale, LinearScale, BarElement, Title, Tooltip, Legend);
ChartJS.defaults.font.size = 17;
ChartJS.defaults.font.weight = "700";

const PICK_KEYS = [1, 2, 3, 4, 5, 6];
const BTN = "pure-material-button-contained";

const initialPickState = () =>
  Object.fromEntries(PICK_KEYS.map((num) => [`pick${num}`, []]));

const initialPickInputs = () =>
  Object.fromEntries(PICK_KEYS.map((num) => [`p${num}`, ""]));

export const getDrawNumbers = (draw, resultField = "jackpot") =>
  draw?.[resultField] || draw?.jackpot || draw?.ketqua || [];

const clampIndex = (value, max) => Math.min(Math.max(Number(value) || 0, 0), max);

const getPairIndexes = (pairs, maxIndex) => {
  const p2 = clampIndex(pairs[2], maxIndex);
  return [
    clampIndex(pairs[0], p2),
    clampIndex(pairs[1], p2),
    p2,
  ];
};

export function PairsStatsPage({ aData, config, pairs }) {
  const router = useRouter();
  const pairValue = pairs || router.query.pairs || "0-0-0";
  const queryParam = pairValue.split("-");

  const [inputs, setInputs] = useState({
    first: "",
    second: "",
    third: "",
    startTerm: "",
    endTerm: "",
    last40Input: "",
    last40Indicators: Array(6).fill(""),
  });
  const [pickInputs, setPickInputs] = useState(initialPickInputs);
  const [picks, setPicks] = useState(initialPickState);
  const [nexts, setNexts] = useState(initialPickState);
  const [showCurrent, setShowCurrent] = useState(false);
  const [last40, setLast40] = useState([]);
  const [termplus6, setTermplus6] = useState([]);
  const [selectedPair, setSelectedPair] = useState(null);

  useEffect(() => {
    if (!pairValue) return;
    setInputs((prev) => ({
      ...prev,
      first: queryParam[0] || "",
      second: queryParam[1] || "",
      third: queryParam[2] || "",
    }));
  }, [pairValue]);

  const setInput = (field, value) =>
    setInputs((prev) => ({ ...prev, [field]: value }));

  const setIndicator = (index, value) =>
    setInputs((prev) => {
      const last40Indicators = [...prev.last40Indicators];
      last40Indicators[index] = value;
      return { ...prev, last40Indicators };
    });

  const goTo = (path) => router.push(path);
  const routePrefix = config.routePrefix || "";
  const homePath = config.homePath || routePrefix || "/";
  const nav = (q0, q1, q2) =>
    goTo(`${routePrefix}/${config.route}/${q0}-${q1}-${q2}`);

  const setTerm = () => {
    const [param1, param2, param3] = [
      inputs.first || queryParam[0],
      inputs.second || queryParam[1],
      inputs.third || queryParam[2],
    ];

    if (Number(param1) !== 0) {
      nav(
        param1,
        Number(param1) + config.firstOffset,
        Number(param1) + config.secondOffset,
      );
      return;
    }

    nav(param1, param2, param3);
  };

  const findMost20 = (key, rawValue) => {
    const pivot = Number(rawValue);
    if (!pivot || pivot > config.maxNumber) {
      setPicks((prev) => ({ ...prev, [key]: [] }));
      return;
    }

    const modeList = aData.getMode?.[pivot - 1]?.modeList || [];
    const sorted = modeList
      .filter((_, index) => index !== pivot - 1)
      .sort((a, b) => b.count - a.count)
      .slice(0, config.pickLimit);

    setPicks((prev) => ({ ...prev, [key]: sorted }));
  };

  const findAllNext = (key, rawValue) => {
    const pivot = Number(rawValue);
    if (!pivot || pivot > config.maxNumber) {
      setNexts((prev) => ({ ...prev, [key]: [] }));
      return;
    }

    const target = String(pivot).padStart(2, "0");
    const freq = {};

    for (let index = 0; index < (aData.getResult || []).length - 1; index += 1) {
      const currentDraw = getDrawNumbers(aData.getResult[index], config.resultField);
      if (!currentDraw.includes(target)) continue;

      getDrawNumbers(aData.getResult[index + 1], config.resultField).forEach(
        (num) => {
          freq[num] = (freq[num] || 0) + 1;
        },
      );
    }

    const sorted = Object.entries(freq)
      .filter(([num]) => Number(num) !== pivot)
      .sort((a, b) => b[1] - a[1])
      .slice(0, config.pickLimit);

    setNexts((prev) => ({ ...prev, [key]: sorted }));
  };

  const executePickSearch = (num) => {
    const value = pickInputs[`p${num}`];
    findMost20(`pick${num}`, value);
    findAllNext(`pick${num}`, value);
  };

  const executeFindLast40 = () => {
    const count = Number(inputs.last40Input);
    const result = aData.getResult || [];
    if (!count) {
      setLast40([]);
      return;
    }
    setLast40(result.slice(Math.max(0, result.length - count)));
  };

  const executeFindByTerm = () => {
    const start = Number(inputs.startTerm);
    const end = Number(inputs.endTerm);
    if (!start || !end) {
      setTermplus6([]);
      return;
    }
    setTermplus6((aData.getResult || []).slice(start - 1, end));
  };

  const onEnter = (event, fn) => {
    if (event.key !== "Enter") return;
    event.preventDefault();
    fn();
  };

  const jackpotSpan = (bong, index, highlightAll = true) => {
    const num = Number.parseInt(bong, 10);
    const indicators = highlightAll
      ? inputs.last40Indicators
      : inputs.last40Indicators.slice(0, 3);
    const indicatorIndex = indicators.findIndex(
      (indicator) => Number.parseInt(indicator, 10) === num,
    );

    if (indicatorIndex === -1) {
      return (
        <span className={highlightAll ? "bongcloud" : "bongcloud2"} key={index}>
          {bong}
        </span>
      );
    }

    return (
      <span
        className={highlightAll ? `bongcloud-${indicatorIndex + 1}` : "bongcloud-white2"}
        key={index}
      >
        {bong}
      </span>
    );
  };

  const TextInput = ({ field, placeholder, onSubmit, className = "textInput" }) => (
    <input
      className={className}
      type="text"
      placeholder={placeholder}
      value={inputs[field]}
      onChange={(event) => setInput(field, event.target.value)}
      onKeyDown={(event) => onEnter(event, onSubmit)}
    />
  );

  return (
    <>
      <Head>
        <title>{config.title}</title>
      </Head>

      <main className="pairs-page">
      <Grid container spacing={1} justifyContent="space-between" alignItems="center" className="pairs-topbar">
        <Grid item xs={12} sm="auto">
          <button type="button" className={BTN} onClick={() => goTo(homePath)}>
            /
          </button>
        </Grid>

        <Grid item xs={12} sm>
          <div className="arrowInput">
            {[
              ["<", () => nav(queryParam[0], Number(queryParam[1]) - 1, queryParam[2])],
              [">", () => Number(queryParam[1]) < Number(queryParam[2]) && nav(queryParam[0], Number(queryParam[1]) + 1, queryParam[2])],
              ["<<", () => nav(queryParam[0], queryParam[1], Number(queryParam[2]) - 1)],
              [">>", () => Number(queryParam[2]) < aData.dataLength && nav(queryParam[0], queryParam[1], Number(queryParam[2]) + 1)],
              ["Last", () => nav(0, Math.max(0, aData.dataLength - config.lastWindow), aData.dataLength)],
            ].map(([label, onClick]) => (
              <button key={label} type="button" className={BTN} onClick={onClick}>
                {label}
              </button>
            ))}
          </div>
        </Grid>

        <Grid item xs={12} sm="auto">
          <div className="numberInput pairs-toolbar">
            {["first", "second", "third"].map((field, index) => (
              <TextInput
                key={field}
                field={field}
                placeholder={`P${index + 1}`}
                onSubmit={setTerm}
              />
            ))}
            <Button size="small" variant="contained" onClick={setTerm}>
              Go
            </Button>
          </div>
        </Grid>
      </Grid>

      <br />

      <Grid container justifyContent="space-between" alignItems="center" className="latest-panel">
        <Grid item xs={12} sm>
          <div id="latest_result">
            {(aData.next?.value || []).map((each, index) => (
              <span className="circle" key={`${each}-${index}`}>
                {each}
              </span>
            ))}
          </div>
        </Grid>
        <Grid item xs={12} sm="auto">
          <span className="bongterm">{Number(queryParam[2])}</span>
        </Grid>
      </Grid>

      <br />
      <div className="chart-shell">
        <div className="chart-inner">
          <Bar options={aData.options} data={aData.data} />
        </div>
      </div>
      <br />

      <div className="pairs-toggle">
        <input
          type="checkbox"
          id="sc_check"
          checked={showCurrent}
          onChange={() => setShowCurrent((value) => !value)}
        />
        <label htmlFor="sc_check"> Show compatible number pairs </label>
      </div>

      {PICK_KEYS.map((num) => {
        const inputKey = `p${num}`;
        const pickKey = `pick${num}`;
        return (
          <div key={pickKey}>
            <Grid container spacing={1} alignItems="center">
              <Grid item xs={12} sm={2}>
                <div className="pairs-toolbar">
                  <input
                    className="textInput"
                    type="text"
                    placeholder={`Pick ${num}`}
                    value={pickInputs[inputKey]}
                    onChange={(event) =>
                      setPickInputs((prev) => ({
                        ...prev,
                        [inputKey]: event.target.value,
                      }))
                    }
                    onKeyDown={(event) => onEnter(event, () => executePickSearch(num))}
                  />
                  <Button
                    size="small"
                    variant="contained"
                    color="secondary"
                    onClick={() => executePickSearch(num)}
                  >
                    Find
                  </Button>
                </div>
              </Grid>

              <Grid item container xs={12} sm={10}>
                {(showCurrent ? picks[pickKey] : nexts[pickKey]).map((item, index) => {
                  const value = showCurrent ? item.number : item[0];
                  return (
                    <Grid
                      item
                      xs={2}
                      sm={1}
                      md={0.75}
                      textAlign="center"
                      key={`${value}-${index}`}
                      style={selectedPair === `${pickKey}-${index}` ? { border: "1px solid #000" } : undefined}
                      onClick={() => setSelectedPair(`${pickKey}-${index}`)}
                    >
                      <p className={showCurrent ? "pairShow" : "pairShow2"}>{value}</p>
                    </Grid>
                  );
                })}
              </Grid>
            </Grid>
            <hr />
          </div>
        );
      })}

      <Grid container spacing={1} alignItems="center" sx={{ my: 2 }}>
        <Grid item>
          <div className="pairs-toolbar pairs-toolbar-wrap">
            <TextInput field="last40Input" placeholder="Count" onSubmit={executeFindLast40} />
            {inputs.last40Indicators.map((value, index) => (
              <input
                className={`textInput box${index + 1}`}
                type="text"
                placeholder={`Ind ${index + 1}`}
                value={value}
                key={index}
                onChange={(event) => setIndicator(index, event.target.value)}
                onKeyDown={(event) => onEnter(event, executeFindLast40)}
              />
            ))}
            <Button variant="contained" color="success" onClick={executeFindLast40}>
              View Last
            </Button>
          </div>
        </Grid>
      </Grid>

      <Grid item container xs={12} spacing={1}>
        {last40.map((each, index) => (
          <Grid item lg={4} xs={12} sm={6} key={`${each.term}-${index}`}>
            <div className="draw-card">
            <p>
              <span className="bongterm">{each.term}</span>
              <span className="bongdate">{each.date}</span>
            </p>
            <p>
              {getDrawNumbers(each, config.resultField).map((bong, bongIndex) =>
                jackpotSpan(bong, bongIndex),
              )}
            </p>
            </div>
          </Grid>
        ))}
      </Grid>

      <Grid container spacing={1} alignItems="center" sx={{ my: 2 }}>
        <Grid item>
          <div className="pairs-toolbar">
            <TextInput
              field="startTerm"
              placeholder="Start"
              onSubmit={executeFindByTerm}
            />
            <TextInput field="endTerm" placeholder="End" onSubmit={executeFindByTerm} />
            <Button variant="contained" onClick={executeFindByTerm}>
              Filter Range
            </Button>
          </div>
        </Grid>

        <Grid item container xs={12} spacing={1}>
          {termplus6.map((each, index) => (
            <Grid item lg={4} xs={12} sm={6} key={`${each.term}-${index}`}>
              <div className="draw-card">
              <p>
                <span className="bongterm2">{each.term}</span>
                <span className="bongdate2">{each.date}</span>
              </p>
              <p>
                {getDrawNumbers(each, config.resultField).map((bong, bongIndex) =>
                  jackpotSpan(bong, bongIndex, false),
                )}
              </p>
              </div>
            </Grid>
          ))}
        </Grid>
      </Grid>
      </main>

      <style jsx>{`
        .pairs-page {
          box-sizing: border-box;
          width: 100%;
          max-width: 100vw;
          overflow-x: hidden;
          padding: 12px;
          background: #f8fafc;
        }
        .pairs-topbar,
        .latest-panel {
          border: 1px solid #e2e8f0;
          border-radius: 8px;
          padding: 10px;
          background: #ffffff;
        }
        .pairs-toolbar {
          display: flex;
          align-items: center;
          gap: 8px;
          flex-wrap: wrap;
        }
        .pairs-toolbar-wrap {
          flex-wrap: wrap;
        }
        .pairs-toggle {
          margin: 12px 0;
          padding: 10px 12px;
          border: 1px solid #e2e8f0;
          border-radius: 8px;
          background: #ffffff;
          font-weight: 700;
        }
        .chart-shell {
          width: 100%;
          overflow-x: auto;
          border: 1px solid #e2e8f0;
          border-radius: 8px;
          background: #ffffff;
          padding: 8px;
          -webkit-overflow-scrolling: touch;
        }
        .chart-inner {
          width: ${config.chartWidth};
          min-width: 820px;
          height: ${config.chartHeight};
        }
        .draw-card {
          height: 100%;
          border: 1px solid #e2e8f0;
          border-radius: 8px;
          background: #ffffff;
          padding: 8px;
        }
        .draw-card p {
          margin: 6px 0;
        }
        :global(.pairs-page .arrowInput),
        :global(.pairs-page .numberInput) {
          display: flex;
          flex-wrap: wrap;
          gap: 8px;
          align-items: center;
        }
        :global(.pairs-page input.textInput) {
          box-sizing: border-box;
          width: 58px;
          height: 36px;
          border: 1px solid #cbd5e1;
          border-radius: 6px;
          padding: 4px 6px;
          font-size: 16px;
        }
        :global(.pairs-page .pairShow),
        :global(.pairs-page .pairShow2) {
          min-height: 28px;
          margin: 3px;
          border-radius: 6px;
          padding: 4px 2px;
        }
        @media (max-width: 640px) {
          .pairs-page {
            padding: 8px;
          }
          .chart-inner {
            min-width: 720px;
            height: 360px;
          }
          :global(.pairs-page .pure-material-button-contained) {
            min-width: 46px;
            padding: 0 10px;
          }
          :global(.pairs-page input.textInput) {
            width: 52px;
          }
          :global(.pairs-page #latest_result) {
            display: flex;
            flex-wrap: wrap;
            gap: 4px;
            margin-bottom: 8px;
          }
        }
      `}</style>
    </>
  );
}

export async function getPairsServerSideProps(params, config, loadData) {
  const pairs = (params?.pairs || "0-0-0").split("-");
  const finalData = {
    obj: [],
    labels: [],
    data2: [],
    data3: [],
    next: [],
    len: 0,
    modeData: [],
    resultData: [],
  };

  try {
    const post = (url) =>
      fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message: config.message }),
      }).then((response) => {
        if (!response.ok) throw new Error(`Request failed: ${url}`);
        return response.json();
      });

    let statData;
    let resultData;
    let modeData;

    if (loadData) {
      ({ statData, resultData, modeData } = await loadData());
    } else {
      const basepath = process.env.basepath;
      [statData, resultData, modeData] = await Promise.all([
        post(`${basepath}api/getcountlog`),
        post(`${basepath}api/getrawlog`),
        post(`${basepath}api/getduo`),
      ]);
    }

    finalData.resultData = resultData || [];
    finalData.modeData = modeData || [];
    finalData.len = finalData.resultData.length;

    const latestStatIndex = Math.min(finalData.len, (statData || []).length - 1);
    const [p0, p1, p2] = getPairIndexes(pairs, latestStatIndex);
    finalData.obj = Array.from({ length: config.maxNumber }, (_, index) => ({
      key: index + 1,
      value1: statData?.[p0]?.stat?.[index] || 0,
      value2: statData?.[p1]?.stat?.[index] || 0,
      value3: statData?.[p2]?.stat?.[index] || 0,
      sortPivotValue: statData?.[latestStatIndex]?.stat?.[index] || 0,
    }));

    const sorted = [...finalData.obj].sort(
      (a, b) => b.sortPivotValue - a.sortPivotValue,
    );
    const sortedLabels = sorted.map((each) => String(each.key).padStart(2, "0"));

    finalData.data2 = sorted.map((each) => each.value3 - each.value1);
    finalData.data3 = sorted.map((each) => each.value3 - each.value2);
    finalData.next = getDrawNumbers(finalData.resultData[p2 - 1], config.resultField);
    finalData.labels = sortedLabels.map((label) =>
      finalData.next.includes(label) ? `[${label}]` : label,
    );
  } catch (error) {
    console.error("getPairsServerSideProps error:", error);
  }

  return {
    props: {
      aData: {
        options: {
          indexAxis: "x",
          barThickness: "20",
          maintainAspectRatio: false,
          aspectRatio: config.aspectRatio,
          responsive: true,
          scales: {
            x: { stacked: true, display: true },
            y: { stacked: true, display: false },
            min: 0,
            max: 400,
          },
          plugins: {
            title: { display: false, text: "Statistical table" },
            legend: { display: true },
          },
        },
        data: {
          labels: finalData.labels,
          datasets: [
            {
              label: "Total",
              data: finalData.data2,
              backgroundColor: config.totalColor,
              hidden: config.hideTotal,
            },
            {
              label: "Last",
              data: finalData.data3,
              backgroundColor: config.lastColor,
            },
          ],
        },
        getMode: finalData.modeData,
        getResult: finalData.resultData,
        next: { value: finalData.next },
        dataLength: finalData.len,
        basepath: process.env.basepath || "",
      },
    },
  };
}
