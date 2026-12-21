import Head from "next/head";
import { useEffect, useMemo, useRef, useState } from "react";
import { TestToolHeader } from "./TestToolHeader";

const clamp = (value, min, max) =>
  Math.min(Math.max(Number(value) || min, min), max);

const numbersFromDraw = (draw, field) =>
  (draw?.[field] || draw?.jackpot || draw?.ketqua || [])
    .map(Number)
    .filter(Number.isFinite);

const sumForDraw = (draw, field) =>
  numbersFromDraw(draw, field).reduce((sum, number) => sum + number, 0);

const formatValue = (value) =>
  Number(value).toLocaleString("vi-VN", { maximumFractionDigits: 1 });

function normalizeRange(start, end, total) {
  if (total <= 0) return { start: 1, end: 1 };
  const safeStart = clamp(start, 1, total);
  const safeEnd = clamp(end, 1, total);
  return safeStart <= safeEnd
    ? { start: safeStart, end: safeEnd }
    : { start: safeEnd, end: safeStart };
}

function ChartistLineChart({
  id,
  points,
  secondaryPoints,
  threshold,
  labels,
  className = "",
}) {
  const chartRef = useRef(null);

  useEffect(() => {
    let active = true;
    let chart;

    import("chartist").then(({ LineChart }) => {
      if (!active || !chartRef.current) return;

      const width = Math.max(760, points.length * 7);
      chartRef.current.style.minWidth = `${width}px`;
      const series = secondaryPoints
        ? [points, secondaryPoints]
        : threshold === undefined
          ? [points]
          : [points, points.map(() => threshold)];
      chart = new LineChart(
        chartRef.current,
        {
          labels,
          series,
        },
        {
          fullWidth: true,
          showPoint: points.length <= 180,
          lineSmooth: false,
          chartPadding: { top: 22, right: 18, bottom: 2, left: 8 },
          axisX: {
            showGrid: false,
            labelInterpolationFnc: (value, index) => {
              const every = Math.max(1, Math.ceil(labels.length / 9));
              return index % every === 0 || index === labels.length - 1 ? value : "";
            },
          },
          axisY: { offset: 44 },
        },
      );

      chart.on("draw", (data) => {
        if (data.type !== "point") return;
        const value = data.value?.y;
        const label = labels[data.index];
        const node = data.element?._node;
        if (!node || value === undefined) return;
        const title = document.createElementNS("http://www.w3.org/2000/svg", "title");
        title.textContent = `${label}: ${formatValue(value)}`;
        node.appendChild(title);
      });
    });

    return () => {
      active = false;
      chart?.detach();
    };
  }, [labels, points, secondaryPoints, threshold]);

  return (
    <div className="kmean-chart-scroll">
      <div className={`ct-chart kmean-chart ${className}`} id={id} ref={chartRef} />
    </div>
  );
}

function RangeControls({ total, range, draft, setDraft, onApply, onLatest }) {
  const change = (field, value) => setDraft((current) => ({ ...current, [field]: value }));

  return (
    <>
      <div className="kmean-range-controls">
        <label>
          Bắt đầu
          <input
            min="1"
            max={total}
            onChange={(event) => change("start", event.target.value)}
            onKeyDown={(event) => event.key === "Enter" && onApply()}
            type="number"
            value={draft.start}
          />
        </label>
        <label>
          Kết thúc
          <input
            min="1"
            max={total}
            onChange={(event) => change("end", event.target.value)}
            onKeyDown={(event) => event.key === "Enter" && onApply()}
            type="number"
            value={draft.end}
          />
        </label>
        <button className="kmean-primary" onClick={onApply} type="button">
          Cập nhật
        </button>
        <p>{range.end - range.start + 1} / {total} kỳ</p>
      </div>
      <div className="kmean-presets" aria-label="Khoảng kỳ nhanh">
        {[60, 120, 240, 420].filter((size) => size < total).map((size) => (
          <button key={size} onClick={() => onLatest(size)} type="button">
            {size} kỳ gần nhất
          </button>
        ))}
        <button onClick={() => onLatest(total)} type="button">Toàn bộ</button>
      </div>
    </>
  );
}

