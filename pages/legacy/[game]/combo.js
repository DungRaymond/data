import {
  GameComboPage,
  getComboServerSideProps,
} from "../../../modules/GameComboPage";
import { primaryConfig } from "../../../lib/primaryLotteryRoutes";

export default function LegacyComboPage({ aData, config }) {
  return <GameComboPage aData={aData} config={config} />;
}

export async function getServerSideProps({ params }) {
  const config = primaryConfig(params.game, "combo", "/legacy");
  if (!config) return { notFound: true };
  const result = await getComboServerSideProps(config);
  return { props: { ...result.props, config } };
}
