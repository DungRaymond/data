import {
  getPairsServerSideProps,
  PairsStatsPage,
} from "../../../modules/PairsStatsPage";
import SuperLegacyPage, {
  getServerSideProps as getSuperLegacyProps,
} from "../../super/[pairs]";
import { primaryConfig } from "../../../lib/primaryLotteryRoutes";

export default function LegacyStatsPage({ aData, game }) {
  if (game === "super") return <SuperLegacyPage aData={aData} />;
  const config = primaryConfig(game, "stats", "/legacy");
  return <PairsStatsPage aData={aData} config={config} />;
}

export async function getServerSideProps(context) {
  const { game } = context.params;
  const config = primaryConfig(game, "stats", "/legacy");
  if (!config) return { notFound: true };

  if (game === "super") {
    const result = await getSuperLegacyProps(context);
    return { props: { ...result.props, game } };
  }

  const result = await getPairsServerSideProps(context.params, config);
  return { props: { ...result.props, game } };
}
