import {
  GameKmeanPage,
  getKmeanServerSideProps,
} from "../../modules/GameKmeanPage";

const config = {
  message: "lotto",
  title: "Lotto kmean",
  heading: "Lotto Sum Analysis",
  threshold: 91,
  defaultWindow: 240,
  avgWindow: 200,
  gaussianWindow: 420,
  gaussianMin: 47,
  gaussianMax: 234,
  gaussianChart: "default",
};

export default function Page(props) {
  return <GameKmeanPage {...props} config={config} />;
}

export async function getServerSideProps() {
  return getKmeanServerSideProps(config);
}
