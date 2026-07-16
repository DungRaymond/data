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

// import fs from "fs";

import { useState } from "react";
// import useSWR from 'swr';
import { useRouter } from "next/router";
import Head from "next/head";

// import isInclude from "../../modules/combination.js";

// PAGE COMPONENT

ChartJS.defaults.font.size = 17;
ChartJS.defaults.font.weight = "700";

const clampIndex = (value, max) => Math.min(Math.max(Number(value) || 0, 0), max);

const getPairIndexes = (pairs, maxIndex) => {
  const p2 = clampIndex(pairs[2], maxIndex);
  return [
    clampIndex(pairs[0], p2),
    clampIndex(pairs[1], p2),
    p2,
  ];
};

export function Page({ aData }) {
  const plainArr = [
    1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21,
    22, 23, 24, 25, 26, 27, 28, 29, 30, 31, 32, 33, 34, 35, 36, 37, 38, 39, 40,
    41, 42, 43, 44, 45, 46, 47, 48, 49, 50, 51, 52, 53, 54, 55
  ];

  const [allNext, setAllNext] = useState([])
  const [pick1, setPick1] = useState([]);
  const [pick2, setPick2] = useState([]);
  const [pick3, setPick3] = useState([]);
  const [pick4, setPick4] = useState([]);
  const [pick5, setPick5] = useState([]);
  const [pick6, setPick6] = useState([]);
  const [pick7, setPick7] = useState([]);
  const [showCurrent, setShowCurrent] = useState(false)
  const [termplus6, setTermplus6] = useState([]);
  const [last40, setLast40] = useState([]);
  const [next1, setNext1] = useState([]);
  const [next2, setNext2] = useState([]);
  const [next3, setNext3] = useState([]);
  const [next4, setNext4] = useState([]);
  const [next5, setNext5] = useState([]);
  const [next6, setNext6] = useState([]);
  const [next7, setNext7] = useState([]);
  const [numberBoxBorder, setBorder] = useState({})

  const router = useRouter();
  const queryParam = router.query.pairs.split("-");

  const checkHandler = () => {
    setShowCurrent(!showCurrent)
  }

  const findMost20 = (pick, setState) => {
    const pivot = document.getElementById(pick).value;
    if (!pivot) {
      setState([]);
    } else if (pivot <= 55) {
      let arr = aData.getMode;
      arr = arr[pivot - 1].modeList;
      let sliced = arr.slice(0, pivot - 1);
      sliced = sliced.concat(arr.slice(pivot, arr.length));

      let sorted = sliced.sort((a, b) => {
        return b.count - a.count;
      });

      setState(sorted.slice(0, 18));
    }
  };

  const findAllNext = (pickId, setState) => {
    const pivot = document.getElementById(pickId).value;
    let arr = aData.getResult;
    if (!pivot) {
      setState([]);
    } else if (pivot <= 55) {
      let temp = [];
      for (let i = 0; i < arr.length - 1; i++) {
        if (arr[i].ketqua.includes(pivot < 10 ? "0" + pivot : pivot)) {
          temp.push(...arr[i + 1].ketqua);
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

      setState(sliced.slice(0, 12));
      // setAllNext(allNext + sliced.slice(0,15))
      
    }
  };

  //
  const findByTerm = (event) => {
    if (event.key === "Enter") {
      event.preventDefault();
      const count1 = document.getElementById("startTerm").value;
      const count2 = document.getElementById("endTerm").value;
      axios.get(aData.basepath + "/api/getResult45").then((res) => {
        let arr = JSON.parse(res.data);
        let slicedArr = arr.slice(count1 - 1, count2 - 0);
        setTermplus6(slicedArr);
      });
    }
  };

  const setTerm = () => {
    const param1 = document.getElementById("first").value || queryParam[0];
    const param2 = document.getElementById("second").value || queryParam[1];
    const param3 = document.getElementById("third").value || queryParam[2];
    if(param1 != 0) {
      router.push("/super/" + param1 + "-" + (param1 - 0 + 21) + "-" + (param1 - 0 + 31) );  
    } else {
      router.push("/super/" + param1 + "-" + param2 + "-" + param3);
    }
  };

  const findLast40 = (event) => {
    if (event.key === "Enter") {
      const count = document.getElementById("last40Input").value;
      let arr = aData.getResult;
      let slicedArr = arr.slice(arr.length - count, arr.length);
      setLast40(slicedArr);
    }
  };

   //SECTION - VIEW CONTENT START HERE

  return (
    <>
      <Head>
        <title>Power</title>
      </Head>
      <Grid container spacing={1} justifyContent="space-between">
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
                  "/super/" +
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
                if (Number(queryParam[1]) < Number(queryParam[2])) {
                  router.push(
                    "/super/" +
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
                  "/super/" +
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
                if (queryParam[2] < aData.dataLength) {
                  router.push(
                    "/super/" +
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
                    "/super/0-" +
                      (aData.dataLength - 39) +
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

        <Grid item sm={4}>
          <div className="numberInput">
            <input
              className="textInput"
              type="text"
              id="first"
              onKeyDown={(event) => {
                if (event.key === "Enter") {
                  setTerm();
                }
              }}
            />
            <input
              className="textInput"
              type="text"
              id="second"
              onKeyDown={(event) => {
                if (event.key === "Enter") {
                  setTerm();
                }
              }}
            />
            <input
              className="textInput"
              type="text"
              id="third"
              onKeyDown={(event) => {
                if (event.key === "Enter") {
                  setTerm();
                }
              }}
            />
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

      <Grid container></Grid>

      {/* //SECTION single number review */}
      <input type="checkbox" id="sc_check" checked={showCurrent} onChange={checkHandler}></input>
      <label htmlFor="sc_check">
        Show compatible number pairs  
      </label>
      <br/>
      {allNext}

      {[
        ["pick1", pick1, setPick1, next1, setNext1],
        ["pick2", pick2, setPick2, next2, setNext2],
        ["pick3", pick3, setPick3, next3, setNext3],
        ["pick4", pick4, setPick4, next4, setNext4],
        ["pick5", pick5, setPick5, next5, setNext5],
        ["pick6", pick6, setPick6, next6, setNext6],
        ["pick7", pick7, setPick7, next7, setNext7],
      ].map((each) => {
        return (
          <>
            <Grid container spacing={0}>
              <Grid item xs={0}>
                <input
                  className="textInput"
                  type="text"
                  id={each[0]}
                  onKeyDown={(event) => {
                    if (event.key === "Enter") {
                      findMost20(each[0], each[2]);
                      findAllNext(each[0], each[4]);
                    }
                  }}
                />
              </Grid>

              <Grid item container sm={12}>
                {
                  showCurrent ? (each[1].map((each, i) => {
                    return (
                      <>
                        <Grid item xs={1} sm={0.5} textAlign={"center"} style={{border: numberBoxBorder}}
                          onClick={(event) => {
                            setBorder({border: '1px solid #000'});
                          }}
                        >
                          <p className="pairShow" key={i}>
                            {each.number}
                            {/* <span className="pairCount">
                              <br />
                              {each.count}
                            </span> */}
                          </p>
                        </Grid>
                      </>
                    );
                  })) : (each[3].map((each, i) => {
                    return (
                      <>
                        <Grid item xs={1} sm={0.5} textAlign={"center"}>
                          <p className="pairShow2" key={i}>
                            {each[0]}
                            {/* <span className="pairCount2">
                              <br />
                              {each[1]}
                            </span> */}
                          </p>
                        </Grid>
                      </>
                    );
                  }))
                  
                }
              </Grid>
            </Grid>
            <hr />
          </>
        );
      })}

      <input
        className="textInput"
        type="text"
        id={"last40Input"}
        onKeyDown={(event) => {
          findLast40(event);
        }}
      />
      <input
        className="textInput box1"
        type="text"
        id={"last40Indicator"}
        onKeyDown={(event) => {
          findLast40(event, "box1");
        }}
      />
      <input
        className="textInput box2"
        type="text"
        id={"last40Indicator2"}
        onKeyDown={(event) => {
          findLast40(event, "box2");
        }}
      />
      <input
        className="textInput box3"
        type="text"
        id={"last40Indicator3"}
        onKeyDown={(event) => {
          findLast40(event, "box3");
        }}
      />
      <input
        className="textInput box4"
        type="text"
        id={"last40Indicator4"}
        onKeyDown={(event) => {
          findLast40(event, "box4");
        }}
      />
      <input
        className="textInput box5"
        type="text"
        id={"last40Indicator5"}
        onKeyDown={(event) => {
          findLast40(event, "box5");
        }}
      />
      <input
        className="textInput box6"
        type="text"
        id={"last40Indicator6"}
        onKeyDown={(event) => {
          findLast40(event, "box6");
        }}
      />
      <input
        className="textInput box7"
        type="text"
        id={"last40Indicator7"}
        onKeyDown={(event) => {
          findLast40(event, "box7");
        }}
      />

      <br />

      <Grid item container sm={12} lg={11}>
        {last40.map((each) => {
          return (
            <Grid
              item
              lg={4}
              xs={4}
              sm={4}
              borderRight="2px solid black"
              key={each.term}
            >
              <span>
                <p>
                  <span className="bongterm">{each.term}</span>
                  <span className="bongdate">{each.date}</span>
                </p>
                <p>
                  {each.ketqua.map((bong) => {
                    const param1 =
                      document.getElementById("last40Indicator").value;
                    const param2 =
                      document.getElementById("last40Indicator2").value;
                    const param3 =
                      document.getElementById("last40Indicator3").value;
                    const param4 =
                      document.getElementById("last40Indicator4").value;
                    const param5 =
                      document.getElementById("last40Indicator5").value;
                    const param6 =
                      document.getElementById("last40Indicator6").value;
                    const param7 =
                      document.getElementById("last40Indicator7").value;
                    let psyBong = parseInt(bong);
                    switch (psyBong) {
                      case parseInt(param1):
                        return <span className="bongcloud-1">{bong}</span>;
                        break;
                      case parseInt(param2):
                        return <span className="bongcloud-2">{bong}</span>;
                        break;
                      case parseInt(param3):
                        return <span className="bongcloud-3">{bong}</span>;
                        break;
                      case parseInt(param4):
                        return <span className="bongcloud-4">{bong}</span>;
                        break;
                      case parseInt(param5):
                        return <span className="bongcloud-5">{bong}</span>;
                        break;
                      case parseInt(param6):
                        return <span className="bongcloud-6">{bong}</span>;
                        break;
                      case parseInt(param7):
                        return <span className="bongcloud-7">{bong}</span>;
                        break;
                      default:
                        return <span className="bongcloud">{bong}</span>;
                    }
                  })}
                </p>
              </span>
            </Grid>
          );
        })}
      </Grid>

      <Grid item container>
        <Grid item sm={3}>
          <input
            className="textInput"
            type="text"
            id={"startTerm"}
            onKeyDown={(event) => {
              findByTerm(event);
            }}
          />
          <input
            className="textInput"
            type="text"
            id={"endTerm"}
            onKeyDown={(event) => {
              findByTerm(event);
            }}
          />
        </Grid>

        <Grid item container sm={12} lg={12}>
          {termplus6.map((each) => {
            return (
              <Grid
                item
                lg={4}
                xs={4}
                sm={4}
                borderRight="2px solid black"
                key={each.term}
              >
                <>
                  <p>
                    <span className="bongterm2">{each.term}</span>
                    <span className="bongdate2">{each.date}</span>
                  </p>
                  <p>
                    {each.jackpot.map((bong) => {
                      const param1 =
                        document.getElementById("last40Indicator").value;
                      const param2 =
                        document.getElementById("last40Indicator2").value;
                      const param3 =
                        document.getElementById("last40Indicator3").value;
                      let psyBong = parseInt(bong);
                      if (
                        psyBong == parseInt(param1) ||
                        psyBong == parseInt(param2) ||
                        psyBong == parseInt(param3)
                      ) {
                        return (
                          <span className="bongcloud-white2" key={bong}>
                            {bong}
                          </span>
                        );
                      }
                      return (
                        <span className="bongcloud2" key={bong}>
                          {bong}
                        </span>
                      );
                    })}
                  </p>
                </>
              </Grid>
            );
          })}
        </Grid>
      </Grid>
      {/*
        <Grid container sx={{ width: "2040px", height: "46vh" }}>
          <Bar options={aData.options} data={aData.data} />
        </Grid>
      */}

      <br />

      <br />
      <br />
      <hr />
      <hr />

      <style jsx>{``}</style>
    </>
  );
}

import axios from "axios";

// GET THE DATAS HERE

export async function getServerSideProps(context) {
  const pam = context.params.pairs.split("-");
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
                        method: "POST", // Use POST method
                        headers: {
                          "Content-Type": "application/json" // Specify content type
                        },
                        body: JSON.stringify({ message: "super" }) // Send the message "mega" in the request body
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
                        }); // get analyzed from result
    let statData = countlog;
                        // console.log(countlog)

    const reverb = await fetch(process.env.basepath + "api/getrawlog", {
                        method: "POST", // Use POST method
                        headers: {
                          "Content-Type": "application/json" // Specify content type
                        },
                        body: JSON.stringify({ message: "super" }) // Send the message "mega" in the request body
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
                        }); // get results term by term
    finalData.resultData = reverb;

    // const reverb = await postfetch(process.env.basepath + "api/getrawlog", {message: 'mega'})
    // finalData.resultData = reverb

    const duo = await fetch(process.env.basepath + "api/getduo", {
                        method: "POST", // Use POST method
                        headers: {
                          "Content-Type": "application/json" // Specify content type
                        },
                        body: JSON.stringify({ message: "super" }) // Send the message "mega" in the request body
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
                        }); // get mode list
    finalData.modeData = duo;

    // THE DATA WE NEED
    const latestStatIndex = Math.min(finalData.resultData.length, statData.length - 1);
    const [p0, p1, p2] = getPairIndexes(pam, latestStatIndex);
    for (let i = 0; i < 55; i++) {
      finalData.obj.push({
        key: i + 1,
        value1: statData[p0].stat[i],
        value2: statData[p1].stat[i],
        value3: statData[p2].stat[i],
        sortPivotValue: statData[latestStatIndex].stat[i]
      });
    }

    let sorted = finalData.obj.sort((a, b) => {
      return b.sortPivotValue - a.sortPivotValue;
    });

    // sorted result ball number
    let sortedLabels = sorted.map((each) => {
      if (each.key < 10) {
        return "0" + each.key;
      } else {
        return each.key + "";
      }
    });

    // DEPRECATED

    let sortedData1 = sorted.map((each) => {
      return each.value1;
    });
    finalData.data1 = sortedData1;

    let sortedData2 = sorted.map((each, index) => {
      return each.value3 - finalData.obj[index].value1;
    });
    finalData.data2 = sortedData2;

    let sortedData3 = sorted.map((each, index) => {
      return each.value3 - finalData.obj[index].value2;
    });
    finalData.data3 = sortedData3;

    // DEPRECATED-END

    let sortedTotal = sorted.map((each, index) => {
      return each.value3;
    });
    finalData.total = sortedTotal;

    // ANCHOR
    finalData.next = finalData.resultData[p2 - 1]?.ketqua || [];

    finalData.labels = sortedLabels.map((each) => {
      if (!finalData.next.includes(each)) {
        return each;
      } else {
        return "[" + each + "]";
      }
    });
    finalData.len = finalData.resultData.length;

    // let sortedLast100Data = sorted.map((each) => {
    //   return each.last100
    // })
    // finalData.last100Data = sortedLast100Data;
  } catch (error) {
    console.error(error);
  }

  //  CHART CONFIG

  let aData = {
    options: {
      indexAxis: "x",
      barThickness: "20",
      maintainAspectRatio: false,
      aspectRatio: 1,
      scales: {
        x: {
          stacked: true,
          display: true,
        },
        y: {
          stacked: true,
          display: false,
        },
        min: 0,
        max: 400,
      },
      responsive: true,
      plugins: {
        title: {
          display: false,
          text: "Statistical table",
        },
        legend: {
          display: true,
        },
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
    next: {
      value: finalData.next,
      // ANCHOR
    },
    dataLength: finalData.len,
    basepath: process.env.basepath,
  };
  return {
    props: { aData }, // will be passed to the page component as props
    // props: { data: 'hello'}
  };
}

export default Page;
