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

function parseNumbers(values, maxNumber) {
  const numbers = values
    .map((value) => String(value).trim())
    .filter(Boolean)
    .map(Number);

  if (numbers.length < 3) {
    return { error: "Nhập ít nhất 3 số để lọc lịch sử quay." };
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

export function TestFilterPage({ draws, config }) {
  const [inputs, setInputs] = useState(() => Array(config.inputCount).fill(""));
  const [activeNumbers, setActiveNumbers] = useState([]);
  const [threshold, setThreshold] = useState(config.minimumMatches || 3);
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

  const selectedTriplet = useMemo(
    () => (activeTriplet ? activeTriplet.split("-").map(Number) : []),
    [activeTriplet],
  );

  const triplets = useMemo(() => {
    if (activeNumbers.length < 3) return [];

    return chooseTriples(activeNumbers)
      .map((numbers) => {
        const count = normalizedDraws.filter(({ set }) =>
          numbers.every((number) => set.has(number)),
        ).length;
        return { numbers, key: numbers.join("-"), count };
      })
      .sort(
        (left, right) =>
          right.count - left.count || left.key.localeCompare(right.key),
      );
  }, [activeNumbers, normalizedDraws]);

  const matches = useMemo(() => {
    if (!activeNumbers.length) return [];

    const required = selectedTriplet.length
      ? selectedTriplet.length
      : Math.min(threshold, activeNumbers.length);

    return normalizedDraws
      .map(({ draw, numbers, set }) => {
        const common = activeNumbers.filter((number) => set.has(number));
        const passes = selectedTriplet.length
          ? selectedTriplet.every((number) => set.has(number))
          : common.length >= required;
        return { draw, numbers, common, passes };
      })
      .filter(({ passes }) => passes)
      .sort((left, right) => Number(right.draw.term) - Number(left.draw.term));
  }, [activeNumbers, normalizedDraws, selectedTriplet, threshold]);

  const matchDistribution = useMemo(() => {
    const distribution = new Map();
    matches.forEach(({ common }) => {
      distribution.set(common.length, (distribution.get(common.length) || 0) + 1);
    });
    return distribution;
  }, [matches]);

  const runFilter = () => {
    const parsed = parseNumbers(inputs, config.maxNumber);
    if (parsed.error) {
      setError(parsed.error);
      return;
    }

    setError("");
    setActiveNumbers(parsed.numbers);
    setActiveTriplet("");
    setThreshold((current) => Math.min(current, parsed.numbers.length));
    setVisible(30);
  };

  const clearFilter = () => {
    setInputs(Array(config.inputCount).fill(""));
    setActiveNumbers([]);
    setActiveTriplet("");
    setError("");
    setVisible(30);
  };

  const selectTriplet = (key) => {
    setActiveTriplet((current) => (current === key ? "" : key));
    setVisible(30);
  };

  const activeRequirement = selectedTriplet.length || threshold;

  return (
    <>
      <Head>
        <title>{config.title}</title>
      </Head>

      <main className={styles.page}>
        <TestToolHeader
          active="filter"
          config={config}
          totalLabel={`${draws.length.toLocaleString("vi-VN")} kỳ quay · lọc trực tiếp từ Supabase`}
        />

        <section className={styles.panel}>
          <div className={styles.panelHeading}>
            <div>
              <p className={styles.kicker}>Bộ lọc lịch sử</p>
              <h2>Tìm kỳ quay chứa các số đã chọn</h2>
              <p className={styles.helper}>
                Chọn từ 3 đến {config.inputCount} số. Có thể xem mọi kỳ có ít
                nhất một ngưỡng số trùng, hoặc bấm vào từng bộ ba để soi riêng.
              </p>
            </div>
            <span className={styles.metricPill}>
              {activeNumbers.length ? `${matches.length} kỳ khớp` : "Chưa lọc"}
            </span>
          </div>

          <div className={styles.controlRow}>
            <div className={styles.numberInputs} aria-label="Các số cần lọc">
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
            <button className={styles.primaryButton} onClick={runFilter} type="button">
              Lọc lịch sử
            </button>
            <button className={styles.ghostButton} onClick={clearFilter} type="button">
              Xóa
            </button>
          </div>
          {error && <p className={styles.error}>{error}</p>}

          {activeNumbers.length > 0 && (
            <div className={styles.filterSummary}>
              <div className={styles.filterBalls} aria-label="Các số đang lọc">
                {activeNumbers.map((number) => (
                  <span className={styles.ballActive} key={number}>
                    {pad(number)}
                  </span>
                ))}
              </div>
              <div className={styles.thresholdControls} aria-label="Ngưỡng số trùng">
                <span>Ít nhất</span>
                {Array.from({ length: activeNumbers.length - 2 }, (_, index) => index + 3).map(
                  (value) => (
                    <button
                      className={
                        !selectedTriplet.length && threshold === value
                          ? styles.thresholdActive
                          : undefined
                      }
                      key={value}
                      onClick={() => {
                        setActiveTriplet("");
                        setThreshold(value);
                        setVisible(30);
                      }}
                      type="button"
                    >
                      {value} số
                    </button>
                  ),
                )}
              </div>
            </div>
          )}
        </section>

        {activeNumbers.length > 0 && (
          <>
            <section className={styles.metricGrid} aria-label="Tổng quan lọc">
              <article className={styles.metricCard}>
                <span>Kỳ khớp</span>
                <strong>{matches.length}</strong>
              </article>
              <article className={styles.metricCard}>
                <span>Ngưỡng hiện tại</span>
                <strong>{activeRequirement} số</strong>
              </article>
              <article className={styles.metricCard}>
                <span>Bộ ba đã xét</span>
                <strong>{triplets.length}</strong>
              </article>
              <article className={styles.metricCard}>
                <span>Khớp toàn bộ</span>
                <strong>{matchDistribution.get(activeNumbers.length) || 0}</strong>
              </article>
            </section>

            <div className={styles.filterWorkspace}>
              <section className={styles.panel}>
                <div className={styles.panelHeading}>
                  <div>
                    <p className={styles.kicker}>Phủ bộ ba</p>
                    <h2>{triplets.length} bộ ba có thể kiểm tra</h2>
                  </div>
                  {selectedTriplet.length > 0 && (
                    <button
                      className={styles.ghostButton}
                      onClick={() => selectTriplet(activeTriplet)}
                      type="button"
                    >
                      Bỏ lọc bộ ba
                    </button>
                  )}
                </div>
                <div className={styles.tripletFilterList}>
                  {triplets.map((triplet, index) => (
                    <button
                      aria-pressed={activeTriplet === triplet.key}
                      className={
                        activeTriplet === triplet.key
                          ? styles.tripletFilterActive
                          : styles.tripletFilter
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
                      <small>kỳ</small>
                    </button>
                  ))}
                </div>
              </section>

              <section className={styles.panel}>
                <div className={styles.panelHeading}>
                  <div>
                    <p className={styles.kicker}>
                      {selectedTriplet.length ? "Kỳ chứa bộ ba đã chọn" : "Các kỳ khớp gần nhất"}
                    </p>
                    <h2>{matches.length} kỳ phù hợp</h2>
                  </div>
                </div>
                <div className={styles.filterResultList}>
                  {!matches.length && (
                    <p className={styles.empty}>Chưa có kỳ quay nào khớp điều kiện này.</p>
                  )}
                  {matches.slice(0, visible).map(({ draw, numbers, common }) => (
                    <article className={styles.filterMatch} key={`${draw.term}-${draw.date}`}>
                      <div className={styles.filterMatchMeta}>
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
                    className={styles.moreButton}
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
      </main>
    </>
  );
}
