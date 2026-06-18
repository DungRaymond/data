import { Button, Grid } from "@mui/material";
import Head from "next/head";
import { useMemo, useState } from "react";
import { useRouter } from "next/router";
import DuplicateNumberAnalyzer from "./SBD_component";
import isInclude from "./combination";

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

const includesEvery = (draw, numbers) =>
  numbers.every((number) => draw.jackpot?.includes(number));

function DrawCard({ draw, highlights }) {
  const highlightSet = useMemo(() => new Set(highlights), [highlights]);

  return (
    <Grid item lg={4} xs={6} sm={6}>
      <h2>
        <span className="bongterm">{draw.term}</span>
        <span className="bongdate">{draw.date}</span>
      </h2>
      <h2>
        {draw.jackpot?.map((bong, index) => (
          <span
            className={highlightSet.has(bong) ? "bongcloud-white" : "bongcloud"}
            key={`${draw.term}-${bong}-${index}`}
          >
            {bong}
          </span>
        ))}
      </h2>
    </Grid>
  );
}

export function GameComboPage({ aData, config }) {
  const router = useRouter();
  const [searchInputs, setSearchInputs] = useState(emptyInputs(5));
  const [comboInputs, setComboInputs] = useState(emptyInputs(config.comboCount));
  const [pair, setPair] = useState([]);
  const [checked, setChecked] = useState([]);
  const [sumToBreak, setSumToBreak] = useState(String(config.defaultSum));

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
        ? aData.data.filter((draw) => includesEvery(draw, searchNumbers))
        : [],
    );
  };

  const findAllCombo = () => {
    const jackpot = comboInputs.map((value) =>
      normalizeNumber(value, config.maxNumber),
    );
    setChecked(isInclude(aData.data, jackpot));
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

      <Grid container spacing={1} justifyContent="space-between">
        <Grid item lg={1} sm={1}>
          <button
            type="button"
            className="pure-material-button-contained"
            onClick={() => router.push("/")}
          >
            /
          </button>
        </Grid>
      </Grid>

      <Grid container alignItems="center" justifyContent="flex-start">
        <Grid item xs={8} sm={5} lg={4}>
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
        </Grid>

        <Grid item sm={2} lg={1}>
          <button type="button" className="pure-material-button-contained">
            <span style={{ fontSize: "1.1rem" }}>{pair.length}</span>
          </button>
        </Grid>

        <Grid item container sm={12} lg={11}>
          {pair.map((draw) => (
            <DrawCard draw={draw} highlights={searchNumbers} key={draw.term} />
          ))}
        </Grid>
      </Grid>

      <hr />
      <hr />

      <Grid container justifyContent="center">
        <Grid
          item
          container
          md={6}
          sm={12}
          spacing={1}
          direction="row"
          justifyContent="center"
        >
          {comboInputs.map((value, index) => (
            <Grid item md={2} sm={3} key={index}>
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
          <Grid item md={2} sm={3}>
            <Button variant="contained" onClick={findAllCombo}>
              Check
            </Button>
          </Grid>
        </Grid>

        <Grid container item xs={12}>
          {checked.map((item, index) => (
            <Grid container item xs={12} key={`${item.comb.join("-")}-${index}`}>
              <Grid item xs={12}>
                {item.comb.map((number, numberIndex) => (
                  <span className="bongcloud" key={`${number}-${numberIndex}`}>
                    {number}
                  </span>
                ))}
              </Grid>
              {item.filtered.map((draw) => (
                <DrawCard draw={draw} highlights={item.comb} key={draw.term} />
              ))}
              <Grid item xs={12}>
                <hr />
              </Grid>
            </Grid>
          ))}
        </Grid>

        <Grid container item xs={12} alignItems="center">
          <input
            className="textInput nb"
            type="text"
            value={sumToBreak}
            onChange={(event) => setSumToBreak(event.target.value)}
            onKeyDown={(event) => onEnter(event, () => setSumToBreak(event.currentTarget.value))}
          />
        </Grid>

        <Grid container item xs={12}>
          <DuplicateNumberAnalyzer sbd={aData.sumbreakdown[sumToBreak]} />
        </Grid>
      </Grid>
    </>
  );
}

export async function getComboServerSideProps(config) {
  const base = process.env.basepath;
  const [data, sumbreakdown] = await Promise.all([
    postJson(`${base}api/getrawlog`, config.message),
    postJson(`${base}api/getsumbreakdown`, config.message),
  ]);

  return {
    props: {
      aData: {
        basepath: process.env.basepath,
        data,
        sumbreakdown,
      },
    },
  };
}
