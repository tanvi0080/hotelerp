import React, { useEffect, useState } from 'react';
import {
  Alert,
  Avatar,
  Box,
  Button,
  Card,
  CardContent,
  Chip,
  CircularProgress,
  Grid2 as Grid,
  Stack,
  Typography,
  alpha,
  useTheme,
} from '@mui/material';
import {
  AccountBalanceWallet,
  Assessment,
  CurrencyRupee,
  EventAvailable,
  EventNote,
  HourglassBottom,
  NotificationsActive,
  Payments,
  Receipt,
  ReceiptLong,
  Restaurant,
  TaskAlt,
  TrendingUp,
  Wallet,
} from '@mui/icons-material';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { apiClient } from '../api/client';
import { useShortcuts } from '../context/ShortcutContext';
import { formatDate, formatINR, getStatusChipColor } from '../utils/format';

interface KpiCardProps {
  label: string;
  value: string | number;
  icon?: React.ReactNode;
  accent?: 'primary' | 'secondary' | 'success' | 'warning' | 'error';
  highlighted?: boolean;
}

const KpiCard: React.FC<KpiCardProps> = ({
  label,
  value,
  icon,
  accent = 'primary',
  highlighted = false,
}) => {
  const theme = useTheme();
  const paletteColor = theme.palette[accent].main;

  return (
    <Card
      sx={{
        height: '100%',
        position: 'relative',
        overflow: 'hidden',
        bgcolor: highlighted
          ? alpha(paletteColor, theme.palette.mode === 'dark' ? 0.14 : 0.06)
          : 'background.paper',
        borderColor: highlighted ? alpha(paletteColor, 0.35) : theme.palette.divider,
        transition: 'transform 0.18s ease, box-shadow 0.18s ease',
        '&:hover': {
          transform: 'translateY(-2px)',
          boxShadow:
            theme.palette.mode === 'dark'
              ? '0 8px 24px rgba(0, 0, 0, 0.45)'
              : '0 8px 24px rgba(15, 23, 42, 0.08)',
        },
      }}
    >
      <Box
        sx={{
          position: 'absolute',
          top: 0,
          left: 0,
          right: 0,
          height: 3,
          bgcolor: paletteColor,
          opacity: highlighted ? 1 : 0.65,
        }}
      />
      <CardContent sx={{ p: 1.75, '&:last-child': { pb: 1.75 } }}>
        <Stack direction="row" justifyContent="space-between" alignItems="flex-start" spacing={1}>
          <Box sx={{ minWidth: 0 }}>
            <Typography variant="caption" color="text.secondary" fontWeight={600} display="block" noWrap>
              {label}
            </Typography>
            <Typography
              variant="h6"
              fontWeight={800}
              color={highlighted ? `${accent}.main` : 'text.primary'}
              mt={0.35}
              sx={{ fontVariantNumeric: 'tabular-nums' }}
            >
              {value}
            </Typography>
          </Box>
          {icon && (
            <Box
              sx={{
                width: 34,
                height: 34,
                borderRadius: 2,
                display: 'grid',
                placeItems: 'center',
                flexShrink: 0,
                bgcolor: alpha(paletteColor, theme.palette.mode === 'dark' ? 0.2 : 0.1),
                color: paletteColor,
              }}
            >
              {icon}
            </Box>
          )}
        </Stack>
      </CardContent>
    </Card>
  );
};

