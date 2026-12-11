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
  Stack,
  TextField,
  Typography,
} from '@mui/material';
import { Cancel, Payment, Print, Search, SwapHoriz } from '@mui/icons-material';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { apiClient } from '../api/client';
import { FinalInvoice } from '../types';
import { PageHeader } from '../components/common/PageComponents';
import { PaymentRecordDialog } from '../components/invoices/PaymentRecordDialog';
import { InvoicePrintDialog, PrintableInvoiceData } from '../components/invoices/InvoicePrintDialog';
import { formatDate, formatINR, getStatusChipColor } from '../utils/format';

export const FinalInvoicePage: React.FC = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const [invoices, setInvoices] = useState<FinalInvoice[]>([]);
  const [search, setSearch] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [paymentTarget, setPaymentTarget] = useState<FinalInvoice | null>(null);
  const [printInvoice, setPrintInvoice] = useState<PrintableInvoiceData | null>(null);

  const loadInvoices = useCallback(async () => {
    try {
      const { data } = await apiClient.get<{ invoices: FinalInvoice[] }>('/final-invoices', {
        params: search.trim() ? { search: search.trim() } : undefined,
      });
      setInvoices(data.invoices);
    } catch (err: any) {
      setError(err?.response?.data?.message || 'Failed to load final invoices');
    }
  }, [search]);

  useEffect(() => {
    const t = setTimeout(loadInvoices, 200);
    return () => clearTimeout(t);
  }, [loadInvoices]);

  const openPrint = useCallback(async (id: number) => {
    try {
      const { data } = await apiClient.get<{ invoice: FinalInvoice }>(`/final-invoices/${id}`);
      const inv = data.invoice;
      setPrintInvoice({
        typeLabel: 'Final Customer Invoice',
        invoiceNumber: inv.invoiceNumber,
        invoiceDate: inv.invoiceDate,
        status: inv.status,
        customerName: inv.customer.name,
        mobile: inv.customer.mobile,
        city: inv.customer.city,
        advanceBookingNumber: inv.advanceBooking?.bookingNumber ?? null,
        items: inv.items.map((i) => ({ ...i, quantity: Number(i.quantity), price: Number(i.price), totalAmount: Number(i.totalAmount) })),
        subtotal: Number(inv.subtotal),
        additionalCharges: Number(inv.additionalCharges),
        discount: Number(inv.discount),
        grandTotal: Number(inv.grandTotal),
        advanceAdjusted: Number(inv.advanceAdjusted),
        paidAmount: Number(inv.paidAmount),
        remainingBalance: Number(inv.remainingBalance),
        notes: inv.notes,
        createdByName: inv.createdBy?.name,
        payments: inv.payments,
      });
    } catch (err: any) {
      setError(err?.response?.data?.message || 'Failed to load final invoice details');
    }
  }, []);

  useEffect(() => {
    const id = searchParams.get('id');
    if (id) openPrint(Number(id));
  }, [searchParams, openPrint]);

  return (
    <Box>
      <PageHeader
        title="Final Billing"
        subtitle="Converted advance bookings with advance adjustment & balance tracking"
        actionLabel="Convert Booking"
        onAction={() => navigate('/bookings')}
      />

      {error && (
        <Alert severity="error" sx={{ mb: 2 }} onClose={() => setError(null)}>
          {error}
        </Alert>
      )}

      <TextField
        placeholder="Search invoice #, booking #, customer or mobile..."
        value={search}
        onChange={(e) => setSearch(e.target.value)}
        sx={{ mb: 2 }}
        InputProps={{
          startAdornment: (
            <InputAdornment position="start">
              <Search />
            </InputAdornment>
          ),
        }}
      />

      <Grid container spacing={1.5}>
        {invoices.map((inv) => (
          <Grid key={inv.id} size={{ xs: 12, md: 6 }}>
            <Card>
              <CardContent>
                <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 1 }}>
                  <Box>
                    <Typography variant="subtitle1" fontWeight={800}>
                      {inv.invoiceNumber}
                    </Typography>
                    <Typography variant="body2" fontWeight={600}>
                      {inv.customer.name} ({inv.customer.mobile})
                    </Typography>
                    <Typography variant="caption" color="text.secondary">
                      {formatDate(inv.invoiceDate)} • By {inv.createdBy?.name}
                    </Typography>
                    {inv.advanceBooking && (
                      <Typography variant="caption" color="secondary.dark" fontWeight={700} display="block">
                        From Booking: {inv.advanceBooking.bookingNumber}
                      </Typography>
                    )}
                  </Box>
                  <Chip
                    size="small"
                    label={inv.status.replace('_', ' ')}
                    color={getStatusChipColor(inv.status)}
                  />
                </Box>

                <Box sx={{ p: 1.2, bgcolor: '#F8FAFC', borderRadius: 2, mb: 1.5 }}>
                  <Stack direction="row" justifyContent="space-between">
                    <Typography variant="caption">
                      Final Total: <strong>{formatINR(inv.grandTotal)}</strong>
                    </Typography>
                    <Typography variant="caption" color="secondary.dark">
                      Advance: <strong>{formatINR(inv.advanceAdjusted)}</strong>
                    </Typography>
                  </Stack>
                  <Stack direction="row" justifyContent="space-between" mt={0.5}>
                    <Typography variant="caption" color="success.dark">
                      Paid: <strong>{formatINR(inv.paidAmount)}</strong>
                    </Typography>
                    <Typography variant="caption" color="error.main">
                      Balance: <strong>{formatINR(inv.remainingBalance)}</strong>
                    </Typography>
                  </Stack>
                </Box>

                <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap>
                  <Button
                    size="small"
                    variant="outlined"
                    startIcon={<Print />}
                    onClick={() => openPrint(inv.id)}
                  >
                    View / PDF
                  </Button>
                  {inv.status !== 'CANCELLED' && Number(inv.remainingBalance) > 0 && (
                    <Button
                      size="small"
                      variant="contained"
                      color="success"
                      startIcon={<Payment />}
                      onClick={() => setPaymentTarget(inv)}
                    >
                      Collect Balance
                    </Button>
                  )}
                  {inv.status !== 'CANCELLED' && (
                    <Button
                      size="small"
                      color="error"
                      startIcon={<Cancel />}
                      onClick={async () => {
                        const reason = window.prompt('Enter cancellation reason:');
                        if (!reason || reason.trim().length < 3) return;
                        try {
                          await apiClient.post(`/final-invoices/${inv.id}/cancel`, { reason });
                          await loadInvoices();
                        } catch (err: any) {
                          setError(err?.response?.data?.message || 'Cancel failed');
                        }
                      }}
                    >
                      Cancel
                    </Button>
                  )}
                </Stack>
              </CardContent>
            </Card>
          </Grid>
        ))}

        {invoices.length === 0 && (
          <Grid size={12}>
            <Card>
              <CardContent sx={{ textAlign: 'center', py: 4 }}>
                <SwapHoriz color="action" sx={{ fontSize: 40, mb: 1 }} />
                <Typography variant="body1" fontWeight={600}>
                  No Final Invoices yet
                </Typography>
                <Typography variant="body2" color="text.secondary" mb={2}>
                  Convert an Advance Booking into a Final Invoice from Advance Booking.
                </Typography>
                <Button variant="contained" onClick={() => navigate('/bookings')}>
                  Go to Advance Bookings
                </Button>
              </CardContent>
            </Card>
          </Grid>
        )}
      </Grid>

      <PaymentRecordDialog
        open={!!paymentTarget}
        onClose={() => setPaymentTarget(null)}
        title={`Collect Balance — ${paymentTarget?.invoiceNumber}`}
        maxAmount={Number(paymentTarget?.remainingBalance ?? 0)}
        onSubmit={async (payload) => {
          if (!paymentTarget) return;
          await apiClient.post(`/final-invoices/${paymentTarget.id}/payments`, payload);
          await loadInvoices();
        }}
      />

      <InvoicePrintDialog
        open={!!printInvoice}
        onClose={() => setPrintInvoice(null)}
        invoice={printInvoice}
      />
    </Box>
  );
};
