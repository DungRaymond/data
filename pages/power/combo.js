import {
  GameComboPage,
  getComboServerSideProps,
} from "../../modules/GameComboPage";

const config = {
  message: "power",
  title: "Combo Power",
  maxNumber: 55,
  comboCount: 6,
  defaultSum: 175,
  frequencyPath: "/power/frequency",
};

export default function Page({ aData }) {
  return <GameComboPage aData={aData} config={config} />;
}

export async function getServerSideProps() {
  return getComboServerSideProps(config);
}
