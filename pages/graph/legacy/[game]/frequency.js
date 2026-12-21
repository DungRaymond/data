import {
  GameFrequencyPage,
  getFrequencyServerSideProps,
} from "../../../../modules/GameFrequencyPage";
import { primaryConfig } from "../../../../lib/primaryLotteryRoutes";
import { readGameJson } from "../../../../lib/localJsonApi";

export default function LegacyFrequencyPage({ aData, config }) {
  return <GameFrequencyPage aData={aData} config={config} />;
}

export async function getServerSideProps({ params }) {
  const config = primaryConfig(params.game, "frequency", "/graph/legacy");
  if (!config) return { notFound: true };
  const result = await getFrequencyServerSideProps(config, () =>
    readGameJson("getsumbreakdown", config.message),
  );
  return { props: { ...result.props, config } };
}
