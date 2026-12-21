import {
  GameComboPage,
  getComboServerSideProps,
} from "../../../../modules/GameComboPage";
import { primaryConfig } from "../../../../lib/primaryLotteryRoutes";
import { readGameJson } from "../../../../lib/localJsonApi";

export default function LegacyComboPage({ aData, config }) {
  return <GameComboPage aData={aData} config={config} />;
}

export async function getServerSideProps({ params }) {
  const config = primaryConfig(params.game, "combo", "/graph/legacy");
  if (!config) return { notFound: true };
  const result = await getComboServerSideProps(config, () =>
    readGameJson("getrawlog", config.message),
  );
  return { props: { ...result.props, config } };
}
