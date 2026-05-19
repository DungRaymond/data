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
// import Grid from "@mui/material/Grid2"
import { Bar } from "react-chartjs-2";

ChartJS.register(
  CategoryScale,
  LinearScale,
  BarElement,
  Title,
  Tooltip,
  Legend,
);

import { useState } from "react";
// import useSWR from 'swr';
import { useRouter } from "next/router";
import Head from "next/head";

// import isInclude from "../../modules/combination.js";

// PAGE COMPONENT

ChartJS.defaults.font.size = 17;
ChartJS.defaults.font.weight = "700";

export function Page({ aData }) {
  const plainArr = [
    1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21,
    22, 23, 24, 25, 26, 27, 28, 29, 30, 31, 32, 33, 34, 35
  ];

  const [pick1, setPick1] = useState([]);
  const [pick2, setPick2] = useState([]);
  const [pick3, setPick3] = useState([]);
  const [pick4, setPick4] = useState([]);
  const [pick5, setPick5] = useState([]);
  const [pick6, setPick6] = useState([]);
  const [showCurrent, setShowCurrent] = useState(false)
  const [termplus6, setTermplus6] = useState([]);
  const [last40, setLast40] = useState([]);
  const [next1, setNext1] = useState([]);
  const [next2, setNext2] = useState([]);
  const [next3, setNext3] = useState([]);
  const [next4, setNext4] = useState([]);
  const [next5, setNext5] = useState([]);
  const [next6, setNext6] = useState([]);
  const [numberBoxBorder, setBorder] = useState({})

  const router = useRouter();
  const queryParam = router.query.pairs ? router.query.pairs.split("-") : [0, 0, 0];

  const checkHandler = () => {
    setShowCurrent(!showCurrent)
  }

  const findMost20 = (pick, setState) => {
    const pivot = document.getElementById(pick).value;
    if (!pivot) {
      setState([]);
    } else if (pivot <= 35) {
      let arr = aData.getMode;
      arr = arr[pivot - 1].modeList;
      let sliced = arr.slice(0, pivot - 1);
      sliced = sliced.concat(arr.slice(pivot, arr.length));

      let sorted = sliced.sort((a, b) => {
        return b.count - a.count;
      });

      setState(sorted.slice(0, 10));
    }
  };

  const findAllNext = (pickId, setState) => {
    const pivot = document.getElementById(pickId).value;
    let arr = aData.getResult;
    if (!pivot) {
      setState([]);
    } else if (pivot <= 35) {
      let temp = [];
      for (let i = 0; i < arr.length - 1; i++) {
        if (arr[i].jackpot.includes(pivot < 10 ? "0" + pivot : pivot)) {
          temp.push(...arr[i + 1].jackpot);
        }
      }
      let items = {};
      /**
       * counter of numbers repeat
       **/
      temp.forEach(function (x) {
        items[x] = (items[x] || 0) + 1;
      });

      let itemsArr = Object.keys(items).map((key) => [key, items[key]]);
      let sorted = itemsArr.sort((a, b) => {
        return b[1] - a[1];
      });
      let sliced = sorted.filter((item) => {
        return item[0] - pivot != 0;
      });

      setState(sliced.slice(0, 10));
    }
  };

  // Trigger tìm kiếm theo khoảng term
  const executeFindByTerm = () => {
    const count1 = document.getElementById("startTerm").value;
    const count2 = document.getElementById("endTerm").value;
    let arr = aData.getResult;
    let slicedArr = arr.slice(count1 - 1, count2 - 0);
    setTermplus6(slicedArr);
  };

  const findByTerm = (event) => {
    if (event.key === "Enter") {
      event.preventDefault();
      executeFindByTerm();
    }
  };

  const setTerm = () => {
    const param1 = document.getElementById("first").value || queryParam[0];
    const param2 = document.getElementById("second").value || queryParam[1];
    const param3 = document.getElementById("third").value || queryParam[2];
    if(param1 != 0) {
      router.push("/lotto/" + param1 + "-" + (param1 - 0 + 0) + "-" + (param1 - 0 + 0) );  
    } else {
      router.push("/lotto/" + param1 + "-" + param2 + "-" + param3);
    }
  };

  // Trigger tìm kiếm Last 40 (hoặc số lượng do user nhập)
  const executeFindLast40 = () => {
    const count = document.getElementById("last40Input").value;
    let arr = aData.getResult;
    let slicedArr = arr.slice(arr.length - count, arr.length);
    setLast40(slicedArr);
  };

  const findLast40 = (event) => {
    if (event.key === "Enter") {
      executeFindLast40();
    }
  };

  //SECTION - VIEW CONTENT START HERE

  return (
    <>
      <Head>
        <title>lotto</title>
      </Head>
      <Grid container spacing={1} alignItems="center" justifyContent="space-between">
        <Grid item lg={1} sm={1}>
          <button
            type="button"
            className="pure-material-button-contained"
            onClick={() => {
              router.push("/");
            }}
          >
            /
          </button>
        </Grid>

        <Grid item sm={4}>
          <div className="arrowInput">
            <button
              type="button"
              className="pure-material-button-contained"
              onClick={() => {
                router.push(
                  "/lotto/" +
                    queryParam[0] +
                    "-" +
                    (queryParam[1] - 1) +
                    "-" +
                    (queryParam[2] - 0),
                );
              }}
            >
              &lt;
            </button>
            <button
              type="button"
              className="pure-material-button-contained"
              onClick={() => {
                if (queryParam[2] <= aData.dataLength) {
                  router.push(
                    "/lotto/" +
                      queryParam[0] +
                      "-" +
                      (queryParam[1] - 0 + 1) +
                      "-" +
                      (queryParam[2] - 0),
                  );
                }
              }}
            >
              &gt;
            </button>
            <button
              type="button"
              className="pure-material-button-contained"
              onClick={() => {
                router.push(
                  "/lotto/" +
                    queryParam[0] +
                    "-" +
                    (queryParam[1] - 0) +
                    "-" +
                    (queryParam[2] - 1),
                );
              }}
            >
              &lt;&lt;
            </button>
            <button
              type="button"
              className="pure-material-button-contained"
              onClick={() => {
                if (queryParam[2] - 0 < aData.dataLength) {
                  router.push(
                    "/lotto/" +
                      queryParam[0] +
                      "-" +
                      (queryParam[1] - 0) +
                      "-" +
                      (queryParam[2] - 0 + 1),
                  );
                }
              }}
            >
              &gt;&gt;
            </button>
            <button
              type="button"
              className="pure-material-button-contained"
              onClick={() => {
                if (queryParam[2] < aData.dataLength) {
                  router.push(
                    "/lotto/0-" +
                      (aData.dataLength - 15) +
                      "-" +
                      aData.dataLength,
                  );
                }
              }}
            >
              Last
            </button>
          </div>
        </Grid>

        {/* Nhóm 1: Nhập Term chuyển trang */}
        <Grid item sm={4}>
          <div className="numberInput" style={{ display: 'flex', alignItems: 'center', gap: '5px' }}>
            <input
              className="textInput"
              type="text"
              id="first"
              placeholder="P1"
              onKeyDown={(event) => { if (event.key === "Enter") setTerm(); }}
            />
            <input
              className="textInput"
              type="text"
              id="second"
              placeholder="P2"
              onKeyDown={(event) => { if (event.key === "Enter") setTerm(); }}
            />
            <input
              className="textInput"
              type="text"
              id="third"
              placeholder="P3"
              onKeyDown={(event) => { if (event.key === "Enter") setTerm(); }}
            />
            <Button size="small" variant="contained" onClick={setTerm} style={{ minWidth: '40px', padding: '4px 8px' }}>Go</Button>
          </div>
        </Grid>
      </Grid>
      <br />

      <Grid container justifyContent="space-evenly">
        <Grid item sm={6}>
          <div id="latest_result">
            {aData.next.value.map((each) => {
              return (
                <span className="circle" key={each + "hoho"}>
                  {each}
                </span>
              );
            })}
          </div>
        </Grid>
        <Grid item sm={2}>
          <span className="bongterm">{queryParam[2] - 0}</span>
        </Grid>
      </Grid>

      <br />
      <Grid container sx={{ width: "2040px", height: "46vh" }}>
        <Bar options={aData.options} data={aData.data} />
      </Grid>
      <br />

      {/* //SECTION single number review */}
      <div style={{ margin: "10px 0" }}>
        <input type="checkbox" id="sc_check" checked={showCurrent} onChange={checkHandler}></input>
        <label htmlFor="sc_check" style={{ marginLeft: "5px", fontWeight: "bold" }}>
          Show compatible number pairs  
        </label>
      </div>

      {/* Nhóm 2: 6 Hàng Pick cặp số tương thích */}
      {[
        ["pick1", pick1, setPick1, next1, setNext1],
        ["pick2", pick2, setPick2, next2, setNext2],
        ["pick3", pick3, setPick3, next3, setNext3],
        ["pick4", pick4, setPick4, next4, setNext4],
        ["pick5", pick5, setPick5, next5, setNext5],
        ["pick6", pick6, setPick6, next6, setNext6],
      ].map((each, index) => {
        const handleSingleSearch = () => {
          findMost20(each[0], each[1]);
          findAllNext(each[0], each[3]);
        };

        return (
          <div key={each[0]}>
            <Grid container spacing={1} alignItems="center">
              <Grid item style={{ display: 'flex', alignItems: 'center', gap: '5px' }}>
                <input
                  className="textInput"
                  type="text"
                  id={each[0]}
                  placeholder={`Pick ${index + 1}`}
                  onKeyDown={(event) => {
                    if (event.key === "Enter") {
                      handleSingleSearch();
                    }
                  }}
                />
                <Button size="small" variant="contained" color="secondary" onClick={handleSingleSearch} style={{ minWidth: '40px', padding: '2px 6px', fontSize: '12px' }}>Find</Button>
              </Grid>

              <Grid item container xs={12} sm={9}>
                {
                  showCurrent ? (each[1].map((item, i) => {
                    return (
                      <Grid item xs={1} sm={0.5} textAlign={"center"} style={{border: numberBoxBorder}} key={i}
                        onClick={() => {
                          setBorder({border: '1px solid #000'});
                        }}
                      >
                        <p className="pairShow">
                          {item.number}
                        </p>
                      </Grid>
                    );
                  })) : (each[3].map((item, i) => {
                    return (
                      <Grid item xs={1} sm={0.5} textAlign={"center"} key={i}>
                        <p className="pairShow2">
                          {item[0]}
                        </p>
                      </Grid>
                    );
                  }))
                }
              </Grid>
            </Grid>
            <hr />
          </div>
        );
      })}

      {/* Nhóm 3: Tìm Kiếm theo số lượng bản ghi (Last X) và các indicator màu */}
      <Grid container spacing={1} alignItems="center" style={{ margin: "15px 0" }}>
        <Grid item style={{ display: 'flex', alignItems: 'center', gap: '5px', flexWrap: 'wrap' }}>
          <input
            className="textInput"
            type="text"
            id={"last40Input"}
            placeholder="Count"
            onKeyDown={findLast40}
          />
          <input className="textInput box1" type="text" id={"last40Indicator"} placeholder="Ind 1" />
          <input className="textInput box2" type="text" id={"last40Indicator2"} placeholder="Ind 2" />
          <input className="textInput box3" type="text" id={"last40Indicator3"} placeholder="Ind 3" />
          <input className="textInput box4" type="text" id={"last40Indicator4"} placeholder="Ind 4" />
          <input className="textInput box5" type="text" id={"last40Indicator5"} placeholder="Ind 5" />
          <input className="textInput box6" type="text" id={"last40Indicator6"} placeholder="Ind 6" />
          
          <Button variant="contained" color="success" onClick={executeFindLast40}>View Last</Button>
        </Grid>
      </Grid>

      <br />

      <Grid item container sm={12} lg={11}>
        {last40.map((each, idx) => {
          return (
            <Grid item lg={4} xs={4} sm={4} borderRight="2px solid black" key={idx}>
              <span>
                <p>
                  <span className="bongterm">{each.term}</span>
                  <span className="bongdate">{each.date}</span>
                </p>
                <p>
                  {each.jackpot.map((bong, bIdx) => {
                    const param1 = document.getElementById("last40Indicator")?.value || "";
                    const param2 = document.getElementById("last40Indicator2")?.value || "";
                    const param3 = document.getElementById("last40Indicator3")?.value || "";
                    const param4 = document.getElementById("last40Indicator4")?.value || "";
                    const param5 = document.getElementById("last40Indicator5")?.value || "";
                    const param6 = document.getElementById("last40Indicator6")?.value || "";
                    let psyBong = parseInt(bong);
                    
                    if (psyBong === parseInt(param1)) return <span className="bongcloud-1" key={bIdx}>{bong}</span>;
                    if (psyBong === parseInt(param2)) return <span className="bongcloud-2" key={bIdx}>{bong}</span>;
                    if (psyBong === parseInt(param3)) return <span className="bongcloud-3" key={bIdx}>{bong}</span>;
                    if (psyBong === parseInt(param4)) return <span className="bongcloud-4" key={bIdx}>{bong}</span>;
                    if (psyBong === parseInt(param5)) return <span className="bongcloud-5" key={bIdx}>{bong}</span>;
                    if (psyBong === parseInt(param6)) return <span className="bongcloud-6" key={bIdx}>{bong}</span>;
                    
                    return <span className="bongcloud" key={bIdx}>{bong}</span>;
                  })}
                </p>
              </span>
            </Grid>
          );
        })}
      </Grid>

      {/* Nhóm 4: Tìm Kiếm Khoảng Term (Start - End) */}
      <Grid container spacing={1} alignItems="center" style={{ margin: "15px 0" }}>
        <Grid item style={{ display: 'flex', alignItems: 'center', gap: '5px' }}>
          <input
            className="textInput"
            type="text"
            id={"startTerm"}
            placeholder="Start Term"
            onKeyDown={findByTerm}
          />
          <input
            className="textInput"
            type="text"
            id={"endTerm"}
            placeholder="End Term"
            onKeyDown={findByTerm}
          />
          <Button variant="contained" color="primary" onClick={executeFindByTerm}>Filter Range</Button>
        </Grid>

        <Grid item container sm={12} lg={12}>
          {termplus6.map((each, idx) => {
            return (
              <Grid item lg={4} xs={4} sm={4} borderRight="2px solid black" key={idx}>
                <>
                  <p>
                    <span className="bongterm2">{each.term}</span>
                    <span className="bongdate2">{each.date}</span>
                  </p>
                  <p>
                    {each.jackpot.map((bong, bIdx) => {
                      const param1 = document.getElementById("last40Indicator")?.value || "";
                      const param2 = document.getElementById("last40Indicator2")?.value || "";
                      const param3 = document.getElementById("last40Indicator3")?.value || "";
                      let psyBong = parseInt(bong);
                      if (
                        psyBong == parseInt(param1) ||
                        psyBong == parseInt(param2) ||
                        psyBong == parseInt(param3)
                      ) {
                        return <span className="bongcloud-white2" key={bIdx}>{bong}</span>;
                      }
                      return <span className="bongcloud2" key={bIdx}>{bong}</span>;
                    })}
                  </p>
                </>
              </Grid>
            );
          })}
        </Grid>
      </Grid>

      <br /><br /><br /><hr /><hr />
      <style jsx>{``}</style>
    </>
  );
}

