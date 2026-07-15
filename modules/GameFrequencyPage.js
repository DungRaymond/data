import { Button, Grid } from "@mui/material";
import Head from "next/head";
import { useState } from "react";
import { useRouter } from "next/router";
import DuplicateNumberAnalyzer from "./SBD_component";

const postJson = (url, message) =>
  fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ message }),
  }).then((res) => {
    if (!res.ok) throw new Error(`Request failed: ${url}`);
    return res.json();
  });

export function GameFrequencyPage({ aData, config }) {
  const router = useRouter();
  const [draftSum, setDraftSum] = useState(String(config.defaultSum));
  const [activeSum, setActiveSum] = useState(String(config.defaultSum));
  const routePrefix = config.routePrefix || "";
  const homePath = config.homePath || routePrefix || "/";
  const comboPath = config.comboPath || `${routePrefix}/${config.message}/combo`;

  const onEnter = (event) => {
    if (event.key !== "Enter") return;
    event.preventDefault();
    setActiveSum(event.currentTarget.value);
  };

  return (
    <>
      <Head>
        <title>{config.title}</title>
      </Head>

      <main className="frequency-page">
        <Grid
          container
          spacing={1}
          justifyContent="space-between"
          alignItems="center"
          className="frequency-topbar"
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
            <div className="frequency-controls">
              <input
                className="textInput"
                type="text"
                value={draftSum}
                onChange={(event) => setDraftSum(event.target.value)}
                onKeyDown={onEnter}
              />
              <Button variant="contained" onClick={() => setActiveSum(draftSum)}>
                View
              </Button>
              <Button variant="outlined" onClick={() => router.push(comboPath)}>
                Combo
              </Button>
            </div>
          </Grid>
        </Grid>

        <section className="frequency-panel">
          <DuplicateNumberAnalyzer sbd={aData.sumbreakdown[activeSum]} />
        </section>
      </main>

      <style jsx>{`
        .frequency-page {
          box-sizing: border-box;
          width: 100%;
          max-width: 100vw;
          min-height: 100vh;
          overflow-x: hidden;
          padding: 12px;
          background: #f8fafc;
        }
        .frequency-topbar,
        .frequency-panel {
          margin-bottom: 14px;
          border: 1px solid #e2e8f0;
          border-radius: 8px;
          background: #ffffff;
          padding: 12px;
        }
        .frequency-controls {
          display: flex;
          flex-wrap: wrap;
          gap: 8px;
          align-items: center;
        }
        :global(.frequency-page input.textInput) {
          box-sizing: border-box;
          width: 74px;
          height: 38px;
          border: 1px solid #cbd5e1;
          border-radius: 6px;
          padding: 4px 6px;
          font-size: 16px;
        }
        @media (max-width: 640px) {
          .frequency-page {
            padding: 8px;
          }
          .frequency-topbar,
          .frequency-panel {
            padding: 10px;
          }
        }
      `}</style>
    </>
  );
}

export async function getFrequencyServerSideProps(config, loadData) {
  const sumbreakdown = loadData
    ? await loadData()
    : await postJson(
        `${process.env.basepath}api/getsumbreakdown`,
        config.message,
      );

  return {
    props: {
      aData: {
        sumbreakdown,
      },
    },
  };
}
