import { Chart as ChartJS, CategoryScale, LinearScale, BarElement, Title, Tooltip, Legend } from "chart.js";
import { Grid } from "@mui/material";
import { Bar } from "react-chartjs-2";
import { useState, useEffect } from "react";
import { useRouter } from "next/router";
import Head from "next/head";

ChartJS.register(CategoryScale, LinearScale, BarElement, Title, Tooltip, Legend);
ChartJS.defaults.font.size = 17;
ChartJS.defaults.font.weight = "700";

const BTN = "pure-material-button-contained";

export function Page({ aData }) {
  const router = useRouter();
  const qp = router.query.pairs ? router.query.pairs.split("-") : ["0", "0", "0"];

  const [inputs, setInputs] = useState({
    first: "", second: "", third: "",
    startTerm: "", endTerm: "",
    last40Input: "",
    last40Indicators: Array(6).fill(""),
  });
  const [pickInputs, setPickInputs] = useState(() => Object.fromEntries([1,2,3,4,5,6].map(n => [`p${n}`, ""])));
  const [picks,  setPicks]  = useState(() => Object.fromEntries([1,2,3,4,5,6].map(n => [`pick${n}`, []])));
  const [nexts,  setNexts]  = useState(() => Object.fromEntries([1,2,3,4,5,6].map(n => [`next${n}`, []])));
  const [showCurrent, setShowCurrent] = useState(false);
  const [termplus6, setTermplus6] = useState([]);
  const [last40,    setLast40]    = useState([]);
  const [boxBorder, setBoxBorder] = useState({});

  useEffect(() => {
    if (router.query.pairs)
      setInputs(p => ({ ...p, first: qp[0] || "", second: qp[1] || "", third: qp[2] || "" }));
  }, [router.query.pairs]);

  const set = (field, val) => setInputs(p => ({ ...p, [field]: val }));
  const setInd = (i, val) => setInputs(p => { const a = [...p.last40Indicators]; a[i] = val; return { ...p, last40Indicators: a }; });

  const findMost20 = (key, raw) => {
    const pivot = Number(raw);
    if (!pivot || pivot > 55) return setPicks(p => ({ ...p, [key]: [] }));
    const modeList = aData.getMode?.[pivot - 1]?.modeList || [];
    const sliced = modeList.filter((_, i) => i !== pivot - 1);
    setPicks(p => ({ ...p, [key]: [...sliced].sort((a, b) => b.count - a.count).slice(0, 18) }));
  };

  const findAllNext = (key, raw) => {
    const pivot = Number(raw);
    if (!pivot || pivot > 55) return setNexts(p => ({ ...p, [key]: [] }));
    const arr = aData.getResult || [];
    const target = String(pivot).padStart(2, "0");
    const freq = {};
    for (let i = 0; i < arr.length - 1; i++)
      if (arr[i].jackpot?.includes(target))
        arr[i + 1].jackpot.forEach(x => { freq[x] = (freq[x] || 0) + 1; });
    const sorted = Object.entries(freq)
      .filter(([k]) => Number(k) !== pivot)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 18);
    setNexts(p => ({ ...p, [key]: sorted }));
  };

  const execSearch = (num, val) => { findMost20(`pick${num}`, val); findAllNext(`next${num}`, val); };

  const execTermSearch = () => {
    const arr = aData.getResult || [];
    setTermplus6(arr.slice(Number(inputs.startTerm) - 1, Number(inputs.endTerm)));
  };

  const execLast40 = () => {
    const arr = aData.getResult || [];
    const count = Number(inputs.last40Input);
    setLast40(arr.slice(Math.max(0, arr.length - count)));
  };

  const goTo = path => router.push(path);
  const nav = (q0, q1, q2) => goTo(`/power/${q0}-${q1}-${q2}`);

  const setTerm = () => {
    const [p1, p2, p3] = [inputs.first || qp[0], inputs.second || qp[1], inputs.third || qp[2]];
    Number(p1) !== 0
      ? nav(p1, Number(p1) + 21, Number(p1) + 31)
      : nav(p1, p2, p3);
  };

  const TextInput = ({ field, placeholder, onEnter, className }) => (
    <input
      className={className ?? "textInput"}
      type="text"
      placeholder={placeholder}
      value={inputs[field]}
      onChange={e => set(field, e.target.value)}
      onKeyDown={e => e.key === "Enter" && onEnter()}
    />
  );

  const jackpotSpan = (bong, bIdx, indicators, prefix = "") => {
    const n = parseInt(bong, 10);
    const idx = indicators.findIndex(ind => parseInt(ind, 10) === n);
    const cls = prefix + (idx !== -1 ? `bongcloud-${idx + 1}` : "bongcloud");
    return <span className={cls} key={bIdx}>{bong}</span>;
  };

  return (
    <>
      <Head><title>Power Statistics</title></Head>

      {/* Nav bar */}
      <Grid container spacing={1} justifyContent="space-between" alignItems="center">
        <Grid item lg={1} sm={1}>
          <button type="button" className={BTN} onClick={() => goTo("/")}>/ </button>
        </Grid>

        <Grid item sm={4}>
          <div className="arrowInput">
            {[
              ["<",  () => nav(qp[0], +qp[1]-1, qp[2])],
              [">",  () => +qp[2] <= aData.dataLength && nav(qp[0], +qp[1]+1, qp[2])],
              ["<<", () => nav(qp[0], qp[1], +qp[2]-1)],
              [">>", () => +qp[2] < aData.dataLength && nav(qp[0], qp[1], +qp[2]+1)],
              ["Last", () => (+qp[2] < aData.dataLength || +qp[1] < aData.dataLength - 18) &&
                             nav(0, aData.dataLength - 18, aData.dataLength)],
            ].map(([label, fn]) => (
              <button key={label} type="button" className={BTN} onClick={fn}>{label}</button>
            ))}
          </div>
        </Grid>

        <Grid item sm={4}>
          <div className="numberInput">
            {["first","second","third"].map(f => (
              <TextInput key={f} field={f} onEnter={setTerm} />
            ))}
            <button type="button" className={BTN} style={{ marginLeft: 5 }} onClick={setTerm}>Đi đến kì</button>
          </div>
        </Grid>
      </Grid>
      <br />

      {/* Latest result */}
      <Grid container justifyContent="space-evenly" alignItems="center">
        <Grid item sm={6}>
          <div id="latest_result">
            {aData.next?.value?.map((each, i) => <span className="circle" key={`${each}-${i}`}>{each}</span>)}
          </div>
        </Grid>
        <Grid item sm={2}>
          <span className="bongterm">{Number(qp[2])}</span>
        </Grid>
      </Grid>

      <br />
      <Grid container sx={{ width: "2040px", height: "46vh" }}>
        <Bar options={aData.options} data={aData.data} />
      </Grid>
      <br />

      <input type="checkbox" id="sc_check" checked={showCurrent} onChange={() => setShowCurrent(v => !v)} />
      <label htmlFor="sc_check"> Show compatible number pairs </label>
      <br /><br />

      {/* Pick sections */}
      {[1,2,3,4,5,6].map(num => {
        const val = pickInputs[`p${num}`];
        return (
          <div key={num}>
            <Grid container spacing={1} alignItems="center">
              <Grid item xs={12} sm={2} style={{ display:"flex", alignItems:"center" }}>
                <input
                  className="textInput"
                  type="text"
                  style={{ width: 60 }}
                  value={val}
                  onChange={e => setPickInputs(p => ({ ...p, [`p${num}`]: e.target.value }))}
                  onKeyDown={e => e.key === "Enter" && execSearch(num, val)}
                />
                <button type="button" className={BTN} style={{ marginLeft:8, padding:"5px 10px", minWidth:50 }}
                  onClick={() => execSearch(num, val)}>Tìm</button>
              </Grid>

              <Grid item container xs={12} sm={10}>
                {showCurrent
                  ? picks[`pick${num}`].map((item, i) => (
                      <Grid item xs={1} sm={0.5} textAlign="center" style={boxBorder}
                        key={i} onClick={() => setBoxBorder({ border:"1px solid #000" })}>
                        <p className="pairShow">{item.number}</p>
                      </Grid>
                    ))
                  : nexts[`next${num}`].map((item, i) => (
                      <Grid item xs={1} sm={0.5} textAlign="center" key={i}>
                        <p className="pairShow2">{item[0]}</p>
                      </Grid>
                    ))}
              </Grid>
            </Grid>
            <hr />
          </div>
        );
      })}

      {/* Last 40 */}
      <div style={{ display:"flex", alignItems:"center", gap:10, marginBottom:15 }}>
        <TextInput field="last40Input" placeholder="Last 40 count" onEnter={execLast40} />
        {[0,1,2,3,4,5].map(i => (
          <input key={i} className={`textInput box${i+1}`} type="text" placeholder={`Ind ${i+1}`}
            value={inputs.last40Indicators[i]}
            onChange={e => setInd(i, e.target.value)}
            onKeyDown={e => e.key === "Enter" && execLast40()} />
        ))}
        <button type="button" className={BTN} onClick={execLast40}>Xem kết quả</button>
      </div>
      <br />

      <Grid container spacing={2} sx={{ mt:2 }}>
        {last40.map((each, i) => (
          <Grid item lg={4} xs={4} sm={4} sx={{ borderRight:"2px solid black" }} key={i}>
            <p><span className="bongterm">{each.term}</span><span className="bongdate">{each.date}</span></p>
            <p>{each.jackpot?.map((b, bi) => jackpotSpan(b, bi, inputs.last40Indicators))}</p>
          </Grid>
        ))}
      </Grid>

      {/* Term range search */}
      <Grid container spacing={2} sx={{ mt:2 }} alignItems="center">
        <Grid item sm={4} style={{ display:"flex", alignItems:"center", gap:10 }}>
          <TextInput field="startTerm" placeholder="Start Term" onEnter={execTermSearch} />
          <TextInput field="endTerm"   placeholder="End Term"   onEnter={execTermSearch} />
          <button type="button" className={BTN} onClick={execTermSearch}>Tìm theo khoảng</button>
        </Grid>

        <Grid item container sm={12} lg={12} spacing={1}>
          {termplus6.map((each, i) => (
            <Grid item lg={4} xs={4} sm={4} sx={{ borderRight:"2px solid black" }} key={i}>
              <p><span className="bongterm2">{each.term}</span><span className="bongdate2">{each.date}</span></p>
              <p>{each.jackpot?.map((b, bi) => {
                const n = parseInt(b, 10);
                const matched = inputs.last40Indicators.slice(0,3).some(ind => parseInt(ind,10) === n);
                return <span className={matched ? "bongcloud-white2" : "bongcloud2"} key={bi}>{b}</span>;
              })}</p>
            </Grid>
          ))}
        </Grid>
      </Grid>
    </>
  );
}

