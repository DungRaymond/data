import Head from "next/head";
import { useEffect, useMemo, useRef, useState } from "react";
import { TestToolHeader } from "./TestToolHeader";

const clamp = (value, min, max) =>
  Math.min(Math.max(Number(value) || min, min), max);

const padNumber = (value) => String(value).padStart(2, "0");

const numbersFromDraw = (draw, field) =>
  (draw?.[field] || draw?.jackpot || draw?.ketqua || [])
    .map(Number)
    .filter(Number.isFinite);

function normalizeRange(start, end, total) {
  if (total <= 0) return { start: 1, end: 1 };
  const safeStart = clamp(start, 1, total);
  const safeEnd = clamp(end, 1, total);
  return safeStart <= safeEnd
    ? { start: safeStart, end: safeEnd }
    : { start: safeEnd, end: safeStart };
}

function ChartistFrequencyChart({ items, selectedNumber, onSelect }) {
  const chartRef = useRef(null);
  const selectedNumberRef = useRef(selectedNumber);
  selectedNumberRef.current = selectedNumber;

  useEffect(() => {
    let chart;
    let active = true;

    import("chartist").then(({ BarChart }) => {
      if (!active || !chartRef.current) return;

      chart = new BarChart(
        chartRef.current,
        {
          labels: items.map((item) => padNumber(item.number)),
          series: [items.map((item) => item.count)],
        },
        {
          low: 0,
          fullWidth: true,
          seriesBarDistance: 4,
          chartPadding: { top: 24, right: 12, bottom: 4, left: 4 },
          axisX: { showGrid: false },
          axisY: { onlyInteger: true, offset: 34 },
        },
      );

      chart.on("draw", (data) => {
        if (data.type !== "bar") return;

        const item = items[data.index];
        const node = data.element?._node;
        data.element.attr({
          class: `ct-bar ${item.number === selectedNumberRef.current ? "ct-bar-selected" : ""}`,
          "data-number": String(item.number),
          role: "button",
          tabindex: "0",
          "aria-label": `Số ${item.number}: ${item.count} lần`,
        });

        if (!node) return;
        const select = () => onSelect(item.number);
        const selectWithKeyboard = (event) => {
          if (event.key === "Enter" || event.key === " ") select();
        };
        node.addEventListener("click", select);
        node.addEventListener("keydown", selectWithKeyboard);

        const title = document.createElementNS(
          "http://www.w3.org/2000/svg",
          "title",
        );
        title.textContent = `Số ${padNumber(item.number)}: ${item.count} lần`;
        node.appendChild(title);
      });
    });

    return () => {
      active = false;
      chart?.detach();
    };
  }, [items, onSelect]);

  useEffect(() => {
    if (!chartRef.current) return;
    const bars = chartRef.current.querySelectorAll("[data-number]");
    bars.forEach((bar) => {
      const num = Number(bar.getAttribute("data-number"));
      bar.classList.toggle("ct-bar-selected", num === selectedNumber);
    });
  }, [selectedNumber]);

  return (
    <div className="chart-scroll">
      <div
        className="ct-chart frequency-chart"
        ref={chartRef}
        style={{ minWidth: `${Math.max(760, items.length * 25)}px` }}
      />
    </div>
  );
}

