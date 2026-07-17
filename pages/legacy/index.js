import Head from "next/head";
import Link from "next/link";
import dataLength from "../../json/dataLength.json";
import { PRIMARY_GAME_CONFIG } from "../../lib/primaryLotteryRoutes";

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
        <title>Legacy Backup</title>
      </Head>
      <main className="legacy-home">
        <header>
          <Link href="/">
            <a>← Home</a>
          </Link>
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
                  <a href={`/legacy/${game}/0-${Math.max(0, total - window)}-${total}`}>
                    Stats
                  </a>
                  <a href={`/legacy/${game}/combo`}>Combo</a>
                  <a href={`/legacy/${game}/frequency`}>Frequency</a>
                  <a href={`/legacy/${game}/kmean`}>Kmean</a>
                  {game !== "super" && (
                    <a href={`/legacy/${game}/filter`}>Filter</a>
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
            align-items: flex-start;
            gap: 16px;
            margin-bottom: 22px;
          }
          header > a,
          nav a {
            border-radius: 9px;
            padding: 10px 13px;
            background: #475569;
            color: white;
            font-weight: 850;
            text-decoration: none;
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
          header > a:hover {
            background: #334155;
          }
        `}</style>
      </main>
    </>
  );
}
