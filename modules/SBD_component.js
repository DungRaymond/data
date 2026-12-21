import React, { useMemo, useState } from "react";

const EMPTY_DATA = [["no data"]];

const styles = {
  shell: {
    maxWidth: "1920px",
    width: "100%",
    margin: "0 auto",
    padding: "clamp(12px, 2vw, 20px)",
    fontFamily: "Helvetica",
    fontWeight: "bold",
    boxSizing: "border-box",
  },
  metrics: {
    display: "grid",
    gridTemplateColumns: "repeat(auto-fit, minmax(150px, 1fr))",
    gap: "20px",
    marginBottom: "30px",
  },
  metricCard: {
    background: "white",
    border: "1px solid #e5e7eb",
    borderRadius: "8px",
    padding: "20px",
    textAlign: "center",
  },
  panel: {
    background: "white",
    border: "1px solid #e5e7eb",
    borderRadius: "8px",
    padding: "20px",
    marginBottom: "30px",
  },
  table: {
    width: "100%",
    minWidth: "640px",
    borderCollapse: "collapse",
  },
  tableWrap: {
    overflowX: "auto",
    WebkitOverflowScrolling: "touch",
  },
  th: {
    padding: "16px",
    textAlign: "left",
    borderBottom: "1px solid #e5e7eb",
    fontSize: "16px",
  },
  td: {
    padding: "16px",
    fontSize: "16px",
  },
  tab: {
    padding: "16px 28px",
    border: "none",
    cursor: "pointer",
    fontWeight: "500",
    fontSize: "16px",
  },
  footer: {
    marginTop: "30px",
    padding: "20px",
    backgroundColor: "#f9fafb",
    borderRadius: "8px",
    display: "grid",
    gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))",
    gap: "15px",
  },
};

const getBadgeColor = (frequency) => {
  if (frequency >= 5) return "#dc2626";
  if (frequency >= 4) return "#ea580c";
  if (frequency >= 3) return "#2563eb";
  return "#6b7280";
};

const countNumbers = (rows) =>
  rows.reduce((acc, row) => {
    row.forEach((number) => {
      acc[number] = (acc[number] || 0) + 1;
    });
    return acc;
  }, {});

const sortByFrequency = (numbers) =>
  Object.entries(numbers).sort((a, b) => b[1] - a[1]);

const MetricCard = ({ label, value, color }) => (
  <div style={styles.metricCard}>
    <div style={{ fontSize: "28px", fontWeight: "bold", color }}>{value}</div>
    <div style={{ color: "#6b7280", fontSize: "16px" }}>{label}</div>
  </div>
);

const NumberBadge = ({ number, count }) => (
  <span
    style={{
      backgroundColor: getBadgeColor(count),
      color: "white",
      padding: "6px 14px",
      borderRadius: "20px",
      fontSize: "16px",
      fontWeight: "500",
    }}
  >
    {number} ({count}x)
  </span>
);

const FrequencyRows = ({ rows, totalSets, duplicatesOnly }) => (
  <tbody>
    {rows.map(([number, count]) => {
      const percentage = totalSets ? ((count / totalSets) * 100).toFixed(1) : "0.0";
      const isDuplicate = count > 1;
      const extraOccurrences = count - 1;

      return (
        <tr
          key={number}
          style={{
            backgroundColor: !duplicatesOnly && isDuplicate ? "#fef3c7" : "white",
            borderBottom: "1px solid #f3f4f6",
          }}
        >
          <td style={styles.td}>
            <span
              style={{
                backgroundColor: isDuplicate ? "#dbeafe" : "#d1fae5",
                color: isDuplicate ? "#2563eb" : "#065f46",
                padding: "4px 10px",
                borderRadius: "4px",
              }}
            >
              {number}
            </span>
          </td>
          <td style={{ ...styles.td, fontWeight: isDuplicate ? "bold" : "500" }}>
            {count} {count === 1 ? "time" : "times"}
          </td>
          <td style={{ ...styles.td, color: "#6b7280" }}>{percentage}%</td>
          <td
            style={{
              ...styles.td,
              color: duplicatesOnly && extraOccurrences > 2 ? "#dc2626" : "#6b7280",
              fontWeight: duplicatesOnly && extraOccurrences > 2 ? "bold" : "normal",
            }}
          >
            {duplicatesOnly ? `+${extraOccurrences}` : isDuplicate ? "Duplicate" : "Unique"}
          </td>
        </tr>
      );
    })}
  </tbody>
);

