import {
  GameFrequencyPage,
  getFrequencyServerSideProps,
} from "../../modules/GameFrequencyPage";

const config = {
  message: "mega",
  title: "Mega Frequency",
  defaultSum: 137,
  comboPath: "/mega/combo",
};

export default function Page({ aData }) {
  return <GameFrequencyPage aData={aData} config={config} />;
}

export async function getServerSideProps() {
  return getFrequencyServerSideProps(config);
}
