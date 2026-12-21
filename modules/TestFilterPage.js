import Head from "next/head";
import { useMemo, useState } from "react";
import { TestToolHeader } from "./TestToolHeader";
import styles from "../styles/TestTools.module.css";

const pad = (value) => String(value).padStart(2, "0");

function chooseTriples(numbers) {
  const triples = [];

  for (let first = 0; first < numbers.length - 2; first += 1) {
    for (let second = first + 1; second < numbers.length - 1; second += 1) {
      for (let third = second + 1; third < numbers.length; third += 1) {
        triples.push([numbers[first], numbers[second], numbers[third]]);
      }
    }
  }

  return triples;
}

function parseNumbers(values, maxNumber, maxCount) {
  const numbers = values
    .map((value) => String(value).trim())
    .filter(Boolean)
    .map(Number);

  if (numbers.length && numbers.length < 3) {
    return { error: "Nhập ít nhất 3 số nếu muốn kiểm tra bộ ba." };
  }

  if (numbers.length > maxCount) {
    return { error: `Chỉ nhận tối đa ${maxCount} số.` };
  }

  if (
    numbers.some(
      (number) =>
        !Number.isInteger(number) || number < 1 || number > maxNumber,
    )
  ) {
    return { error: `Mỗi số phải nằm trong khoảng 01–${pad(maxNumber)}.` };
  }

  if (new Set(numbers).size !== numbers.length) {
    return { error: "Không nhập số trùng nhau." };
  }

  return { numbers: [...numbers].sort((left, right) => left - right) };
}

function drawNumbers(draw, field) {
  return (draw?.[field] || draw?.jackpot || [])
    .map(Number)
    .filter(Number.isFinite);
}

const sumNumbers = (numbers) =>
  numbers.reduce((total, number) => total + number, 0);