const DuplicateNumberAnalyzer = ({ sbd }) => {
  const [activeTab, setActiveTab] = useState("duplicates");
  const hasData = Array.isArray(sbd) && sbd.length > 0;
  const data = useMemo(() => (hasData ? sbd : []), [hasData, sbd]);

  const analysis = useMemo(() => {
    const allNumbers = countNumbers(data);
    const duplicates = Object.fromEntries(
      Object.entries(allNumbers).filter(([, count]) => count > 1),
    );

    return {
      allNumbers,
      duplicates,
      sortedAllNumbers: sortByFrequency(allNumbers),
      sortedDuplicates: sortByFrequency(duplicates),
      uniqueNumbers: Object.keys(allNumbers).length,
    };
  }, [data]);

  if (!hasData) {
    return (
      <div style={styles.shell}>
        <div style={styles.panel}>
          <p style={{ margin: 0, color: "#6b7280", fontSize: "16px" }}>
            No draw sets found for this sum.
          </p>
        </div>
      </div>
    );
  }

  const duplicateCount = Object.keys(analysis.duplicates).length;
  const duplicateRate = analysis.uniqueNumbers
    ? ((duplicateCount / analysis.uniqueNumbers) * 100).toFixed(1)
    : "0.0";
  const totalAppearances = analysis.sortedAllNumbers.reduce(
    (sum, [, count]) => sum + count,
    0,
  );
  const avgAppearances = analysis.uniqueNumbers
    ? (totalAppearances / analysis.uniqueNumbers).toFixed(1)
    : "0.0";
  const activeRows =
    activeTab === "duplicates"
      ? analysis.sortedDuplicates
      : analysis.sortedAllNumbers;

  return (
    <div style={styles.shell}>
      <div style={styles.metrics}>
        <MetricCard label="Total Sets" value={data.length} color="#2563eb" />
        <MetricCard label="Duplicates" value={duplicateCount} color="#dc2626" />
        <MetricCard label="Unique Numbers" value={analysis.uniqueNumbers} color="#059669" />
        <MetricCard label="Duplicate Rate" value={`${duplicateRate}%`} color="#ea580c" />
      </div>

      <div style={styles.panel}>
        <h3 style={{ fontSize: "22px", color: "#2563eb", marginBottom: "15px" }}>
          Duplicate Numbers Overview
        </h3>
        <div style={{ display: "flex", flexWrap: "wrap", gap: "8px" }}>
          {analysis.sortedDuplicates.map(([number, count]) => (
            <NumberBadge number={number} count={count} key={number} />
          ))}
        </div>
      </div>

      <div style={{ background: "white", border: "1px solid #e5e7eb", borderRadius: "8px" }}>
        <div style={{ borderBottom: "1px solid #e5e7eb" }}>
          {[
            ["duplicates", "Duplicate Numbers"],
            ["all", "All Numbers"],
          ].map(([tab, label], index) => (
            <button
              key={tab}
              onClick={() => setActiveTab(tab)}
              style={{
                ...styles.tab,
                borderRadius: index === 0 ? "8px 0 0 0" : 0,
                background: activeTab === tab ? "#2563eb" : "transparent",
                color: activeTab === tab ? "white" : "#6b7280",
              }}
            >
              {label}
            </button>
          ))}
        </div>

        <div style={{ padding: "20px" }}>
          <h4
            style={{
              fontSize: "20px",
              color: activeTab === "duplicates" ? "#2563eb" : "#059669",
              marginBottom: "15px",
            }}
          >
            {activeTab === "duplicates"
              ? "Detailed Frequency Analysis - Duplicates Only"
              : "Complete Number Frequency Analysis"}
          </h4>

          <div style={styles.tableWrap}>
            <table style={styles.table}>
              <thead>
                <tr style={{ backgroundColor: "#f9fafb" }}>
                  <th style={styles.th}>Number</th>
                  <th style={styles.th}>Frequency</th>
                  <th style={styles.th}>Percentage</th>
                  <th style={styles.th}>
                    {activeTab === "duplicates" ? "Extra Occurrences" : "Type"}
                  </th>
                </tr>
              </thead>
              <FrequencyRows
                rows={activeRows}
                totalSets={data.length}
                duplicatesOnly={activeTab === "duplicates"}
              />
            </table>
          </div>
        </div>
      </div>

      <div style={styles.footer}>
        <div style={{ fontSize: "16px", color: "#6b7280" }}>
          <strong>Most Frequent:</strong> {analysis.sortedAllNumbers[0]?.[0] || "N/A"} (
          {analysis.sortedAllNumbers[0]?.[1] || 0} occurrences)
        </div>
        <div style={{ fontSize: "16px", color: "#6b7280" }}>
          <strong>Unique Numbers:</strong> {analysis.uniqueNumbers - duplicateCount} (appear
          only once)
        </div>
        <div style={{ fontSize: "16px", color: "#6b7280" }}>
          <strong>Avg Appearances:</strong> {avgAppearances}x
        </div>
      </div>
    </div>
  );
};

export default DuplicateNumberAnalyzer;
