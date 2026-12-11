import React, { useCallback, useEffect, useState } from 'react';
import {
  Alert,
  Box,
  Button,
  Card,
  CardContent,
  Chip,
  Grid2 as Grid,
  InputAdornment,
  MenuItem,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  TextField,
  Typography,
  useMediaQuery,
  useTheme,
} from '@mui/material';
import { Person, Print, Search } from '@mui/icons-material';
import { apiClient } from '../api/client';
import { AdvanceBooking, FinalInvoice, ProductionInvoice } from '../types';
import { PageHeader } from '../components/common/PageComponents';
import { InvoicePrintDialog, PrintableInvoiceData } from '../components/invoices/InvoicePrintDialog';
import { formatDate, formatINR, getStatusChipColor } from '../utils/format';

interface UnifiedInvoiceRow {
  id: number;
  invoiceType: 'ADVANCE_BOOKING' | 'PRODUCTION_INVOICE' | 'FINAL_INVOICE';
  invoiceNumber: string;
  customerId: number;
  customerName: string;
  mobile: string;
  city: string | null;
  invoiceDate: string;
  totalAmount: number;
  paidAmount: number;
  pendingAmount: number;
  status: string;
  createdById: number;
  createdByName: string;
  createdByUsername: string;
  linkedBookingNumber?: string | null;
}

