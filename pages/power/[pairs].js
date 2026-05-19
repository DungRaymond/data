import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  BarElement,
  Title,
  Tooltip,
  Legend,
} from "chart.js";
import { Grid } from "@mui/material";
import { Bar } from "react-chartjs-2";
import { useState, useEffect } from "react";
import { useRouter } from "next/router";
import Head from "next/head";

ChartJS.register(
  CategoryScale,
  LinearScale,
  BarElement,
  Title,
  Tooltip,
  Legend
);

ChartJS.defaults.font.size = 17;
ChartJS.defaults.font.weight = "700";

export function Page({ aData }) {
  const router = useRouter();
  const queryParam = router.query.pairs ? router.query.pairs.split("-") : ["0", "0", "0"];

  // State quản lý các ô nhập liệu 
  const [inputs, setInputs] = useState({
    first: "",
    second: "",
    third: "",
    startTerm: "",
    endTerm: "",
    last40Input: "",
    last40Indicators: ["", "", "", "", "", ""],
  });

  // Quản lý riêng giá trị của 6 ô input tìm cặp số tương thích để không bị lẫn lộn
  const [pickInputs, setPickInputs] = useState({
    p1: "", p2: "", p3: "", p4: "", p5: "", p6: ""
  });

  // State quản lý dữ liệu tính toán và hiển thị
  const [picks, setPicks] = useState({
    pick1: [], pick2: [], pick3: [], pick4: [], pick5: [], pick6: []
  });
  const [nexts, setNexts] = useState({
    next1: [], next2: [], next3: [], next4: [], next5: [], next6: []
  });
  
  const [showCurrent, setShowCurrent] = useState(false);
  const [termplus6, setTermplus6] = useState([]);
  const [last40, setLast40] = useState([]);
  const [numberBoxBorder, setBorder] = useState({});

  // Đồng bộ params từ URL vào input khi tải trang
  useEffect(() => {
    if (router.query.pairs) {
      setInputs((prev) => ({
        ...prev,
        first: queryParam[0] || "",
        second: queryParam[1] || "",
        third: queryParam[2] || "",
      }));
    }
  }, [router.query.pairs]);

  const handleInputChange = (field, value) => {
    setInputs((prev) => ({ ...prev, [field]: value }));
  };

  const handlePickInputChange = (key, value) => {
    setPickInputs((prev) => ({ ...prev, [key]: value }));
  };

  const handleIndicatorChange = (index, value) => {
    setInputs((prev) => {
      const updated = [...prev.last40Indicators];
      updated[index] = value;
      return { ...prev, last40Indicators: updated };
    });
  };

  const checkHandler = () => {
    setShowCurrent(!showCurrent);
  };

  // Hàm thực thi tìm kiếm cặp số gộp chung cho cả nút bấm và phím Enter
  const executeSearch = (num, val) => {
    findMost20(`pick${num}`, val);
    findAllNext(`next${num}`, val);
  };

  const findMost20 = (pickKey, pivotValue) => {
    const pivot = Number(pivotValue);
    if (!pivot || pivot > 55) {
      setPicks((prev) => ({ ...prev, [pickKey]: [] }));
      return;
    }

    let arr = aData.getMode || [];
    if (!arr[pivot - 1]) return;

    let modeList = arr[pivot - 1].modeList || [];
    let sliced = modeList.slice(0, pivot - 1).concat(modeList.slice(pivot, modeList.length));

    let sorted = sliced.sort((a, b) => b.count - a.count);
    setPicks((prev) => ({ ...prev, [pickKey]: sorted.slice(0, 18) }));
  };

  const findAllNext = (nextKey, pivotValue) => {
    const pivot = Number(pivotValue);
    let arr = aData.getResult || [];
    if (!pivot || pivot > 55) {
      setNexts((prev) => ({ ...prev, [nextKey]: [] }));
      return;
    }

    let temp = [];
    const targetStr = pivot < 10 ? "0" + pivot : String(pivot);

    for (let i = 0; i < arr.length - 1; i++) {
      if (arr[i].jackpot && arr[i].jackpot.includes(targetStr)) {
        temp.push(...arr[i + 1].jackpot);
      }
    }

    let items = {};
    temp.forEach((x) => {
      items[x] = (items[x] || 0) + 1;
    });

    let itemsArr = Object.keys(items).map((key) => [key, items[key]]);
    let sorted = itemsArr.sort((a, b) => b[1] - a[1]);
    let sliced = sorted.filter((item) => Number(item[0]) !== pivot);

    setNexts((prev) => ({ ...prev, [nextKey]: sliced.slice(0, 18) }));
  };

  const executeTermSearch = () => {
    const count1 = Number(inputs.startTerm);
    const count2 = Number(inputs.endTerm);
    let arr = aData.getResult || [];
    let slicedArr = arr.slice(count1 - 1, count2);
    setTermplus6(slicedArr);
  };

  const setTerm = () => {
    const param1 = inputs.first || queryParam[0];
    const param2 = inputs.second || queryParam[1];
    const param3 = inputs.third || queryParam[2];
    
    if (Number(param1) !== 0) {
      router.push(`/power/${param1}-${Number(param1) + 21}-${Number(param1) + 31}`);
    } else {
      router.push(`/power/${param1}-${param2}-${param3}`);
    }
  };

  const executeLast40Search = () => {
    const count = Number(inputs.last40Input);
    let arr = aData.getResult || [];
    let slicedArr = arr.slice(Math.max(0, arr.length - count), arr.length);
    setLast40(slicedArr);
  };

  return (
    <>
      <Head>
        <title>Power Statistics</title>
      </Head>
      <Grid container spacing={1} justifyContent="space-between" alignItems="center">
        <Grid item lg={1} sm={1}>
          <button
            type="button"
            className="pure-material-button-contained"
            onClick={() => router.push("/")}
          >
            /
          </button>
        </Grid>

        <Grid item sm={4}>
          <div className="arrowInput">
            <button
              type="button"
              className="pure-material-button-contained"
              onClick={() => router.push(`/power/${queryParam[0]}-${Number(queryParam[1]) - 1}-${queryParam[2]}`)}
            >
              &lt;
            </button>
            <button
              type="button"
              className="pure-material-button-contained"
              onClick={() => {
                if (Number(queryParam[2]) <= aData.dataLength) {
                  router.push(`/power/${queryParam[0]}-${Number(queryParam[1]) + 1}-${queryParam[2]}`);
                }
              }}
            >
              &gt;
            </button>
            <button
              type="button"
              className="pure-material-button-contained"
              onClick={() => router.push(`/power/${queryParam[0]}-${queryParam[1]}-${Number(queryParam[2]) - 1}`)}
            >
              &lt;&lt;
            </button>
            <button
              type="button"
              className="pure-material-button-contained"
              onClick={() => {
                if (Number(queryParam[2]) < aData.dataLength) {
                  router.push(`/power/${queryParam[0]}-${queryParam[1]}-${Number(queryParam[2]) + 1}`);
                }
              }}
            >
              &gt;&gt;
            </button>
            <button
              type="button"
              className="pure-material-button-contained"
              onClick={() => {
                if (Number(queryParam[2]) < aData.dataLength || Number(queryParam[1]) < aData.dataLength - 18) {
                  router.push(`/power/0-${aData.dataLength - 18}-${aData.dataLength}`);
                }
              }}
            >
              Last
            </button>
          </div>
        </Grid>

        <Grid item sm={4}>
          <div className="numberInput">
            <input
              className="textInput"
              type="text"
              value={inputs.first}
              onChange={(e) => handleInputChange("first", e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && setTerm()}
            />
            <input
              className="textInput"
              type="text"
              value={inputs.second}
              onChange={(e) => handleInputChange("second", e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && setTerm()}
            />
            <input
              className="textInput"
              type="text"
              value={inputs.third}
              onChange={(e) => handleInputChange("third", e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && setTerm()}
            />
            <button type="button" className="pure-material-button-contained" onClick={setTerm} style={{ marginLeft: '5px' }}>
              Đi đến kì
            </button>
          </div>
        </Grid>
      </Grid>
      <br />

      <Grid container justifyContent="space-evenly" alignItems="center">
        <Grid item sm={6}>
          <div id="latest_result">
            {aData.next?.value?.map((each, idx) => (
              <span className="circle" key={`${each}-${idx}`}>
                {each}
              </span>
            ))}
          </div>
        </Grid>
        <Grid item sm={2}>
          <span className="bongterm">{Number(queryParam[2])}</span>
        </Grid>
      </Grid>

      <br />
      <Grid container sx={{ width: "2040px", height: "46vh" }}>
        <Bar options={aData.options} data={aData.data} />
      </Grid>
      <br />

      <input type="checkbox" id="sc_check" checked={showCurrent} onChange={checkHandler} />
      <label htmlFor="sc_check"> Show compatible number pairs </label>
      <br /><br />

      {[1, 2, 3, 4, 5, 6].map((num) => {
        const pickData = picks[`pick${num}`];
        const nextData = nexts[`next${num}`];
        const currentInputValue = pickInputs[`p${num}`];

        return (
          <div key={`pick-section-${num}`}>
            <Grid container spacing={1} alignItems="center">
              {/* Ô Input và Nút Tìm chung 1 cụm Grid */}
              <Grid item xs={12} sm={2} style={{ display: 'flex', alignItems: 'center' }}>
                <input
                  className="textInput"
                  type="text"
                  value={currentInputValue}
                  onChange={(e) => handlePickInputChange(`p${num}`, e.target.value)}
                  onKeyDown={(e) => e.key === "Enter" && executeSearch(num, currentInputValue)}
                  style={{ width: '60px' }}
                />
                <button 
                  type="button" 
                  className="pure-material-button-contained" 
                  onClick={() => executeSearch(num, currentInputValue)}
                  style={{ marginLeft: '8px', padding: '5px 10px', minWidth: '50px' }}
                >
                  Tìm
                </button>
              </Grid>

              <Grid item container xs={12} sm={10}>
                {showCurrent
                  ? pickData.map((item, i) => (
                      <Grid
                        item
                        xs={1}
                        sm={0.5}
                        textAlign="center"
                        style={numberBoxBorder}
                        key={`pick-${num}-${i}`}
                        onClick={() => setBorder({ border: '1px solid #000' })}
                      >
                        <p className="pairShow">{item.number}</p>
                      </Grid>
                    ))
                  : nextData.map((item, i) => (
                      <Grid item xs={1} sm={0.5} textAlign="center" key={`next-${num}-${i}`}>
                        <p className="pairShow2">{item[0]}</p>
                      </Grid>
                    ))}
              </Grid>
            </Grid>
            <hr />
          </div>
        );
      })}

      {/* Khu vực Tìm kiếm Last 40 */}
      <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '15px' }}>
        <input
          className="textInput"
          type="text"
          placeholder="Last 40 count"
          value={inputs.last40Input}
          onChange={(e) => handleInputChange("last40Input", e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && executeLast40Search()}
        />
        {[0, 1, 2, 3, 4, 5].map((idx) => (
          <input
            key={`indicator-${idx}`}
            className={`textInput box${idx + 1}`}
            type="text"
            placeholder={`Ind ${idx + 1}`}
            value={inputs.last40Indicators[idx]}
            onChange={(e) => handleIndicatorChange(idx, e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && executeLast40Search()}
          />
        ))}
        <button type="button" className="pure-material-button-contained" onClick={executeLast40Search}>
          Xem kết quả
        </button>
      </div>

      <br />

      <Grid container spacing={2} sx={{ mt: 2 }}>
        {last40.map((each, idx) => (
          <Grid item lg={4} xs={4} sm={4} sx={{ borderRight: "2px solid black" }} key={`last40-${idx}`}>
            <div>
              <p>
                <span className="bongterm">{each.term}</span>
                <span className="bongdate">{each.date}</span>
              </p>
              <p>
                {each.jackpot?.map((bong, bIdx) => {
                  const psyBong = parseInt(bong, 10);
                  const matchedIdx = inputs.last40Indicators.findIndex(ind => parseInt(ind, 10) === psyBong);
                  const className = matchedIdx !== -1 ? `bongcloud-${matchedIdx + 1}` : "bongcloud";
                  return <span className={className} key={bIdx}>{bong}</span>;
                })}
              </p>
            </div>
          </Grid>
        ))}
      </Grid>

      {/* Khu vực Tìm kiếm khoảng Term */}
      <Grid container spacing={2} sx={{ mt: 2 }} alignItems="center">
        <Grid item sm={4} style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
          <input
            className="textInput"
            type="text"
            placeholder="Start Term"
            value={inputs.startTerm}
            onChange={(e) => handleInputChange("startTerm", e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && executeTermSearch()}
          />
          <input
            className="textInput"
            type="text"
            placeholder="End Term"
            value={inputs.endTerm}
            onChange={(e) => handleInputChange("endTerm", e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && executeTermSearch()}
          />
          <button type="button" className="pure-material-button-contained" onClick={executeTermSearch}>
            Tìm theo khoảng
          </button>
        </Grid>

        <Grid item container sm={12} lg={12} spacing={1}>
          {termplus6.map((each, idx) => (
            <Grid item lg={4} xs={4} sm={4} sx={{ borderRight: "2px solid black" }} key={`termplus-${idx}`}>
              <>
                <p>
                  <span className="bongterm2">{each.term}</span>
                  <span className="bongdate2">{each.date}</span>
                </p>
                <p>
                  {each.jackpot?.map((bong, bIdx) => {
                    const psyBong = parseInt(bong, 10);
                    const isMatched = inputs.last40Indicators.slice(0, 3).some(ind => parseInt(ind, 10) === psyBong);
                    return (
                      <span className={isMatched ? "bongcloud-white2" : "bongcloud2"} key={bIdx}>
                        {bong}
                      </span>
                    );
                  })}
                </p>
              </>
            </Grid>
          ))}
        </Grid>
      </Grid>
    </>
  );
}

// SERVER SIDE PROPS (Giữ nguyên logic SSR tối ưu từ trước)
export async function getServerSideProps(context) {
  const pairsParam = context.params?.pairs || "0-0-0";
  const pam = pairsParam.split("-");
  
  let finalData = {
    obj: [], labels: [], data1: [], data2: [], data3: [], total: [], next: [], len: 0, modeData: [], resultData: [],
  };

  try {
    const headers = { "Content-Type": "application/json" };
    const body = JSON.stringify({ message: "power" });

    const [countlogRes, reverbRes, duoRes] = await Promise.all([
      fetch(`${process.env.basepath}api/getcountlog`, { method: "POST", headers, body }).then(res => res.json()),
      fetch(`${process.env.basepath}api/getrawlog`, { method: "POST", headers, body }).then(res => res.json()),
      fetch(`${process.env.basepath}api/getduo`, { method: "POST", headers, body }).then(res => res.json())
    ]);

    const statData = countlogRes;
    finalData.resultData = reverbRes;
    finalData.modeData = duoRes;
    finalData.len = reverbRes?.length || 0;

    const p0 = pam[0] || 0;
    const p1 = pam[1] || 0;
    const p2 = pam[2] || 0;

    for (let i = 0; i < 55; i++) {
      finalData.obj.push({
        key: i + 1,
        value1: statData[p0]?.stat[i] || 0,
        value2: statData[p1]?.stat[i] || 0,
        value3: statData[p2]?.stat[i] || 0,
        sortPivotValue: statData[1256]?.stat[i] || statData[statData.length - 1]?.stat[i] || 0
      });
    }

    let sorted = [...finalData.obj].sort((a, b) => b.sortPivotValue - a.sortPivotValue);
    let sortedLabels = sorted.map((each) => String(each.key).padStart(2, '0'));

    finalData.data1 = sorted.map((each) => each.value1);
    finalData.data2 = sorted.map((each, index) => each.value3 - finalData.obj[index].value1);
    finalData.data3 = sorted.map((each, index) => each.value3 - finalData.obj[index].value2);
    finalData.total = sorted.map((each) => each.value3);

    const currentJackpotIndex = Number(p2) - 1;
    finalData.next = finalData.resultData[currentJackpotIndex]?.jackpot || [];

    finalData.labels = sortedLabels.map((each) => {
      return !finalData.next.includes(each) ? each : `[${each}]`;
    });

  } catch (error) {
    console.error("Error inside getServerSideProps: ", error);
  }

  let aData = {
    options: {
      indexAxis: "x",
      barThickness: "20",
      maintainAspectRatio: false,
      aspectRatio: 1,
      scales: {
        x: { stacked: true, display: true },
        y: { stacked: true, display: false },
        min: 0,
        max: 400,
      },
      responsive: true,
      plugins: {
        title: { display: false },
        legend: { display: true },
      },
    },
    data: {
      labels: finalData.labels,
      datasets: [
        { label: "Total", data: finalData.data2, backgroundColor: "rgb(24, 61, 61, 0.8)", hidden: false },
        { label: "Last", data: finalData.data3, backgroundColor: "rgb(154, 59, 59, 0.9)" },
      ],
    },
    getMode: finalData.modeData,
    getResult: finalData.resultData,
    next: { value: finalData.next },
    dataLength: finalData.len,
    basepath: process.env.basepath || "",
  };

  return { props: { aData } };
}

export default Page;