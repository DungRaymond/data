// pages/duplicate-analyzer.js or components/DuplicateAnalyzer.js
import React, { useState, useEffect } from 'react';
import {
  Container,
  Typography,
  Paper,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Box,
  Chip,
  Grid,
  Card,
  CardContent,
  Divider,
  Alert,
  AlertTitle,
  Tabs,
  Tab
} from '@mui/material';
import { createTheme, ThemeProvider } from '@mui/material/styles';
import {
  Timeline,
  Numbers,
  Assessment,
  ViewList
} from '@mui/icons-material';

const theme = createTheme({
  palette: {
    primary: {
      main: '#1976d2',
    },
    secondary: {
      main: '#dc004e',
    },
    success: {
      main: '#2e7d32',
    },
    warning: {
      main: '#ed6c02',
    },
    error: {
      main: '#d32f2f',
    },
  },
  typography: {
    h3: {
      fontWeight: 700,
    },
    h5: {
      fontWeight: 600,
    },
  },
});

const DuplicateNumberAnalyzer = ({sbd}) => {
  const [duplicates, setDuplicates] = useState({});
  const [allNumbers, setAllNumbers] = useState({});
  const [totalDuplicates, setTotalDuplicates] = useState(0);
  const [uniqueNumbers, setUniqueNumbers] = useState(0);
  const [tabValue, setTabValue] = useState(0);

  const data = sbd;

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
    let duplicateCount = 0;

    Object.entries(numberCount).forEach(([num, count]) => {
      if (count > 1) {
        duplicateNumbers[num] = count;
        duplicateCount += count - 1; // Count extra occurrences
      }
    });

    setDuplicates(duplicateNumbers);
    setAllNumbers(numberCount);
    setTotalDuplicates(duplicateCount);
    setUniqueNumbers(Object.keys(numberCount).length);
  }, [data]);

  const sortedDuplicates = Object.entries(duplicates).sort((a, b) => b[1] - a[1]);
  const sortedAllNumbers = Object.entries(allNumbers).sort((a, b) => b[1] - a[1]);

  const getChipColor = (frequency) => {
    if (frequency >= 6) return 'error';
    if (frequency >= 5) return 'warning';
    if (frequency >= 4) return 'info';
    if (frequency >= 3) return 'secondary';
    return 'primary';
  };

  const getStatusLabel = (frequency) => {
    if (frequency >= 6) return 'Critical';
    if (frequency >= 5) return 'Very High';
    if (frequency >= 4) return 'High';
    if (frequency >= 3) return 'Medium';
    return 'Low';
  };

  const duplicateRate = ((Object.keys(duplicates).length / uniqueNumbers) * 100).toFixed(1);

  const handleTabChange = (event, newValue) => {
    setTabValue(newValue);
  };

  return (
    <ThemeProvider theme={theme}>
      <Container maxWidth="xl" sx={{ py: 4 }}>
        <Box textAlign="center" mb={4}>
          <Typography variant="h3" component="h1" gutterBottom color="primary">
            Lottery Numbers Duplicate Analysis
          </Typography>
          <Typography variant="subtitle1" color="text.secondary">
            Statistical analysis of {data.length} number sets
          </Typography>
        </Box>
        
        {/* Key Metrics Cards */}
        <Grid container spacing={3} sx={{ mb: 4 }}>
          <Grid item xs={12} sm={6} md={3}>
            <Card elevation={3}>
              <CardContent sx={{ textAlign: 'center' }}>
                <Timeline color="primary" sx={{ fontSize: 40, mb: 1 }} />
                <Typography variant="h4" color="primary" fontWeight="bold">
                  {data.length}
                </Typography>
                <Typography variant="h6" color="text.secondary">
                  Total Sets
                </Typography>
              </CardContent>
            </Card>
          </Grid>
          
          <Grid item xs={12} sm={6} md={3}>
            <Card elevation={3}>
              <CardContent sx={{ textAlign: 'center' }}>
                <Numbers color="error" sx={{ fontSize: 40, mb: 1 }} />
                <Typography variant="h4" color="error.main" fontWeight="bold">
                  {Object.keys(duplicates).length}
                </Typography>
                <Typography variant="h6" color="text.secondary">
                  Duplicate Numbers
                </Typography>
              </CardContent>
            </Card>
          </Grid>
          
          <Grid item xs={12} sm={6} md={3}>
            <Card elevation={3}>
              <CardContent sx={{ textAlign: 'center' }}>
                <Assessment color="success" sx={{ fontSize: 40, mb: 1 }} />
                <Typography variant="h4" color="success.main" fontWeight="bold">
                  {uniqueNumbers}
                </Typography>
                <Typography variant="h6" color="text.secondary">
                  Unique Numbers
                </Typography>
              </CardContent>
            </Card>
          </Grid>
          
          <Grid item xs={12} sm={6} md={3}>
            <Card elevation={3}>
              <CardContent sx={{ textAlign: 'center' }}>
                <Typography variant="h4" color="warning.main" fontWeight="bold">
                  {duplicateRate}%
                </Typography>
                <Typography variant="h6" color="text.secondary">
                  Duplicate Rate
                </Typography>
              </CardContent>
            </Card>
          </Grid>
        </Grid>

        {/* Duplicate Numbers Visual Summary */}
        <Paper elevation={3} sx={{ p: 3, mb: 4 }}>
          <Typography variant="h5" gutterBottom color="primary">
            Duplicate Numbers Overview
          </Typography>
          <Divider sx={{ mb: 2 }} />
          <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1 }}>
            {sortedDuplicates.map(([number, count]) => (
              <Chip
                key={number}
                label={`${number} (${count}×)`}
                color={getChipColor(count)}
                variant="filled"
                size="medium"
                sx={{ 
                  fontWeight: 'bold',
                  fontSize: '0.875rem'
                }}
              />
            ))}
          </Box>
        </Paper>

        {/* Tables with Tabs */}
        <Paper elevation={3}>
          <Box sx={{ borderBottom: 1, borderColor: 'divider' }}>
            <Tabs value={tabValue} onChange={handleTabChange} aria-label="analysis tables">
              <Tab 
                icon={<Numbers />} 
                label="Duplicate Numbers" 
                sx={{ fontWeight: 'bold' }}
              />
              <Tab 
                icon={<ViewList />} 
                label="All Numbers" 
                sx={{ fontWeight: 'bold' }}
              />
            </Tabs>
          </Box>

          {/* Duplicate Numbers Table */}
          {tabValue === 0 && (
            <>
              <Box sx={{ p: 2, backgroundColor: 'primary.main' }}>
                <Typography variant="h5" sx={{ color: 'white', fontWeight: 'bold' }}>
                  Detailed Frequency Analysis - Duplicates Only
                </Typography>
              </Box>
              
              <TableContainer>
                <Table stickyHeader>
                  <TableHead>
                    <TableRow>
                      <TableCell sx={{ fontWeight: 'bold', backgroundColor: 'grey.100' }}>
                        Number
                      </TableCell>
                      <TableCell sx={{ fontWeight: 'bold', backgroundColor: 'grey.100' }}>
                        Frequency
                      </TableCell>
                      <TableCell sx={{ fontWeight: 'bold', backgroundColor: 'grey.100' }}>
                        Percentage
                      </TableCell>
                      <TableCell sx={{ fontWeight: 'bold', backgroundColor: 'grey.100' }}>
                        Status
                      </TableCell>
                      <TableCell sx={{ fontWeight: 'bold', backgroundColor: 'grey.100' }}>
                        Extra Occurrences
                      </TableCell>
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {sortedDuplicates.map(([number, count]) => {
                      const percentage = ((count / data.length) * 100).toFixed(1);
                      const extraOccurrences = count - 1;
                      
                      return (
                        <TableRow 
                          key={number} 
                          hover
                          sx={{ '&:nth-of-type(odd)': { backgroundColor: 'action.hover' } }}
                        >
                          <TableCell>
                            <Chip
                              label={number}
                              color="primary"
                              variant="outlined"
                              size="small"
                              sx={{ fontWeight: 'bold', minWidth: 50 }}
                            />
                          </TableCell>
                          <TableCell>
                            <Typography variant="body1" fontWeight="medium">
                              {count} times
                            </Typography>
                          </TableCell>
                          <TableCell>
                            <Typography variant="body2" color="text.secondary">
                              {percentage}%
                            </Typography>
                          </TableCell>
                          <TableCell>
                            <Chip
                              label={getStatusLabel(count)}
                              color={getChipColor(count)}
                              size="small"
                              variant="filled"
                            />
                          </TableCell>
                          <TableCell>
                            <Typography 
                              variant="body2" 
                              color={extraOccurrences > 2 ? 'error.main' : 'text.secondary'}
                              fontWeight={extraOccurrences > 2 ? 'bold' : 'normal'}
                            >
                              +{extraOccurrences}
                            </Typography>
                          </TableCell>
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              </TableContainer>
            </>
          )}

          {/* All Numbers Table */}
          {tabValue === 1 && (
            <>
              <Box sx={{ p: 2, backgroundColor: 'success.main' }}>
                <Typography variant="h5" sx={{ color: 'white', fontWeight: 'bold' }}>
                  Complete Number Frequency Analysis
                </Typography>
              </Box>
              
              <TableContainer>
                <Table stickyHeader>
                  <TableHead>
                    <TableRow>
                      <TableCell sx={{ fontWeight: 'bold', backgroundColor: 'grey.100' }}>
                        Number
                      </TableCell>
                      <TableCell sx={{ fontWeight: 'bold', backgroundColor: 'grey.100' }}>
                        Frequency
                      </TableCell>
                      <TableCell sx={{ fontWeight: 'bold', backgroundColor: 'grey.100' }}>
                        Percentage
                      </TableCell>
                      <TableCell sx={{ fontWeight: 'bold', backgroundColor: 'grey.100' }}>
                        Type
                      </TableCell>
                      <TableCell sx={{ fontWeight: 'bold', backgroundColor: 'grey.100' }}>
                        Status
                      </TableCell>
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {sortedAllNumbers.map(([number, count]) => {
                      const percentage = ((count / data.length) * 100).toFixed(1);
                      const isDuplicate = count > 1;
                      
                      return (
                        <TableRow 
                          key={number} 
                          hover
                          sx={{ 
                            '&:nth-of-type(odd)': { backgroundColor: 'action.hover' },
                            backgroundColor: isDuplicate ? 'warning.light' : 'inherit',
                            '&:hover': {
                              backgroundColor: isDuplicate ? 'warning.main' : 'action.hover',
                              '& .MuiTableCell-root': {
                                color: isDuplicate ? 'white' : 'inherit'
                              }
                            }
                          }}
                        >
                          <TableCell>
                            <Chip
                              label={number}
                              color={isDuplicate ? "warning" : "success"}
                              variant={isDuplicate ? "filled" : "outlined"}
                              size="small"
                              sx={{ fontWeight: 'bold', minWidth: 50 }}
                            />
                          </TableCell>
                          <TableCell>
                            <Typography 
                              variant="body1" 
                              fontWeight={isDuplicate ? "bold" : "medium"}
                            >
                              {count} {count === 1 ? 'time' : 'times'}
                            </Typography>
                          </TableCell>
                          <TableCell>
                            <Typography variant="body2" color="text.secondary">
                              {percentage}%
                            </Typography>
                          </TableCell>
                          <TableCell>
                            <Chip
                              label={isDuplicate ? "Duplicate" : "Unique"}
                              color={isDuplicate ? "warning" : "success"}
                              size="small"
                              variant="outlined"
                            />
                          </TableCell>
                          <TableCell>
                            {isDuplicate ? (
                              <Chip
                                label={getStatusLabel(count)}
                                color={getChipColor(count)}
                                size="small"
                                variant="filled"
                              />
                            ) : (
                              <Typography variant="body2" color="text.secondary">
                                Normal
                              </Typography>
                            )}
                          </TableCell>
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              </TableContainer>
            </>
          )}
        </Paper>

        {/* Footer Statistics */}
        <Box sx={{ mt: 4, p: 2, backgroundColor: 'grey.50', borderRadius: 2 }}>
          <Grid container spacing={2}>
            <Grid item xs={12} sm={4}>
              <Typography variant="body2" color="text.secondary">
                <strong>Most Frequent:</strong> {sortedDuplicates[0]?.[0] || 'N/A'} 
                ({sortedDuplicates[0]?.[1] || 0} occurrences)
              </Typography>
            </Grid>
            <Grid item xs={12} sm={4}>
              <Typography variant="body2" color="text.secondary">
                <strong>Unique Numbers:</strong> {uniqueNumbers - Object.keys(duplicates).length} 
                (appear only once)
              </Typography>
            </Grid>
            <Grid item xs={12} sm={4}>
              <Typography variant="body2" color="text.secondary">
                <strong>Analysis Date:</strong> {new Date().toLocaleDateString()}
              </Typography>
            </Grid>
          </Grid>
        </Box>
      </Container>
    </ThemeProvider>
  );
};

export default DuplicateNumberAnalyzer;