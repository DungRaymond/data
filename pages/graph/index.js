import Head from "next/head";
import Link from "next/link";

const groups = [
  {
    id: "mega",
    title: "Mega 6/45",
    links: [
      ["Stats", "/graph/mega/stats"],
      ["Combo", "/graph/mega/combo"],
      ["Frequency", "/graph/mega/frequency"],
      ["Kmean", "/graph/mega/kmean"],
      ["Filter", "/graph/mega/filter"],
    ],
  },
  {
    id: "super",
    title: "Super (Power + Magic)",
    links: [
      ["Stats", "/graph/super/stats"],
      ["Combo", "/graph/super/combo"],
      ["Frequency", "/graph/super/frequency"],
      ["Kmean", "/graph/super/kmean"],
    ],
  },
  {
    id: "power",
    title: "Power 6/55",
    links: [
      ["Stats", "/graph/power/stats"],
      ["Combo", "/graph/power/combo"],
      ["Frequency", "/graph/power/frequency"],
      ["Kmean", "/graph/power/kmean"],
      ["Filter", "/graph/power/filter"],
    ],
  },
  {
    id: "lotto",
    title: "Lotto 5/35",
    links: [
      ["Stats", "/graph/lotto/stats"],
      ["Combo", "/graph/lotto/combo"],
      ["Frequency", "/graph/lotto/frequency"],
      ["Kmean", "/graph/lotto/kmean"],
      ["Filter", "/graph/lotto/filter"],
    ],
  },
];

export function GraphHubPage() {
  return (
    <>
      <Head>
        <title>Biểu đồ &amp; Thống kê · Lottery Tools</title>
      </Head>

      <main className="graph-page">
        <header className="graph-header">
          <div>
            <p className="eyebrow">Supabase &amp; Analytics</p>
            <h1>Biểu đồ &amp; Thống kê</h1>
          </div>
          <div className="graph-actions">
            <Link href="/">
              <a className="primary-route-button">← Bộ số đề xuất</a>
            </Link>
            <Link href="/graph/legacy">
              <a className="legacy-route-button">Legacy Backup</a>
            </Link>
          </div>
        </header>

        <section className="game-grid">
          {groups.map((group) => (
            <article className="game-card" id={group.id} key={group.id}>
              <h2>{group.title}</h2>
              <nav>
                {group.links.map(([label, href]) => (
                  <a href={href} key={href}>
                    {label}
                  </a>
                ))}
              </nav>
            </article>
          ))}
        </section>
      </main>

      <style jsx>{`
        .graph-page {
          box-sizing: border-box;
          min-height: 100vh;
          padding: clamp(14px, 4vw, 36px);
          background: #f8fafc;
          color: #0f172a;
          font-family: Inter, system-ui, -apple-system, Arial, sans-serif;
        }
        .graph-header {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 12px;
          max-width: 1180px;
          margin: 0 auto 22px;
        }
        .eyebrow {
          margin: 0 0 4px;
          color: #64748b;
          font-size: 12px;
          font-weight: 800;
          letter-spacing: 0.08em;
          text-transform: uppercase;
        }
        h1 {
          margin: 0;
          font-size: clamp(26px, 5vw, 44px);
          line-height: 1.08;
        }
        .game-grid {
          display: grid;
          grid-template-columns: repeat(auto-fit, minmax(240px, 1fr));
          gap: 14px;
          max-width: 1180px;
          margin: 0 auto;
        }
        .game-card {
          border: 1px solid #e2e8f0;
          border-radius: 10px;
          background: #ffffff;
          padding: 18px;
          box-shadow: 0 1px 2px rgba(15, 23, 42, 0.06);
        }
        h2 {
          margin: 0 0 12px;
          font-size: 20px;
        }
        nav {
          display: grid;
          grid-template-columns: repeat(2, minmax(0, 1fr));
          gap: 10px;
        }
        a {
          display: flex;
          min-height: 42px;
          align-items: center;
          justify-content: center;
          border-radius: 7px;
          background: #183d3d;
          color: #ffffff;
          font-weight: 700;
          text-decoration: none;
        }
        a:hover {
          background: #255c5c;
        }
        .graph-actions {
          display: flex;
          flex-wrap: wrap;
          gap: 8px;
        }
        .primary-route-button {
          width: auto;
          padding: 0 16px;
          background: #0f766e;
        }
        .primary-route-button:hover {
          background: #115e59;
        }
        .legacy-route-button {
          width: auto;
          min-width: 130px;
          padding: 0 16px;
          background: #64748b;
        }
        .legacy-route-button:hover {
          background: #475569;
        }
        @media (max-width: 560px) {
          .graph-header {
            align-items: stretch;
            flex-direction: column;
          }
          .graph-actions {
            display: grid;
            grid-template-columns: 1fr;
          }
          .game-grid {
            grid-template-columns: 1fr;
          }
          nav {
            grid-template-columns: 1fr;
          }
        }
      `}</style>
    </>
  );
}

export default GraphHubPage;
