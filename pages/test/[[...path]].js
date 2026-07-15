import { HomePage } from "../index";
import { GameComboPage, getComboServerSideProps } from "../../modules/GameComboPage";
import {
  GameFrequencyPage,
  getFrequencyServerSideProps,
} from "../../modules/GameFrequencyPage";
import { GameKmeanPage, getKmeanServerSideProps } from "../../modules/GameKmeanPage";
import {
  PairsStatsPage,
  getPairsServerSideProps,
} from "../../modules/PairsStatsPage";
import { TripletCheckerPage } from "../../modules/TripletCheckerPage";
import LottoLinePage from "../lotto/linechart";
import MegaLinePage from "../mega/linechart";
import PowerLinePage from "../power/linechart";
import SuperLinePage from "../super/linechart";
import { getProcessedLotteryData } from "../../lib/lotteryData";
import { fetchLotteryCount } from "../../lib/supabaseRest";

const ROUTE_PREFIX = "/test";

const GAME_CONFIG = {
  lotto: {
    code: "535",
    homeOffset: 12,
    stats: {
      route: "lotto",
      message: "lotto",
      title: "Lotto Statistics",
      maxNumber: 35,
      pickLimit: 10,
      firstOffset: 0,
      secondOffset: 0,
      lastWindow: 15,
      resultField: "ketqua",
      chartWidth: "2040px",
      chartHeight: "46vh",
      aspectRatio: 1,
      totalColor: "rgb(24, 61, 61, 0.8)",
      lastColor: "rgb(154, 59, 59, 0.9)",
      hideTotal: false,
    },
    combo: {
      message: "lotto",
      title: "Lotto combo",
      maxNumber: 35,
      comboCount: 5,
      defaultSum: 85.5,
    },
    frequency: {
      message: "lotto",
      title: "Lotto Frequency",
      defaultSum: 85.5,
    },
    kmean: {
      message: "lotto",
      title: "Lotto kmean",
      heading: "Lotto Sum Analysis",
      threshold: 91,
      defaultWindow: 240,
      avgWindow: 200,
      gaussianWindow: 420,
      gaussianMin: 47,
      gaussianMax: 234,
      gaussianChart: "default",
    },
    filterTitle: "Lotto Triplet Checker",
  },
  mega: {
    code: "645",
    homeOffset: 27,
    stats: {
      route: "mega",
      message: "mega",
      title: "Mega Statistics",
      maxNumber: 45,
      pickLimit: 15,
      firstOffset: 15,
      secondOffset: 23,
      lastWindow: 30,
      resultField: "jackpot",
      chartWidth: "1680px",
      chartHeight: "50vh",
      aspectRatio: 4,
      totalColor: "rgba(47, 94, 249, 0.9)",
      lastColor: "rgba(208, 9, 241, 1)",
      hideTotal: true,
    },
    combo: {
      message: "mega",
      title: "Combo Mega",
      maxNumber: 45,
      comboCount: 6,
      defaultSum: 137,
    },
    frequency: {
      message: "mega",
      title: "Mega Frequency",
      defaultSum: 137,
    },
    kmean: {
      message: "mega",
      title: "Mega kmean",
      heading: "Mega Sum Analysis",
      threshold: 138,
      defaultWindow: 260,
      avgWindow: 200,
      gaussianWindow: 420,
      gaussianMin: 47,
      gaussianMax: 234,
      gaussianChart: "mega",
    },
    filterTitle: "Mega Triplet Checker",
  },
  power: {
    code: "655",
    homeOffset: 24,
    stats: {
      route: "power",
      message: "power",
      title: "Power Statistics",
      maxNumber: 55,
      pickLimit: 18,
      firstOffset: 21,
      secondOffset: 31,
      lastWindow: 18,
      resultField: "jackpot",
      chartWidth: "2040px",
      chartHeight: "46vh",
      aspectRatio: 1,
      totalColor: "rgb(24, 61, 61, 0.8)",
      lastColor: "rgb(154, 59, 59, 0.9)",
      hideTotal: false,
    },
    combo: {
      message: "power",
      title: "Combo Power",
      maxNumber: 55,
      comboCount: 6,
      defaultSum: 175,
    },
    frequency: {
      message: "power",
      title: "Power Frequency",
      defaultSum: 175,
    },
    kmean: {
      message: "power",
      title: "Power kmean",
      heading: "Power Sum Analysis",
      threshold: 168,
      defaultWindow: 260,
      avgWindow: 200,
      gaussianWindow: 420,
      gaussianMin: 52,
      gaussianMax: 288,
      gaussianChart: "default",
    },
    filterTitle: "Power Triplet Checker",
  },
  super: {
    code: "655",
    homeOffset: 36,
    stats: {
      route: "super",
      message: "super",
      title: "Super Statistics",
      maxNumber: 55,
      pickLimit: 18,
      firstOffset: 21,
      secondOffset: 31,
      lastWindow: 39,
      resultField: "ketqua",
      chartWidth: "2040px",
      chartHeight: "46vh",
      aspectRatio: 1,
      totalColor: "rgb(24, 61, 61, 0.8)",
      lastColor: "rgb(154, 59, 59, 0.9)",
      hideTotal: false,
    },
    combo: {
      message: "super",
      title: "Combo Super",
      maxNumber: 55,
      comboCount: 7,
      searchCount: 7,
      defaultSum: 175,
      resultField: "ketqua",
    },
    frequency: {
      message: "super",
      title: "Super Frequency",
      defaultSum: 175,
    },
    kmean: {
      message: "super",
      title: "Super kmean",
      heading: "Super Sum Analysis",
      threshold: 196,
      defaultWindow: 260,
      avgWindow: 200,
      gaussianWindow: 420,
      gaussianMin: 28,
      gaussianMax: 385,
      gaussianChart: "default",
    },
  },
};

