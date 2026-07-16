import styles from "../styles/TestTools.module.css";

export function TestToolHeader({ config, active, totalLabel }) {
  const basePath = `${config.routePrefix}/${config.message}`;

  return (
    <header className={styles.header}>
      <div className={styles.headerTop}>
        <a className={styles.backLink} href={config.homePath}>
          {config.homeLabel || "← Test"}
        </a>
        <nav className={styles.nav} aria-label="Công cụ phân tích">
          {[
            ["stats", "Stats"],
            ["combo", "Combo"],
            ["frequency", "Frequency"],
          ].map(([route, label]) => (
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
      <p className={styles.eyebrow}>Supabase · {config.code}</p>
      <h1 className={styles.title}>{config.title}</h1>
      <p className={styles.subline}>{totalLabel}</p>
    </header>
  );
}
