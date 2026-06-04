import {
  Chart as ChartJS, CategoryScale, LinearScale, BarElement, Title, Tooltip, Legend,
} from "chart.js";
import { Bar } from "react-chartjs-2";
import { Grid } from "@mui/material";
import { useState, useEffect } from "react";
import { useRouter } from "next/router";
import Head from "next/head";

ChartJS.register(CategoryScale, LinearScale, BarElement, Title, Tooltip, Legend);
ChartJS.defaults.font.size = 17;
ChartJS.defaults.font.weight = "700";

const BTN = "pure-material-button-contained";
const COLOR_CLASSES = ["bongcloud-1","bongcloud-2","bongcloud-3","bongcloud-4","bongcloud-5","bongcloud-6"];

export function Page({ aData }) {
  const router = useRouter();
  const qp = router.query.pairs ? router.query.pairs.split("-") : ["0","0","0"];

  const [inputs, setInputs] = useState({
    first: "", second: "", third: "",
    startTerm: "", endTerm: "",
    last40Input: "",
    indicators: Array(6).fill(""),
  });
  const [pickInputs, setPickInputs] = useState(() =>
    Object.fromEntries([1,2,3,4,5,6].map(n => [`p${n}`, ""]))
  );
  const [picks, setPicks] = useState(() =>
    Object.fromEntries([1,2,3,4,5,6].map(n => [`pick${n}`, []]))
  );
  const [nexts, setNexts] = useState(() =>
    Object.fromEntries([1,2,3,4,5,6].map(n => [`next${n}`, []]))
  );
  const [showCurrent, setShowCurrent] = useState(false);
  const [last40,    setLast40]    = useState([]);
  const [termplus6, setTermplus6] = useState([]);
  const [boxBorder, setBoxBorder] = useState({});

  useEffect(() => {
    if (router.query.pairs)
      setInputs(p => ({ ...p, first: qp[0] || "", second: qp[1] || "", third: qp[2] || "" }));
  }, [router.query.pairs]);

  const set = (field, val) => setInputs(p => ({ ...p, [field]: val }));
  const setInd = (i, val) => setInputs(p => {
    const indicators = [...p.indicators]; indicators[i] = val;
    return { ...p, indicators };
  });

  const findMost20 = (key, raw) => {
    const pivot = Number(raw);
    if (!pivot || pivot > 35) return setPicks(p => ({ ...p, [key]: [] }));
    const modeList = aData.getMode?.[pivot - 1]?.modeList || [];
    const sliced = modeList.filter((_, i) => i !== pivot - 1);
    setPicks(p => ({ ...p, [key]: [...sliced].sort((a, b) => b.count - a.count).slice(0, 10) }));
  };

  const findAllNext = (key, raw) => {
    const pivot = Number(raw);
    if (!pivot || pivot > 35) return setNexts(p => ({ ...p, [key]: [] }));
    const arr = aData.getResult || [];
    const target = String(pivot).padStart(2, "0");
    const freq = {};
    for (let i = 0; i < arr.length - 1; i++)
      if (arr[i].jackpot?.includes(target))
        arr[i + 1].jackpot.forEach(x => { freq[x] = (freq[x] || 0) + 1; });
    const sorted = Object.entries(freq)
      .filter(([k]) => Number(k) !== pivot)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 10);
    setNexts(p => ({ ...p, [key]: sorted }));
  };

  const execSearch = (num, val) => {
    findMost20(`pick${num}`, val);
    findAllNext(`next${num}`, val);
  };

  const execTermSearch = () => {
    const arr = aData.getResult || [];
    setTermplus6(arr.slice(Number(inputs.startTerm) - 1, Number(inputs.endTerm)));
  };

  const execLast40 = () => {
    const arr = aData.getResult || [];
    const count = Number(inputs.last40Input);
    setLast40(arr.slice(Math.max(0, arr.length - count)));
  };

  const nav = (q0, q1, q2) => router.push(`/lotto/${q0}-${q1}-${q2}`);

  const setTerm = () => {
    const [p1, p2, p3] = [inputs.first || qp[0], inputs.second || qp[1], inputs.third || qp[2]];
    Number(p1) !== 0 ? nav(p1, p1, p1) : nav(p1, p2, p3);
  };

  const BongSpan = ({ bong, indicators, variant = 1 }) => {
    const n = parseInt(bong, 10);
    const idx = indicators.findIndex(ind => parseInt(ind, 10) === n);
    const cls = variant === 1
      ? (idx !== -1 ? COLOR_CLASSES[idx] : "bongcloud")
      : (idx !== -1 ? "bongcloud-white2" : "bongcloud2");
    return <span className={cls}>{bong}</span>;
  };

  return (
    <>
      <Head><title>Lotto</title></Head>

      {/* Nav bar */}
      <Grid container spacing={1} alignItems="center" justifyContent="space-between">
        <Grid item lg={1} sm={1}>
          <button type="button" className={BTN} onClick={() => router.push("/")}>/ </button>
        </Grid>

        <Grid item sm={4}>
          <div className="arrowInput">
            {[
              ["<",    () => nav(qp[0], +qp[1]-1, +qp[2])],
              [">",    () => +qp[2] <= aData.dataLength && nav(qp[0], +qp[1]+1, +qp[2])],
              ["<<",   () => nav(qp[0], +qp[1], +qp[2]-1)],
              [">>",   () => +qp[2]-0 < aData.dataLength && nav(qp[0], +qp[1], +qp[2]+1)],
              ["Last", () => +qp[2] < aData.dataLength && nav(0, aData.dataLength - 15, aData.dataLength)],
            ].map(([label, fn]) => (
              <button key={label} type="button" className={BTN} onClick={fn}>{label}</button>
            ))}
          </div>
        </Grid>

        <Grid item sm={4}>
          <div className="numberInput" style={{ display:"flex", alignItems:"center", gap:5 }}>
            {["first","second","third"].map((f, i) => (
              <input key={f} className="textInput" type="text" placeholder={`P${i+1}`}
                value={inputs[f]}
                onChange={e => set(f, e.target.value)}
                onKeyDown={e => e.key === "Enter" && setTerm()} />
            ))}
            <button type="button" className={BTN} style={{ minWidth:40, padding:"4px 8px" }} onClick={setTerm}>Go</button>
          </div>
        </Grid>
      </Grid>
      <br />

      {/* Latest result */}
      <Grid container justifyContent="space-evenly">
        <Grid item sm={6}>
          <div id="latest_result">
            {aData.next?.value?.map((each, i) => (
              <span className="circle" key={i}>{each}</span>
            ))}
          </div>
        </Grid>
        <Grid item sm={2}>
          <span className="bongterm">{+qp[2]}</span>
        </Grid>
      </Grid>
      <br />

      <Grid container sx={{ width:"2040px", height:"46vh" }}>
        <Bar options={aData.options} data={aData.data} />
      </Grid>
      <br />

      {/* Pick sections */}
      <div style={{ margin:"10px 0" }}>
        <input type="checkbox" id="sc_check" checked={showCurrent} onChange={() => setShowCurrent(v => !v)} />
        <label htmlFor="sc_check" style={{ marginLeft:5, fontWeight:"bold" }}> Show compatible number pairs</label>
      </div>

      {[1,2,3,4,5,6].map(num => {
        const val = pickInputs[`p${num}`];
        return (
          <div key={num}>
            <Grid container spacing={1} alignItems="center">
              <Grid item style={{ display:"flex", alignItems:"center", gap:5 }}>
                <input className="textInput" type="text" placeholder={`Pick ${num}`}
                  value={val}
                  onChange={e => setPickInputs(p => ({ ...p, [`p${num}`]: e.target.value }))}
                  onKeyDown={e => e.key === "Enter" && execSearch(num, val)} />
                <button type="button" className={BTN} style={{ minWidth:40, padding:"2px 6px", fontSize:12 }}
                  onClick={() => execSearch(num, val)}>Tìm</button>
              </Grid>

              <Grid item container xs={12} sm={9}>
                {showCurrent
                  ? picks[`pick${num}`].map((item, i) => (
                      <Grid item xs={1} sm={0.5} textAlign="center" style={boxBorder} key={i}
                        onClick={() => setBoxBorder({ border:"1px solid #000" })}>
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

      {/* Last N */}
      <Grid container spacing={1} alignItems="center" style={{ margin:"15px 0" }}>
        <Grid item style={{ display:"flex", alignItems:"center", gap:5, flexWrap:"wrap" }}>
          <input className="textInput" type="text" placeholder="Count"
            value={inputs.last40Input}
            onChange={e => set("last40Input", e.target.value)}
            onKeyDown={e => e.key === "Enter" && execLast40()} />
          {[0,1,2,3,4,5].map(i => (
            <input key={i} className={`textInput box${i+1}`} type="text" placeholder={`Ind ${i+1}`}
              value={inputs.indicators[i]}
              onChange={e => setInd(i, e.target.value)}
              onKeyDown={e => e.key === "Enter" && execLast40()} />
          ))}
          <button type="button" className={BTN} onClick={execLast40}>Xem kết quả</button>
        </Grid>
      </Grid>
      <br />

      <Grid item container sm={12} lg={11}>
        {last40.map((each, i) => (
          <Grid item lg={4} xs={4} sm={4} borderRight="2px solid black" key={i}>
            <p><span className="bongterm">{each.term}</span><span className="bongdate">{each.date}</span></p>
            <p>{each.jackpot?.map((b, bi) => (
              <BongSpan key={bi} bong={b} indicators={inputs.indicators} variant={1} />
            ))}</p>
          </Grid>
        ))}
      </Grid>

      {/* Term range search */}
      <Grid container spacing={1} alignItems="center" style={{ margin:"15px 0" }}>
        <Grid item style={{ display:"flex", alignItems:"center", gap:5 }}>
          <input className="textInput" type="text" placeholder="Start Term"
            value={inputs.startTerm}
            onChange={e => set("startTerm", e.target.value)}
            onKeyDown={e => e.key === "Enter" && execTermSearch()} />
          <input className="textInput" type="text" placeholder="End Term"
            value={inputs.endTerm}
            onChange={e => set("endTerm", e.target.value)}
            onKeyDown={e => e.key === "Enter" && execTermSearch()} />
          <button type="button" className={BTN} style={{ marginLeft:8 }} onClick={execTermSearch}>Tìm theo khoảng</button>
        </Grid>

        <Grid item container sm={12} lg={12}>
          {termplus6.map((each, i) => (
            <Grid item lg={4} xs={4} sm={4} borderRight="2px solid black" key={i}>
              <p><span className="bongterm2">{each.term}</span><span className="bongdate2">{each.date}</span></p>
              <p>{each.jackpot?.map((b, bi) => (
                <BongSpan key={bi} bong={b} indicators={inputs.indicators.slice(0,3)} variant={2} />
              ))}</p>
            </Grid>
          ))}
        </Grid>
      </Grid>

      <br /><br /><br /><hr /><hr />
      <style jsx>{``}</style>
    </>
  );
}

export async function getServerSideProps({ params }) {
  const pam = (params?.pairs || "0-0-0").split("-");
  const [p0, p1, p2] = pam;
  let finalData = { obj:[], labels:[], data1:[], data2:[], data3:[], total:[], next:[], len:0, modeData:[], resultData:[] };

  try {
    const post = url => fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ message: "lotto" }),
    }).then(r => { if (!r.ok) throw new Error("Network error"); return r.json(); });

    const base = process.env.basepath;
    const [statData, resultData, modeData] = await Promise.all([
      post(`${base}api/getcountlog`),
      post(`${base}api/getrawlog`),
      post(`${base}api/getduo`),
    ]);

    finalData.resultData = resultData;
    finalData.modeData   = modeData;

    finalData.obj = Array.from({ length: 35 }, (_, i) => ({
      key: i + 1,
      value1: statData[p0]?.stat[i] || 0,
      value2: statData[p1]?.stat[i] || 0,
      value3: statData[p2]?.stat[i] || 0,
      sortPivotValue: statData[resultData.length]?.stat[i] || 0,
    }));

    const sorted       = [...finalData.obj].sort((a, b) => b.sortPivotValue - a.sortPivotValue);
    const sortedLabels = sorted.map(e => String(e.key).padStart(2, "0"));

    // FIX: trừ trên cùng object 'e', không dùng index chéo
    finalData.data1  = sorted.map(e => e.value1);
    finalData.data2  = sorted.map(e => e.value3 - e.value1);
    finalData.data3  = sorted.map(e => e.value3 - e.value2);
    finalData.total  = sorted.map(e => e.value3);
    finalData.next   = resultData[Number(p2) - 1]?.ketqua || [];
    finalData.len    = resultData.length;
    finalData.labels = sortedLabels.map(l => finalData.next.includes(l) ? `[${l}]` : l);

  } catch (e) {
    console.error("getServerSideProps error:", e);
  }

  return {
    props: {
      aData: {
        options: {
          indexAxis: "x", barThickness: "20", maintainAspectRatio: false, aspectRatio: 1, responsive: true,
          scales: { x: { stacked:true, display:true }, y: { stacked:true, display:false }, min:0, max:400 },
          plugins: { title: { display:false, text:"Statistical table" }, legend: { display:true } },
        },
        data: {
          labels: finalData.labels,
          datasets: [
            { label:"Total", data:finalData.data2, backgroundColor:"rgb(24,61,61,0.8)" },
            { label:"Last",  data:finalData.data3, backgroundColor:"rgb(154,59,59,0.9)" },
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