const LINE_PAGES = {
  lotto: LottoLinePage,
  mega: MegaLinePage,
  power: PowerLinePage,
  super: SuperLinePage,
};

const withTestRoute = (config) => ({
  ...config,
  routePrefix: ROUTE_PREFIX,
  homePath: ROUTE_PREFIX,
});

const homeLinks = (counts) => ({
  megaParam: `${ROUTE_PREFIX}/mega/0-${Math.max(0, counts.mega - GAME_CONFIG.mega.homeOffset)}-${counts.mega}`,
  powerParam: `${ROUTE_PREFIX}/power/0-${Math.max(0, counts.power - GAME_CONFIG.power.homeOffset)}-${counts.power}`,
  superParam: `${ROUTE_PREFIX}/super/0-${Math.max(0, counts.super - GAME_CONFIG.super.homeOffset)}-${counts.super}`,
  lottoParam: `${ROUTE_PREFIX}/lotto/0-${Math.max(0, counts.lotto - GAME_CONFIG.lotto.homeOffset)}-${counts.lotto}`,
  megaline: `${ROUTE_PREFIX}/mega/linechart`,
  powerline: `${ROUTE_PREFIX}/power/linechart`,
  superLine: `${ROUTE_PREFIX}/super/linechart`,
  lottoline: `${ROUTE_PREFIX}/lotto/linechart`,
  megaCombo: `${ROUTE_PREFIX}/mega/combo`,
  powerCombo: `${ROUTE_PREFIX}/power/combo`,
  superCombo: `${ROUTE_PREFIX}/super/combo`,
  lottoCombo: `${ROUTE_PREFIX}/lotto/combo`,
  megaFrequency: `${ROUTE_PREFIX}/mega/frequency`,
  powerFrequency: `${ROUTE_PREFIX}/power/frequency`,
  superFrequency: `${ROUTE_PREFIX}/super/frequency`,
  lottoFrequency: `${ROUTE_PREFIX}/lotto/frequency`,
  megaKmeans: `${ROUTE_PREFIX}/mega/kmean`,
  powerKmeans: `${ROUTE_PREFIX}/power/kmean`,
  superKmeans: `${ROUTE_PREFIX}/super/kmean`,
  lottoKmeans: `${ROUTE_PREFIX}/lotto/kmean`,
  powerSCheck: `${ROUTE_PREFIX}/power/filter`,
  megaSCheck: `${ROUTE_PREFIX}/mega/filter`,
  lottoSCheck: `${ROUTE_PREFIX}/lotto/filter`,
});

