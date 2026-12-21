import Head from "next/head";
import Link from "next/link";
import dataLength from "../../../json/dataLength.json";
import { PRIMARY_GAME_CONFIG } from "../../../lib/primaryLotteryRoutes";

const GAMES = [
  ["mega", "Mega 6/45"],
  ["power", "Power 6/55"],
  ["super", "Power + Magic"],
  ["lotto", "Lotto 5/35"],
];

export default function LegacyHome() {
  return (
    <>
      <Head>
        <title>Legacy Backup · Graph</title>
      </Head>
      <main className="legacy-home">
        <header>
          <div className="legacy-nav">
            <Link href="/graph">
              <a>← Graph</a>
            </Link>
            <Link href="/">
              <a className="home-pill">Bộ số đề xuất</a>
            </Link>
          </div>
          <div>
            <p>JSON/API backup</p>
            <h1>Legacy Routes</h1>
          </div>
        </header>
        <section>
          {GAMES.map(([game, title]) => {
            const total = dataLength[game] || 0;
            const window = PRIMARY_GAME_CONFIG[game].stats.lastWindow;
            return (
              <article key={game}>
                <h2>{title}</h2>
                <nav>
                  <a
                    href={`/graph/legacy/${game}/0-${Math.max(0, total - window)}-${total}`}
                  >
                    Stats
                  </a>
                  <a href={`/graph/legacy/${game}/combo`}>Combo</a>
                  <a href={`/graph/legacy/${game}/frequency`}>Frequency</a>
                  <a href={`/graph/legacy/${game}/kmean`}>Kmean</a>
                  {game !== "super" && (
                    <a href={`/graph/legacy/${game}/filter`}>Filter</a>
                  )}
                </nav>
              </article>
            );
          })}
        </section>
        <style jsx>{`
          .legacy-home {
            box-sizing: border-box;
            min-height: 100vh;
            padding: clamp(16px, 4vw, 38px);
            background: #f1f5f9;
            color: #172033;
            font-family: Inter, system-ui, sans-serif;
          }
          header,
          section {
            width: min(1100px, 100%);
            margin-right: auto;
            margin-left: auto;
          }
          header {
            display: flex;
            flex-wrap: wrap;
            align-items: flex-start;
            gap: 16px;
            margin-bottom: 22px;
          }
          .legacy-nav {
            display: flex;
            gap: 8px;
          }
          .legacy-nav a,
          nav a {
            border-radius: 9px;
            padding: 10px 13px;
            background: #475569;
            color: white;
            font-weight: 850;
            text-decoration: none;
          }
          .legacy-nav a.home-pill {
            background: #0f766e;
          }
          .legacy-nav a.home-pill:hover {
            background: #115e59;
          }
          p,
          h1,
          h2 {
            margin: 0;
          }
          p {
            margin-bottom: 4px;
            color: #64748b;
            font-size: 12px;
            font-weight: 900;
            letter-spacing: 0.1em;
            text-transform: uppercase;
          }
          h1 {
            font-size: clamp(30px, 5vw, 48px);
            letter-spacing: -0.04em;
          }
          section {
            display: grid;
            grid-template-columns: repeat(auto-fit, minmax(230px, 1fr));
            gap: 12px;
          }
          article {
            border: 1px solid #dbe3ec;
            border-radius: 14px;
            padding: 17px;
            background: white;
          }
          h2 {
            margin-bottom: 14px;
            font-size: 20px;
          }
          nav {
            display: grid;
            gap: 7px;
          }
          nav a {
            background: #64748b;
            text-align: center;
          }
          nav a:hover,
          .legacy-nav a:hover {
            background: #334155;
          }
        `}</style>
      </main>
    </>
  );
}
