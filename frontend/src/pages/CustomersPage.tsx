import React, { useCallback, useEffect, useState } from 'react';
import {
  Alert,
  Box,
  Button,
  Card,
  CardContent,
  Chip,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Divider,
  Grid2 as Grid,
  InputAdornment,
  Stack,
  TextField,
  Typography,
} from '@mui/material';
import { Call, Edit, LocationOn, Search } from '@mui/icons-material';
import { apiClient } from '../api/client';
import { Customer } from '../types';
import { PageHeader } from '../components/common/PageComponents';
import { formatDate, formatINR, getStatusChipColor } from '../utils/format';

export const CustomersPage: React.FC = () => {
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [search, setSearch] = useState('');
  const [error, setError] = useState<string | null>(null);

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Customer | null>(null);
  const [form, setForm] = useState({ name: '', mobile: '', city: '', address: '', notes: '' });

  const [detailOpen, setDetailOpen] = useState(false);
  const [detailData, setDetailData] = useState<any>(null);

  const loadCustomers = useCallback(async () => {
    try {
      const { data } = await apiClient.get<{ customers: Customer[] }>('/customers', {
        params: search ? { search } : undefined,
      });
      setCustomers(data.customers);
    } catch (err: any) {
      setError(err?.response?.data?.message || 'Failed to load customers');
    }
  }, [search]);

  useEffect(() => {
    const t = setTimeout(loadCustomers, 250);
    return () => clearTimeout(t);
  }, [loadCustomers]);

  const handleSave = async () => {
    try {
      if (editing) {
        await apiClient.put(`/customers/${editing.id}`, form);
      } else {
        await apiClient.post('/customers', form);
      }
      setFormOpen(false);
      await loadCustomers();
    } catch (err: any) {
      setError(err?.response?.data?.message || 'Failed to save customer');
    }
  };

  const openDetails = async (id: number) => {
    try {
      const { data } = await apiClient.get(`/customers/${id}`);
      setDetailData(data.customer);
      setDetailOpen(true);
    } catch (err: any) {
      setError(err?.response?.data?.message || 'Failed to load customer history');
    }
  };

  return (
    <Box>
      <PageHeader
        title="Customer Management"
        subtitle="Customer profiles, bookings & invoice history"
        actionLabel="Add Customer"
        onAction={() => {
          setEditing(null);
          setForm({ name: '', mobile: '', city: '', address: '', notes: '' });
          setFormOpen(true);
        }}
      />

      {error && (
        <Alert severity="error" sx={{ mb: 2 }} onClose={() => setError(null)}>
          {error}
        </Alert>
      )}

      <TextField
        placeholder="Search by name, mobile, or city..."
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
        {customers.map((c) => (
          <Grid key={c.id} size={{ xs: 12, sm: 6, lg: 4 }}>
            <Card>
              <CardContent>
                <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                  <Box>
                    <Typography variant="subtitle1" fontWeight={800}>
                      {c.name}
                    </Typography>
                    {c.customerCode && (
                      <Typography variant="caption" color="primary.dark" fontWeight={700} display="block">
                        {c.customerCode}
                      </Typography>
                    )}
                    <Stack direction="row" spacing={0.5} alignItems="center" color="text.secondary">
                      <Call sx={{ fontSize: 15 }} />
                      <Typography variant="body2">{c.mobile}</Typography>
                    </Stack>
                    {c.city && (
                      <Stack direction="row" spacing={0.5} alignItems="center" color="text.secondary">
                        <LocationOn sx={{ fontSize: 15 }} />
                        <Typography variant="body2">{c.city}</Typography>
                      </Stack>
                    )}
                  </Box>
                  <Button
                    size="small"
                    startIcon={<Edit />}
                    onClick={() => {
                      setEditing(c);
                      setForm({
                        name: c.name,
                        mobile: c.mobile,
                        city: c.city || '',
                        address: c.address || '',
                        notes: c.notes || '',
                      });
                      setFormOpen(true);
                    }}
                  >
                    Edit
                  </Button>
                </Box>

                <Stack direction="row" spacing={0.75} flexWrap="wrap" mt={1.5}>
                  <Chip size="small" label={`Bookings: ${c._count?.advanceBookings ?? 0}`} />
                  <Chip size="small" label={`Prod: ${c._count?.productionInvoices ?? 0}`} />
                  <Chip size="small" label={`Final: ${c._count?.finalInvoices ?? 0}`} />
                </Stack>

                <Stack direction="row" spacing={1} mt={1.5}>
                  <Button
                    size="small"
                    variant="outlined"
                    fullWidth
                    href={`tel:${c.mobile}`}
                    startIcon={<Call />}
                  >
                    Call
                  </Button>
                  <Button size="small" variant="contained" fullWidth onClick={() => openDetails(c.id)}>
                    History
                  </Button>
                </Stack>
              </CardContent>
            </Card>
          </Grid>
        ))}
      </Grid>

      {/* Customer Form Dialog */}
      <Dialog open={formOpen} onClose={() => setFormOpen(false)} fullWidth maxWidth="xs">
        <DialogTitle fontWeight={700}>{editing ? 'Edit Customer' : 'Add Customer'}</DialogTitle>
        <DialogContent>
          <Stack spacing={2} sx={{ mt: 1 }}>
            <TextField
              label="Customer Name"
              value={form.name}
              onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
            />
            <TextField
              label="Mobile Number"
              inputProps={{ inputMode: 'tel' }}
              value={form.mobile}
              onChange={(e) => setForm((f) => ({ ...f, mobile: e.target.value }))}
            />
            <TextField
              label="City"
              value={form.city}
              onChange={(e) => setForm((f) => ({ ...f, city: e.target.value }))}
            />
            <TextField
              label="Address"
              value={form.address}
              onChange={(e) => setForm((f) => ({ ...f, address: e.target.value }))}
            />
            <TextField
              label="Notes"
              multiline
              rows={2}
              value={form.notes}
              onChange={(e) => setForm((f) => ({ ...f, notes: e.target.value }))}
            />
          </Stack>
        </DialogContent>
        <DialogActions sx={{ p: 2 }}>
          <Button onClick={() => setFormOpen(false)}>Cancel</Button>
          <Button variant="contained" onClick={handleSave}>
            Save Customer
          </Button>
        </DialogActions>
      </Dialog>

      {/* Customer History Dialog */}
      <Dialog open={detailOpen} onClose={() => setDetailOpen(false)} fullWidth maxWidth="sm">
        <DialogTitle fontWeight={700}>
          {detailData?.name} {detailData?.customerCode ? `(${detailData.customerCode})` : ''} — Transaction History
        </DialogTitle>
        <DialogContent dividers>
          {detailData && (
            <Stack spacing={2}>
              <Typography variant="body2" color="text.secondary">
                Mobile: {detailData.mobile} {detailData.city ? `• ${detailData.city}` : ''}
              </Typography>

              <Divider />
              <Typography variant="subtitle2" fontWeight={700}>
                Advance Bookings ({detailData.advanceBookings?.length ?? 0})
              </Typography>
              {detailData.advanceBookings?.map((b: any) => (
                <Box key={b.id} sx={{ display: 'flex', justifyContent: 'space-between', py: 0.5 }}>
                  <Box>
                    <Typography variant="body2" fontWeight={600}>
                      {b.bookingNumber}
                    </Typography>
                    <Typography variant="caption" color="text.secondary">
                      {formatDate(b.bookingDate)} • {b.numberOfPersons} persons
                    </Typography>
                  </Box>
                  <Box textAlign="right">
                    <Typography variant="body2" fontWeight={700}>
                      {formatINR(b.grandTotal)}
                    </Typography>
                    <Chip size="small" label={b.status} color={getStatusChipColor(b.status)} />
                  </Box>
                </Box>
              ))}

              <Divider />
              <Typography variant="subtitle2" fontWeight={700}>
                Production Invoices ({detailData.productionInvoices?.length ?? 0})
              </Typography>
              {detailData.productionInvoices?.map((p: any) => (
                <Box key={p.id} sx={{ display: 'flex', justifyContent: 'space-between', py: 0.5 }}>
                  <Box>
                    <Typography variant="body2" fontWeight={600}>
                      {p.invoiceNumber}
                    </Typography>
                    <Typography variant="caption" color="text.secondary">
                      {formatDate(p.invoiceDate)}
                    </Typography>
                  </Box>
                  <Box textAlign="right">
                    <Typography variant="body2" fontWeight={700}>
                      {formatINR(p.grandTotal)}
                    </Typography>
                    <Chip size="small" label={p.status} color={getStatusChipColor(p.status)} />
                  </Box>
                </Box>
              ))}

              <Divider />
              <Typography variant="subtitle2" fontWeight={700}>
                Final Invoices ({detailData.finalInvoices?.length ?? 0})
              </Typography>
              {detailData.finalInvoices?.map((f: any) => (
                <Box key={f.id} sx={{ display: 'flex', justifyContent: 'space-between', py: 0.5 }}>
                  <Box>
                    <Typography variant="body2" fontWeight={600}>
                      {f.invoiceNumber}
                    </Typography>
                    <Typography variant="caption" color="text.secondary">
                      {formatDate(f.invoiceDate)}
                    </Typography>
                  </Box>
                  <Box textAlign="right">
                    <Typography variant="body2" fontWeight={700}>
                      {formatINR(f.grandTotal)}
                    </Typography>
                    <Chip size="small" label={f.status} color={getStatusChipColor(f.status)} />
                  </Box>
                </Box>
              ))}
            </Stack>
          )}
        </DialogContent>
        <DialogActions sx={{ p: 1.5 }}>
          <Button onClick={() => setDetailOpen(false)} fullWidth variant="outlined">
            Close
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
};
