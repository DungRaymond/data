import {
  getPairsServerSideProps,
  PairsStatsPage,
} from "../../../modules/PairsStatsPage";
import { readGameJson } from "../../../lib/localJsonApi";

const config = {
  route: "mega",
  routePrefix: "/graph",
  homePath: "/graph",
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
};

export function Page({ aData }) {
  return <PairsStatsPage aData={aData} config={config} />;
}

export async function getServerSideProps({ params }) {
  return getPairsServerSideProps(params, config, () => ({
    statData: readGameJson("getcountlog", config.message),
    resultData: readGameJson("getrawlog", config.message),
    modeData: readGameJson("getduo", config.message),
  }));
}

export default Page;
