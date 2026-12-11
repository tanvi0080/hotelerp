import React, { useCallback, useEffect, useState } from 'react';
import {
  Alert,
  Box,
  Button,
  Card,
  CardContent,
  Grid2 as Grid,
  MenuItem,
  Stack,
  Tab,
  Tabs,
  TextField,
  Typography,
} from '@mui/material';
import { PictureAsPdf, TableView } from '@mui/icons-material';
import { apiClient, getAuthToken } from '../api/client';
import { PageHeader } from '../components/common/PageComponents';
import { formatINR, todayISO } from '../utils/format';

export const DailySalesReportPage: React.FC = () => {
  const [fromDate, setFromDate] = useState(todayISO());
  const [toDate, setToDate] = useState(todayISO());
  const [adminId, setAdminId] = useState('');
  const [admins, setAdmins] = useState<Array<{ id: number; name: string; username: string }>>([]);
  const [report, setReport] = useState<any>(null);
  const [tab, setTab] = useState(0);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    apiClient
      .get('/admins/list-basic')
      .then(({ data }) => setAdmins(data.admins || []))
      .catch(() => {});
  }, []);

  const loadReport = useCallback(async () => {
    setError(null);
    try {
      const { data } = await apiClient.get('/reports/daily-sales', {
        params: {
          fromDate,
          toDate,
          ...(adminId ? { adminId } : {}),
        },
      });
      setReport(data);
    } catch (err: any) {
      setError(err?.response?.data?.message || 'Failed to load sales report');
    }
  }, [fromDate, toDate, adminId]);

  useEffect(() => {
    loadReport();
  }, [loadReport]);

  const downloadExport = async (kind: 'pdf' | 'excel') => {
    const token = getAuthToken();
    const params = new URLSearchParams({ fromDate, toDate });
    if (adminId) params.set('adminId', adminId);
    const res = await fetch(`/api/reports/daily-sales/export/${kind}?${params.toString()}`, {
      headers: token ? { Authorization: `Bearer ${token}` } : {},
    });
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `sales-report-${fromDate}-to-${toDate}.${kind === 'pdf' ? 'pdf' : 'xlsx'}`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <Box>
      <PageHeader
        title="Daily Sales & Profit Report"
        subtitle="Recognized revenue, expenses & net profit without advance double-counting"
        extra={
          <Stack direction="row" spacing={1}>
            <Button
              variant="outlined"
              startIcon={<PictureAsPdf />}
              onClick={() => downloadExport('pdf')}
            >
              PDF
            </Button>
            <Button
              variant="contained"
              startIcon={<TableView />}
              onClick={() => downloadExport('excel')}
            >
              Excel
            </Button>
          </Stack>
        }
      />

      {error && (
        <Alert severity="error" sx={{ mb: 2 }}>
          {error}
        </Alert>
      )}

      <Card sx={{ mb: 2 }}>
        <CardContent sx={{ p: 1.5 }}>
          <Grid container spacing={1.5}>
            <Grid size={{ xs: 6, sm: 4 }}>
              <TextField
                label="From Date"
                type="date"
                InputLabelProps={{ shrink: true }}
                value={fromDate}
                onChange={(e) => setFromDate(e.target.value)}
              />
            </Grid>
            <Grid size={{ xs: 6, sm: 4 }}>
              <TextField
                label="To Date"
                type="date"
                InputLabelProps={{ shrink: true }}
                value={toDate}
                onChange={(e) => setToDate(e.target.value)}
              />
            </Grid>
            <Grid size={{ xs: 12, sm: 4 }}>
              <TextField
                select
                label="Admin Filter"
                value={adminId}
                onChange={(e) => setAdminId(e.target.value)}
              >
                <MenuItem value="">All Admins</MenuItem>
                {admins.map((a) => (
                  <MenuItem key={a.id} value={String(a.id)}>
                    {a.name} ({a.username})
                  </MenuItem>
                ))}
              </TextField>
            </Grid>
          </Grid>
        </CardContent>
      </Card>

      {report && (
        <Stack spacing={2}>
          <Grid container spacing={1.25}>
            {[
              { label: 'Total Invoices', value: report.summary.totalInvoices },
              { label: 'Total Food Sales', value: formatINR(report.summary.totalFoodSales) },
              { label: 'Additional Items', value: formatINR(report.summary.totalAdditionalItems) },
              { label: 'Discounts', value: formatINR(report.summary.totalDiscounts) },
              {
                label: 'Recognized Revenue',
                value: formatINR(report.summary.totalRecognizedRevenue),
              },
              {
                label: 'Earned Payments Received',
                value: formatINR(report.summary.totalReceivedPayments),
              },
              {
                label: 'Advance Deposits (Separate)',
                value: formatINR(report.summary.advanceDepositsCollected),
              },
              {
                label: 'Outstanding Amount',
                value: formatINR(report.summary.totalOutstandingAmount),
              },
              { label: 'Total Expenses', value: formatINR(report.summary.totalExpenses) },
              {
                label: 'Net Profit',
                value: formatINR(report.summary.dailyNetProfit),
                highlight: true,
              },
            ].map((k) => (
              <Grid key={k.label} size={{ xs: 6, sm: 4, md: 3 }}>
                <Card sx={{ bgcolor: k.highlight ? '#F0FDF4' : '#FFFFFF' }}>
                  <CardContent sx={{ p: 1.5, '&:last-child': { pb: 1.5 } }}>
                    <Typography variant="caption" color="text.secondary" fontWeight={600}>
                      {k.label}
                    </Typography>
                    <Typography
                      variant="h6"
                      fontWeight={800}
                      color={k.highlight ? 'success.dark' : 'text.primary'}
                    >
                      {k.value}
                    </Typography>
                  </CardContent>
                </Card>
              </Grid>
            ))}
          </Grid>

          <Tabs
            value={tab}
            onChange={(_e, v) => setTab(v)}
            variant="scrollable"
            scrollButtons="auto"
          >
            <Tab label="Date-wise" />
            <Tab label="Food-wise" />
            <Tab label="Category-wise" />
            <Tab label="Admin-wise" />
            <Tab label="Payment Method" />
          </Tabs>

          <Stack spacing={1}>
            {tab === 0 &&
              report.dateWiseSales.map((d: any) => (
                <Card key={d.date}>
                  <CardContent sx={{ display: 'flex', justifyContent: 'space-between', p: 1.5 }}>
                    <Box>
                      <Typography fontWeight={700}>{d.date}</Typography>
                      <Typography variant="caption" color="text.secondary">
                        {d.invoices} invoices
                      </Typography>
                    </Box>
                    <Box textAlign="right">
                      <Typography fontWeight={800} color="primary.dark">
                        Sales: {formatINR(d.sales)}
                      </Typography>
                      <Typography variant="caption" color="error.main">
                        Expenses: {formatINR(d.expenses)}
                      </Typography>
                    </Box>
                  </CardContent>
                </Card>
              ))}

            {tab === 1 &&
              report.foodWiseSales.map((f: any) => (
                <Card key={f.foodName}>
                  <CardContent sx={{ display: 'flex', justifyContent: 'space-between', p: 1.5 }}>
                    <Box>
                      <Typography fontWeight={700}>{f.foodName}</Typography>
                      <Typography variant="caption" color="text.secondary">
                        {f.categoryName} • Qty: {f.quantity}
                      </Typography>
                    </Box>
                    <Typography fontWeight={800}>{formatINR(f.sales)}</Typography>
                  </CardContent>
                </Card>
              ))}

            {tab === 2 &&
              report.categoryWiseSales.map((c: any) => (
                <Card key={c.categoryName}>
                  <CardContent sx={{ display: 'flex', justifyContent: 'space-between', p: 1.5 }}>
                    <Box>
                      <Typography fontWeight={700}>{c.categoryName}</Typography>
                      <Typography variant="caption" color="text.secondary">
                        Qty: {c.quantity}
                      </Typography>
                    </Box>
                    <Typography fontWeight={800}>{formatINR(c.sales)}</Typography>
                  </CardContent>
                </Card>
              ))}

            {tab === 3 &&
              report.adminWiseSales.map((a: any) => (
                <Card key={a.adminId}>
                  <CardContent sx={{ display: 'flex', justifyContent: 'space-between', p: 1.5 }}>
                    <Box>
                      <Typography fontWeight={700}>{a.adminName}</Typography>
                      <Typography variant="caption" color="text.secondary">
                        @{a.username} • {a.invoices} invoices
                      </Typography>
                    </Box>
                    <Typography fontWeight={800}>{formatINR(a.sales)}</Typography>
                  </CardContent>
                </Card>
              ))}

            {tab === 4 &&
              report.paymentMethodSales.map((pm: any) => (
                <Card key={pm.method}>
                  <CardContent sx={{ display: 'flex', justifyContent: 'space-between', p: 1.5 }}>
                    <Box>
                      <Typography fontWeight={700}>{pm.method}</Typography>
                      <Typography variant="caption" color="text.secondary">
                        Earned: {formatINR(pm.earnedAmount)} • Advance Deposits:{' '}
                        {formatINR(pm.advanceDepositAmount)}
                      </Typography>
                    </Box>
                    <Typography fontWeight={800}>{formatINR(pm.totalAmount)}</Typography>
                  </CardContent>
                </Card>
              ))}
          </Stack>
        </Stack>
      )}
    </Box>
  );
};
