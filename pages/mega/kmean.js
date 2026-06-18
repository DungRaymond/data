import {
  GameKmeanPage,
  getKmeanServerSideProps,
} from "../../modules/GameKmeanPage";

const config = {
  message: "mega",
  title: "Mega kmean",
  heading: "Mega Sum Analysis",
  threshold: 138,
  defaultWindow: 260,
  avgWindow: 200,
  gaussianWindow: 420,
  gaussianMin: 47,
  gaussianMax: 234,
  gaussianChart: "mega",
};

export default function Page(props) {
  return <GameKmeanPage {...props} config={config} />;
}

export async function getServerSideProps() {
  return getKmeanServerSideProps(config);
}
