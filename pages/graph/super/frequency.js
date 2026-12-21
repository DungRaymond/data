import { TestFrequencyPage } from "../../../modules/TestFrequencyPage";
import { PrimaryDataError } from "../../../modules/PrimaryDataError";
import { getPrimaryServerSideProps } from "../../../lib/primaryLotteryRoutes";

export default function Page({ error, legacyPath, fallbackLabel, ...props }) {
  if (error) {
    return (
      <PrimaryDataError
        config={props.config}
        legacyPath={legacyPath}
        fallbackLabel={fallbackLabel}
      />
    );
  }

  return <TestFrequencyPage {...props} />;
}

export function getServerSideProps(context) {
  return getPrimaryServerSideProps("super", "frequency", context);
}
