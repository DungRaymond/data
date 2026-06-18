import {
  getPairsServerSideProps,
  PairsStatsPage,
} from "../../modules/PairsStatsPage";

const config = {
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
};

export function Page({ aData }) {
  return <PairsStatsPage aData={aData} config={config} />;
}

export async function getServerSideProps({ params }) {
  return getPairsServerSideProps(params, config);
}

export default Page;