export function TestFilterPage({ draws, config }) {
  const [inputs, setInputs] = useState(() => Array(config.inputCount).fill(""));
  const [sumInput, setSumInput] = useState("");
  const [activeNumbers, setActiveNumbers] = useState([]);
  const [activeSum, setActiveSum] = useState(null);
  const [activeTriplet, setActiveTriplet] = useState("");
  const [error, setError] = useState("");
  const [visible, setVisible] = useState(30);

  const normalizedDraws = useMemo(
    () =>
      draws.map((draw) => ({
        draw,
        numbers: drawNumbers(draw, config.numbersField),
        set: new Set(drawNumbers(draw, config.numbersField)),
      })),
    [config.numbersField, draws],
  );

  const sameSumDraws = useMemo(() => {
    if (activeSum === null) return [];
    return normalizedDraws.filter(({ numbers }) => sumNumbers(numbers) === activeSum);
  }, [activeSum, normalizedDraws]);

  const selectedTriplet = useMemo(
    () => (activeTriplet ? activeTriplet.split("-").map(Number) : []),
    [activeTriplet],
  );

  const triplets = useMemo(() => {
    if (activeNumbers.length < 3) return [];

    return chooseTriples(activeNumbers)
      .map((numbers) => {
        const count = sameSumDraws.filter(({ set }) =>
          numbers.every((number) => set.has(number)),
        ).length;
        return { numbers, key: numbers.join("-"), count };
      })
      .sort(
        (left, right) =>
          right.count - left.count || left.key.localeCompare(right.key),
      );
  }, [activeNumbers, sameSumDraws]);

  const matches = useMemo(() => {
    if (activeSum === null) return [];

    return sameSumDraws
      .map(({ draw, numbers, set }) => {
        const common = activeNumbers.filter((number) => set.has(number));
        const passes = !selectedTriplet.length
          || selectedTriplet.every((number) => set.has(number));
        return { draw, numbers, common, passes };
      })
      .filter(({ passes }) => passes)
      .sort((left, right) => Number(right.draw.term) - Number(left.draw.term));
  }, [activeNumbers, activeSum, sameSumDraws, selectedTriplet]);

  const runFilter = () => {
    const parsed = parseNumbers(inputs, config.maxNumber, config.inputCount);
    if (parsed.error) {
      setError(parsed.error);
      return;
    }

    const enteredSum = Number(sumInput);
    const hasEnteredSum = Number.isInteger(enteredSum) && enteredSum > 0;
    const calculatedSum = parsed.numbers.length === config.inputCount
      ? sumNumbers(parsed.numbers)
      : null;

    if (!hasEnteredSum && calculatedSum === null) {
      setError(`Nhập tổng, hoặc nhập đủ ${config.inputCount} số để tự tính tổng.`);
      return;
    }

    setError("");
    setActiveNumbers(parsed.numbers);
    setActiveSum(hasEnteredSum ? enteredSum : calculatedSum);
    setActiveTriplet("");
    setVisible(30);
  };

  const clearFilter = () => {
    setInputs(Array(config.inputCount).fill(""));
    setSumInput("");
    setActiveNumbers([]);
    setActiveSum(null);
    setActiveTriplet("");
    setError("");
    setVisible(30);
  };

  const selectTriplet = (key) => {
    setActiveTriplet((current) => (current === key ? "" : key));
    setVisible(30);
  };

  const appearedTripletCount = triplets.filter(({ count }) => count > 0).length;

  return (
    <>
      <Head>
        <title>{config.title}</title>
      </Head>

      <main className={`${styles.page} filterPage`}>
        <TestToolHeader
          active="filter"
          config={config}
          totalLabel={`${draws.length.toLocaleString("vi-VN")} kỳ quay · lọc trực tiếp từ Supabase`}
        />

        <section className={`${styles.panel} filterPanel`}>
          <div className={`${styles.panelHeading} filterHeading`}>
            <div>
              <p className={styles.kicker}>Bộ lọc lịch sử</p>
              <h2>Tìm các kỳ quay có cùng tổng</h2>
              <p className={styles.helper}>
                Nhập tổng để lấy tập hợp kỳ quay tương ứng. Bộ số là tùy chọn,
                dùng để kiểm tra các bộ ba trong tập hợp đó.
              </p>
            </div>
            <span className={`${styles.metricPill} filterPill`}>
              {activeSum !== null ? `${sameSumDraws.length} kỳ cùng tổng` : "Chưa lọc"}
            </span>
          </div>

          <div className={`${styles.controlRow} filterControls`}>
            <label className="filterSumInput">
              Tổng cần kiểm tra
              <input
                aria-label="Tổng cần kiểm tra"
                inputMode="numeric"
                min="1"
                onChange={(event) => setSumInput(event.target.value.replace(/\D/g, "").slice(0, 3))}
                onKeyDown={(event) => event.key === "Enter" && runFilter()}
                placeholder="Ví dụ: 137"
                type="text"
                value={sumInput}
              />
            </label>
            <div className={`${styles.numberInputs} filterInputs`} aria-label="Các số cần lọc">
              {inputs.map((value, index) => (
                <input
                  aria-label={`Số lọc ${index + 1}`}
                  inputMode="numeric"
                  key={index}
                  max={config.maxNumber}
                  min="1"
                  onChange={(event) => {
                    const next = [...inputs];
                    next[index] = event.target.value.replace(/\D/g, "").slice(0, 2);
                    setInputs(next);
                  }}
                  onKeyDown={(event) => event.key === "Enter" && runFilter()}
                  placeholder={pad(index + 1)}
                  type="text"
                  value={value}
                />
              ))}
            </div>
            <button className={`${styles.primaryButton} filterPrimary`} onClick={runFilter} type="button">
              Lọc theo tổng
            </button>
            <button className={`${styles.ghostButton} filterGhost`} onClick={clearFilter} type="button">
              Xóa
            </button>
          </div>
          {error && <p className={styles.error}>{error}</p>}

          {activeSum !== null && (
            <div className={`${styles.filterSummary} filterSummary`}>
              <div className={`${styles.filterBalls} filterBalls`} aria-label="Các số đang lọc">
                {activeNumbers.map((number) => (
                  <span className={styles.ballActive} key={number}>
                    {pad(number)}
                  </span>
                ))}
              </div>
              <div className={`${styles.thresholdControls} filterThresholds`} aria-label="Tổng đang kiểm tra">
                <span>Tổng đang kiểm tra</span>
                <strong>{activeSum}</strong>
              </div>
            </div>
          )}
        </section>

        {activeSum !== null && (
          <>
            <section className={`${styles.metricGrid} filterMetrics`} aria-label="Tổng quan lọc">
              <article className={`${styles.metricCard} filterMetric`}>
                <span>Kỳ cùng tổng</span>
                <strong>{sameSumDraws.length}</strong>
              </article>
              <article className={`${styles.metricCard} filterMetric`}>
                <span>Tổng bộ đã chọn</span>
                <strong>{activeSum}</strong>
              </article>
              <article className={`${styles.metricCard} filterMetric`}>
                <span>Bộ ba đã xuất hiện</span>
                <strong>{appearedTripletCount}</strong>
              </article>
              <article className={`${styles.metricCard} filterMetric`}>
                <span>Bộ ba chưa xuất hiện</span>
                <strong>{triplets.length - appearedTripletCount}</strong>
              </article>
            </section>

            <div className={`${styles.filterWorkspace} filterWorkspace`}>
              <section className={`${styles.panel} filterPanel`}>
                <div className={`${styles.panelHeading} filterHeading`}>
                  <div>
                    <p className={styles.kicker}>Bộ ba trong cùng tổng</p>
                    <h2>{triplets.length} bộ ba đã kiểm tra</h2>
                  </div>
                  {selectedTriplet.length > 0 && (
                    <button
                      className={`${styles.ghostButton} filterGhost`}
                      onClick={() => selectTriplet(activeTriplet)}
                      type="button"
                    >
                      Bỏ lọc bộ ba
                    </button>
                  )}
                </div>
                <div className={`${styles.tripletFilterList} filterTripletList`}>
                  {!triplets.length && (
                    <p className={styles.empty}>
                      Nhập từ 3 đến {config.inputCount} số ở trên để kiểm tra các bộ ba trong cùng tổng.
                    </p>
                  )}
                  {triplets.map((triplet, index) => (
                    <button
                      aria-pressed={activeTriplet === triplet.key}
                      className={
                        activeTriplet === triplet.key
                          ? `${styles.tripletFilterActive} filterTripletActive`
                          : `${styles.tripletFilter} filterTriplet`
                      }
                      key={triplet.key}
                      onClick={() => selectTriplet(triplet.key)}
                      type="button"
                    >
                      <span>{index + 1}</span>
                      <div className={styles.ballRow}>
                        {triplet.numbers.map((number) => (
                          <i className={styles.ball} key={number}>
                            {pad(number)}
                          </i>
                        ))}
                      </div>
                      <strong>{triplet.count}</strong>
                      <small>{triplet.count ? "đã có" : "chưa có"}</small>
                    </button>
                  ))}
                </div>
              </section>

              <section className={`${styles.panel} filterPanel`}>
                <div className={`${styles.panelHeading} filterHeading`}>
                  <div>
                    <p className={styles.kicker}>
                      {selectedTriplet.length ? "Kỳ cùng tổng chứa bộ ba đã chọn" : "Tất cả kỳ có cùng tổng"}
                    </p>
                    <h2>{matches.length} kỳ phù hợp</h2>
                  </div>
                </div>
                <div className={`${styles.filterResultList} filterResultList`}>
                  {!matches.length && (
                    <p className={styles.empty}>Chưa có kỳ quay nào khớp điều kiện này.</p>
                  )}
                  {matches.slice(0, visible).map(({ draw, numbers, common }) => (
                    <article className={`${styles.filterMatch} filterMatch`} key={`${draw.term}-${draw.date}`}>
                      <div className={`${styles.filterMatchMeta} filterMatchMeta`}>
                        <strong>#{draw.term}</strong>
                        <span>{draw.date}</span>
                        <b>{common.length} số trùng</b>
                      </div>
                      <div className={styles.ballRow}>
                        {numbers.map((number) => (
                          <i
                            className={
                              common.includes(number) ? styles.ballActive : styles.ball
                            }
                            key={number}
                          >
                            {pad(number)}
                          </i>
                        ))}
                      </div>
                    </article>
                  ))}
                </div>
                {visible < matches.length && (
                  <button
                    className={`${styles.moreButton} filterMore`}
                    onClick={() => setVisible((count) => count + 30)}
                    type="button"
                  >
                    Xem thêm {Math.min(30, matches.length - visible)} kỳ
                  </button>
                )}
              </section>
            </div>
          </>
        )}
        <style jsx>{`
          .filterPage {
            --ink: #102a2a;
            --muted: #607272;
            --line: #dce7e5;
            --soft: #f2f7f6;
            --brand: #155e5b;
            --brand-dark: #0d4644;
            box-sizing: border-box;
            min-height: 100vh;
            padding: clamp(16px, 3vw, 36px);
            background: #eef4f3;
            color: var(--ink);
            font-family: Inter, ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
          }
          .filterPage :global(.toolHeader),
          .filterPage .filterPanel,
          .filterPage .filterMetrics,
          .filterPage .filterWorkspace { width: min(1440px, 100%); margin-right: auto; margin-left: auto; }
          .filterPage :global(.toolHeader) { margin-bottom: 18px; }
          .filterPage :global(.toolHeaderTop),
          .filterPage .filterHeading,
          .filterPage .filterMatchMeta { display: flex; align-items: center; justify-content: space-between; gap: 14px; }
          .filterPage :global(.toolHeaderTop) { margin-bottom: 22px; }
          .filterPage :global(.toolBackLink) { border: 1px solid var(--line); border-radius: 10px; padding: 10px 14px; background: #fff; color: var(--brand-dark); font-weight: 850; text-decoration: none; }
          .filterPage :global(.toolNav) { display: inline-flex; gap: 4px; border-radius: 12px; padding: 4px; background: rgba(255,255,255,.72); }
          .filterPage :global(.toolNav) a { border-radius: 9px; padding: 9px 13px; color: var(--muted); font-size: 13px; font-weight: 850; text-decoration: none; }
          .filterPage :global(.toolNav) a:hover, .filterPage :global(.toolNav) a[class*="navActive"] { background: #fff; color: var(--brand-dark); box-shadow: 0 2px 12px rgba(16,42,42,.08); }
          .filterPage :global(.toolEyebrow), .filterPage :global(.toolHeader) :global(.toolEyebrow) { margin: 0 0 5px; color: var(--brand); font-size: 12px; font-weight: 900; letter-spacing: .1em; text-transform: uppercase; }
          .filterPage :global(.toolTitle) { margin: 0; font-size: clamp(28px, 4vw, 48px); line-height: 1.04; letter-spacing: -.04em; }
          .filterPage :global(.toolSubline) { margin: 8px 0 0; color: var(--muted); }
          .filterPage .filterPanel { box-sizing: border-box; margin-bottom: 16px; border: 1px solid var(--line); border-radius: 16px; padding: clamp(16px, 2.4vw, 24px); background: #fff; box-shadow: 0 12px 32px rgba(16,42,42,.05); }
          .filterPage .filterPanel h2 { margin: 0; font-size: clamp(18px, 2vw, 24px); letter-spacing: -.02em; }
          .filterPage .filterHeading { margin-bottom: 18px; }
          .filterPage .filterHeading p { max-width: 680px; margin: 7px 0 0; color: var(--muted); font-size: 13px; line-height: 1.5; }
          .filterPage .filterHeading > div > p:first-child { margin: 0 0 5px; color: var(--brand); font-size: 12px; font-weight: 900; letter-spacing: .1em; text-transform: uppercase; }
          .filterPage .filterPill { flex: 0 0 auto; border-radius: 99px; padding: 9px 13px; background: var(--soft); color: var(--brand-dark); font-size: 13px; font-weight: 900; }
          .filterPage .filterControls { display: flex; flex-wrap: wrap; align-items: center; gap: 10px; }
          .filterPage .filterSumInput { display: grid; gap: 6px; color: var(--muted); font-size: 12px; font-weight: 850; }
          .filterPage .filterSumInput input { box-sizing: border-box; width: 116px; height: 44px; border: 1px solid #b9cac7; border-radius: 10px; padding: 8px 10px; background: #fff; color: var(--ink); font: inherit; font-size: 16px; font-weight: 850; outline: none; }
          .filterPage .filterSumInput input:focus { border-color: var(--brand); box-shadow: 0 0 0 3px rgba(21,94,91,.12); }
          .filterPage .filterInputs { display: flex; flex-wrap: wrap; gap: 8px; }
          .filterPage .filterInputs input { box-sizing: border-box; width: 58px; height: 44px; border: 1px solid #b9cac7; border-radius: 10px; padding: 8px 5px; background: #fff; color: var(--ink); font: inherit; font-size: 16px; font-weight: 850; text-align: center; outline: none; }
          .filterPage .filterInputs input:focus { border-color: var(--brand); box-shadow: 0 0 0 3px rgba(21,94,91,.12); }
          .filterPage .filterPrimary, .filterPage .filterGhost, .filterPage .filterMore { min-height: 44px; border-radius: 10px; padding: 9px 16px; font: inherit; font-size: 13px; font-weight: 900; cursor: pointer; }
          .filterPage .filterPrimary { border: 0; background: var(--brand); color: #fff; }
          .filterPage .filterPrimary:hover { background: var(--brand-dark); }
          .filterPage .filterGhost, .filterPage .filterMore { border: 1px solid var(--line); background: var(--soft); color: var(--brand-dark); }
          .filterPage .filterSummary { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 14px; margin-top: 20px; border-top: 1px solid var(--line); padding-top: 18px; }
          .filterPage .filterBalls { display: flex; flex-wrap: wrap; gap: 6px; }
          .filterPage .filterBalls span, .filterPage .filterMatch i, .filterPage .filterTriplet i { display: inline-grid; width: 31px; height: 31px; place-items: center; border-radius: 50%; font-size: 12px; font-style: normal; font-weight: 900; }
          .filterPage .filterBalls span { background: var(--brand); color: #fff; }
          .filterPage .filterThresholds { display: inline-flex; flex-wrap: wrap; align-items: center; gap: 6px; color: var(--muted); font-size: 12px; font-weight: 850; }
          .filterPage .filterThresholds strong { border-radius: 99px; padding: 7px 11px; background: var(--brand); color: #fff; font-size: 14px; }
          .filterPage .filterThresholds button { border: 1px solid var(--line); border-radius: 99px; padding: 7px 10px; background: #fff; color: var(--brand-dark); font: inherit; font-size: 12px; font-weight: 900; cursor: pointer; }
          .filterPage .filterThresholds button:hover, .filterPage .filterThresholds button[class*="thresholdActive"] { border-color: var(--brand); background: var(--brand); color: #fff; }
          .filterPage .filterMetrics { display: grid; grid-template-columns: repeat(4, 1fr); gap: 12px; margin-bottom: 16px; }
          .filterPage .filterMetric { display: grid; gap: 6px; border: 1px solid var(--line); border-radius: 14px; padding: 16px; background: #fff; box-shadow: 0 8px 24px rgba(16,42,42,.04); }
          .filterPage .filterMetric span { color: var(--muted); font-size: 12px; font-weight: 800; }
          .filterPage .filterMetric strong { color: var(--brand-dark); font-size: 26px; }
          .filterPage .filterWorkspace { display: grid; grid-template-columns: minmax(300px, .72fr) minmax(0, 1.28fr); gap: 16px; }
          .filterPage .filterWorkspace .filterPanel { width: 100%; margin-bottom: 0; }
          .filterPage .filterTripletList, .filterPage .filterResultList { display: grid; max-height: 670px; gap: 7px; overflow-y: auto; padding-right: 5px; }
          .filterPage .filterTriplet, .filterPage .filterTripletActive { display: grid; grid-template-columns: 26px minmax(118px, 1fr) 30px auto; align-items: center; gap: 8px; border: 1px solid transparent; border-radius: 10px; padding: 8px; background: transparent; color: var(--ink); font: inherit; text-align: left; cursor: pointer; }
          .filterPage .filterTriplet:hover, .filterPage .filterTripletActive { border-color: #83b7b0; background: #e7f2f0; }
          .filterPage .filterTriplet > span { color: #8ba09d; font-size: 11px; font-weight: 800; text-align: center; }
          .filterPage .filterTriplet strong { text-align: right; }
          .filterPage .filterTriplet small { color: var(--muted); }
          .filterPage .filterMatch { border: 1px solid var(--line); border-radius: 11px; padding: 11px; background: #fff; }
          .filterPage .filterMatchMeta { margin-bottom: 9px; font-size: 12px; }
          .filterPage .filterMatchMeta strong { color: var(--brand-dark); }
          .filterPage .filterMatchMeta span { color: var(--muted); }
          .filterPage .filterMatchMeta b { margin-left: auto; border-radius: 99px; padding: 4px 7px; background: #e7f2f0; color: var(--brand-dark); font-size: 10px; }
          .filterPage .filterMatch i { background: var(--soft); color: var(--brand-dark); }
          .filterPage .filterMatch i[class*="ballActive"] { background: var(--brand); color: #fff; }
          @media (max-width: 900px) { .filterPage .filterWorkspace { grid-template-columns: 1fr; } }
          @media (max-width: 640px) {
            .filterPage { padding: 12px; }
            .filterPage :global(.toolHeaderTop), .filterPage .filterHeading { align-items: flex-start; flex-direction: column; }
            .filterPage :global(.toolNav) { width: 100%; box-sizing: border-box; }
            .filterPage :global(.toolNav) a { flex: 1; padding-right: 8px; padding-left: 8px; text-align: center; }
            .filterPage .filterInputs { flex: 1 1 100%; display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); }
            .filterPage .filterSumInput { flex: 1; }
            .filterPage .filterSumInput input { width: 100%; }
            .filterPage .filterInputs input { width: 100%; }
            .filterPage .filterControls .filterPrimary, .filterPage .filterControls .filterGhost { flex: 1; }
            .filterPage .filterSummary { align-items: flex-start; flex-direction: column; }
            .filterPage .filterMetrics { grid-template-columns: 1fr 1fr; gap: 8px; }
            .filterPage .filterMetric { padding: 13px; }
          }
        `}</style>
      </main>
    </>
  );
}
