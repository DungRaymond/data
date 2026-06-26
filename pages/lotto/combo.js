import {
  GameComboPage,
  getComboServerSideProps,
} from "../../modules/GameComboPage";

const config = {
  message: "lotto",
  title: "Lotto combo",
  maxNumber: 35,
  comboCount: 5,
  defaultSum: 85.5,
  frequencyPath: "/lotto/frequency",
};

export default function Page({ aData }) {
  return <GameComboPage aData={aData} config={config} />;
}

export async function getServerSideProps() {
  return getComboServerSideProps(config);
}
