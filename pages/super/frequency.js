import {
  GameFrequencyPage,
  getFrequencyServerSideProps,
} from "../../modules/GameFrequencyPage";

const config = {
  message: "super",
  title: "Super Frequency",
  defaultSum: 175,
  comboPath: "/super/combo",
};

export default function Page({ aData }) {
  return <GameFrequencyPage aData={aData} config={config} />;
}

export async function getServerSideProps() {
  return getFrequencyServerSideProps(config);
}
