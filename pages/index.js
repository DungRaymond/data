import Head from "next/head";
import { useEffect, useRef, useState } from "react";

function formatCopyText(game) {
  const main = game.numbers.map((b) => b.label).join(" ");
  const body = game.special ? `${main}-${game.special.label}` : main;
  return `momo ${game.code} k1 s ${body}`;
}

function formatUpdatedAt(isoString) {
  if (!isoString) return "";
  try {
    return new Date(isoString).toLocaleString("vi-VN", {
      timeZone: "Asia/Bangkok",
      hour12: false,
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  } catch {
    return isoString;
  }
}

export default function PredictionLandingPage() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [copiedCode, setCopiedCode] = useState(null);
  const copyTimerRef = useRef(null);

  const loadPredictions = async () => {
    setLoading(true);
    setError("");
    try {
      const response = await fetch("/api/predictions");
      if (!response.ok) {
        throw new Error(`HTTP ${response.status}`);
      }
      const payload = await response.json();
      setData(payload);
    } catch {
      setError("Không thể tải dữ liệu dự đoán từ máy chủ.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadPredictions();
    return () => {
      if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
    };
  }, []);

  const handleCopy = async (game) => {
    try {
      await navigator?.clipboard?.writeText(formatCopyText(game));
      setCopiedCode(game.code);
      if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
      copyTimerRef.current = setTimeout(() => setCopiedCode(null), 1800);
    } catch {
      // Ignore if clipboard API is unavailable
    }
  };

  const games = data?.games || [];
  const updatedLabel = formatUpdatedAt(data?.generatedAt);

  return (
    <>
      <Head>
        <title>Bộ số đề xuất · Vietlott 5/35 · 6/45 · 6/55</title>
        <meta
          name="description"
          content="Các bộ số đề xuất chưa từng xuất hiện trong lịch sử theo mô hình Stage 1, chu kỳ ngắn 50–75 kỳ và bù lệch DOM/COV."
        />
      </Head>

      <main className="page">
        <header className="hero">
          <div className="hero-copy">
            <p className="eyebrow">Stage 1 + Chu kỳ ngắn (50–75 kỳ) · Cặp &amp; Bộ ba nổi trội</p>
            <h1>Bộ số đề xuất</h1>
            <p className="subtitle">
              Nuôi bền vững bộ số chưa từng xuất hiện theo trọng số toàn lịch sử kết hợp chu kỳ 50–75 kỳ gần nhất và cặp/bộ ba nổi trội; chỉ đánh giá lại các số vừa trúng. Riêng số đặc biệt 5/35 dự đoán mới mỗi kỳ bằng NN.
            </p>
          </div>
          {updatedLabel && (
            <div className="updated-pill" aria-label="Thời gian cập nhật">
              <span>Cập nhật</span>
              <strong>{updatedLabel}</strong>
            </div>
          )}
        </header>

        <section className="legend" aria-label="Chú thích vai trò số">
          <span className="legend-item">
            <i className="dot dot-dom" />
            <strong>DOM</strong> tần suất nổi trội khối gần nhất
          </span>
          <span className="legend-item">
            <i className="dot dot-cov" />
            <strong>COV</strong> bù phủ thiếu trong khối
          </span>
          <span className="legend-item">
            <i className="dot dot-sp" />
            <strong>ĐB</strong> số đặc biệt 5/35 (NN dự đoán mới)
          </span>
        </section>

        {loading ? (
          <section className="cards-grid" aria-busy="true">
            {[0, 1, 2].map((idx) => (
              <div className="card skeleton-card" key={idx}>
                <div className="skeleton-line wide" />
                <div className="skeleton-box" />
                <div className="skeleton-line" />
              </div>
            ))}
          </section>
        ) : error ? (
          <section className="error-box" role="alert">
            <h2>Không thể tải bộ số đề xuất</h2>
            <p>{error}</p>
            <button type="button" className="retry-button" onClick={loadPredictions}>
              Thử lại
            </button>
          </section>
        ) : (
          <section className="cards-grid">
            {games.map((game) => (
              <article className="card" key={game.code}>
                <div className="card-head">
                  <div>
                    <div className="title-row">
                      <h2>{game.title}</h2>
                      <span className="schedule-pill">{game.schedule}</span>
                    </div>
                    <p className="card-sub">{game.subtitle}</p>
                  </div>
                  <div className="draw-meta">
                    <span className="draw-term">Kỳ #{game.latestDraw.term}</span>
                    <span className="draw-date">
                      {game.latestDraw.date} · {game.totalDraws.toLocaleString("vi-VN")} kỳ
                    </span>
                  </div>
                </div>

                <div className="primary-set">
                  <div className="set-label-row">
                    <span className="set-kicker">Bộ số chính đề xuất</span>
                    <div className="set-actions">
                      <span className="score-badge">
                        Điểm {game.comboScore.toFixed(4)}
                        {game.roleSplit ? ` · DOM/COV ${game.roleSplit}` : ""} · {game.scheme} B{game.blockSizes.join("+")}
                      </span>
                      <button
                        type="button"
                        className="copy-button"
                        onClick={() => handleCopy(game)}
                        aria-label={`Sao chép bộ số ${game.title}`}
                      >
                        {copiedCode === game.code ? "Đã chép ✓" : "Sao chép"}
                      </button>
                    </div>
                  </div>

                  <div className="balls-row">
                    {game.numbers.map((ball) => (
                      <div className="ball-wrap" key={ball.label}>
                        <span
                          className={`ball ${
                            ball.role === "DOM" ? "ball-dom" : "ball-cov"
                          }`}
                        >
                          {ball.label}
                        </span>
                        <span
                          className={`role-tag ${
                            ball.role === "DOM" ? "role-dom" : "role-cov"
                          }`}
                        >
                          {ball.role}
                        </span>
                      </div>
                    ))}

                    {game.special && (
                      <>
                        <span className="plus-divider" aria-hidden="true">
                          +
                        </span>
                        <div className="ball-wrap">
                          <span className="ball ball-sp">{game.special.label}</span>
                          <span className="role-tag role-sp">
                            ĐB
                            {game.special.prob != null
                              ? ` ${(game.special.prob * 100).toFixed(1)}%`
                              : ""}
                          </span>
                        </div>
                      </>
                    )}
                  </div>
                </div>

                <div className="metrics-strip">
                  <div className="metric">
                    <span className="metric-label">Đang nuôi</span>
                    <strong>{game.stats.drawsHeld} kỳ</strong>
                  </div>
                  <div className="metric">
                    <span className="metric-label">Khởi tạo kỳ</span>
                    <strong>#{game.stats.createdAtTerm}</strong>
                  </div>
                  <div className="metric">
                    <span className="metric-label">Lượt trúng số</span>
                    <strong>{game.stats.totalMainHits}</strong>
                  </div>
                  <div className="metric">
                    <span className="metric-label">Đã thay số</span>
                    <strong>{game.stats.replacementsCount}</strong>
                  </div>
                </div>

                {game.lastEvent && (
                  <div className="event-bar">
                    <span className="event-label">
                      Đánh giá gần nhất (#{game.lastEvent.term} · {game.lastEvent.date}):
                    </span>{" "}
                    <span>
                      Trúng{" "}
                      <strong>
                        {Array.isArray(game.lastEvent.hitDetails) &&
                        game.lastEvent.hitDetails.length > 0
                          ? game.lastEvent.hitDetails
                              .map((h) => (h.role ? `${h.label} (${h.role})` : h.label))
                              .join(", ")
                          : game.lastEvent.hits.join(", ")}
                      </strong>
                      {game.lastEvent.spHit ? " · Trúng ĐB" : ""}
                      {game.lastEvent.replaced.length > 0
                        ? ` → Thay ${game.lastEvent.replaced.join(", ")}`
                        : " → Giữ nguyên bộ số"}
                    </span>
                  </div>
                )}

                {game.roleHitQuant && (
                  <div className="quant-box">
                    <p className="alts-title">Định lượng số Trội (DOM) / Chìm (COV) đã trúng</p>
                    {game.roleHitQuant.ticket && (
                      <div className="quant-row">
                        <div className="quant-head">
                          <span>Vé đang nuôi ({game.roleHitQuant.ticket.trackedDraws} kỳ)</span>
                          <span className="quant-nums">
                            DOM <b>{game.roleHitQuant.ticket.domHits}</b> ({game.roleHitQuant.ticket.domRatePct}%/lượt · x{game.roleHitQuant.ticket.domLift})
                            {" · "}
                            COV <b>{game.roleHitQuant.ticket.covHits}</b> ({game.roleHitQuant.ticket.covRatePct}%/lượt · x{game.roleHitQuant.ticket.covLift})
                          </span>
                        </div>
                        <div className="quant-bar" aria-hidden="true">
                          <span
                            className="quant-seg-dom"
                            style={{
                              width: `${
                                game.roleHitQuant.ticket.totalHits > 0
                                  ? game.roleHitQuant.ticket.domHitSharePct
                                  : 50
                              }%`,
                            }}
                          />
                          <span
                            className="quant-seg-cov"
                            style={{
                              width: `${
                                game.roleHitQuant.ticket.totalHits > 0
                                  ? game.roleHitQuant.ticket.covHitSharePct
                                  : 50
                              }%`,
                            }}
                          />
                        </div>
                      </div>
                    )}
                    {game.roleHitQuant.pool && (
                      <div className="quant-row">
                        <div className="quant-head">
                          <span>
                            Kho nổ {game.roleHitQuant.pool.windowSize} kỳ qua
                            {game.roleHitQuant.pool.targetSplit && (
                              <strong className="quant-target">
                                {" "}· Bù lệch → ưu tiên {game.roleHitQuant.pool.targetSplit}
                              </strong>
                            )}
                          </span>
                          <span className="quant-nums">
                            DOM <b>{game.roleHitQuant.pool.domHits}</b>/{game.roleHitQuant.pool.totalBalls} ({game.roleHitQuant.pool.domHitSharePct}% · x{game.roleHitQuant.pool.domLift})
                            {" · "}
                            COV <b>{game.roleHitQuant.pool.covHits}</b>/{game.roleHitQuant.pool.totalBalls} ({game.roleHitQuant.pool.covHitSharePct}% · x{game.roleHitQuant.pool.covLift})
                          </span>
                        </div>
                        {Array.isArray(game.roleHitQuant.pool.splits) &&
                          game.roleHitQuant.pool.splits.length > 0 && (
                            <div className="period-chips">
                              {(game.roleHitQuant.pool.splits.some((s) => s.isCore !== undefined)
                                ? game.roleHitQuant.pool.splits.filter((s) => s.isCore)
                                : game.roleHitQuant.pool.splits
                              ).map((sp) => {
                                const targetLabel =
                                  game.roleHitQuant.pool.targetSplit ||
                                  game.roleHitQuant.pool.dominantSplit;
                                const hasExp = typeof sp.expected === "number";
                                const diffText =
                                  typeof sp.diff === "number"
                                    ? ` (${sp.diff >= 0 ? "+" : ""}${sp.diff})`
                                    : "";
                                return (
                                  <span
                                    className={`chip ${
                                      sp.label === targetLabel ? "chip-split-top" : "chip-split"
                                    }`}
                                    key={`sp-${sp.label}`}
                                  >
                                    {sp.label}{" "}
                                    <b>
                                      {hasExp ? `${sp.count}/${sp.expected}${diffText}` : `${sp.pct}%`}
                                    </b>
                                  </span>
                                );
                              })}
                            </div>
                          )}
                      </div>
                    )}
                  </div>
                )}

                {game.periodHighlights && (
                  <div className="period-box">
                    <p className="alts-title">
                      Nổi trội trong {game.periodHighlights.windowSize} kỳ gần nhất
                    </p>
                    <div className="period-chips">
                      {game.periodHighlights.topPairs.slice(0, 3).map((p) => (
                        <span className="chip chip-pair" key={`p-${p.label}`}>
                          Cặp {p.label} <b>({p.count}x)</b>
                        </span>
                      ))}
                      {game.periodHighlights.topTriplets.slice(0, 2).map((t) => (
                        <span className="chip chip-trip" key={`t-${t.label}`}>
                          Bộ ba {t.label} <b>({t.count}x)</b>
                        </span>
                      ))}
                    </div>
                  </div>
                )}

                {game.alternatives.length > 0 && (
                  <div className="alts">
                    <p className="alts-title">Phương án phụ (chưa xuất hiện)</p>
                    <div className="alts-list">
                      {game.alternatives.map((alt, idx) => (
                        <div className="alt-row" key={idx}>
                          <span className="alt-rank">
                            #{idx + 2}
                            {alt.roleSplit ? ` · ${alt.roleSplit}` : ""}
                          </span>
                          <div className="alt-balls">
                            {alt.numbers.map((b) => (
                              <span
                                className={`mini-ball ${
                                  b.role === "DOM" ? "mini-dom" : "mini-cov"
                                }`}
                                key={b.label}
                              >
                                {b.label}
                              </span>
                            ))}
                            {game.special && (
                              <span className="mini-ball mini-sp">
                                +{game.special.label}
                              </span>
                            )}
                          </div>
                          <span className="alt-score">{alt.score.toFixed(4)}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                <div className="card-foot">
                  <span className="latest-result">
                    Kỳ gần nhất: {game.latestDraw.main.join(" - ")}
                    {game.latestDraw.special ? ` | ĐB ${game.latestDraw.special}` : ""}
                  </span>
                </div>
              </article>
            ))}
          </section>
        )}

        <footer className="disclaimer">
          <strong>Lưu ý thống kê:</strong> Các bộ số trên được chọn từ tổ hợp chưa từng xuất hiện trong lịch sử theo mô hình trọng số Stage 1 + chu kỳ ngắn 50–75 kỳ và cặp/bộ ba nổi trội (riêng số đặc biệt Lotto 5/35 dự đoán mới mỗi kỳ bằng NN). Mỗi kỳ quay xổ số là độc lập và ngẫu nhiên đều — hệ thống chỉ mang tính minh họa thống kê, không làm tăng xác suất trúng thưởng hay kỳ vọng lợi nhuận lý thuyết.
        </footer>
      </main>

      <style jsx>{`
        .page {
          min-height: 100vh;
          padding: clamp(20px, 4vw, 44px) clamp(14px, 3vw, 28px);
          background: linear-gradient(180deg, #f8fafc 0%, #eef2f6 100%);
          color: #0f172a;
          font-family: Inter, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI",
            Roboto, Arial, sans-serif;
        }
        .hero,
        .legend,
        .cards-grid,
        .error-box,
        .disclaimer {
          width: min(1160px, 100%);
          margin-right: auto;
          margin-left: auto;
        }
        .hero {
          display: flex;
          align-items: flex-start;
          justify-content: space-between;
          gap: 18px;
          margin-bottom: 18px;
        }
        .hero-copy {
          max-width: 720px;
        }
        .eyebrow {
          margin: 0 0 6px;
          color: #0f766e;
          font-size: 12px;
          font-weight: 800;
          letter-spacing: 0.08em;
          text-transform: uppercase;
        }
        h1 {
          margin: 0 0 8px;
          font-size: clamp(28px, 5vw, 44px);
          letter-spacing: -0.03em;
          line-height: 1.06;
        }
        .subtitle {
          margin: 0;
          color: #475569;
          font-size: 14px;
          line-height: 1.55;
        }
        .updated-pill {
          flex-shrink: 0;
          display: flex;
          flex-direction: column;
          align-items: flex-end;
          gap: 2px;
          padding: 10px 14px;
          border: 1px solid #dbe3ec;
          border-radius: 12px;
          background: #ffffff;
          box-shadow: 0 2px 8px rgba(15, 23, 42, 0.04);
        }
        .updated-pill span {
          font-size: 11px;
          font-weight: 700;
          text-transform: uppercase;
          letter-spacing: 0.06em;
          color: #64748b;
        }
        .updated-pill strong {
          font-size: 13px;
          color: #0f172a;
          font-variant-numeric: tabular-nums;
        }
        .legend {
          display: flex;
          flex-wrap: wrap;
          gap: 10px 20px;
          margin-bottom: 20px;
          padding: 10px 14px;
          border: 1px solid #e2e8f0;
          border-radius: 10px;
          background: rgba(255, 255, 255, 0.78);
          font-size: 13px;
          color: #334155;
        }
        .legend-item {
          display: inline-flex;
          align-items: center;
          gap: 7px;
        }
        .dot {
          display: inline-block;
          width: 10px;
          height: 10px;
          border-radius: 999px;
        }
        .dot-dom {
          background: #0f766e;
        }
        .dot-cov {
          background: #4338ca;
        }
        .dot-sp {
          background: #d97706;
        }
        .cards-grid {
          display: grid;
          grid-template-columns: repeat(auto-fit, minmax(330px, 1fr));
          gap: 18px;
        }
        .card {
          display: flex;
          flex-direction: column;
          gap: 14px;
          padding: 20px;
          border: 1px solid #dbe3ec;
          border-radius: 16px;
          background: #ffffff;
          box-shadow: 0 4px 16px rgba(15, 23, 42, 0.05);
        }
        .skeleton-card {
          min-height: 360px;
        }
        .skeleton-line {
          height: 18px;
          border-radius: 8px;
          background: #e2e8f0;
          width: 70%;
        }
        .skeleton-line.wide {
          width: 90%;
          height: 28px;
        }
        .skeleton-box {
          height: 110px;
          border-radius: 12px;
          background: #f1f5f9;
        }
        .card-head {
          display: flex;
          justify-content: space-between;
          align-items: flex-start;
          gap: 12px;
        }
        .title-row {
          display: flex;
          flex-wrap: wrap;
          align-items: center;
          gap: 8px;
        }
        h2 {
          margin: 0;
          font-size: 21px;
          letter-spacing: -0.02em;
        }
        .schedule-pill {
          padding: 3px 8px;
          border-radius: 999px;
          background: #f1f5f9;
          color: #475569;
          font-size: 11px;
          font-weight: 700;
        }
        .card-sub {
          margin: 4px 0 0;
          font-size: 12px;
          color: #64748b;
        }
        .draw-meta {
          display: flex;
          flex-direction: column;
          align-items: flex-end;
          text-align: right;
          flex-shrink: 0;
        }
        .draw-term {
          font-size: 12px;
          font-weight: 800;
          color: #0f172a;
        }
        .draw-date {
          font-size: 11px;
          color: #64748b;
        }
        .primary-set {
          padding: 16px 14px;
          border-radius: 12px;
          background: #f8fafc;
          border: 1px solid #e2e8f0;
        }
        .set-label-row {
          display: flex;
          flex-wrap: wrap;
          justify-content: space-between;
          align-items: center;
          gap: 8px;
          margin-bottom: 14px;
        }
        .set-kicker {
          font-size: 11px;
          font-weight: 800;
          letter-spacing: 0.06em;
          text-transform: uppercase;
          color: #475569;
        }
        .set-actions {
          display: flex;
          flex-wrap: wrap;
          align-items: center;
          gap: 6px;
        }
        .score-badge {
          font-size: 11px;
          font-weight: 700;
          color: #0f766e;
          background: #ccfbf1;
          padding: 3px 8px;
          border-radius: 999px;
        }
        .copy-button {
          border: 1px solid #cbd5e1;
          border-radius: 999px;
          padding: 3px 10px;
          background: #ffffff;
          color: #0f172a;
          font-size: 11px;
          font-weight: 700;
          cursor: pointer;
          transition: background 0.15s ease, border-color 0.15s ease;
        }
        .copy-button:hover {
          background: #f1f5f9;
          border-color: #94a3b8;
        }
        .balls-row {
          display: flex;
          flex-wrap: wrap;
          align-items: center;
          justify-content: center;
          gap: 10px 8px;
        }
        .ball-wrap {
          display: flex;
          flex-direction: column;
          align-items: center;
          gap: 5px;
        }
        .ball {
          display: inline-flex;
          align-items: center;
          justify-content: center;
          width: 46px;
          height: 46px;
          border-radius: 999px;
          font-size: 18px;
          font-weight: 800;
          letter-spacing: -0.02em;
          color: #ffffff;
          box-shadow: 0 3px 8px rgba(15, 23, 42, 0.16);
        }
        .ball-dom {
          background: linear-gradient(135deg, #0d9488 0%, #115e59 100%);
        }
        .ball-cov {
          background: linear-gradient(135deg, #4f46e5 0%, #3730a3 100%);
        }
        .ball-sp {
          background: linear-gradient(135deg, #f59e0b 0%, #b45309 100%);
        }
        .role-tag {
          font-size: 10px;
          font-weight: 800;
          letter-spacing: 0.04em;
        }
        .role-dom {
          color: #0f766e;
        }
        .role-cov {
          color: #4338ca;
        }
        .role-sp {
          color: #b45309;
        }
        .plus-divider {
          font-size: 18px;
          font-weight: 800;
          color: #94a3b8;
          margin: 0 2px 16px;
        }
        .metrics-strip {
          display: grid;
          grid-template-columns: repeat(4, minmax(0, 1fr));
          gap: 8px;
        }
        .metric {
          padding: 8px 10px;
          border-radius: 9px;
          background: #f8fafc;
          border: 1px solid #edf2f7;
          display: flex;
          flex-direction: column;
          gap: 2px;
        }
        .metric-label {
          font-size: 11px;
          color: #64748b;
        }
        .metric strong {
          font-size: 14px;
          color: #0f172a;
        }
        .event-bar {
          padding: 9px 12px;
          border-radius: 9px;
          background: #f0fdf4;
          border: 1px solid #bbf7d0;
          font-size: 12px;
          color: #14532d;
          line-height: 1.45;
        }
        .event-label {
          font-weight: 700;
        }
        .alts {
          padding-top: 2px;
        }
        .period-box {
          padding: 10px 12px;
          border-radius: 10px;
          background: #f8fafc;
          border: 1px solid #e2e8f0;
        }
        .quant-box {
          padding: 10px 12px;
          border-radius: 10px;
          background: #f8fafc;
          border: 1px solid #e2e8f0;
          display: grid;
          gap: 9px;
        }
        .quant-row {
          display: grid;
          gap: 5px;
        }
        .quant-head {
          display: flex;
          flex-wrap: wrap;
          justify-content: space-between;
          align-items: baseline;
          gap: 4px 10px;
          font-size: 11px;
          color: #475569;
        }
        .quant-nums {
          font-variant-numeric: tabular-nums;
          color: #0f172a;
        }
        .quant-target {
          color: #0f766e;
          font-weight: 700;
        }
        .quant-bar {
          display: flex;
          height: 6px;
          border-radius: 999px;
          overflow: hidden;
          background: #e2e8f0;
        }
        .quant-seg-dom {
          background: #0d9488;
        }
        .quant-seg-cov {
          background: #4f46e5;
        }
        .chip-split {
          background: #eef2f6;
          color: #475569;
        }
        .chip-split-top {
          background: #ccfbf1;
          color: #0f766e;
          border: 1px solid #99f6e4;
        }
        .period-chips {
          display: flex;
          flex-wrap: wrap;
          gap: 6px;
        }
        .chip {
          display: inline-flex;
          align-items: center;
          gap: 4px;
          padding: 4px 8px;
          border-radius: 7px;
          font-size: 11px;
          font-weight: 700;
          font-variant-numeric: tabular-nums;
        }
        .chip-pair {
          background: #e0f2fe;
          color: #0369a1;
        }
        .chip-trip {
          background: #fef3c7;
          color: #92400e;
        }
        .alts-title {
          margin: 0 0 8px;
          font-size: 11px;
          font-weight: 800;
          letter-spacing: 0.05em;
          text-transform: uppercase;
          color: #64748b;
        }
        .alts-list {
          display: grid;
          gap: 7px;
        }
        .alt-row {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 8px;
          padding: 7px 10px;
          border-radius: 9px;
          background: #f8fafc;
          border: 1px solid #e2e8f0;
        }
        .alt-rank {
          font-size: 11px;
          font-weight: 800;
          color: #64748b;
          min-width: 22px;
        }
        .alt-balls {
          display: flex;
          flex-wrap: wrap;
          gap: 5px;
          flex: 1;
        }
        .mini-ball {
          display: inline-flex;
          align-items: center;
          justify-content: center;
          min-width: 26px;
          height: 24px;
          padding: 0 5px;
          border-radius: 6px;
          font-size: 12px;
          font-weight: 800;
        }
        .mini-dom {
          background: #ccfbf1;
          color: #115e59;
        }
        .mini-cov {
          background: #e0e7ff;
          color: #3730a3;
        }
        .mini-sp {
          background: #fef3c7;
          color: #92400e;
        }
        .alt-score {
          font-size: 11px;
          font-weight: 700;
          color: #64748b;
          font-variant-numeric: tabular-nums;
        }
        .card-foot {
          margin-top: auto;
          padding-top: 10px;
          border-top: 1px solid #f1f5f9;
          font-size: 12px;
        }
        .latest-result {
          color: #64748b;
          font-variant-numeric: tabular-nums;
        }
        .error-box {
          padding: 24px;
          border-radius: 14px;
          background: #fef2f2;
          border: 1px solid #fecaca;
          color: #991b1b;
        }
        .retry-button {
          margin-top: 12px;
          border: 0;
          border-radius: 8px;
          padding: 9px 16px;
          background: #991b1b;
          color: #ffffff;
          font-weight: 700;
          cursor: pointer;
        }
        .disclaimer {
          margin-top: 24px;
          padding: 14px 16px;
          border-radius: 12px;
          background: rgba(255, 255, 255, 0.72);
          border: 1px solid #e2e8f0;
          font-size: 12px;
          line-height: 1.6;
          color: #475569;
        }
        @media (max-width: 640px) {
          .hero {
            flex-direction: column;
            align-items: stretch;
          }
          .updated-pill {
            align-items: flex-start;
          }
          .cards-grid {
            grid-template-columns: 1fr;
          }
          .card-head {
            flex-direction: column;
          }
          .draw-meta {
            align-items: flex-start;
            text-align: left;
          }
          .metrics-strip {
            grid-template-columns: repeat(2, minmax(0, 1fr));
          }
        }
      `}</style>
    </>
  );
}
