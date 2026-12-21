import { TestComboPage } from "../../../modules/TestComboPage";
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

  return <TestComboPage {...props} />;
}

export function getServerSideProps(context) {
  return getPrimaryServerSideProps("super", "combo", context);
}