export const InvoiceHistoryPage: React.FC = () => {
  const theme = useTheme();
  const isDesktop = useMediaQuery(theme.breakpoints.up('md'));

  const [invoices, setInvoices] = useState<UnifiedInvoiceRow[]>([]);
  const [admins, setAdmins] = useState<Array<{ id: number; name: string; username: string }>>([]);
  const [datePreset, setDatePreset] = useState('month');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [typeFilter, setTypeFilter] = useState('ALL');
  const [createdById, setCreatedById] = useState('');
  const [search, setSearch] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [printInvoice, setPrintInvoice] = useState<PrintableInvoiceData | null>(null);

  useEffect(() => {
    apiClient
      .get<{ admins: Array<{ id: number; name: string; username: string }> }>('/admins/list-basic')
      .then(({ data }) => setAdmins(data.admins))
      .catch(() => {});
  }, []);

  const loadHistory = useCallback(async () => {
    try {
      const params: Record<string, string> = { type: typeFilter };
      if (datePreset !== 'all') {
        if (datePreset === 'custom') {
          if (fromDate) params.fromDate = fromDate;
          if (toDate) params.toDate = toDate;
        } else {
          params.datePreset = datePreset;
        }
      }
      if (createdById) params.createdById = createdById;
      if (search.trim()) params.search = search.trim();

      const { data } = await apiClient.get<{ invoices: UnifiedInvoiceRow[] }>('/invoices/history', {
        params,
      });
      setInvoices(data.invoices);
    } catch (err: any) {
      setError(err?.response?.data?.message || 'Failed to load invoice history');
    }
  }, [datePreset, fromDate, toDate, typeFilter, createdById, search]);

  useEffect(() => {
    const t = setTimeout(loadHistory, 200);
    return () => clearTimeout(t);
  }, [loadHistory]);

  const handleOpenInvoice = async (row: UnifiedInvoiceRow) => {
    try {
      if (row.invoiceType === 'ADVANCE_BOOKING') {
        const { data } = await apiClient.get<{ booking: AdvanceBooking }>(`/bookings/${row.id}`);
        const b = data.booking;
        setPrintInvoice({
          typeLabel: 'Advance Booking Invoice',
          invoiceNumber: b.bookingNumber,
          invoiceDate: b.bookingDate,
          status: b.status,
          customerName: b.customer.name,
          mobile: b.customer.mobile,
          city: b.customer.city,
          items: b.items.map((i) => ({ ...i, quantity: Number(i.quantity), price: Number(i.price), totalAmount: Number(i.totalAmount) })),
          subtotal: Number(b.subtotal),
          additionalCharges: Number(b.additionalCharges),
          discount: Number(b.discount),
          grandTotal: Number(b.grandTotal),
          paidAmount: Number(b.advancePaid),
          remainingBalance: Number(b.pendingAmount),
          createdByName: b.createdBy?.name,
          payments: b.payments,
        });
      } else if (row.invoiceType === 'PRODUCTION_INVOICE') {
        const { data } = await apiClient.get<{ invoice: ProductionInvoice }>(
          `/production-invoices/${row.id}`
        );
        const p = data.invoice;
        setPrintInvoice({
          typeLabel: 'Production Invoice',
          invoiceNumber: p.invoiceNumber,
          invoiceDate: p.invoiceDate,
          status: p.status,
          customerName: p.customer.name,
          mobile: p.customer.mobile,
          city: p.customer.city,
          items: p.items.map((i) => ({ ...i, quantity: Number(i.quantity), price: Number(i.price), totalAmount: Number(i.totalAmount) })),
          subtotal: Number(p.subtotal),
          additionalCharges: Number(p.additionalCharges),
          discount: Number(p.discount),
          grandTotal: Number(p.grandTotal),
          paidAmount: Number(p.paidAmount),
          remainingBalance: Number(p.pendingAmount),
          createdByName: p.createdBy?.name,
          payments: p.payments,
        });
      } else {
        const { data } = await apiClient.get<{ invoice: FinalInvoice }>(`/final-invoices/${row.id}`);
        const f = data.invoice;
        setPrintInvoice({
          typeLabel: 'Final Customer Invoice',
          invoiceNumber: f.invoiceNumber,
          invoiceDate: f.invoiceDate,
          status: f.status,
          customerName: f.customer.name,
          mobile: f.customer.mobile,
          city: f.customer.city,
          advanceBookingNumber: f.advanceBooking?.bookingNumber ?? null,
          items: f.items.map((i) => ({ ...i, quantity: Number(i.quantity), price: Number(i.price), totalAmount: Number(i.totalAmount) })),
          subtotal: Number(f.subtotal),
          additionalCharges: Number(f.additionalCharges),
          discount: Number(f.discount),
          grandTotal: Number(f.grandTotal),
          advanceAdjusted: Number(f.advanceAdjusted),
          paidAmount: Number(f.paidAmount),
          remainingBalance: Number(f.remainingBalance),
          createdByName: f.createdBy?.name,
          payments: f.payments,
        });
      }
    } catch (err: any) {
      setError(err?.response?.data?.message || 'Failed to load invoice');
    }
  };

  const formatTypeLabel = (t: UnifiedInvoiceRow['invoiceType']) => {
    if (t === 'ADVANCE_BOOKING') return 'Advance Booking';
    if (t === 'PRODUCTION_INVOICE') return 'Production';
    return 'Final Invoice';
  };

  return (
    <Box>
      <PageHeader
        title="Billing History"
        subtitle="Unified audit trail across Advance, Production & Final billing"
      />

      {error && (
        <Alert severity="error" sx={{ mb: 2 }} onClose={() => setError(null)}>
          {error}
        </Alert>
      )}

      <Card sx={{ mb: 2 }}>
        <CardContent sx={{ p: 1.5 }}>
          <Stack spacing={1.5}>
            <Box sx={{ display: 'flex', gap: 0.75, overflowX: 'auto', pb: 0.5 }}>
              {[
                { key: 'today', label: 'Today' },
                { key: 'yesterday', label: 'Yesterday' },
                { key: 'week', label: 'This Week' },
                { key: 'month', label: 'This Month' },
                { key: 'all', label: 'All Time' },
                { key: 'custom', label: 'Custom Range' },
              ].map((p) => (
                <Chip
                  key={p.key}
                  label={p.label}
                  color={datePreset === p.key ? 'primary' : 'default'}
                  onClick={() => setDatePreset(p.key)}
                />
              ))}
            </Box>

            {datePreset === 'custom' && (
              <Grid container spacing={1.5}>
                <Grid size={6}>
                  <TextField
                    label="From Date"
                    type="date"
                    InputLabelProps={{ shrink: true }}
                    value={fromDate}
                    onChange={(e) => setFromDate(e.target.value)}
                  />
                </Grid>
                <Grid size={6}>
                  <TextField
                    label="To Date"
                    type="date"
                    InputLabelProps={{ shrink: true }}
                    value={toDate}
                    onChange={(e) => setToDate(e.target.value)}
                  />
                </Grid>
              </Grid>
            )}

            <Grid container spacing={1.5}>
              <Grid size={{ xs: 12, sm: 4 }}>
                <TextField
                  placeholder="Invoice #, customer or mobile..."
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  InputProps={{
                    startAdornment: (
                      <InputAdornment position="start">
                        <Search />
                      </InputAdornment>
                    ),
                  }}
                />
              </Grid>
              <Grid size={{ xs: 6, sm: 4 }}>
                <TextField
                  select
                  label="Invoice Type"
                  value={typeFilter}
                  onChange={(e) => setTypeFilter(e.target.value)}
                >
                  <MenuItem value="ALL">All Types</MenuItem>
                  <MenuItem value="ADVANCE_BOOKING">Advance Booking</MenuItem>
                  <MenuItem value="PRODUCTION_INVOICE">Production Invoice</MenuItem>
                  <MenuItem value="FINAL_INVOICE">Final Invoice</MenuItem>
                </TextField>
              </Grid>
              <Grid size={{ xs: 6, sm: 4 }}>
                <TextField
                  select
                  label="Created By Admin"
                  value={createdById}
                  onChange={(e) => setCreatedById(e.target.value)}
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
          </Stack>
        </CardContent>
      </Card>

      {!isDesktop ? (
        <Stack spacing={1.25}>
          {invoices.map((row) => (
            <Card key={`${row.invoiceType}-${row.id}`}>
              <CardContent sx={{ p: 1.75 }}>
                <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                  <Box>
                    <Typography variant="subtitle1" fontWeight={800}>
                      {row.invoiceNumber}
                    </Typography>
                    <Typography variant="body2" fontWeight={600}>
                      {row.customerName} • {row.mobile}
                    </Typography>
                    <Typography variant="caption" color="text.secondary" display="block">
                      {formatTypeLabel(row.invoiceType)} • {formatDate(row.invoiceDate)}
                    </Typography>
                    <Typography variant="caption" color="text.secondary">
                      <Person sx={{ fontSize: 12, verticalAlign: 'middle' }} /> {row.createdByName} (
                      {row.createdByUsername})
                    </Typography>
                  </Box>
                  <Chip
                    size="small"
                    label={row.status.replace('_', ' ')}
                    color={getStatusChipColor(row.status)}
                  />
                </Box>

                <Stack
                  direction="row"
                  justifyContent="space-between"
                  sx={{ mt: 1.25, p: 1, bgcolor: '#F8FAFC', borderRadius: 2 }}
                >
                  <Typography variant="caption">
                    Total: <strong>{formatINR(row.totalAmount)}</strong>
                  </Typography>
                  <Typography variant="caption" color="success.dark">
                    Paid: <strong>{formatINR(row.paidAmount)}</strong>
                  </Typography>
                  <Typography variant="caption" color="error.main">
                    Pending: <strong>{formatINR(row.pendingAmount)}</strong>
                  </Typography>
                </Stack>

                <Button
                  size="small"
                  variant="outlined"
                  fullWidth
                  startIcon={<Print />}
                  onClick={() => handleOpenInvoice(row)}
                  sx={{ mt: 1.25 }}
                >
                  View / Print / PDF & Payments
                </Button>
              </CardContent>
            </Card>
          ))}
        </Stack>
      ) : (
        <Card>
          <TableContainer>
            <Table size="small">
              <TableHead>
                <TableRow>
                  <TableCell>Invoice #</TableCell>
                  <TableCell>Type</TableCell>
                  <TableCell>Customer</TableCell>
                  <TableCell>Date</TableCell>
                  <TableCell align="right">Total</TableCell>
                  <TableCell align="right">Paid</TableCell>
                  <TableCell align="right">Pending</TableCell>
                  <TableCell>Created By</TableCell>
                  <TableCell>Status</TableCell>
                  <TableCell align="right">Action</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {invoices.map((row) => (
                  <TableRow key={`${row.invoiceType}-${row.id}`} hover>
                    <TableCell sx={{ fontWeight: 700 }}>{row.invoiceNumber}</TableCell>
                    <TableCell>{formatTypeLabel(row.invoiceType)}</TableCell>
                    <TableCell>
                      {row.customerName}
                      <Typography variant="caption" display="block" color="text.secondary">
                        {row.mobile} {row.city ? `• ${row.city}` : ''}
                      </Typography>
                    </TableCell>
                    <TableCell>{formatDate(row.invoiceDate)}</TableCell>
                    <TableCell align="right">{formatINR(row.totalAmount)}</TableCell>
                    <TableCell align="right">{formatINR(row.paidAmount)}</TableCell>
                    <TableCell align="right">{formatINR(row.pendingAmount)}</TableCell>
                    <TableCell>{row.createdByName}</TableCell>
                    <TableCell>
                      <Chip
                        size="small"
                        label={row.status.replace('_', ' ')}
                        color={getStatusChipColor(row.status)}
                      />
                    </TableCell>
                    <TableCell align="right">
                      <Button size="small" onClick={() => handleOpenInvoice(row)}>
                        View / PDF
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </TableContainer>
        </Card>
      )}

      <InvoicePrintDialog
        open={!!printInvoice}
        onClose={() => setPrintInvoice(null)}
        invoice={printInvoice}
      />
    </Box>
  );
};
