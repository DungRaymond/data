import {
  GameKmeanPage,
  getKmeanServerSideProps,
} from "../../modules/GameKmeanPage";

const config = {
  message: "power",
  title: "Power kmean",
  heading: "Power Sum Analysis",
  threshold: 168,
  defaultWindow: 260,
  avgWindow: 200,
  gaussianWindow: 420,
  gaussianMin: 52,
  gaussianMax: 288,
  gaussianChart: "default",
};

export default function Page(props) {
  return <GameKmeanPage {...props} config={config} />;
}

export async function getServerSideProps() {
  return getKmeanServerSideProps(config);
}
