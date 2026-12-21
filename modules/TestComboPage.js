import Head from "next/head";
import { useMemo, useState } from "react";
import { TestToolHeader } from "./TestToolHeader";
import styles from "../styles/TestTools.module.css";

const emptyInputs = (count) => Array.from({ length: count }, () => "");
const pad = (value) => String(value).padStart(2, "0");

const numbersFromDraw = (draw, field) =>
  (draw?.[field] || draw?.jackpot || draw?.ketqua || [])
    .map(Number)
    .filter(Number.isFinite);

function parseInputs(values, maxNumber, minimumCount = 1) {
  const entered = values.map((value) => String(value).trim()).filter(Boolean);
  const numbers = entered.map(Number);
  const invalid = numbers.some(
    (number) => !Number.isInteger(number) || number < 1 || number > maxNumber,
  );
  const duplicate = new Set(numbers).size !== numbers.length;
  const incomplete = numbers.length < minimumCount;

  return {
    numbers,
    valid: !invalid && !duplicate && !incomplete,
    error: invalid
      ? `Chỉ nhận số từ 01 đến ${pad(maxNumber)}.`
      : duplicate
        ? "Mỗi số chỉ được nhập một lần."
        : incomplete
          ? `Cần nhập ít nhất ${minimumCount} số.`
          : "",
  };
}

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

function NumberInputs({ values, maxNumber, label, onChange, onEnter }) {
  return (
    <div className={styles.numberInputs} aria-label={label}>
      {values.map((value, index) => (
        <input
          aria-label={`${label} ${index + 1}`}
          data-testid={`${label}-${index + 1}`}
          inputMode="numeric"
          max={maxNumber}
          min="1"
          onChange={(event) => onChange(index, event.target.value)}
          onKeyDown={(event) => {
            if (event.key === "Enter") onEnter();
          }}
          placeholder={pad(index + 1)}
          type="number"
          value={value}
          key={index}
        />
      ))}
    </div>
  );
}

function BallRow({ numbers, highlights = [] }) {
  const highlighted = new Set(highlights);
  return (
    <div className={styles.ballRow}>
      {numbers.map((number, index) => (
        <span
          className={highlighted.has(number) ? styles.ballActive : styles.ball}
          key={`${number}-${index}`}
        >
          {pad(number)}
        </span>
      ))}
    </div>
  );
}

function DrawGrid({ draws, field, highlights, visible, onShowMore }) {
  if (!draws.length) {
    return <p className={styles.empty}>Không có kỳ nào phù hợp.</p>;
  }

  return (
    <>
      <div className={styles.drawGrid} data-testid="draw-results">
        {draws.slice(0, visible).map((draw, index) => (
          <article className={styles.drawCard} key={`${draw.term}-${draw.date}-${index}`}>
            <div className={styles.drawMeta}>
              <strong>#{draw.term}</strong>
              <span>{draw.date}</span>
            </div>
            <BallRow
              numbers={numbersFromDraw(draw, field)}
              highlights={highlights}
            />
          </article>
        ))}
      </div>
      {visible < draws.length && (
        <button className={styles.moreButton} type="button" onClick={onShowMore}>
          Xem thêm {Math.min(36, draws.length - visible)} kỳ
        </button>
      )}
    </>
  );
}