function DistributionChart({ values, config }) {
  const { labels, actual, expected, stats } = useMemo(() => {
    const count = values.length;
    if (!count) {
      return { labels: [], actual: [], expected: [], stats: { mean: 0, stdDev: 0, count: 0 } };
    }
    const mean = values.reduce((total, value) => total + value, 0) / count;
    const variance = count
      ? values.reduce((total, value) => total + (value - mean) ** 2, 0) / count
      : 0;
    const stdDev = Math.sqrt(variance);
    const binSize = 4;
    const min = Math.floor((Math.min(...values, config.gaussianMin) - 2) / binSize) * binSize;
    const max = Math.ceil((Math.max(...values, config.gaussianMax) + 2) / binSize) * binSize;
    const bins = [];
    const counts = [];

    for (let value = min; value <= max; value += binSize) {
      bins.push(value);
      counts.push(0);
    }
    values.forEach((value) => {
      const index = Math.min(counts.length - 1, Math.max(0, Math.floor((value - min) / binSize)));
      counts[index] += 1;
    });

    const gaussian = bins.map((value) => {
      if (!stdDev || !count) return 0;
      const x = value + binSize / 2;
      const density = Math.exp(-0.5 * ((x - mean) / stdDev) ** 2) /
        (stdDev * Math.sqrt(2 * Math.PI));
      return density * count * binSize;
    });

    return {
      labels: bins.map((value) => String(value + binSize / 2)),
      actual: counts,
      expected: gaussian,
      stats: { mean, stdDev, count },
    };
  }, [config.gaussianMax, config.gaussianMin, values]);

  return (
    <section className="kmean-panel kmean-distribution">
      <div className="kmean-panel-heading">
        <div>
          <p className="kmean-kicker">Phân bố</p>
          <h2>Gaussian · {stats.count} kỳ gần nhất</h2>
          <p className="kmean-helper">Đường xanh là tần suất thực tế, đường đỏ là phân bố kỳ vọng.</p>
        </div>
        <div className="kmean-stat-pair">
          <span>Trung bình<strong>{formatValue(stats.mean)}</strong></span>
          <span>Độ lệch<strong>{formatValue(stats.stdDev)}</strong></span>
        </div>
      </div>
      {stats.count > 0 ? (
        <ChartistLineChart
          className="kmean-distribution-chart"
          id="kmean-distribution"
          labels={labels}
          points={actual}
          secondaryPoints={expected}
        />
      ) : (
        <p className="kmean-helper">Chưa có dữ liệu để vẽ phân bố Gaussian.</p>
      )}
    </section>
  );
}

