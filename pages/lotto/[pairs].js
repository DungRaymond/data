import {
  getPairsServerSideProps,
  PairsStatsPage,
} from "../../modules/PairsStatsPage";

const config = {
  route: "lotto",
  message: "lotto",
  title: "Lotto Statistics",
  maxNumber: 35,
  pickLimit: 10,
  firstOffset: 0,
  secondOffset: 0,
  lastWindow: 15,
  resultField: "jackpot",
  chartWidth: "2040px",
  chartHeight: "46vh",
  aspectRatio: 1,
  totalColor: "rgb(24, 61, 61, 0.8)",
  lastColor: "rgb(154, 59, 59, 0.9)",
  hideTotal: false,
};

export function Page({ aData }) {
  return <PairsStatsPage aData={aData} config={config} />;
}

export async function getServerSideProps({ params }) {
  return getPairsServerSideProps(params, config);
}

export default Page;