import axios from "axios";

// GET THE DATAS HERE
export async function getServerSideProps(context) {
  const pairsParam = context.params?.pairs || "0-0-0";
  const pam = pairsParam.split("-");
  let finalData = {
    obj: [],
    labels: [],
    data1: [],
    data2: [],
    data3: [],
    total: [],
    next: [],
    len: 0,
    modeData: [],
    resultData: [],
  };

  try {
    const countlog = await fetch(process.env.basepath + "api/getcountlog", {
                        method: "POST",
                        headers: { "Content-Type": "application/json" },
                        body: JSON.stringify({ message: "lotto" })
                      })
                        .then((res) => {
                          if (!res.ok) throw new Error("Network response was not ok");
                          return res.json();
                        })
                        .catch((error) => console.error("Fetch error:", error));
    let statData = countlog;

    const reverb = await fetch(process.env.basepath + "api/getrawlog", {
                        method: "POST",
                        headers: { "Content-Type": "application/json" },
                        body: JSON.stringify({ message: "lotto" })
                      })
                        .then((res) => {
                          if (!res.ok) throw new Error("reverb Network response was not ok");
                          return res.json();
                        })
                        .catch((error) => console.error("Fetch error:", error));
    finalData.resultData = reverb;

    const duo = await fetch(process.env.basepath + "api/getduo", {
                        method: "POST",
                        headers: { "Content-Type": "application/json" },
                        body: JSON.stringify({ message: "lotto" })
                      })
                        .then((res) => {
                          if (!res.ok) throw new Error("Duo Network response was not ok");
                          return res.json();
                        })
                        .catch((error) => console.error("Fetch error:", error));
    finalData.modeData = duo;

    let len = reverb.length;
    for (let i = 0; i < 35; i++) {
      finalData.obj.push({
        key: i + 1,
        value1: statData[pam[0]]?.stat[i] || 0,
        value2: statData[pam[1]]?.stat[i] || 0,
        value3: statData[pam[2]]?.stat[i] || 0,
        sortPivotValue: statData[len]?.stat[i] || 0
      });
    }

    let sorted = finalData.obj.sort((a, b) => b.sortPivotValue - a.sortPivotValue);

    let sortedLabels = sorted.map((each) => each.key < 10 ? "0" + each.key : each.key + "");

    let sortedData1 = sorted.map((each) => each.value1);
    finalData.data1 = sortedData1;

    let sortedData2 = sorted.map((each, index) => each.value3 - finalData.obj[index].value1);
    finalData.data2 = sortedData2;

    let sortedData3 = sorted.map((each, index) => each.value3 - finalData.obj[index].value2);
    finalData.data3 = sortedData3;

    let sortedTotal = sorted.map((each) => each.value3);
    finalData.total = sortedTotal;

    finalData.next = finalData.resultData[pam[2] - 1]?.ketqua || [];

    finalData.labels = sortedLabels.map((each) => {
      if (!finalData.next.includes(each)) {
        return each;
      } else {
        return "[" + each + "]";
      }
    });
    finalData.len = finalData.resultData.length;

  } catch (error) {
    console.error(error);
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
          backgroundColor: "rgb(24, 61, 61, 0.8)",
          hidden: false
        },
        {
          label: "Last",
          data: finalData.data3,
          backgroundColor: "rgb(154, 59, 59, 0.9)",
        },
      ],
    },
    getMode: finalData.modeData,
    getResult: finalData.resultData,
    next: { value: finalData.next },
    dataLength: finalData.len,
    basepath: process.env.basepath,
  };
  return { props: { aData } };
}

export default Page;