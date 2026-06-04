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
const COLOR_CLASSES = ["bongcloud-green","bongcloud-purple","bongcloud-red","bongcloud-orange","bongcloud-pink","bongcloud-blue"];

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
  const [last40, setLast40]       = useState([]);
  const [termplus6, setTermplus6] = useState([]);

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
    if (!pivot || pivot > 45) return setPicks(p => ({ ...p, [key]: [] }));
    const modeList = aData.getMode?.[pivot - 1]?.modeList || [];
    const sliced = modeList.filter((_, i) => i !== pivot - 1);
    setPicks(p => ({ ...p, [key]: [...sliced].sort((a, b) => b.count - a.count).slice(0, 15) }));
  };

  const findAllNext = (key, raw) => {
    const pivot = Number(raw);
    if (!pivot || pivot > 45) return setNexts(p => ({ ...p, [key]: [] }));
    const arr = aData.getResult || [];
    const target = String(pivot).padStart(2, "0");
    const freq = {};
    for (let i = 0; i < arr.length - 1; i++)
      if (arr[i].jackpot?.includes(target))
        arr[i + 1].jackpot.forEach(x => { freq[x] = (freq[x] || 0) + 1; });
    const sorted = Object.entries(freq)
      .filter(([k]) => Number(k) !== pivot)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 15);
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

  const nav = (q0, q1, q2) => router.push(`/mega/${q0}-${q1}-${q2}`);

  const setTerm = () => {
    const [p1, p2, p3] = [inputs.first || qp[0], inputs.second || qp[1], inputs.third || qp[2]];
    Number(p1) !== 0
      ? nav(p1, +p1 + 15, +p1 + 23)
      : nav(p1, p2, p3);
  };

  // Render một số bong với màu tương ứng indicator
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
      <Head><title>Mega</title></Head>

      {/* Nav bar */}
      <Grid container spacing={1} justifyContent="space-between">
        <Grid item lg={1} sm={1}>
          <button type="button" className={BTN} onClick={() => router.push("/")}>/ </button>
        </Grid>

        <Grid item sm={5}>
          <div className="arrowInput">
            {[
              ["<",    () => nav(qp[0], +qp[1]-1, +qp[2])],
              [">",    () => +qp[2] <= aData.dataLength && nav(qp[0], +qp[1]+1, +qp[2])],
              ["<<",   () => nav(qp[0], +qp[1], +qp[2]-1)],
              [">>",   () => +qp[2] < aData.dataLength && nav(qp[0], +qp[1], +qp[2]+1)],
              ["Last", () => +qp[2] < aData.dataLength && nav(0, aData.dataLength - 30, aData.dataLength)],
            ].map(([label, fn]) => (
              <button key={label} type="button" className={BTN} onClick={fn}>{label}</button>
            ))}
          </div>
        </Grid>

        <Grid item sm={3}>
          <div className="numberInput">
            {["first","second","third"].map(f => (
              <input key={f} className="textInput" type="text"
                value={inputs[f]}
                onChange={e => set(f, e.target.value)}
                onKeyDown={e => e.key === "Enter" && setTerm()} />
            ))}
            <button type="button" className={BTN} style={{ marginLeft:5 }} onClick={setTerm}>Đi đến kì</button>
          </div>
        </Grid>
      </Grid>
      <br />

      {/* Latest result */}
      <Grid container item justifyContent="space-evenly">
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

      <Grid container sx={{ height: "50vh", width: "1680px" }}>
        <Bar options={aData.options} data={aData.data} />
      </Grid>
      <hr style={{ padding: "1px 0" }} />
      <br />

      {/* Pick sections */}
      <input type="checkbox" id="sc_check" checked={showCurrent} onChange={() => setShowCurrent(v => !v)} />
      <label htmlFor="sc_check"> Show compatible number pairs</label>

      {[1,2,3,4,5,6].map(num => {
        const val = pickInputs[`p${num}`];
        return (
          <div key={num}>
            <Grid container spacing={1}>
              <Grid item xs={12} sm={2} style={{ display:"flex", alignItems:"center" }}>
                <input className="textInput" type="text" value={val}
                  onChange={e => setPickInputs(p => ({ ...p, [`p${num}`]: e.target.value }))}
                  onKeyDown={e => e.key === "Enter" && execSearch(num, val)} />
                <button type="button" className={BTN} style={{ marginLeft:8, padding:"5px 10px", minWidth:50 }}
                  onClick={() => execSearch(num, val)}>Tìm</button>
              </Grid>
              <Grid item container sm={12}>
                {showCurrent
                  ? picks[`pick${num}`].map((item, i) => (
                      <Grid item xs={1} sm={0.66} textAlign="center" key={i}>
                        <p className="pairShow">{item.number}</p>
                      </Grid>
                    ))
                  : nexts[`next${num}`].map((item, i) => (
                      <Grid item xs={1} sm={0.66} textAlign="center" key={i}>
                        <p className="pairShow2">{item[0]}</p>
                      </Grid>
                    ))}
              </Grid>
            </Grid>
            <hr />
          </div>
        );
      })}

      <hr />

      {/* Last 40 */}
      <div style={{ display:"flex", alignItems:"center", gap:6, flexWrap:"wrap" }}>
        <input className="textInput" type="text" placeholder="Last N"
          value={inputs.last40Input}
          onChange={e => set("last40Input", e.target.value)}
          onKeyDown={e => e.key === "Enter" && execLast40()} />
        {[0,1,2,3,4,5].map(i => (
          <input key={i} className={`textInput box${i+1}`} type="text"
            value={inputs.indicators[i]}
            onChange={e => setInd(i, e.target.value)}
            onKeyDown={e => e.key === "Enter" && execLast40()} />
        ))}
        <button type="button" className={BTN} onClick={execLast40}>Xem kết quả</button>
      </div>
      <br /><hr />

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
      <Grid item container>
        <Grid item sm={3}>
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

      <br /><br />
      <hr /><hr /><hr />

      <style jsx>{`
        .pairShow { font-weight:900; font-family:"Roboto",sans-serif; background-color:beige; margin-right:4px; font-size:18px; }
        .pairCount { font-weight:700; font-size:17px; color:brown; font-family:"Roboto",sans-serif; }
        .pairShow2 { font-weight:900; font-family:"Roboto",sans-serif; background-color:rgb(139,224,222,0.6); margin-right:4px; font-size:18px; }
        .pairCount2 { font-weight:700; font-size:17px; color:brown; font-family:"Roboto",sans-serif; }
        .bongterm { position:relative; display:inline-block; vertical-align:middle; text-align:center; font-size:16px; font-weight:600; font-family:"Roboto",sans-serif; color:orange; background-color:grey; border-radius:5px; border:1px black solid; padding:4px 4px 2px; margin-left:2px; }
        .bongdate { position:relative; display:inline-block; vertical-align:middle; text-align:center; font-size:16px; font-weight:700; font-family:"Roboto",sans-serif; color:white; background-color:blue; border-radius:5px; border:1px black solid; padding:4px 4px 2px; margin-left:6px; }
        .bongcloud { border-left:1px black solid; background-color:rgb(54,54,54,0.9); color:yellow; font-family:"Roboto",sans-serif; border-radius:5px; margin-left:3px; padding:0 2px; font-size:1.2em; }
        .bongcloud:last-child { margin-right:0; }
        .bongcloud-green  { border:2px black solid; background-color:RGB(37,160,9,0.7);   border-radius:5px; margin-left:3px; padding:0 2px; color:black; font-family:"Roboto",sans-serif; font-size:1.3em; }
        .bongcloud-purple { border:2px black solid; background-color:RGB(168,5,252,0.9);  border-radius:5px; margin-left:3px; padding:0 2px; color:black; font-family:"Roboto",sans-serif; font-size:1.3em; }
        .bongcloud-red    { border:2px black solid; background-color:RGB(255,15,15,0.7);  border-radius:5px; margin-left:3px; padding:0 2px; color:black; font-family:"Roboto",sans-serif; font-size:1.3em; }
        .bongcloud-orange { border:2px black solid; background-color:orange;              border-radius:5px; margin-left:3px; padding:0 2px; color:black; font-family:"Roboto",sans-serif; font-size:1.3em; }
        .bongcloud-pink   { border:2px black solid; background-color:RGB(206,114,203,0.7);border-radius:5px; margin-left:3px; padding:0 2px; color:black; font-family:"Roboto",sans-serif; font-size:1.3em; }
        .bongcloud-blue   { border:2px black solid; background-color:rgb(14,141,244,0.7); border-radius:5px; margin-left:3px; padding:0 2px; color:black; font-family:"Roboto",sans-serif; font-size:1.3em; }
        .bongterm2 { position:relative; display:inline-block; vertical-align:middle; text-align:center; font-size:16px; font-weight:600; font-family:"Roboto",sans-serif; color:orange; background-color:grey; border-radius:5px; border:1px black solid; padding:4px 4px 2px; margin-left:2px; }
        .bongdate2 { position:relative; display:inline-block; vertical-align:middle; text-align:center; font-size:16px; font-weight:700; font-family:"Roboto",sans-serif; color:white; background-color:blue; border-radius:5px; border:1px black solid; padding:4px 4px 2px; margin-left:6px; }
        .bongcloud2 { border-left:1px black solid; background-color:orange; font-family:"Roboto",sans-serif; border-radius:5px; margin-left:3px; padding:0 2px; font-size:1.2em; }
        .bongcloud2:last-child { margin-right:0; }
        .bongcloud-white2 { border:1px black solid; background-color:black; border-radius:5px; margin-left:3px; padding:0 2px; color:white; font-family:"Roboto",sans-serif; font-size:1.2em; }
        .bongcloud-white2:last-child { margin-right:0; }
        input { position:relative; display:inline-block; outline:none; font-size:20px; width:2.5em; height:1.3em; margin:2px 1px; vertical-align:middle; }
        .pure-material-button-contained { position:relative; display:inline-block; box-sizing:border-box; border:none; border-radius:4px; padding:0 6px; min-width:52px; height:36px; vertical-align:middle; text-align:center; text-overflow:ellipsis; text-transform:uppercase; color:rgb(var(--pure-material-onprimary-rgb,255,255,255)); background-color:rgb(var(--pure-material-primary-rgb,33,150,243)); box-shadow:0 3px 1px -2px rgba(0,0,0,.2),0 2px 2px 0 rgba(0,0,0,.14),0 1px 5px 0 rgba(0,0,0,.12); font-family:var(--pure-material-font,"Roboto","Segoe UI",BlinkMacSystemFont,system-ui,-apple-system); font-size:14px; font-weight:500; line-height:36px; overflow:hidden; outline:none; cursor:pointer; transition:box-shadow .2s; margin-right:3px; }
        .pure-material-button-contained:hover,.pure-material-button-contained:focus { box-shadow:0 2px 4px -1px rgba(0,0,0,.2),0 4px 5px 0 rgba(0,0,0,.14),0 1px 10px 0 rgba(0,0,0,.12); }
        .pure-material-button-contained:hover::before { opacity:.08; }
        .pure-material-button-contained:focus::before { opacity:.24; }
        .pure-material-button-contained:hover:focus::before { opacity:.3; }
        .pure-material-button-contained:active { box-shadow:0 5px 5px -3px rgba(0,0,0,.2),0 8px 10px 1px rgba(0,0,0,.14),0 3px 14px 2px rgba(0,0,0,.12); }
        .pure-material-button-contained:active::after { opacity:.32; transform:translate(-50%,-50%) scale(0); transition:transform 0s; }
        .pure-material-button-contained:disabled { color:rgba(var(--pure-material-onsurface-rgb,0,0,0),.38); background-color:rgba(var(--pure-material-onsurface-rgb,0,0,0),.12); box-shadow:none; cursor:initial; }
        .pure-material-button-contained::before { content:""; position:absolute; top:0; bottom:0; left:0; right:0; background-color:rgb(var(--pure-material-onprimary-rgb,255,255,255)); opacity:0; transition:opacity .2s; }
        .pure-material-button-contained::after { content:""; position:absolute; left:50%; top:50%; border-radius:50%; padding:50%; width:32px; height:32px; background-color:rgb(var(--pure-material-onprimary-rgb,255,255,255)); opacity:0; transform:translate(-50%,-50%) scale(1); transition:opacity 1s,transform .5s; }
        #latest_result > span { position:relative; display:inline-block; vertical-align:middle; text-align:center; font-size:20px; font-weight:600; font-family:"Helvetica"; color:orange; background-color:grey; border-radius:6px; padding:4px 8px 2px; margin-left:2px; }
        #latest_result > span:first-child { margin-left:4px; border-left:none; }
        .box1 { border:1px solid black; border-radius:3px; background-color:RGB(37,160,9,0.7); text-align:center; }
        .box2 { border:1px solid black; border-radius:3px; background-color:RGB(117,6,229,0.7); text-align:center; }
        .box3 { border:1px solid black; border-radius:3px; background-color:rgb(211,6,6,0.7); text-align:center; }
        .box4 { border:1px solid black; border-radius:3px; background-color:orange; text-align:center; }
        .box5 { border:1px solid black; border-radius:3px; background-color:RGB(206,114,203,0.7); text-align:center; }
        .box6 { border:1px solid black; border-radius:3px; background-color:rgb(14,141,244,0.7); text-align:center; }
      `}</style>
    </>
  );
}

