import {
  GameFrequencyPage,
  getFrequencyServerSideProps,
} from "../../modules/GameFrequencyPage";

const config = {
  message: "power",
  title: "Power Frequency",
  defaultSum: 175,
  comboPath: "/power/combo",
};

export default function Page({ aData }) {
  return <GameFrequencyPage aData={aData} config={config} />;
}

export async function getServerSideProps() {
  return getFrequencyServerSideProps(config);
}