export function TestKmeanPage({ draws, config }) {
  const field = config.numbersField || "jackpot";
  const series = useMemo(
    () => draws.map((draw, index) => ({
      term: draw.term || String(index + 1),
      sum: sumForDraw(draw, field),
    })),
    [draws, field],
  );
  const averageSeries = useMemo(() => {
    let total = 0;
    return series.map((point, index) => {
      total += point.sum;
      return { term: point.term, value: total / (index + 1) };
    });
  }, [series]);
  const total = series.length;
  const initial = Math.max(1, total - config.defaultWindow + 1);
  const [sumRange, setSumRange] = useState({ start: initial, end: total });
  const [sumDraft, setSumDraft] = useState({ start: initial, end: total });
  const [avgRange, setAvgRange] = useState({ start: 1, end: Math.min(total, config.avgWindow) });
  const [avgDraft, setAvgDraft] = useState({ start: 1, end: Math.min(total, config.avgWindow) });
  const [showDistribution, setShowDistribution] = useState(false);

  const sumPoints = series.slice(sumRange.start - 1, sumRange.end);
  const averagePoints = averageSeries.slice(avgRange.start - 1, avgRange.end);
  const distributionValues = series
    .slice(Math.max(0, total - config.gaussianWindow))
    .map((point) => point.sum);

  const applySum = () => {
    const next = normalizeRange(sumDraft.start, sumDraft.end, total);
    setSumDraft(next);
    setSumRange(next);
  };
  const applyAverage = () => {
    const next = normalizeRange(avgDraft.start, avgDraft.end, total);
    setAvgDraft(next);
    setAvgRange(next);
  };
  const latestSum = (size) => {
    const next = { start: Math.max(1, total - size + 1), end: total };
    setSumDraft(next);
    setSumRange(next);
  };
  const latestAverage = (size) => {
    const next = { start: Math.max(1, total - size + 1), end: total };
    setAvgDraft(next);
    setAvgRange(next);
  };

  return (
    <>
      <Head><title>{config.title}</title></Head>
      <main className="test-kmean-page">
        <TestToolHeader
          active="kmean"
          config={config}
          totalLabel={`${total.toLocaleString("vi-VN")} kỳ quay · tổng số và xu hướng trung bình`}
        />

        <section className="kmean-panel kmean-intro">
          <div>
            <p className="kmean-kicker">Phân tích tổng</p>
            <h2>{config.heading}</h2>
            <p className="kmean-helper">Theo dõi tổng các số mỗi kỳ, đường ngưỡng và trung bình tích lũy trực tiếp từ Supabase.</p>
          </div>
          <button className="kmean-ghost" onClick={() => setShowDistribution((visible) => !visible)} type="button">
            {showDistribution ? "Ẩn Gaussian" : "Xem Gaussian"}
          </button>
        </section>

        {showDistribution && <DistributionChart config={config} values={distributionValues} />}

        <section className="kmean-panel">
          <div className="kmean-panel-heading">
            <div>
              <p className="kmean-kicker">Tổng mỗi kỳ</p>
              <h2>Sum of each draw</h2>
            </div>
            <span className="kmean-threshold">Ngưỡng {config.threshold}</span>
          </div>
          <RangeControls
            draft={sumDraft}
            onApply={applySum}
            onLatest={latestSum}
            range={sumRange}
            setDraft={setSumDraft}
            total={total}
          />
          <ChartistLineChart
            className="kmean-sum-chart"
            id="kmean-sum"
            labels={sumPoints.map((point) => point.term)}
            points={sumPoints.map((point) => point.sum)}
            threshold={config.threshold}
          />
        </section>

        <section className="kmean-panel">
          <div className="kmean-panel-heading">
            <div>
              <p className="kmean-kicker">Trung bình tích lũy</p>
              <h2>Average of sum</h2>
            </div>
            <span className="kmean-threshold">Hiện tại {formatValue(averageSeries.at(-1)?.value || 0)}</span>
          </div>
          <RangeControls
            draft={avgDraft}
            onApply={applyAverage}
            onLatest={latestAverage}
            range={avgRange}
            setDraft={setAvgDraft}
            total={total}
          />
          <ChartistLineChart
            className="kmean-average-chart"
            id="kmean-average"
            labels={averagePoints.map((point) => point.term)}
            points={averagePoints.map((point) => point.value)}
            threshold={config.threshold}
          />
        </section>
      </main>

      <style jsx>{`
        .test-kmean-page {
          --ink: #102a2a; --muted: #607272; --line: #dce7e5; --soft: #f2f7f6;
          --brand: #155e5b; --brand-dark: #0d4644;
          box-sizing: border-box; min-height: 100vh; padding: clamp(16px, 3vw, 36px);
          background: #eef4f3; color: var(--ink); font-family: Inter, ui-sans-serif, system-ui, sans-serif;
        }
        .test-kmean-page :global(.toolHeader), .kmean-panel { width: min(1440px, 100%); margin-right: auto; margin-left: auto; }
        .kmean-panel { box-sizing: border-box; margin-bottom: 16px; border: 1px solid var(--line); border-radius: 16px; padding: clamp(16px, 2.4vw, 24px); background: white; box-shadow: 0 12px 32px rgba(16,42,42,.05); }
        .kmean-intro, .kmean-panel-heading { display: flex; align-items: center; justify-content: space-between; gap: 18px; }
        h2, p { margin: 0; } h2 { font-size: clamp(19px, 2.3vw, 27px); letter-spacing: -.025em; }
        .kmean-kicker { margin-bottom: 5px; color: var(--brand); font-size: 12px; font-weight: 900; letter-spacing: .1em; text-transform: uppercase; }
        .kmean-helper { max-width: 760px; margin-top: 7px; color: var(--muted); line-height: 1.5; }
        .kmean-primary, .kmean-ghost, .kmean-presets button { border: 0; border-radius: 10px; font: inherit; font-weight: 850; cursor: pointer; }
        .kmean-primary { min-height: 44px; padding: 10px 20px; background: var(--brand); color: white; }
        .kmean-primary:hover { background: var(--brand-dark); }
        .kmean-ghost { flex: 0 0 auto; min-height: 44px; border: 1px solid var(--line); padding: 10px 16px; background: var(--soft); color: var(--brand-dark); }
        .kmean-threshold { flex: 0 0 auto; border-radius: 99px; padding: 8px 12px; background: #fff1f1; color: #a63d3d; font-size: 13px; font-weight: 900; }
        .kmean-range-controls { display: grid; grid-template-columns: minmax(130px, 190px) minmax(130px, 190px) auto 1fr; align-items: end; gap: 12px; margin: 20px 0 11px; }
        label { display: grid; gap: 7px; color: var(--muted); font-size: 13px; font-weight: 850; }
        input { box-sizing: border-box; width: 100%; min-height: 44px; border: 1px solid #b9cac7; border-radius: 10px; padding: 9px 12px; color: var(--ink); font: inherit; font-weight: 800; outline: none; }
        input:focus { border-color: var(--brand); box-shadow: 0 0 0 3px rgba(21,94,91,.12); }
        .kmean-range-controls p { align-self: center; color: var(--muted); font-size: 13px; font-weight: 750; }
        .kmean-presets { display: flex; flex-wrap: wrap; gap: 8px; margin-bottom: 15px; }
        .kmean-presets button { border: 1px solid var(--line); padding: 8px 11px; background: var(--soft); color: var(--brand-dark); font-size: 13px; }
        .kmean-presets button:hover, .kmean-ghost:hover { border-color: var(--brand); background: #e5f0ee; }
        :global(.kmean-chart-scroll) { width: 100%; overflow-x: auto; padding-bottom: 6px; -webkit-overflow-scrolling: touch; }
        :global(.kmean-chart) { height: 390px; }
        :global(.kmean-chart .ct-line) { fill: none; stroke: #208d87; stroke-width: 2.5px; }
        :global(.kmean-chart .ct-point) { stroke: #208d87; stroke-width: 6px; stroke-linecap: round; }
        :global(.kmean-chart .ct-series-b .ct-line) { stroke: #bb4b4b; stroke-width: 2px; stroke-dasharray: 7px 5px; }
        :global(.kmean-chart .ct-series-b .ct-point) { display: none; }
        :global(.kmean-chart .ct-grid) { stroke: #e2ecea; stroke-dasharray: 3px; }
        :global(.kmean-chart .ct-label) { fill: #607272; color: #607272; font-size: 11px; font-weight: 700; }
        .kmean-distribution { background: #fcfefd; }
        .kmean-stat-pair { display: flex; gap: 8px; }
        .kmean-stat-pair span { display: grid; gap: 2px; border-radius: 10px; padding: 8px 11px; background: var(--soft); color: var(--muted); font-size: 11px; font-weight: 750; }
        .kmean-stat-pair strong { color: var(--brand-dark); font-size: 16px; }
        :global(.kmean-distribution-chart) { height: 255px; }
        :global(.kmean-gaussian-chart) { height: 220px; margin-top: -8px; }
        :global(.kmean-gaussian-chart .ct-line) { stroke: #bb4b4b; }
        :global(.kmean-gaussian-chart .ct-point) { stroke: #bb4b4b; }
        @media (max-width: 720px) {
          .test-kmean-page { padding: 12px; }
          .kmean-intro, .kmean-panel-heading { align-items: flex-start; flex-direction: column; }
          .kmean-range-controls { grid-template-columns: 1fr 1fr; }
          .kmean-primary { grid-column: 1 / -1; }
          .kmean-range-controls p { grid-column: 1 / -1; margin: 0; }
          :global(.kmean-chart) { height: 315px; }
          .kmean-stat-pair { width: 100%; }
          .kmean-stat-pair span { flex: 1; }
        }
      `}</style>
    </>
  );
}