export function TestStatsPage({ draws, config }) {
  const total = draws.length;
  const defaultStart = total > 0 ? Math.max(1, total - config.lastWindow + 1) : 1;
  const defaultEnd = total > 0 ? total : 1;
  const [range, setRange] = useState({ start: defaultStart, end: defaultEnd });
  const [draftRange, setDraftRange] = useState({
    start: defaultStart,
    end: defaultEnd,
  });
  const [selectedNumber, setSelectedNumber] = useState(1);
  const [chartOrder, setChartOrder] = useState("number");

  const selectedDraws = useMemo(
    () => draws.slice(range.start - 1, range.end),
    [draws, range],
  );

  const frequency = useMemo(() => {
    const counts = Array(config.maxNumber).fill(0);
    selectedDraws.forEach((draw) => {
      numbersFromDraw(draw, config.numbersField).forEach((number) => {
        if (number >= 1 && number <= config.maxNumber) counts[number - 1] += 1;
      });
    });
    return counts;
  }, [config.maxNumber, config.numbersField, selectedDraws]);

  const chartItems = useMemo(() => {
    const items = frequency.map((count, index) => ({
      number: index + 1,
      count,
    }));
    if (chartOrder === "frequency") {
      return items.sort((a, b) => b.count - a.count || a.number - b.number);
    }
    return items;
  }, [chartOrder, frequency]);

  const coOccurrence = useMemo(() => {
    const counts = Array(config.maxNumber).fill(0);
    let selectedDrawCount = 0;

    selectedDraws.forEach((draw) => {
      const numbers = [...new Set(numbersFromDraw(draw, config.numbersField))];
      if (!numbers.includes(selectedNumber)) return;

      selectedDrawCount += 1;
      numbers.forEach((number) => {
        if (
          number !== selectedNumber &&
          number >= 1 &&
          number <= config.maxNumber
        ) {
          counts[number - 1] += 1;
        }
      });
    });

    return {
      selectedDrawCount,
      items: counts
        .map((count, index) => ({ number: index + 1, count }))
        .filter((item) => item.number !== selectedNumber && item.count > 0)
        .sort((a, b) => b.count - a.count || a.number - b.number),
    };
  }, [config.maxNumber, config.numbersField, selectedDraws, selectedNumber]);

  const applyRange = (start = draftRange.start, end = draftRange.end) => {
    const next = normalizeRange(start, end, total);
    setDraftRange(next);
    setRange(next);
  };

  const applyLatest = (size) => {
    applyRange(Math.max(1, total - size + 1), total);
  };

  const stepRange = (field, delta) => {
    const current = normalizeRange(range.start, range.end, total);
    const next = {
      ...current,
      [field]:
        field === "start"
          ? clamp(current.start + delta, 1, current.end)
          : clamp(current.end + delta, current.start, total),
    };
    setDraftRange(next);
    setRange(next);
  };

  const startDraw = draws[range.start - 1];
  const endDraw = draws[range.end - 1];
  const selectedRate = selectedDraws.length
    ? Math.round((coOccurrence.selectedDrawCount / selectedDraws.length) * 1000) / 10
    : 0;

  return (
    <>
      <Head>
        <title>{config.title}</title>
      </Head>

      <main className="test-stats-page">
        <TestToolHeader
          active="stats"
          config={config}
          totalLabel={`${total.toLocaleString("vi-VN")} kỳ · đang xem ${selectedDraws.length.toLocaleString("vi-VN")} kỳ`}
        />

        <section className="panel range-panel">
          <div className="panel-heading">
            <div>
              <p className="section-kicker">Khoảng dữ liệu</p>
              <h2>Chọn kỳ cần thống kê</h2>
            </div>
            <div className="range-summary">
              <strong>{startDraw?.term || "—"}</strong>
              <span>→</span>
              <strong>{endDraw?.term || "—"}</strong>
            </div>
          </div>

          <div className="range-controls">
            <label>
              Kỳ bắt đầu
              <span className="range-stepper">
                <button
                  aria-label="Giảm kỳ bắt đầu"
                  className="step-button"
                  disabled={range.start <= 1}
                  onClick={() => stepRange("start", -1)}
                  type="button"
                >
                  −
                </button>
                <input
                  type="number"
                  min="1"
                  max={total}
                  value={draftRange.start}
                  onChange={(event) =>
                    setDraftRange((current) => ({
                      ...current,
                      start: event.target.value,
                    }))
                  }
                  onKeyDown={(event) => event.key === "Enter" && applyRange()}
                />
                <button
                  aria-label="Tăng kỳ bắt đầu"
                  className="step-button"
                  disabled={range.start >= range.end}
                  onClick={() => stepRange("start", 1)}
                  type="button"
                >
                  +
                </button>
              </span>
            </label>
            <label>
              Kỳ kết thúc
              <span className="range-stepper">
                <button
                  aria-label="Giảm kỳ kết thúc"
                  className="step-button"
                  disabled={range.end <= range.start}
                  onClick={() => stepRange("end", -1)}
                  type="button"
                >
                  −
                </button>
                <input
                  type="number"
                  min="1"
                  max={total}
                  value={draftRange.end}
                  onChange={(event) =>
                    setDraftRange((current) => ({
                      ...current,
                      end: event.target.value,
                    }))
                  }
                  onKeyDown={(event) => event.key === "Enter" && applyRange()}
                />
                <button
                  aria-label="Tăng kỳ kết thúc"
                  className="step-button"
                  disabled={range.end >= total}
                  onClick={() => stepRange("end", 1)}
                  type="button"
                >
                  +
                </button>
              </span>
            </label>
            <button className="primary-button" type="button" onClick={() => applyRange()}>
              Cập nhật
            </button>
          </div>

          <div className="preset-row" aria-label="Chọn nhanh khoảng kỳ">
            {[30, 100, 200].map((size) => (
              <button type="button" key={size} onClick={() => applyLatest(size)}>
                {size} kỳ gần nhất
              </button>
            ))}
            <button type="button" onClick={() => applyRange(1, total)}>
              Toàn bộ
            </button>
          </div>
        </section>

        <section className="panel chart-panel">
          <div className="panel-heading">
            <div>
              <p className="section-kicker">Biểu đồ cột</p>
              <h2>Số lần xuất hiện</h2>
            </div>
            <div className="segmented-control" aria-label="Sắp xếp biểu đồ">
              <button
                type="button"
                className={chartOrder === "number" ? "active" : ""}
                onClick={() => setChartOrder("number")}
              >
                Theo số
              </button>
              <button
                type="button"
                className={chartOrder === "frequency" ? "active" : ""}
                onClick={() => setChartOrder("frequency")}
              >
                Theo tần suất
              </button>
            </div>
          </div>

          <ChartistFrequencyChart
            items={chartItems}
            selectedNumber={selectedNumber}
            onSelect={setSelectedNumber}
          />
        </section>

        <section className="analysis-grid">
          <div className="panel number-panel">
            <div className="panel-heading compact">
              <div>
                <p className="section-kicker">Bộ chọn số</p>
                <h2>Chọn số cần xem</h2>
              </div>
              <span className="selected-badge">{padNumber(selectedNumber)}</span>
            </div>

            <div className="number-grid">
              {frequency.map((count, index) => {
                const number = index + 1;
                return (
                  <button
                    type="button"
                    data-number={number}
                    className={number === selectedNumber ? "selected" : ""}
                    aria-pressed={number === selectedNumber}
                    onClick={() => setSelectedNumber(number)}
                    key={number}
                  >
                    <strong>{padNumber(number)}</strong>
                    <span>{count} lần</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="panel companion-panel">
            <div className="companion-head">
              <div>
                <p className="section-kicker">Xuất hiện cùng số {padNumber(selectedNumber)}</p>
                <h2>{coOccurrence.selectedDrawCount} kỳ</h2>
              </div>
              <div className="metric">
                <strong>{selectedRate}%</strong>
                <span>trong khoảng đã chọn</span>
              </div>
            </div>

            <div className="companion-list">
              {!coOccurrence.items.length && (
                <p className="empty-state">Chưa có số nào xuất hiện cùng trong khoảng này.</p>
              )}
              {coOccurrence.items.map((item) => {
                const percent = coOccurrence.selectedDrawCount
                  ? (item.count / coOccurrence.selectedDrawCount) * 100
                  : 0;
                return (
                  <button
                    type="button"
                    data-number={item.number}
                    className="companion-row"
                    onClick={() => setSelectedNumber(item.number)}
                    key={item.number}
                  >
                    <span className="companion-number">{padNumber(item.number)}</span>
                    <span className="progress-track">
                      <span style={{ width: `${percent}%` }} />
                    </span>
                    <strong>{item.count}</strong>
                    <small>{Math.round(percent)}%</small>
                  </button>
                );
              })}
            </div>
          </div>
        </section>
      </main>

      <style jsx>{`
        .test-stats-page {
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
          font-family: Inter, ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont,
            "Segoe UI", sans-serif;
        }
        .test-stats-page :global(.toolHeader),
        .panel,
        .analysis-grid {
          width: min(1440px, 100%);
          margin-right: auto;
          margin-left: auto;
        }
        .page-header {
          display: flex;
          align-items: flex-start;
          gap: 18px;
          margin-bottom: 18px;
        }
        .back-link {
          flex: 0 0 auto;
          border: 1px solid var(--line);
          border-radius: 10px;
          padding: 10px 14px;
          background: white;
          color: var(--brand-dark);
          font-weight: 800;
          text-decoration: none;
        }
        h1,
        h2,
        p {
          margin: 0;
        }
        h1 {
          font-size: clamp(28px, 4vw, 48px);
          line-height: 1.04;
          letter-spacing: -0.04em;
        }
        h2 {
          font-size: clamp(18px, 2vw, 24px);
          letter-spacing: -0.02em;
        }
        .eyebrow,
        .section-kicker {
          margin-bottom: 5px;
          color: var(--brand);
          font-size: 12px;
          font-weight: 900;
          letter-spacing: 0.1em;
          text-transform: uppercase;
        }
        .subline {
          margin-top: 8px;
          color: var(--muted);
        }
        .panel {
          box-sizing: border-box;
          margin-bottom: 16px;
          border: 1px solid var(--line);
          border-radius: 16px;
          padding: clamp(16px, 2.4vw, 24px);
          background: white;
          box-shadow: 0 12px 32px rgba(16, 42, 42, 0.05);
        }
        .panel-heading,
        .companion-head {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 16px;
          margin-bottom: 18px;
        }
        .panel-heading.compact {
          margin-bottom: 14px;
        }
        .range-summary {
          display: flex;
          align-items: center;
          gap: 10px;
          border-radius: 10px;
          padding: 10px 14px;
          background: var(--soft);
          color: var(--brand-dark);
          font-variant-numeric: tabular-nums;
        }
        .range-controls {
          display: grid;
          grid-template-columns: minmax(140px, 220px) minmax(140px, 220px) auto;
          align-items: end;
          gap: 12px;
        }
        label {
          display: grid;
          gap: 7px;
          color: var(--muted);
          font-size: 13px;
          font-weight: 800;
        }
        input {
          box-sizing: border-box;
          width: 100%;
          min-height: 44px;
          border: 1px solid #b9cac7;
          border-radius: 10px;
          padding: 9px 12px;
          background: white;
          color: var(--ink);
          font: inherit;
          font-size: 16px;
          font-weight: 800;
          outline: none;
        }
        input:focus {
          border-color: var(--brand);
          box-shadow: 0 0 0 3px rgba(21, 94, 91, 0.12);
        }
        .range-stepper {
          display: grid;
          grid-template-columns: 40px minmax(70px, 1fr) 40px;
          gap: 5px;
        }
        .range-stepper input {
          min-width: 0;
          text-align: center;
        }
        .step-button {
          min-height: 44px;
          border: 1px solid var(--line);
          border-radius: 10px;
          background: var(--soft);
          color: var(--brand-dark);
          font-size: 20px;
          font-weight: 900;
        }
        .step-button:hover:not(:disabled) {
          border-color: var(--brand);
          background: #e5f0ee;
        }
        .step-button:disabled {
          cursor: default;
          opacity: 0.38;
        }
        button {
          border: 0;
          font: inherit;
          cursor: pointer;
        }
        .primary-button {
          min-height: 44px;
          border-radius: 10px;
          padding: 10px 20px;
          background: var(--brand);
          color: white;
          font-weight: 900;
        }
        .primary-button:hover {
          background: var(--brand-dark);
        }
        .preset-row {
          display: flex;
          flex-wrap: wrap;
          gap: 8px;
          margin-top: 14px;
        }
        .preset-row button,
        .segmented-control button {
          border: 1px solid var(--line);
          border-radius: 9px;
          padding: 9px 12px;
          background: var(--soft);
          color: var(--brand-dark);
          font-size: 13px;
          font-weight: 800;
        }
        .segmented-control {
          display: inline-flex;
          gap: 4px;
          border-radius: 11px;
          padding: 4px;
          background: var(--soft);
        }
        .segmented-control button {
          border: 0;
          background: transparent;
        }
        .segmented-control button.active {
          background: white;
          box-shadow: 0 2px 10px rgba(16, 42, 42, 0.1);
        }
        .chart-scroll {
          width: 100%;
          overflow-x: auto;
          padding-bottom: 6px;
          -webkit-overflow-scrolling: touch;
        }
        .frequency-chart {
          height: 390px;
        }
        .analysis-grid {
          display: grid;
          grid-template-columns: minmax(0, 1.15fr) minmax(360px, 0.85fr);
          gap: 16px;
        }
        .analysis-grid .panel {
          width: 100%;
          margin-bottom: 0;
        }
        .selected-badge {
          display: inline-grid;
          width: 54px;
          height: 54px;
          place-items: center;
          border-radius: 50%;
          background: var(--brand);
          color: white;
          font-size: 21px;
          font-weight: 900;
        }
        .number-grid {
          display: grid;
          grid-template-columns: repeat(auto-fit, minmax(62px, 1fr));
          gap: 8px;
        }
        .number-grid button {
          display: grid;
          min-height: 62px;
          place-items: center;
          gap: 2px;
          border: 1px solid var(--line);
          border-radius: 10px;
          padding: 7px 4px;
          background: var(--soft);
          color: var(--ink);
        }
        .number-grid button:hover,
        .number-grid button.selected {
          border-color: var(--brand);
          background: var(--brand);
          color: white;
        }
        .number-grid strong {
          font-size: 17px;
        }
        .number-grid span {
          font-size: 11px;
          opacity: 0.78;
        }
        .metric {
          display: grid;
          text-align: right;
        }
        .metric strong {
          color: var(--brand);
          font-size: 26px;
        }
        .metric span {
          color: var(--muted);
          font-size: 11px;
        }
        .companion-list {
          display: grid;
          max-height: 520px;
          gap: 6px;
          overflow-y: auto;
          padding-right: 4px;
        }
        .empty-state {
          border-radius: 10px;
          padding: 18px;
          background: var(--soft);
          color: var(--muted);
          text-align: center;
        }
        .companion-row {
          display: grid;
          grid-template-columns: 38px minmax(80px, 1fr) 34px 36px;
          align-items: center;
          gap: 10px;
          border-radius: 8px;
          padding: 8px;
          background: transparent;
          color: var(--ink);
          text-align: left;
        }
        .companion-row:hover {
          background: var(--soft);
        }
        .companion-number {
          color: var(--brand-dark);
          font-weight: 900;
        }
        .progress-track {
          height: 8px;
          overflow: hidden;
          border-radius: 99px;
          background: #e3ecea;
        }
        .progress-track span {
          display: block;
          height: 100%;
          border-radius: inherit;
          background: linear-gradient(90deg, #23a39c, var(--brand));
        }
        .companion-row small {
          color: var(--muted);
          text-align: right;
        }
        :global(.frequency-chart .ct-series-a .ct-bar) {
          stroke: #3d9d97;
          stroke-width: 14px;
          stroke-linecap: round;
          cursor: pointer;
          transition: stroke 0.15s ease, stroke-width 0.15s ease;
        }
        :global(.frequency-chart .ct-series-a .ct-bar:hover),
        :global(.frequency-chart .ct-series-a .ct-bar-selected) {
          stroke: #0d4644;
          stroke-width: 18px;
        }
        :global(.frequency-chart .ct-grid) {
          stroke: #e2ecea;
          stroke-dasharray: 3px;
        }
        :global(.frequency-chart .ct-label) {
          fill: #607272;
          color: #607272;
          font-size: 11px;
          font-weight: 700;
        }
        @media (max-width: 900px) {
          .analysis-grid {
            grid-template-columns: 1fr;
          }
        }
        @media (max-width: 640px) {
          .test-stats-page {
            padding: 12px;
          }
          .page-header {
            align-items: stretch;
            flex-direction: column;
          }
          .back-link {
            align-self: flex-start;
          }
          .panel-heading,
          .companion-head {
            align-items: flex-start;
            flex-direction: column;
          }
          .range-summary {
            width: 100%;
            box-sizing: border-box;
            justify-content: space-between;
          }
          .range-controls {
            grid-template-columns: 1fr 1fr;
          }
          .primary-button {
            grid-column: 1 / -1;
          }
          .segmented-control {
            width: 100%;
          }
          .segmented-control button {
            flex: 1;
          }
          .frequency-chart {
            height: 330px;
          }
          .number-grid {
            grid-template-columns: repeat(5, minmax(0, 1fr));
          }
          .companion-head {
            flex-direction: row;
          }
        }
      `}</style>
    </>
  );
}
