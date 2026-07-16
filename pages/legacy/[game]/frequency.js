import {
  GameFrequencyPage,
  getFrequencyServerSideProps,
} from "../../../modules/GameFrequencyPage";
import { primaryConfig } from "../../../lib/primaryLotteryRoutes";

export default function LegacyFrequencyPage({ aData, config }) {
  return <GameFrequencyPage aData={aData} config={config} />;
}

export async function getServerSideProps({ params }) {
  const config = primaryConfig(params.game, "frequency", "/legacy");
  if (!config) return { notFound: true };
  const result = await getFrequencyServerSideProps(config);
  return { props: { ...result.props, config } };
}
