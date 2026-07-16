import { TestComboPage } from "../../modules/TestComboPage";
import { PrimaryDataError } from "../../modules/PrimaryDataError";
import { getPrimaryServerSideProps } from "../../lib/primaryLotteryRoutes";

export default function Page({ error, legacyPath, ...props }) {
  if (error) return <PrimaryDataError config={props.config} legacyPath={legacyPath} />;
  return <TestComboPage {...props} />;
}

export function getServerSideProps(context) {
  return getPrimaryServerSideProps("lotto", "combo", context);
}
