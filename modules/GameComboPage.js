import { Button, Grid } from "@mui/material";
import Head from "next/head";
import { useMemo, useState } from "react";
import { useRouter } from "next/router";
import isInclude from "./combination";
import isIncludeMagic from "./combinationMagic";

const postJson = (url, message) =>
  fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ message }),
  }).then((res) => {
    if (!res.ok) throw new Error(`Request failed: ${url}`);
    return res.json();
  });

const emptyInputs = (count) => Array.from({ length: count }, () => "");

const normalizeNumber = (value, maxNumber) => {
  const num = Number.parseInt(value, 10);
  if (!num || num > maxNumber) return "";
  return String(num).padStart(2, "0");
};

const getDrawNumbers = (draw, resultField = "jackpot") =>
  draw?.[resultField] || draw?.jackpot || draw?.ketqua || [];

const includesEvery = (draw, numbers, resultField) =>
  numbers.every((number) => getDrawNumbers(draw, resultField).includes(number));

function DrawCard({ draw, highlights, resultField }) {
  const highlightSet = useMemo(() => new Set(highlights), [highlights]);
  const numbers = getDrawNumbers(draw, resultField);

  return (
    <Grid item lg={4} xs={12} sm={6}>
      <article className="combo-draw-card">
        <h2>
          <span className="bongterm">{draw.term}</span>
          <span className="bongdate">{draw.date}</span>
        </h2>
        <div className="combo-balls">
          {numbers.map((bong, index) => (
            <span
              className={highlightSet.has(bong) ? "bongcloud-white" : "bongcloud"}
              key={`${draw.term}-${bong}-${index}`}
            >
              {bong}
            </span>
          ))}
        </div>
      </article>
    </Grid>
  );
}

