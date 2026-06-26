import {
  GameComboPage,
  getComboServerSideProps,
} from "../../modules/GameComboPage";

const config = {
  message: "super",
  title: "Combo Super",
  maxNumber: 55,
  comboCount: 7,
  searchCount: 7,
  defaultSum: 175,
  resultField: "ketqua",
  frequencyPath: "/super/frequency",
};

export default function Page({ aData }) {
  return <GameComboPage aData={aData} config={config} />;
}

export async function getServerSideProps() {
  return getComboServerSideProps(config);
}