export default function TestAppPage(props) {
  if (props.view === "error") {
    return (
      <main className="test-error">
        <h1>Không tải được dữ liệu Supabase</h1>
        <p>{props.error}</p>
        <a href={ROUTE_PREFIX}>Thử lại</a>
        <style jsx>{`
          .test-error {
            max-width: 720px;
            margin: 48px auto;
            padding: 24px;
            font-family: Arial, sans-serif;
          }
          a {
            display: inline-flex;
            margin-top: 12px;
            border-radius: 6px;
            padding: 12px 18px;
            background: #183d3d;
            color: white;
            text-decoration: none;
          }
        `}</style>
      </main>
    );
  }

  if (props.view === "home") {
    return <HomePage gameName={props.gameName} />;
  }

  if (props.view === "stats") {
    return (
      <PairsStatsPage
        aData={props.aData}
        config={props.config}
        pairs={props.pairs}
      />
    );
  }

  if (props.view === "combo") {
    return <GameComboPage aData={props.aData} config={props.config} />;
  }

  if (props.view === "frequency") {
    return <GameFrequencyPage aData={props.aData} config={props.config} />;
  }

  if (props.view === "kmean") {
    return <GameKmeanPage {...props.pageProps} config={props.config} />;
  }

  if (props.view === "linechart") {
    const LinePage = LINE_PAGES[props.game];
    return <LinePage parsedData={props.parsedData} />;
  }

  if (props.view === "filter") {
    return <TripletCheckerPage config={props.config} />;
  }

  return null;
}

async function buildServerSideProps({ params }) {
  const path = params?.path || [];

  if (!path.length) {
    const [lotto, mega, power] = await Promise.all([
      fetchLotteryCount("535"),
      fetchLotteryCount("645"),
      fetchLotteryCount("655"),
    ]);
    const counts = {
      lotto,
      mega,
      power,
      super: power,
    };

    return {
      props: {
        view: "home",
        gameName: homeLinks(counts),
      },
    };
  }

  const [game, route, ...rest] = path;
  const gameConfig = GAME_CONFIG[game];
  if (!gameConfig || rest.length) return { notFound: true };

  if (!route) {
    const end = await fetchLotteryCount(gameConfig.code);
    return {
      redirect: {
        destination: `${ROUTE_PREFIX}/${game}/0-${Math.max(0, end - gameConfig.stats.lastWindow)}-${end}`,
        permanent: false,
      },
    };
  }

  const processed = await getProcessedLotteryData(gameConfig.stats.message);
  const payload = (operation) => processed[operation];

  if (/^\d+-\d+-\d+$/.test(route)) {
    const config = withTestRoute(gameConfig.stats);
    const result = await getPairsServerSideProps(
      { pairs: route },
      config,
      async () => ({
        statData: payload("getcountlog"),
        resultData: payload("getrawlog"),
        modeData: payload("getduo"),
      }),
    );

    return {
      props: {
        view: "stats",
        pairs: route,
        config,
        ...result.props,
      },
    };
  }

  if (route === "combo") {
    const config = withTestRoute(gameConfig.combo);
    const result = await getComboServerSideProps(
      config,
      async () => payload("getrawlog"),
    );
    return { props: { view: "combo", config, ...result.props } };
  }

  if (route === "frequency") {
    const config = withTestRoute(gameConfig.frequency);
    const result = await getFrequencyServerSideProps(
      config,
      async () => payload("getsumbreakdown"),
    );
    return { props: { view: "frequency", config, ...result.props } };
  }

  if (route === "kmean") {
    const config = withTestRoute(gameConfig.kmean);
    const result = await getKmeanServerSideProps(config, async () => ({
      fullsum: payload("getfullsumlist"),
      fullsumavg: payload("getavgsum"),
      onlysum: payload("getonlysum"),
    }));
    return {
      props: {
        view: "kmean",
        config,
        pageProps: result.props,
      },
    };
  }

  if (route === "linechart") {
    const ratios = payload("getratio");
    return {
      props: {
        view: "linechart",
        game,
        parsedData: {
          unparsed: ratios,
          parsed: ratios.map((item) =>
            item.ratios.map((ratio) => ({ x: ratio.term, y: ratio.ratio })),
          ),
        },
      },
    };
  }

  if (route === "filter" && gameConfig.filterTitle) {
    return {
      props: {
        view: "filter",
        config: {
          title: gameConfig.filterTitle,
          sampleData: payload("getrawlog"),
        },
      },
    };
  }

  return { notFound: true };
}

export async function getServerSideProps(context) {
  try {
    return await buildServerSideProps(context);
  } catch (error) {
    console.error("Supabase test route error:", error);
    return {
      props: {
        view: "error",
        error: error.message || "Unknown error",
      },
    };
  }
}
