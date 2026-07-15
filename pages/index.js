import axios from "axios";
import Head from "next/head";

const groups = [
  {
    id: "mega",
    title: "Mega",
    links: [
      ["Stats", "megaParam"],
      ["Combo", "megaCombo"],
      ["Frequency", "megaFrequency"],
      ["Kmean", "megaKmeans"],
      ["Filter", "megaSCheck"],
      ["Line", "megaline"],
    ],
  },
  {
    id: "super",
    title: "Super",
    links: [
      ["Stats", "superParam"],
      ["Combo", "superCombo"],
      ["Frequency", "superFrequency"],
      ["Kmean", "superKmeans"],
      ["Line", "superLine"],
    ],
  },
  {
    id: "power",
    title: "Power",
    links: [
      ["Stats", "powerParam"],
      ["Combo", "powerCombo"],
      ["Frequency", "powerFrequency"],
      ["Kmean", "powerKmeans"],
      ["Filter", "powerSCheck"],
      ["Line", "powerline"],
    ],
  },
  {
    id: "lotto",
    title: "Lotto",
    links: [
      ["Stats", "lottoParam"],
      ["Combo", "lottoCombo"],
      ["Frequency", "lottoFrequency"],
      ["Kmean", "lottoKmeans"],
      ["Filter", "lottoSCheck"],
      ["Line", "lottoline"],
    ],
  },
];

export function HomePage({ gameName }) {
  return (
    <>
      <Head>
        <title>Lottery Tools</title>
      </Head>

      <main className="home-page">
        <header className="home-header">
          <h1>Lottery Tools</h1>
          <a className="test-route-button" href="/test">
            Supabase Test
          </a>
        </header>

        <section className="game-grid">
          {groups.map((group) => (
            <article className="game-card" id={group.id} key={group.id}>
              <h2>{group.title}</h2>
              <nav>
                {group.links.map(([label, key]) => (
                  <a href={gameName[key] || "#"} key={key}>
                    {label}
                  </a>
                ))}
              </nav>
            </article>
          ))}
        </section>
      </main>

      <style jsx>{`
        .home-page {
          box-sizing: border-box;
          min-height: 100vh;
          padding: clamp(14px, 4vw, 36px);
          background: #f8fafc;
          color: #0f172a;
          font-family: Arial, sans-serif;
        }
        .home-header {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 12px;
          max-width: 1180px;
          margin: 0 auto 18px;
        }
        h1 {
          margin: 0;
          font-size: clamp(28px, 7vw, 52px);
          line-height: 1;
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
          border-radius: 8px;
          background: #ffffff;
          padding: 16px;
          box-shadow: 0 1px 2px rgba(15, 23, 42, 0.06);
        }
        h2 {
          margin: 0 0 12px;
          font-size: 22px;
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
          border-radius: 6px;
          background: #183d3d;
          color: #ffffff;
          font-weight: 700;
          text-decoration: none;
        }
        a:hover {
          background: #255c5c;
        }
        .test-route-button {
          width: auto;
          min-width: 150px;
          padding: 0 16px;
        }
        @media (max-width: 560px) {
          .home-header {
            align-items: stretch;
            flex-direction: column;
          }
          .test-route-button {
            width: auto;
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

export async function getServerSideProps() {
  const gameName = {
    megaParam: "",
    powerParam: "",
    superParam: "",
    lottoParam: "",
    megaline: "/mega/linechart",
    powerline: "/power/linechart",
    superLine: "/super/linechart",
    lottoline: "/lotto/linechart",
    megaCombo: "/mega/combo",
    powerCombo: "/power/combo",
    superCombo: "/super/combo",
    lottoCombo: "/lotto/combo",
    megaFrequency: "/mega/frequency",
    powerFrequency: "/power/frequency",
    superFrequency: "/super/frequency",
    lottoFrequency: "/lotto/frequency",
    megaKmeans: "/mega/kmean",
    powerKmeans: "/power/kmean",
    superKmeans: "/super/kmean",
    lottoKmeans: "/lotto/kmean",
    powerSCheck: "/power/filter",
    megaSCheck: "/mega/filter",
    lottoSCheck: "/lotto/filter",
  };

  try {
    const res = await axios.get(`${process.env.basepath}/api/gameName`);
    gameName.megaParam = `/mega/0-${res.data.mega - 27}-${res.data.mega}`;
    gameName.powerParam = `/power/0-${res.data.power - 24}-${res.data.power}`;
    const superLength = res.data.super || res.data.power;
    gameName.superParam = `/super/0-${superLength - 36}-${superLength}`;
    gameName.lottoParam = `/lotto/0-${res.data.lotto - 12}-${res.data.lotto}`;
  } catch (error) {
    console.error(error);
  }

  return {
    props: { gameName },
  };
}

export default HomePage;
