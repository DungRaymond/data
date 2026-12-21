import {
  getPairsServerSideProps,
  PairsStatsPage,
} from "../../../../modules/PairsStatsPage";
import SuperLegacyPage, {
  getServerSideProps as getSuperLegacyProps,
} from "../../super/[pairs]";
import { primaryConfig } from "../../../../lib/primaryLotteryRoutes";
import { readGameJson } from "../../../../lib/localJsonApi";

export default function LegacyStatsPage({ aData, game }) {
  if (game === "super") {
    return (
      <SuperLegacyPage
        aData={aData}
        routePrefix="/graph/legacy"
        homePath="/graph/legacy"
      />
    );
  }
  const config = primaryConfig(game, "stats", "/graph/legacy");
  return <PairsStatsPage aData={aData} config={config} />;
}

export async function getServerSideProps(context) {
  const { game } = context.params;
  const config = primaryConfig(game, "stats", "/graph/legacy");
  if (!config) return { notFound: true };

  if (game === "super") {
    const result = await getSuperLegacyProps(context);
    return { props: { ...result.props, game } };
  }

  const result = await getPairsServerSideProps(context.params, config, () => ({
    statData: readGameJson("getcountlog", config.message),
    resultData: readGameJson("getrawlog", config.message),
    modeData: readGameJson("getduo", config.message),
  }));
  return { props: { ...result.props, game } };
}