export async function getServerSideProps({ params }) {
  const pam = (params?.pairs || "0-0-0").split("-");
  const [p0, p1, p2] = pam;

  let finalData = { obj: [], labels: [], data1: [], data2: [], data3: [], total: [], next: [], len: 0, modeData: [], resultData: [] };

  try {
    const post = url => fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ message: "power" }),
    }).then(r => r.json());

    const base = process.env.basepath;
    const [statData, resultData, modeData] = await Promise.all([
      post(`${base}api/getcountlog`),
      post(`${base}api/getrawlog`),
      post(`${base}api/getduo`),
    ]);

    finalData.resultData = resultData;
    finalData.modeData   = modeData;
    finalData.len        = resultData?.length || 0;

    finalData.obj = Array.from({ length: 55 }, (_, i) => ({
      key: i + 1,
      value1: statData[p0]?.stat[i] || 0,
      value2: statData[p1]?.stat[i] || 0,
      value3: statData[p2]?.stat[i] || 0,
      sortPivotValue: statData[1256]?.stat[i] || statData[statData.length - 1]?.stat[i] || 0,
    }));

    const sorted = [...finalData.obj].sort((a, b) => b.sortPivotValue - a.sortPivotValue);
    const sortedLabels = sorted.map(e => String(e.key).padStart(2, "0"));

    finalData.data1  = sorted.map(e => e.value1);
    finalData.data2  = sorted.map(e => e.value3 - e.value1);
    finalData.data3  = sorted.map(e => e.value3 - e.value2);
    finalData.total  = sorted.map(e => e.value3);
    finalData.next   = resultData[Number(p2) - 1]?.jackpot || [];
    finalData.labels = sortedLabels.map(l => finalData.next.includes(l) ? `[${l}]` : l);

  } catch (e) {
    console.error("getServerSideProps error:", e);
  }

  return {
    props: {
      aData: {
        options: {
          indexAxis: "x",
          barThickness: "20",
          maintainAspectRatio: false,
          aspectRatio: 1,
          responsive: true,
          scales: { x: { stacked: true }, y: { stacked: true, display: false }, min: 0, max: 400 },
          plugins: { title: { display: false }, legend: { display: true } },
        },
        data: {
          labels: finalData.labels,
          datasets: [
            { label: "Total", data: finalData.data2, backgroundColor: "rgb(24,61,61,0.8)" },
            { label: "Last",  data: finalData.data3, backgroundColor: "rgb(154,59,59,0.9)" },
          ],
        },
        getMode:    finalData.modeData,
        getResult:  finalData.resultData,
        next:       { value: finalData.next },
        dataLength: finalData.len,
        basepath:   process.env.basepath || "",
      },
    },
  };
}

export default Page;