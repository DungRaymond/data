import Head from "next/head";
import { useMemo, useState } from "react";
import { TestToolHeader } from "./TestToolHeader";
import styles from "../styles/TestTools.module.css";

const pad = (value) => String(value).padStart(2, "0");

const nearestSum = (sums, target) => {
  if (!sums.length) return undefined;
  return sums.reduce(
    (best, sum) => (Math.abs(sum - target) < Math.abs(best - target) ? sum : best),
    sums[0],
  );
};

function analyzeSets(sets) {
  const counts = new Map();
  sets.forEach((numbers) => {
    numbers.forEach((value) => {
      const number = Number(value);
      if (Number.isFinite(number)) counts.set(number, (counts.get(number) || 0) + 1);
    });
  });

  const rows = [...counts.entries()]
    .map(([number, count]) => ({ number, count }))
    .sort((a, b) => b.count - a.count || a.number - b.number);
  const repeated = rows.filter((item) => item.count > 1);

  return {
    rows,
    repeated,
    maxCount: rows[0]?.count || 0,
    duplicateRate: rows.length ? Math.round((repeated.length / rows.length) * 1000) / 10 : 0,
  };
}

export function TestFrequencyPage({ sumBreakdown, config }) {
  const availableSums = useMemo(
    () => Object.keys(sumBreakdown).map(Number).filter(Number.isFinite).sort((a, b) => a - b),
    [sumBreakdown],
  );
  const defaultSum = nearestSum(availableSums, Number(config.defaultSum)) ?? 0;
  const [activeSum, setActiveSum] = useState(defaultSum);
  const [draftSum, setDraftSum] = useState(availableSums.length ? String(defaultSum) : "");
  const [mode, setMode] = useState("repeated");
  const [visibleSets, setVisibleSets] = useState(48);
  const [notice, setNotice] = useState("");

  const sets = sumBreakdown[String(activeSum)] || [];
  const analysis = useMemo(() => analyzeSets(sets), [sets]);
  const rows = mode === "repeated" ? analysis.repeated : analysis.rows;
  const activeIndex = availableSums.indexOf(activeSum);
  const nearbySums = availableSums.slice(
    Math.max(0, activeIndex - 4),
    Math.min(availableSums.length, activeIndex + 5),
  );
  const peakSum = useMemo(
    () =>
      availableSums.reduce(
        (best, sum) =>
          (sumBreakdown[String(sum)]?.length || 0) > (sumBreakdown[String(best)]?.length || 0)
            ? sum
            : best,
        availableSums[0],
      ),
    [availableSums, sumBreakdown],
  );

  const selectSum = (sum, message = "") => {
    setActiveSum(sum);
    setDraftSum(String(sum));
    setVisibleSets(48);
    setNotice(message);
  };

  const applyDraft = () => {
    const trimmed = String(draftSum).trim();
    const requested = Number(trimmed);
    if (!trimmed || !Number.isFinite(requested)) {
      setNotice("Hãy nhập một tổng hợp lệ.");
      return;
    }
    if (!availableSums.length) {
      setNotice("Chưa có dữ liệu tổng để phân tích.");
      return;
    }
    const selected = nearestSum(availableSums, requested);
    selectSum(
      selected,
      selected === requested ? "" : `Không có tổng ${requested}; đang hiển thị tổng gần nhất là ${selected}.`,
    );
  };

  return (
    <>
      <Head>
        <title>{config.title}</title>
      </Head>
      <main className={styles.page}>
        <TestToolHeader
          active="frequency"
          config={config}
          totalLabel={
            availableSums.length
              ? `${availableSums.length} mức tổng · ${availableSums[0]}–${availableSums.at(-1)}`
              : "Chưa có dữ liệu tổng"
          }
        />

        <section className={styles.panel}>
          <div className={styles.panelHeading}>
            <div>
              <p className={styles.kicker}>Chọn tổng</p>
              <h2>Phân tích tần suất theo tổng</h2>
            </div>
            <span className={styles.sumBadge} data-testid="active-sum">{activeSum}</span>
          </div>
          <div className={styles.sumControls}>
            <button
              aria-label="Tổng trước"
              className={styles.squareButton}
              disabled={activeIndex <= 0}
              onClick={() => selectSum(availableSums[activeIndex - 1])}
              type="button"
            >
              ←
            </button>
            <input
              aria-label="Tổng cần phân tích"
              data-testid="sum-input"
              min={availableSums[0]}
              max={availableSums.at(-1)}
              onChange={(event) => setDraftSum(event.target.value)}
              onKeyDown={(event) => event.key === "Enter" && applyDraft()}
              type="number"
              value={draftSum}
            />
            <button className={styles.primaryButton} onClick={applyDraft} type="button">
              Xem tổng
            </button>
            <button
              aria-label="Tổng sau"
              className={styles.squareButton}
              disabled={activeIndex >= availableSums.length - 1}
              onClick={() => selectSum(availableSums[activeIndex + 1])}
              type="button"
            >
              →
            </button>
            <button
              className={styles.ghostButton}
              disabled={!availableSums.length}
              onClick={() => selectSum(peakSum)}
              type="button"
            >
              Tổng phổ biến nhất: {peakSum ?? "—"}
            </button>
          </div>
          <input
            aria-label="Dải tổng"
            className={styles.sumRange}
            disabled={!availableSums.length}
            max={Math.max(0, availableSums.length - 1)}
            min="0"
            onChange={(event) => selectSum(availableSums[Number(event.target.value)])}
            type="range"
            value={Math.max(0, activeIndex)}
          />
          <div className={styles.nearbySums} aria-label="Các tổng lân cận">
            {nearbySums.map((sum) => (
              <button
                className={sum === activeSum ? styles.nearbyActive : undefined}
                key={sum}
                onClick={() => selectSum(sum)}
                type="button"
              >
                <strong>{sum}</strong>
                <span>{sumBreakdown[String(sum)]?.length || 0} bộ</span>
              </button>
            ))}
          </div>
          {notice && <p className={styles.notice}>{notice}</p>}
        </section>

        <section className={styles.metricGrid} aria-label="Tổng quan">
          <article className={styles.metricCard}>
            <span>Số bộ</span>
            <strong>{sets.length}</strong>
          </article>
          <article className={styles.metricCard}>
            <span>Số khác nhau</span>
            <strong>{analysis.rows.length}</strong>
          </article>
          <article className={styles.metricCard}>
            <span>Số lặp lại</span>
            <strong>{analysis.repeated.length}</strong>
          </article>
          <article className={styles.metricCard}>
            <span>Tỷ lệ lặp</span>
            <strong>{analysis.duplicateRate}%</strong>
          </article>
        </section>

        <div className={styles.frequencyWorkspace}>
          <section className={styles.panel}>
            <div className={styles.panelHeading}>
              <div>
                <p className={styles.kicker}>Tần suất số</p>
                <h2>Xuất hiện trong các bộ tổng {activeSum}</h2>
              </div>
              <div className={styles.segmented}>
                <button
                  className={mode === "repeated" ? styles.segmentActive : undefined}
                  onClick={() => setMode("repeated")}
                  type="button"
                >
                  Số lặp
                </button>
                <button
                  className={mode === "all" ? styles.segmentActive : undefined}
                  onClick={() => setMode("all")}
                  type="button"
                >
                  Tất cả
                </button>
              </div>
            </div>
            <div className={styles.frequencyList} data-testid="frequency-list">
              {!rows.length && <p className={styles.empty}>Không có số phù hợp.</p>}
              {rows.map((item) => {
                const ratio = sets.length ? (item.count / sets.length) * 100 : 0;
                const width = analysis.maxCount ? (item.count / analysis.maxCount) * 100 : 0;
                return (
                  <div className={styles.frequencyRow} key={item.number}>
                    <span className={styles.frequencyNumber}>{pad(item.number)}</span>
                    <span className={styles.progress}>
                      <span style={{ width: `${width}%` }} />
                    </span>
                    <strong>{item.count}</strong>
                    <small>{Math.round(ratio)}%</small>
                  </div>
                );
              })}
            </div>
          </section>

          <section className={styles.panel}>
            <div className={styles.panelHeading}>
              <div>
                <p className={styles.kicker}>Các bộ đã có</p>
                <h2>{sets.length} bộ mang tổng {activeSum}</h2>
              </div>
            </div>
            <div className={styles.setList} data-testid="sum-sets">
              {sets.slice(0, visibleSets).map((numbers, index) => (
                <div className={styles.setRow} key={`${numbers.join("-")}-${index}`}>
                  <span>{index + 1}</span>
                  <div className={styles.ballRow}>
                    {numbers.map((number, numberIndex) => (
                      <span className={styles.ball} key={`${number}-${numberIndex}`}>
                        {pad(Number(number))}
                      </span>
                    ))}
                  </div>
                </div>
              ))}
            </div>
            {visibleSets < sets.length && (
              <button
                className={styles.moreButton}
                onClick={() => setVisibleSets((count) => count + 48)}
                type="button"
              >
                Xem thêm {Math.min(48, sets.length - visibleSets)} bộ
              </button>
            )}
          </section>
        </div>
      </main>
    </>
  );
}
