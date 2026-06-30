import {
  GameKmeanPage,
  getKmeanServerSideProps,
} from "../../modules/GameKmeanPage";

const config = {
  message: "super",
  title: "Super kmean",
  heading: "Super Sum Analysis",
  threshold: 196,
  defaultWindow: 260,
  avgWindow: 200,
  gaussianWindow: 420,
  gaussianMin: 28,
  gaussianMax: 385,
  gaussianChart: "default",
};

export default function Page(props) {
  return <GameKmeanPage {...props} config={config} />;
}

export async function getServerSideProps() {
  return getKmeanServerSideProps(config);
}