export async function getServerSideProps({ params }) {
  const pam = (params?.pairs || "0-0-0").split("-");
  const [p0, p1, p2] = pam;
  let finalData = { obj:[], labels:[], data1:[], data2:[], data3:[], total:[], next:[], len:0 };

  try {
    const post = url => fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ message: "mega" }),
    }).then(r => { if (!r.ok) throw new Error("Network error"); return r.json(); });

    const base = process.env.basepath;
    const [statData, resultData, modeData] = await Promise.all([
      post(`${base}api/getcountlog`),
      post(`${base}api/getrawlog`),
      post(`${base}api/getduo`),
    ]);

    finalData.resultData = resultData;
    finalData.modeData   = modeData;

    finalData.obj = Array.from({ length: 45 }, (_, i) => ({
      key: i + 1,
      value1: statData[p0]?.stat[i] || 0,
      value2: statData[p1]?.stat[i] || 0,
      value3: statData[p2]?.stat[i] || 0,
      sortPivotValue: statData[statData.length - 1]?.stat[i] || 0,
    }));

    const sorted      = [...finalData.obj].sort((a, b) => b.sortPivotValue - a.sortPivotValue);
    const sortedLabels = sorted.map(e => String(e.key).padStart(2, "0"));

    // FIX: trừ trên cùng object 'e', không dùng index chéo giữa sorted và obj gốc
    finalData.data1  = sorted.map(e => e.value1);
    finalData.data2  = sorted.map(e => e.value3 - e.value1);
    finalData.data3  = sorted.map(e => e.value3 - e.value2);
    finalData.total  = sorted.map(e => e.value3);
    finalData.next   = resultData[Number(p2) - 1]?.jackpot || [];
    finalData.len    = resultData.length;
    finalData.labels = sortedLabels.map(l => finalData.next.includes(l) ? `[${l}]` : l);

  } catch (e) {
    console.error("getServerSideProps error:", e);
  }

  return {
    props: {
      aData: {
        options: {
          indexAxis: "x", barThickness: "20", maintainAspectRatio: false, aspectRatio: 4, responsive: true,
          scales: { x: { stacked:true, display:true }, y: { stacked:true, display:false }, min:0, max:400 },
          plugins: { title: { display:false, text:"Statistical table" }, legend: { display:true } },
        },
        data: {
          labels: finalData.labels,
          datasets: [
            { label:"Total", data:finalData.data2, backgroundColor:"rgba(47,94,249,0.9)", hidden:true },
            { label:"Last",  data:finalData.data3, backgroundColor:"rgba(208,9,241,1)" },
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