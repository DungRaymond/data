import {
  GameFrequencyPage,
  getFrequencyServerSideProps,
} from "../../modules/GameFrequencyPage";

const config = {
  message: "lotto",
  title: "Lotto Frequency",
  defaultSum: 85.5,
  comboPath: "/lotto/combo",
};

export default function Page({ aData }) {
  return <GameFrequencyPage aData={aData} config={config} />;
}

export async function getServerSideProps() {
  return getFrequencyServerSideProps(config);
}
