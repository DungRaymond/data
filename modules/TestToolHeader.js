import styles from "../styles/TestTools.module.css";

export function TestToolHeader({ config, active, totalLabel }) {
  const basePath = `${config.routePrefix}/${config.message}`;
  const routes = [
    ["stats", "Stats"],
    ["combo", "Combo"],
    ["frequency", "Frequency"],
    ["kmean", "Kmean"],
  ];

  if (config.hasFilter || config.inputCount) routes.push(["filter", "Filter"]);

  return (
    <header className={`${styles.header} toolHeader`}>
      <div className={`${styles.headerTop} toolHeaderTop`}>
        <a className={`${styles.backLink} toolBackLink`} href={config.homePath}>
          {config.homeLabel || "← Test"}
        </a>
        <nav className={`${styles.nav} toolNav`} aria-label="Công cụ phân tích">
          {routes.map(([route, label]) => (
            <a
              className={active === route ? styles.navActive : undefined}
              href={`${basePath}/${route}`}
              key={route}
            >
              {label}
            </a>
          ))}
        </nav>
      </div>
      <p className={`${styles.eyebrow} toolEyebrow`}>Supabase · {config.code}</p>
      <h1 className={`${styles.title} toolTitle`}>{config.title}</h1>
      <p className={`${styles.subline} toolSubline`}>{totalLabel}</p>
    </header>
  );
}