export const DashboardPage: React.FC = () => {
  const theme = useTheme();
  const { guardedNavigate } = useShortcuts();
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    apiClient
      .get('/dashboard/summary')
      .then((res) => setData(res.data))
      .catch((err) => setError(err?.response?.data?.message || 'Failed to load dashboard'))
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return (
      <Box sx={{ display: 'flex', justifyContent: 'center', py: 8 }}>
        <CircularProgress />
      </Box>
    );
  }

  if (error || !data) {
    return <Alert severity="error">{error || 'Unable to load dashboard'}</Alert>;
  }

  const fin = data.financialSummary;
  const ops = data.operationalSummary;
  const tooltipStyle = {
    backgroundColor: theme.palette.background.paper,
    border: `1px solid ${theme.palette.divider}`,
    borderRadius: 12,
    color: theme.palette.text.primary,
  };

  return (
    <Stack spacing={2.5}>
      {/* Quick Actions Hero Bar */}
      <Card
        sx={{
          background:
            theme.palette.mode === 'dark'
              ? 'linear-gradient(135deg, rgba(30, 58, 138, 0.35) 0%, rgba(15, 23, 42, 0.9) 100%)'
              : 'linear-gradient(135deg, #EFF6FF 0%, #FFFFFF 100%)',
          borderColor: alpha(theme.palette.primary.main, 0.2),
        }}
      >
        <CardContent sx={{ p: { xs: 1.75, sm: 2.25 }, '&:last-child': { pb: { xs: 1.75, sm: 2.25 } } }}>
          <Stack
            direction={{ xs: 'column', md: 'row' }}
            justifyContent="space-between"
            alignItems={{ xs: 'stretch', md: 'center' }}
            spacing={1.5}
          >
            <Box>
              <Typography variant="h6" fontWeight={800}>
                Restaurant Operations Overview
              </Typography>
              <Typography variant="body2" color="text.secondary">
                {new Date().toLocaleDateString('en-IN', {
                  weekday: 'long',
                  day: 'numeric',
                  month: 'long',
                  year: 'numeric',
                })}
              </Typography>
            </Box>
            <Stack direction="row" spacing={1} sx={{ overflowX: 'auto', pb: { xs: 0.5, md: 0 } }}>
              <Button
                variant="contained"
                startIcon={<EventNote />}
                onClick={() => guardedNavigate('/bookings')}
                sx={{ whiteSpace: 'nowrap' }}
              >
                + Advance Booking
              </Button>
              <Button
                variant="contained"
                color="secondary"
                startIcon={<Receipt />}
                onClick={() => guardedNavigate('/production-invoices')}
                sx={{ whiteSpace: 'nowrap' }}
              >
                + Production Billing
              </Button>
              <Button
                variant="outlined"
                startIcon={<Wallet />}
                onClick={() => guardedNavigate('/expenses')}
                sx={{ whiteSpace: 'nowrap' }}
              >
                + Add Expense
              </Button>
              <Button
                variant="outlined"
                startIcon={<Assessment />}
                onClick={() => guardedNavigate('/reports/daily-sales')}
                sx={{ whiteSpace: 'nowrap', display: { xs: 'none', sm: 'inline-flex' } }}
              >
                Sales Report
              </Button>
            </Stack>
          </Stack>
        </CardContent>
      </Card>

      {/* Financial Summary */}
      <Box>
        <Typography variant="subtitle1" fontWeight={800} mb={1.25}>
          Financial Summary
        </Typography>
        <Grid container spacing={1.5}>
          <Grid size={{ xs: 6, sm: 4, lg: 3 }}>
            <KpiCard
              label="Today's Total Sales"
              value={formatINR(fin.todayTotalSales)}
              icon={<CurrencyRupee fontSize="small" />}
              accent="primary"
              highlighted
            />
          </Grid>
          <Grid size={{ xs: 6, sm: 4, lg: 3 }}>
            <KpiCard
              label="Today's Expenses"
              value={formatINR(fin.todayTotalExpenses)}
              icon={<Wallet fontSize="small" />}
              accent="error"
            />
          </Grid>
          <Grid size={{ xs: 6, sm: 4, lg: 3 }}>
            <KpiCard
              label="Today's Net Profit"
              value={formatINR(fin.todayNetProfit)}
              icon={<TrendingUp fontSize="small" />}
              accent={fin.todayNetProfit >= 0 ? 'success' : 'error'}
              highlighted
            />
          </Grid>
          <Grid size={{ xs: 6, sm: 4, lg: 3 }}>
            <KpiCard
              label="Total Advance Received"
              value={formatINR(fin.totalAdvanceReceived)}
              icon={<Payments fontSize="small" />}
              accent="secondary"
            />
          </Grid>
          <Grid size={{ xs: 6, sm: 4, lg: 4 }}>
            <KpiCard
              label="Pending Customer Payments"
              value={formatINR(fin.pendingCustomerPayments)}
              icon={<AccountBalanceWallet fontSize="small" />}
              accent="warning"
            />
          </Grid>
          <Grid size={{ xs: 3, sm: 4, lg: 4 }}>
            <KpiCard
              label="Total Invoices"
              value={fin.totalInvoices}
              icon={<ReceiptLong fontSize="small" />}
              accent="primary"
            />
          </Grid>
          <Grid size={{ xs: 3, sm: 4, lg: 4 }}>
            <KpiCard
              label="Total Bookings"
              value={fin.totalBookings}
              icon={<EventNote fontSize="small" />}
              accent="secondary"
            />
          </Grid>
        </Grid>
      </Box>

      {/* Operational Summary */}
      <Box>
        <Typography variant="subtitle1" fontWeight={800} mb={1.25}>
          Operational Summary
        </Typography>
        <Grid container spacing={1.5}>
          <Grid size={{ xs: 6, sm: 4, md: 2.4 }}>
            <KpiCard
              label="Today's Bookings"
              value={ops.todayAdvanceBookings}
              icon={<EventAvailable fontSize="small" />}
              accent="primary"
            />
          </Grid>
          <Grid size={{ xs: 6, sm: 4, md: 2.4 }}>
            <KpiCard
              label="Upcoming Bookings"
              value={ops.upcomingBookings}
              icon={<EventNote fontSize="small" />}
              accent="secondary"
            />
          </Grid>
          <Grid size={{ xs: 4, sm: 4, md: 2.4 }}>
            <KpiCard
              label="Today's Prod Inv"
              value={ops.todayProductionInvoices}
              icon={<Receipt fontSize="small" />}
              accent="primary"
            />
          </Grid>
          <Grid size={{ xs: 4, sm: 6, md: 2.4 }}>
            <KpiCard
              label="Completed Invoices"
              value={ops.completedInvoices}
              icon={<TaskAlt fontSize="small" />}
              accent="success"
            />
          </Grid>
          <Grid size={{ xs: 4, sm: 6, md: 2.4 }}>
            <KpiCard
              label="Pending Invoices"
              value={ops.pendingInvoices}
              icon={<HourglassBottom fontSize="small" />}
              accent="warning"
            />
          </Grid>
        </Grid>
      </Box>

      {/* Charts */}
      <Grid container spacing={2}>
        <Grid size={{ xs: 12, lg: 6 }}>
          <Card>
            <CardContent>
              <Typography variant="subtitle1" fontWeight={800} mb={1.5}>
                Daily Sales (Last 14 Days)
              </Typography>
              <Box sx={{ width: '100%', height: 250 }}>
                <ResponsiveContainer>
                  <LineChart data={data.charts.dailySales}>
                    <CartesianGrid strokeDasharray="3 3" stroke={theme.palette.divider} />
                    <XAxis dataKey="date" tick={{ fontSize: 11, fill: theme.palette.text.secondary }} />
                    <YAxis tick={{ fontSize: 11, fill: theme.palette.text.secondary }} />
                    <Tooltip contentStyle={tooltipStyle} formatter={(v: any) => formatINR(v)} />
                    <Line
                      type="monotone"
                      dataKey="sales"
                      name="Sales"
                      stroke={theme.palette.primary.main}
                      strokeWidth={2.75}
                      dot={{ r: 3 }}
                      activeDot={{ r: 5 }}
                    />
                  </LineChart>
                </ResponsiveContainer>
              </Box>
            </CardContent>
          </Card>
        </Grid>

        <Grid size={{ xs: 12, lg: 6 }}>
          <Card>
            <CardContent>
              <Typography variant="subtitle1" fontWeight={800} mb={1.5}>
                Monthly Sales, Expenses &amp; Profit/Loss
              </Typography>
              <Box sx={{ width: '100%', height: 250 }}>
                <ResponsiveContainer>
                  <BarChart data={data.charts.monthlyFinancials}>
                    <CartesianGrid strokeDasharray="3 3" stroke={theme.palette.divider} />
                    <XAxis dataKey="month" tick={{ fontSize: 11, fill: theme.palette.text.secondary }} />
                    <YAxis tick={{ fontSize: 11, fill: theme.palette.text.secondary }} />
                    <Tooltip contentStyle={tooltipStyle} formatter={(v: any) => formatINR(v)} />
                    <Legend />
                    <Bar dataKey="sales" name="Sales" fill={theme.palette.primary.main} radius={[6, 6, 0, 0]} />
                    <Bar dataKey="expenses" name="Expenses" fill={theme.palette.error.main} radius={[6, 6, 0, 0]} />
                    <Bar dataKey="profit" name="Net Profit" fill={theme.palette.secondary.main} radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </Box>
            </CardContent>
          </Card>
        </Grid>
      </Grid>

      {/* Trending Dishes & Categories */}
      <Grid container spacing={2}>
        <Grid size={{ xs: 12, md: 6 }}>
          <Card sx={{ height: '100%' }}>
            <CardContent>
              <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 1.5 }}>
                <Typography variant="subtitle1" fontWeight={800}>
                  Trending Dishes
                </Typography>
                <Button size="small" onClick={() => guardedNavigate('/trending-dishes')}>
                  View All
                </Button>
              </Box>
              <Stack spacing={1.2}>
                {data.trendingDishes.map((d: any) => (
                  <Box
                    key={d.foodName}
                    sx={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: 1.25,
                      p: 1.15,
                      bgcolor: alpha(theme.palette.primary.main, theme.palette.mode === 'dark' ? 0.08 : 0.04),
                      border: `1px solid ${theme.palette.divider}`,
                      borderRadius: 2.5,
                    }}
                  >
                    <Stack direction="row" spacing={1.25} alignItems="center">
                      <Avatar
                        src={d.imageUrl || undefined}
                        variant="rounded"
                        sx={{
                          bgcolor: alpha(theme.palette.primary.main, 0.14),
                          color: 'primary.main',
                        }}
                      >
                        <Restaurant />
                      </Avatar>
                      <Box>
                        <Typography variant="body2" fontWeight={700}>
                          {d.foodName}
                        </Typography>
                        <Typography variant="caption" color="text.secondary">
                          Qty Sold: {d.quantitySold}
                        </Typography>
                      </Box>
                    </Stack>
                    <Typography variant="body2" fontWeight={800} color="primary.main">
                      {formatINR(d.totalSales)}
                    </Typography>
                  </Box>
                ))}
                {data.trendingDishes.length === 0 && (
                  <Typography variant="body2" color="text.secondary">
                    No dish sales recorded yet.
                  </Typography>
                )}
              </Stack>
            </CardContent>
          </Card>
        </Grid>

        <Grid size={{ xs: 12, md: 6 }}>
          <Card sx={{ height: '100%' }}>
            <CardContent>
              <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 1.5 }}>
                <Typography variant="subtitle1" fontWeight={800}>
                  Trending Food Categories
                </Typography>
                <Button size="small" onClick={() => guardedNavigate('/trending-categories')}>
                  View All
                </Button>
              </Box>
              <Stack spacing={1.2}>
                {data.trendingCategories.map((c: any) => (
                  <Box
                    key={c.categoryName}
                    sx={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      p: 1.15,
                      bgcolor: alpha(theme.palette.secondary.main, theme.palette.mode === 'dark' ? 0.08 : 0.04),
                      border: `1px solid ${theme.palette.divider}`,
                      borderRadius: 2.5,
                    }}
                  >
                    <Stack direction="row" spacing={1.25} alignItems="center">
                      <Box
                        sx={{
                          width: 36,
                          height: 36,
                          borderRadius: 2,
                          display: 'grid',
                          placeItems: 'center',
                          bgcolor: alpha(theme.palette.secondary.main, 0.14),
                          color: 'secondary.main',
                        }}
                      >
                        <TrendingUp fontSize="small" />
                      </Box>
                      <Box>
                        <Typography variant="body2" fontWeight={700}>
                          {c.categoryName}
                        </Typography>
                        <Typography variant="caption" color="text.secondary">
                          {c.quantitySold} plates/units sold
                        </Typography>
                      </Box>
                    </Stack>
                    <Typography variant="body2" fontWeight={800} color="secondary.main">
                      {formatINR(c.totalSales)}
                    </Typography>
                  </Box>
                ))}
                {data.trendingCategories.length === 0 && (
                  <Typography variant="body2" color="text.secondary">
                    No category sales recorded yet.
                  </Typography>
                )}
              </Stack>
            </CardContent>
          </Card>
        </Grid>
      </Grid>

      {/* Recent Activity */}
      <Grid container spacing={2}>
        <Grid size={{ xs: 12, md: 6 }}>
          <Card sx={{ height: '100%' }}>
            <CardContent>
              <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 1.25 }}>
                <Typography variant="subtitle1" fontWeight={800}>
                  Recent Billing &amp; Bookings
                </Typography>
                <Button size="small" onClick={() => guardedNavigate('/invoices')}>
                  Billing History
                </Button>
              </Box>
              <Stack spacing={1}>
                {data.recentActivity.recentInvoices.map((inv: any) => (
                  <Box
                    key={`${inv.type}-${inv.id}`}
                    sx={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      p: 1,
                      borderRadius: 2,
                      border: `1px solid ${theme.palette.divider}`,
                    }}
                  >
                    <Box>
                      <Typography variant="body2" fontWeight={700}>
                        {inv.number} • {inv.customerName}
                      </Typography>
                      <Typography variant="caption" color="text.secondary">
                        {inv.type} • {formatDate(inv.createdAt)}
                      </Typography>
                    </Box>
                    <Box textAlign="right">
                      <Typography variant="body2" fontWeight={800}>
                        {formatINR(inv.amount)}
                      </Typography>
                      <Chip size="small" label={inv.status} color={getStatusChipColor(inv.status)} />
                    </Box>
                  </Box>
                ))}
                {data.recentActivity.recentBookings.map((b: any) => (
                  <Box
                    key={`booking-${b.id}`}
                    sx={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      p: 1,
                      borderRadius: 2,
                      border: `1px solid ${theme.palette.divider}`,
                    }}
                  >
                    <Box>
                      <Typography variant="body2" fontWeight={700}>
                        {b.bookingNumber} • {b.customerName}
                      </Typography>
                      <Typography variant="caption" color="text.secondary">
                        Booking: {formatDate(b.bookingDate)} {b.bookingTime} ({b.numberOfPersons}p)
                      </Typography>
                    </Box>
                    <Chip size="small" label={b.status} color={getStatusChipColor(b.status)} />
                  </Box>
                ))}
              </Stack>
            </CardContent>
          </Card>
        </Grid>

        <Grid size={{ xs: 12, md: 6 }}>
          <Card sx={{ height: '100%' }}>
            <CardContent>
              <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 1.25 }}>
                <Typography variant="subtitle1" fontWeight={800}>
                  Recent Expenses &amp; Latest Alerts
                </Typography>
                <Button size="small" onClick={() => guardedNavigate('/alerts')}>
                  View Alerts
                </Button>
              </Box>
              <Stack spacing={1}>
                {data.recentActivity.recentExpenses.map((e: any) => (
                  <Box
                    key={e.id}
                    sx={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      p: 1,
                      borderRadius: 2,
                      border: `1px solid ${theme.palette.divider}`,
                    }}
                  >
                    <Box>
                      <Typography variant="body2" fontWeight={700}>
                        {e.title}
                      </Typography>
                      <Typography variant="caption" color="text.secondary">
                        {e.categoryName} • {formatDate(e.expenseDate)}
                      </Typography>
                    </Box>
                    <Typography variant="body2" fontWeight={800} color="error.main">
                      -{formatINR(e.amount)}
                    </Typography>
                  </Box>
                ))}
                {data.recentActivity.latestAlerts.map((a: any) => (
                  <Box
                    key={a.id}
                    sx={{
                      p: 1.15,
                      borderRadius: 2,
                      border: `1px solid ${
                        a.isRead ? theme.palette.divider : alpha(theme.palette.primary.main, 0.3)
                      }`,
                      bgcolor: a.isRead
                        ? alpha(theme.palette.text.primary, 0.03)
                        : alpha(theme.palette.primary.main, theme.palette.mode === 'dark' ? 0.16 : 0.08),
                      display: 'flex',
                      gap: 1,
                      alignItems: 'center',
                    }}
                  >
                    <NotificationsActive fontSize="small" color="primary" />
                    <Typography variant="caption" fontWeight={600}>
                      {a.message}
                    </Typography>
                  </Box>
                ))}
              </Stack>
            </CardContent>
          </Card>
        </Grid>
      </Grid>
    </Stack>
  );
};
