import React, { useState, useEffect } from 'react';

const DuplicateNumberAnalyzer = ({sbd}) => {
  const [numberCounts, setNumberCounts] = useState({});
  const [duplicates, setDuplicates] = useState([]);
  const [totalDuplicates, setTotalDuplicates] = useState(0);

  const data = sbd;

  useEffect(() => {
    const counts = {};
    const allNumbers = data.flat();
    
    // Count occurrences of each number
    allNumbers.forEach(num => {
      counts[num] = (counts[num] || 0) + 1;
    });
    
    // Find duplicates (numbers that appear more than once)
    const duplicateNumbers = Object.entries(counts)
      .filter(([num, count]) => count > 1)
      .sort((a, b) => b[1] - a[1]); // Sort by count descending
    
    // Calculate total duplicate occurrences
    const totalDups = duplicateNumbers.reduce((sum, [num, count]) => sum + (count - 1), 0);
    
    setNumberCounts(counts);
    setDuplicates(duplicateNumbers);
    setTotalDuplicates(totalDups);
  }, []);

  const getChipStyle = (count) => {
    if (count === 1) return 'bg-gray-100 text-gray-700 border border-gray-300';
    if (count === 2) return 'bg-blue-500 text-white';
    if (count === 3) return 'bg-purple-500 text-white';
    if (count === 4) return 'bg-red-500 text-white';
    return 'bg-red-700 text-white';
  };

  return (
    <div className="min-h-screen bg-gray-50 py-8">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Header */}
        <div className="text-center mb-8">
          <h1 className="text-4xl font-bold text-gray-900 mb-2">
            Duplicate Number Analysis
          </h1>
          <p className="text-lg text-gray-600">
            Analyzing duplicate numbers in your lottery number arrays
          </p>
        </div>
        
        {/* Summary Cards */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">
          <div className="bg-white rounded-lg shadow-md p-6 text-center">
            <h3 className="text-3xl font-bold text-blue-600 mb-2">
              {Object.keys(numberCounts).length}
            </h3>
            <p className="text-gray-600">Unique Numbers</p>
          </div>
          <div className="bg-white rounded-lg shadow-md p-6 text-center">
            <h3 className="text-3xl font-bold text-purple-600 mb-2">
              {duplicates.length}
            </h3>
            <p className="text-gray-600">Numbers with Duplicates</p>
          </div>
          <div className="bg-white rounded-lg shadow-md p-6 text-center">
            <h3 className="text-3xl font-bold text-red-600 mb-2">
              {totalDuplicates}
            </h3>
            <p className="text-gray-600">Total Duplicate Occurrences</p>
          </div>
        </div>

        {/* Duplicate Numbers Table */}
        <div className="bg-white rounded-lg shadow-md mb-8">
          <div className="px-6 py-4 border-b border-gray-200">
            <h2 className="text-2xl font-bold text-gray-900">
              Duplicate Numbers Details
            </h2>
          </div>
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-gray-200">
              <thead className="bg-gray-50">
                <tr>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Number
                  </th>
                  <th className="px-6 py-3 text-center text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Total Count
                  </th>
                  <th className="px-6 py-3 text-center text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Extra Occurrences
                  </th>
                </tr>
              </thead>
              <tbody className="bg-white divide-y divide-gray-200">
                {duplicates.map(([number, count]) => (
                  <tr key={number} className="hover:bg-gray-50">
                    <td className="px-6 py-4 whitespace-nowrap">
                      <span className={`inline-flex items-center px-3 py-1 rounded-full text-sm font-medium ${getChipStyle(count)}`}>
                        {number}
                      </span>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-center">
                      <span className="text-2xl font-bold text-blue-600">
                        {count}
                      </span>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-center">
                      <span className="text-2xl font-bold text-red-600">
                        {count - 1}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* All Numbers with Counts */}
        <div className="bg-white rounded-lg shadow-md mb-8">
          <div className="px-6 py-4 border-b border-gray-200">
            <h2 className="text-2xl font-bold text-gray-900 mb-2">
              All Numbers with Their Counts
            </h2>
            <p className="text-sm text-gray-600">
              Numbers are colored based on frequency: Gray (1x), Blue (2x), Purple (3x), Red (4x), Dark Red (5+x)
            </p>
          </div>
          <div className="p-6">
            <div className="flex flex-wrap gap-2">
              {Object.entries(numberCounts)
                .sort((a, b) => parseInt(a[0]) - parseInt(b[0]))
                .map(([number, count]) => (
                  <span
                    key={number}
                    className={`inline-flex items-center px-3 py-1 rounded-full text-sm font-medium ${getChipStyle(count)}`}
                  >
                    {number} ({count}x)
                  </span>
                ))}
            </div>
          </div>
        </div>

        {/* Original Data Display */}
        <div className="bg-white rounded-lg shadow-md">
          <div className="px-6 py-4 border-b border-gray-200">
            <h2 className="text-2xl font-bold text-gray-900">
              Original Data Arrays
            </h2>
            <p className="text-sm text-gray-600 mt-1">
              Duplicate numbers are highlighted in color
            </p>
          </div>
          <div className="p-6">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {data.map((array, index) => (
                <div key={index} className="border border-gray-200 rounded-lg p-4">
                  <h3 className="text-sm font-medium text-gray-600 mb-3">
                    Array {index + 1}
                  </h3>
                  <div className="flex flex-wrap gap-1">
                    {array.map((num, numIndex) => (
                      <span
                        key={numIndex}
                        className={`inline-flex items-center px-2 py-1 rounded text-xs font-medium ${
                          numberCounts[num] > 1 
                            ? 'bg-red-100 text-red-800 border border-red-200' 
                            : 'bg-gray-100 text-gray-700 border border-gray-200'
                        }`}
                      >
                        {num}
                      </span>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Legend */}
        <div className="mt-8 bg-blue-50 rounded-lg p-6">
          <h3 className="text-lg font-semibold text-blue-900 mb-3">Color Legend</h3>
          <div className="flex flex-wrap gap-4 text-sm">
            <div className="flex items-center gap-2">
              <span className="w-4 h-4 bg-gray-100 border border-gray-300 rounded"></span>
              <span>Appears 1 time</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="w-4 h-4 bg-blue-500 rounded"></span>
              <span>Appears 2 times</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="w-4 h-4 bg-purple-500 rounded"></span>
              <span>Appears 3 times</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="w-4 h-4 bg-red-500 rounded"></span>
              <span>Appears 4 times</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="w-4 h-4 bg-red-700 rounded"></span>
              <span>Appears 5+ times</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default DuplicateNumberAnalyzer;