export function GameComboPage({ aData, config }) {
  const router = useRouter();
  const [searchInputs, setSearchInputs] = useState(emptyInputs(config.searchCount || 5));
  const [comboInputs, setComboInputs] = useState(emptyInputs(config.comboCount));
  const [pair, setPair] = useState([]);
  const [checked, setChecked] = useState([]);
  const resultField = config.resultField || "jackpot";
  const routePrefix = config.routePrefix || "";
  const homePath = config.homePath || routePrefix || "/";
  const frequencyPath =
    config.frequencyPath || `${routePrefix}/${config.message}/frequency`;

  const searchNumbers = useMemo(
    () =>
      searchInputs
        .map((value) => normalizeNumber(value, config.maxNumber))
        .filter(Boolean),
    [searchInputs, config.maxNumber],
  );

  const findByCombo = () => {
    setPair(
      searchNumbers.length
        ? aData.data.filter((draw) => includesEvery(draw, searchNumbers, resultField))
        : [],
    );
  };

  const findAllCombo = () => {
    const jackpot = [
      ...new Set(
        comboInputs
          .map((value) => normalizeNumber(value, config.maxNumber))
          .filter(Boolean),
      ),
    ];
    if (jackpot.length < 3) {
      setChecked([]);
      return;
    }
    const checker = config.comboCount === 7 ? isIncludeMagic : isInclude;
    setChecked(checker(aData.data, jackpot, resultField));
  };

  const onEnter = (event, fn) => {
    if (event.key === "Enter") {
      event.preventDefault();
      fn();
    }
  };

  return (
    <>
      <Head>
        <title>{config.title}</title>
      </Head>

      <main className="combo-page">
        <Grid
          container
          spacing={1}
          justifyContent="space-between"
          alignItems="center"
          className="combo-topbar"
        >
          <Grid item xs={12} sm="auto">
            <button
              type="button"
              className="pure-material-button-contained"
              onClick={() => router.push(homePath)}
            >
              /
            </button>
          </Grid>
          <Grid item xs={12} sm="auto">
            <Button variant="outlined" onClick={() => router.push(frequencyPath)}>
              Frequency
            </Button>
          </Grid>
        </Grid>

        <section className="combo-panel">
          <Grid container spacing={2} alignItems="center" justifyContent="flex-start">
            <Grid item xs={12} md={8} lg={6}>
              <div className="combo-input-row">
                {searchInputs.map((value, index) => (
                  <input
                    className="textInput"
                    type="text"
                    value={value}
                    key={index}
                    onChange={(event) => {
                      const next = [...searchInputs];
                      next[index] = event.target.value;
                      setSearchInputs(next);
                    }}
                    onKeyDown={(event) => onEnter(event, findByCombo)}
                  />
                ))}
                <Button size="small" variant="contained" onClick={findByCombo}>
                  Find
                </Button>
              </div>
            </Grid>

            <Grid item xs={12} sm="auto">
              <button type="button" className="pure-material-button-contained">
                <span style={{ fontSize: "1.1rem" }}>{pair.length}</span>
              </button>
            </Grid>

            <Grid item container xs={12} spacing={1}>
              {pair.map((draw) => (
                <DrawCard
                  draw={draw}
                  highlights={searchNumbers}
                  resultField={resultField}
                  key={draw.term}
                />
              ))}
            </Grid>
          </Grid>
        </section>

      <Grid container justifyContent="center" spacing={2} className="combo-panel">
        <Grid
          item
          container
          xs={12}
          md={8}
          lg={7}
          spacing={1}
          direction="row"
          justifyContent="center"
        >
          {comboInputs.map((value, index) => (
            <Grid item xs={4} sm={2} key={index}>
              <input
                className="textInput nb"
                type="text"
                value={value}
                onChange={(event) => {
                  const next = [...comboInputs];
                  next[index] = event.target.value;
                  setComboInputs(next);
                }}
                onKeyDown={(event) => onEnter(event, findAllCombo)}
              />
            </Grid>
          ))}
          <Grid item xs={12} sm={2}>
            <Button variant="contained" onClick={findAllCombo} fullWidth>
              Check
            </Button>
          </Grid>
        </Grid>

        <Grid container item xs={12}>
          {checked.map((item, index) => (
            <Grid container item xs={12} spacing={1} key={`${item.comb.join("-")}-${index}`}>
              <Grid item xs={12} className="combo-match-head">
                {item.comb.map((number, numberIndex) => (
                  <span className="bongcloud" key={`${number}-${numberIndex}`}>
                    {number}
                  </span>
                ))}
              </Grid>
              {item.filtered.map((draw) => (
                <DrawCard
                  draw={draw}
                  highlights={item.comb}
                  resultField={resultField}
                  key={draw.term}
                />
              ))}
            </Grid>
          ))}
        </Grid>
      </Grid>
      </main>

      <style jsx>{`
        .combo-page {
          box-sizing: border-box;
          width: 100%;
          max-width: 100vw;
          min-height: 100vh;
          overflow-x: hidden;
          padding: 12px;
          background: #f8fafc;
        }
        .combo-topbar,
        .combo-panel {
          margin-bottom: 14px;
          border: 1px solid #e2e8f0;
          border-radius: 8px;
          background: #ffffff;
          padding: 12px;
        }
        .combo-input-row {
          display: flex;
          flex-wrap: wrap;
          align-items: center;
          gap: 8px;
        }
        :global(.combo-draw-card) {
          height: 100%;
          border: 1px solid #e2e8f0;
          border-radius: 8px;
          padding: 10px;
          background: #ffffff;
        }
        :global(.combo-draw-card h2) {
          margin: 0 0 8px;
          font-size: 16px;
          line-height: 1.4;
        }
        :global(.combo-balls),
        .combo-match-head {
          display: flex;
          flex-wrap: wrap;
          gap: 5px;
          align-items: center;
        }
        :global(.combo-page input.textInput) {
          box-sizing: border-box;
          width: 58px;
          height: 38px;
          border: 1px solid #cbd5e1;
          border-radius: 6px;
          padding: 4px 6px;
          font-size: 16px;
        }
        @media (max-width: 640px) {
          .combo-page {
            padding: 8px;
          }
          .combo-panel {
            padding: 10px;
          }
          :global(.combo-page input.textInput) {
            width: 52px;
          }
          :global(.combo-page .bongdate),
          :global(.combo-page .bongterm) {
            font-size: 14px;
          }
        }
      `}</style>
    </>
  );
}

export async function getComboServerSideProps(config, loadData) {
  const data = loadData
    ? await loadData()
    : await postJson(`${process.env.basepath}api/getrawlog`, config.message);

  return {
    props: {
      aData: {
        basepath: process.env.basepath,
        data,
      },
    },
  };
}
