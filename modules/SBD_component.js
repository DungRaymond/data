import React, { useState, useEffect } from 'react';

const DuplicateNumberAnalyzer = ({ sbd }) => {
  const [duplicates, setDuplicates] = useState({});
  const [allNumbers, setAllNumbers] = useState({});
  const [activeTab, setActiveTab] = useState('duplicates');

  // Sample data for demonstration
  const data = sbd || [
    [1, 15, 23, 45, 67, 89],
    [2, 15, 34, 45, 78, 90],
    [3, 15, 25, 46, 67, 91],
    [4, 16, 23, 47, 68, 89],
    [5, 17, 24, 45, 69, 92]
  ];

  useEffect(() => {
    const numberCount = {};
    
    // Count occurrences of each number
    data.forEach(row => {
      row.forEach(num => {
        numberCount[num] = (numberCount[num] || 0) + 1;
      });
    });

    // Filter duplicates (numbers that appear more than once)
    const duplicateNumbers = {};
    Object.entries(numberCount).forEach(([num, count]) => {
      if (count > 1) {
        duplicateNumbers[num] = count;
      }
    });

    setDuplicates(duplicateNumbers);
    setAllNumbers(numberCount);
  }, [data]);

  const sortedDuplicates = Object.entries(duplicates).sort((a, b) => b[1] - a[1]);
  const sortedAllNumbers = Object.entries(allNumbers).sort((a, b) => b[1] - a[1]);
  const uniqueNumbers = Object.keys(allNumbers).length;
  const duplicateRate = ((Object.keys(duplicates).length / uniqueNumbers) * 100).toFixed(1);

  const getBadgeColor = (frequency) => {
    if (frequency >= 5) return '#dc2626'; // red
    if (frequency >= 4) return '#ea580c'; // orange
    if (frequency >= 3) return '#2563eb'; // blue
    return '#6b7280'; // gray
  };

  return (
    <div style={{ maxWidth: '1920px',width: '1600px', margin: '0 auto', padding: '20px', fontFamily: 'Helvetica', fontWeight: 'bold' }}>
      {/* Header */}
      <div style={{ textAlign: 'center', marginBottom: '30px' }}>
        {/* <h1 style={{ fontSize: '32px', fontWeight: 'bold', color: '#2563eb', marginBottom: '8px' }}>
          Lottery Numbers Analysis
        </h1> */}
        {/* <p style={{ color: '#6b7280', fontSize: '24px' }}>
          Statistical analysis of {data.length} number sets
        </p> */}
      </div>
      
      {/* Key Metrics */}
      <div style={{ 
        display: 'grid', 
        gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', 
        gap: '20px', 
        marginBottom: '30px' 
      }}>
        <div style={{ 
          background: 'white', 
          border: '1px solid #e5e7eb', 
          borderRadius: '8px', 
          padding: '20px', 
          textAlign: 'center' 
        }}>
          <div style={{ fontSize: '28px', fontWeight: 'bold', color: '#2563eb' }}>{data.length}</div>
          <div style={{ color: '#6b7280', fontSize: '16px' }}>Total Sets</div>
        </div>
        
        <div style={{ 
          background: 'white', 
          border: '1px solid #e5e7eb', 
          borderRadius: '8px', 
          padding: '20px', 
          textAlign: 'center' 
        }}>
          <div style={{ fontSize: '28px', fontWeight: 'bold', color: '#dc2626' }}>
            {Object.keys(duplicates).length}
          </div>
          <div style={{ color: '#6b7280', fontSize: '16px' }}>Duplicates</div>
        </div>
        
        <div style={{ 
          background: 'white', 
          border: '1px solid #e5e7eb', 
          borderRadius: '8px', 
          padding: '20px', 
          textAlign: 'center' 
        }}>
          <div style={{ fontSize: '28px', fontWeight: 'bold', color: '#059669' }}>{uniqueNumbers}</div>
          <div style={{ color: '#6b7280', fontSize: '16px' }}>Unique Numbers</div>
        </div>
        
        <div style={{ 
          background: 'white', 
          border: '1px solid #e5e7eb', 
          borderRadius: '8px', 
          padding: '20px', 
          textAlign: 'center' 
        }}>
          <div style={{ fontSize: '28px', fontWeight: 'bold', color: '#ea580c' }}>{duplicateRate}%</div>
          <div style={{ color: '#6b7280', fontSize: '16px' }}>Duplicate Rate</div>
        </div>
      </div>

      {/* Duplicate Numbers Overview */}
      <div style={{ 
        background: 'white', 
        border: '1px solid #e5e7eb', 
        borderRadius: '8px', 
        padding: '20px', 
        marginBottom: '30px' 
      }}>
        <h3 style={{ fontSize: '22px', fontWeight: 'bold', color: '#2563eb', marginBottom: '15px' }}>
          Duplicate Numbers Overview
        </h3>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
          {sortedDuplicates.map(([number, count]) => (
            <span
              key={number}
              style={{
                backgroundColor: getBadgeColor(count),
                color: 'white',
                padding: '6px 14px',
                borderRadius: '20px',
                fontSize: '16px',
                fontWeight: '500'
              }}
            >
              {number} ({count}×)
            </span>
          ))}
        </div>
      </div>

      {/* Tabs */}
      <div style={{ 
        background: 'white', 
        border: '1px solid #e5e7eb', 
        borderRadius: '8px' 
      }}>
        <div style={{ borderBottom: '1px solid #e5e7eb' }}>
          <button
            onClick={() => setActiveTab('duplicates')}
            style={{
              padding: '16px 28px',
              border: 'none',
              background: activeTab === 'duplicates' ? '#2563eb' : 'transparent',
              color: activeTab === 'duplicates' ? 'white' : '#6b7280',
              borderRadius: '8px 0 0 0',
              cursor: 'pointer',
              fontWeight: '500',
              fontSize: '16px'
            }}
          >
            Duplicate Numbers
          </button>
          <button
            onClick={() => setActiveTab('all')}
            style={{
              padding: '16px 28px',
              border: 'none',
              background: activeTab === 'all' ? '#2563eb' : 'transparent',
              color: activeTab === 'all' ? 'white' : '#6b7280',
              cursor: 'pointer',
              fontWeight: '500',
              fontSize: '16px'
            }}
          >
            All Numbers
          </button>
        </div>

        <div style={{ padding: '20px' }}>
          {activeTab === 'duplicates' ? (
            <>
              <h4 style={{ fontSize: '20px', fontWeight: 'bold', color: '#2563eb', marginBottom: '15px' }}>
                Detailed Frequency Analysis - Duplicates Only
              </h4>
              
              <table style={{ width: '100%', borderCollapse: 'collapse' }}>
                <thead>
                  <tr style={{ backgroundColor: '#f9fafb' }}>
                    <th style={{ padding: '16px', textAlign: 'left', borderBottom: '1px solid #e5e7eb', fontSize: '16px' }}>Number</th>
                    <th style={{ padding: '16px', textAlign: 'left', borderBottom: '1px solid #e5e7eb', fontSize: '16px' }}>Frequency</th>
                    <th style={{ padding: '16px', textAlign: 'left', borderBottom: '1px solid #e5e7eb', fontSize: '16px' }}>Percentage</th>
                    <th style={{ padding: '16px', textAlign: 'left', borderBottom: '1px solid #e5e7eb', fontSize: '16px' }}>Extra Occurrences</th>
                  </tr>
                </thead>
                <tbody>
                  {sortedDuplicates.map(([number, count]) => {
                    const percentage = ((count / data.length) * 100).toFixed(1);
                    const extraOccurrences = count - 1;
                    
                    return (
                      <tr key={number} style={{ borderBottom: '1px solid #f3f4f6' }}>
                        <td style={{ padding: '16px' }}>
                          <span style={{
                            backgroundColor: '#dbeafe',
                            color: '#2563eb',
                            padding: '4px 10px',
                            borderRadius: '4px',
                            fontSize: '16px'
                          }}>
                            {number}
                          </span>
                        </td>
                        <td style={{ padding: '16px', fontWeight: '500', fontSize: '16px' }}>{count} times</td>
                        <td style={{ padding: '16px', color: '#6b7280', fontSize: '16px' }}>{percentage}%</td>
                        <td style={{ 
                          padding: '16px',
                          color: extraOccurrences > 2 ? '#dc2626' : '#6b7280',
                          fontWeight: extraOccurrences > 2 ? 'bold' : 'normal',
                          fontSize: '16px'
                        }}>
                          +{extraOccurrences}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </>
          ) : (
            <>
              <h4 style={{ fontSize: '20px', fontWeight: 'bold', color: '#059669', marginBottom: '15px' }}>
                Complete Number Frequency Analysis
              </h4>
              
              <table style={{ width: '100%', borderCollapse: 'collapse' }}>
                <thead>
                  <tr style={{ backgroundColor: '#f9fafb' }}>
                    <th style={{ padding: '16px', textAlign: 'left', borderBottom: '1px solid #e5e7eb', fontSize: '16px' }}>Number</th>
                    <th style={{ padding: '16px', textAlign: 'left', borderBottom: '1px solid #e5e7eb', fontSize: '16px' }}>Frequency</th>
                    <th style={{ padding: '16px', textAlign: 'left', borderBottom: '1px solid #e5e7eb', fontSize: '16px' }}>Percentage</th>
                    <th style={{ padding: '16px', textAlign: 'left', borderBottom: '1px solid #e5e7eb', fontSize: '16px' }}>Type</th>
                  </tr>
                </thead>
                <tbody>
                  {sortedAllNumbers.map(([number, count]) => {
                    const percentage = ((count / data.length) * 100).toFixed(1);
                    const isDuplicate = count > 1;
                    
                    return (
                      <tr 
                        key={number} 
                        style={{ 
                          backgroundColor: isDuplicate ? '#fef3c7' : 'white',
                          borderBottom: '1px solid #f3f4f6'
                        }}
                      >
                        <td style={{ padding: '16px' }}>
                          <span style={{
                            backgroundColor: isDuplicate ? '#fbbf24' : '#d1fae5',
                            color: isDuplicate ? '#92400e' : '#065f46',
                            padding: '4px 10px',
                            borderRadius: '4px',
                            fontSize: '16px'
                          }}>
                            {number}
                          </span>
                        </td>
                        <td style={{ 
                          padding: '16px', 
                          fontWeight: isDuplicate ? 'bold' : '500',
                          fontSize: '16px'
                        }}>
                          {count} {count === 1 ? 'time' : 'times'}
                        </td>
                        <td style={{ padding: '16px', color: '#6b7280', fontSize: '16px' }}>{percentage}%</td>
                        <td style={{ padding: '16px' }}>
                          <span style={{
                            backgroundColor: isDuplicate ? '#fef3c7' : '#d1fae5',
                            color: isDuplicate ? '#92400e' : '#065f46',
                            padding: '4px 10px',
                            borderRadius: '4px',
                            fontSize: '14px',
                            border: `1px solid ${isDuplicate ? '#fbbf24' : '#059669'}`
                          }}>
                            {isDuplicate ? "Duplicate" : "Unique"}
                          </span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </>
          )}
        </div>
      </div>

      {/* Footer Statistics */}
      <div style={{ 
        marginTop: '30px', 
        padding: '20px', 
        backgroundColor: '#f9fafb', 
        borderRadius: '8px',
        display: 'grid',
        gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))',
        gap: '15px'
      }}>
        <div style={{ fontSize: '16px', color: '#6b7280' }}>
          <strong>Most Frequent:</strong> {sortedDuplicates[0]?.[0] || 'N/A'} 
          ({sortedDuplicates[0]?.[1] || 0} occurrences)
        </div>
        <div style={{ fontSize: '16px', color: '#6b7280' }}>
          <strong>Unique Numbers:</strong> {uniqueNumbers - Object.keys(duplicates).length} 
          (appear only once)
        </div>
        <div style={{ fontSize: '16px', color: '#6b7280' }}>
          <strong>Analysis Date:</strong> {new Date().toLocaleDateString()}
        </div>
      </div>
    </div>
  );
};

export default DuplicateNumberAnalyzer;