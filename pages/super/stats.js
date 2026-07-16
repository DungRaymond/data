import { TestStatsPage } from "../../modules/TestStatsPage";
import { PrimaryDataError } from "../../modules/PrimaryDataError";
import { getPrimaryServerSideProps } from "../../lib/primaryLotteryRoutes";

export default function Page({ error, legacyPath, ...props }) {
  if (error) return <PrimaryDataError config={props.config} legacyPath={legacyPath} />;
  return <TestStatsPage {...props} />;
}

export function getServerSideProps(context) {
  return getPrimaryServerSideProps("super", "stats", context);
}
