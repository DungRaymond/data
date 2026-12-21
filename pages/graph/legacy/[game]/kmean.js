import {
  GameKmeanPage,
  getKmeanServerSideProps,
} from "../../../../modules/GameKmeanPage";
import { readGameJson } from "../../../../lib/localJsonApi";

const LEGACY_CONFIG = {
  lotto: {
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
  },
  mega: {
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
  },
  power: {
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
  },
  super: {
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
  },
};

export default function LegacyKmeanPage(props) {
  return <GameKmeanPage {...props} />;
}

export async function getServerSideProps({ params }) {
  const legacyConfig = LEGACY_CONFIG[params.game];
  const config = legacyConfig && { ...legacyConfig, homePath: "/graph/legacy" };
  if (!config) return { notFound: true };

  const result = await getKmeanServerSideProps(config, () => ({
    fullsum: readGameJson("getfullsumlist", config.message),
    fullsumavg: readGameJson("getavgsum", config.message),
    onlysum: readGameJson("getonlysum", config.message),
  }));
  return { props: { ...result.props, config } };
}