export function TestComboPage({ draws, config }) {
  const resultField = config.numbersField || config.resultField || "jackpot";
  const searchCount = config.searchCount || 5;
  const [searchInputs, setSearchInputs] = useState(emptyInputs(searchCount));
  const [comboInputs, setComboInputs] = useState(emptyInputs(config.comboCount));
  const [activeSearch, setActiveSearch] = useState([]);
  const [candidate, setCandidate] = useState([]);
  const [searchError, setSearchError] = useState("");
  const [comboError, setComboError] = useState("");
  const [selectedTriple, setSelectedTriple] = useState("");
  const [searchVisible, setSearchVisible] = useState(36);
  const [tripleVisible, setTripleVisible] = useState(36);

  const normalizedDraws = useMemo(
    () =>
      draws.map((draw) => ({
        draw,
        set: new Set(numbersFromDraw(draw, resultField)),
      })),
    [draws, resultField],
  );

  const searchResults = useMemo(() => {
    if (!activeSearch.length) return [];
    return normalizedDraws
      .filter(({ set }) => activeSearch.every((number) => set.has(number)))
      .map(({ draw }) => draw)
      .reverse();
  }, [activeSearch, normalizedDraws]);

  const tripletResults = useMemo(() => {
    if (!candidate.length) return [];
    return chooseTriples(candidate)
      .map((triple) => {
        const matches = normalizedDraws
          .filter(({ set }) => triple.every((number) => set.has(number)))
          .map(({ draw }) => draw)
          .reverse();
        return { triple, key: triple.map(pad).join("-"), matches };
      })
      .sort((a, b) => b.matches.length - a.matches.length || a.key.localeCompare(b.key));
  }, [candidate, normalizedDraws]);

  const activeTriple =
    tripletResults.find((item) => item.key === selectedTriple) || tripletResults[0];

  const updateInputs = (setter) => (index, value) => {
    setter((current) => current.map((item, itemIndex) => (itemIndex === index ? value : item)));
  };

  const runSearch = () => {
    const parsed = parseInputs(searchInputs, config.maxNumber);
    setSearchError(parsed.error);
    if (!parsed.valid) return;
    setActiveSearch(parsed.numbers);
    setSearchVisible(36);
  };

  const runCoverage = () => {
    const parsed = parseInputs(comboInputs, config.maxNumber, 3);
    setComboError(parsed.error);
    if (!parsed.valid) return;
    setCandidate([...parsed.numbers].sort((a, b) => a - b));
    setSelectedTriple("");
    setTripleVisible(36);
  };

  return (
    <>
      <Head>
        <title>{config.title}</title>
      </Head>
      <main className={styles.page}>
        <TestToolHeader
          active="combo"
          config={config}
          totalLabel={`${draws.length.toLocaleString("vi-VN")} kỳ quay · dữ liệu đã xử lý`}
        />

        <section className={styles.panel}>
          <div className={styles.panelHeading}>
            <div>
              <p className={styles.kicker}>Tìm nhanh</p>
              <h2>Kỳ quay chứa bộ số</h2>
            </div>
            <span className={styles.metricPill} data-testid="search-count">
              {activeSearch.length ? `${searchResults.length} kỳ` : "Chưa tìm"}
            </span>
          </div>
          <div className={styles.controlRow}>
            <NumberInputs
              label="Số tìm kiếm"
              maxNumber={config.maxNumber}
              onChange={updateInputs(setSearchInputs)}
              onEnter={runSearch}
              values={searchInputs}
            />
            <button className={styles.primaryButton} type="button" onClick={runSearch}>
              Tìm kỳ quay
            </button>
            <button
              className={styles.ghostButton}
              type="button"
              onClick={() => {
                setSearchInputs(emptyInputs(searchCount));
                setActiveSearch([]);
                setSearchError("");
              }}
            >
              Xóa
            </button>
          </div>
          {searchError && <p className={styles.error}>{searchError}</p>}
          {activeSearch.length > 0 && (
            <div className={styles.resultBlock}>
              <DrawGrid
                draws={searchResults}
                field={resultField}
                highlights={activeSearch}
                visible={searchVisible}
                onShowMore={() => setSearchVisible((count) => count + 36)}
              />
            </div>
          )}
        </section>

        <section className={styles.panel}>
          <div className={styles.panelHeading}>
            <div>
              <p className={styles.kicker}>Độ phủ bộ ba</p>
              <h2>Kiểm tra toàn bộ combo</h2>
              <p className={styles.helper}>
                Nhập từ 3 đến {config.comboCount} số, tách thành mọi nhóm 3 số và đếm số kỳ cùng xuất hiện.
              </p>
            </div>
            <span className={styles.metricPill} data-testid="triplet-count">
              {tripletResults.length ? `${tripletResults.length} bộ ba` : "Chưa kiểm tra"}
            </span>
          </div>
          <div className={styles.controlRow}>
            <NumberInputs
              label="Số combo"
              maxNumber={config.maxNumber}
              onChange={updateInputs(setComboInputs)}
              onEnter={runCoverage}
              values={comboInputs}
            />
            <button className={styles.primaryButton} type="button" onClick={runCoverage}>
              Phân tích
            </button>
            <button
              className={styles.ghostButton}
              type="button"
              onClick={() => {
                setComboInputs(emptyInputs(config.comboCount));
                setCandidate([]);
                setSelectedTriple("");
                setComboError("");
              }}
            >
              Xóa
            </button>
          </div>
          {comboError && <p className={styles.error}>{comboError}</p>}

          {tripletResults.length > 0 && (
            <div className={styles.comboWorkspace}>
              <div className={styles.tripletList} data-testid="triplet-list">
                {tripletResults.map((item, index) => (
                  <button
                    aria-pressed={activeTriple?.key === item.key}
                    className={activeTriple?.key === item.key ? styles.tripletActive : styles.triplet}
                    key={item.key}
                    onClick={() => {
                      setSelectedTriple(item.key);
                      setTripleVisible(36);
                    }}
                    type="button"
                  >
                    <span className={styles.rank}>{index + 1}</span>
                    <BallRow numbers={item.triple} />
                    <strong>{item.matches.length}</strong>
                    <small>kỳ</small>
                  </button>
                ))}
              </div>
              <div className={styles.tripletDetail}>
                <div className={styles.detailHeading}>
                  <div>
                    <p className={styles.kicker}>Kết quả bộ ba</p>
                    <BallRow numbers={activeTriple?.triple || []} highlights={activeTriple?.triple || []} />
                  </div>
                  <strong>{activeTriple?.matches.length || 0} kỳ</strong>
                </div>
                <DrawGrid
                  draws={activeTriple?.matches || []}
                  field={resultField}
                  highlights={activeTriple?.triple || []}
                  visible={tripleVisible}
                  onShowMore={() => setTripleVisible((count) => count + 36)}
                />
              </div>
            </div>
          )}
        </section>
      </main>
    </>
  );
}
