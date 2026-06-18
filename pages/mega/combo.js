import {
  GameComboPage,
  getComboServerSideProps,
} from "../../modules/GameComboPage";

const config = {
  message: "mega",
  title: "Combo Mega",
  maxNumber: 45,
  comboCount: 6,
  defaultSum: 137,
};

export default function Page({ aData }) {
  return <GameComboPage aData={aData} config={config} />;
}

export async function getServerSideProps() {
  return getComboServerSideProps(config);
}
