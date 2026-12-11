import React, { useCallback, useEffect, useMemo, useState } from 'react';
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
  Grid2 as Grid,
  InputAdornment,
  MenuItem,
  Stack,
  Tab,
  Tabs,
  TextField,
  Typography,
} from '@mui/material';
import { Cancel, Edit, Payment, Search } from '@mui/icons-material';
import { apiClient } from '../api/client';
import { Expense, ExpenseCategory, PaymentMethod } from '../types';
import { PageHeader } from '../components/common/PageComponents';
import { PaymentRecordDialog } from '../components/invoices/PaymentRecordDialog';
import { formatDate, formatINR, getStatusChipColor, todayISO } from '../utils/format';

type StaffRole = 'Chef' | 'Waiter' | 'Owner';

export const SalaryPage: React.FC = () => {
  const [roleTab, setRoleTab] = useState<'ALL' | StaffRole>('ALL');
  const [salaryCategoryId, setSalaryCategoryId] = useState<number | null>(null);
  const [salaries, setSalaries] = useState<Expense[]>([]);
  const [search, setSearch] = useState('');
  const [error, setError] = useState<string | null>(null);

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Expense | null>(null);
  const [form, setForm] = useState({
    staffRole: 'Chef' as StaffRole,
    paidTo: '',
    title: 'Monthly Salary',
    expenseDate: todayISO(),
    amount: '',
    paidAmount: '',
    paymentMethod: 'CASH' as PaymentMethod,
    description: '',
  });
  const [payTarget, setPayTarget] = useState<Expense | null>(null);

  useEffect(() => {
    apiClient
      .get<{ categories: ExpenseCategory[] }>('/expenses/categories')
      .then(({ data }) => {
        const match = data.categories.find((c) => c.slug === 'employee-salary');
        if (match) setSalaryCategoryId(match.id);
      })
      .catch(() => {});
  }, []);

  const loadSalaries = useCallback(async () => {
    try {
      const params: Record<string, string> = { categorySlug: 'employee-salary' };
      if (search.trim()) params.search = search.trim();
      const { data } = await apiClient.get<{ expenses: Expense[] }>('/expenses', { params });
      setSalaries(data.expenses);
    } catch (err: any) {
      setError(err?.response?.data?.message || 'Failed to load salaries');
    }
  }, [search]);

  useEffect(() => {
    const t = setTimeout(loadSalaries, 200);
    return () => clearTimeout(t);
  }, [loadSalaries]);

  const totals = useMemo(() => {
    const active = salaries.filter((s) => s.paymentStatus !== 'CANCELLED');
    const sumByRole = (role: StaffRole) =>
      active
        .filter((s) => s.staffRole === role)
        .reduce((acc, s) => acc + Number(s.amount), 0);
    const pending = active.reduce((acc, s) => acc + Number(s.pendingAmount), 0);
    return {
      chef: sumByRole('Chef'),
      waiter: sumByRole('Waiter'),
      owner: sumByRole('Owner'),
      pending,
    };
  }, [salaries]);

  const filteredSalaries = useMemo(() => {
    if (roleTab === 'ALL') return salaries;
    return salaries.filter((s) => s.staffRole === roleTab);
  }, [salaries, roleTab]);

  const openAddDialog = () => {
    setEditing(null);
    setForm({
      staffRole: roleTab === 'ALL' ? 'Chef' : roleTab,
      paidTo: '',
      title: 'Monthly Salary',
      expenseDate: todayISO(),
      amount: '',
      paidAmount: '',
      paymentMethod: 'CASH',
      description: '',
    });
    setFormOpen(true);
  };

  const handleSave = async () => {
    if (!salaryCategoryId) {
      setError('Employee Salary category is not configured');
      return;
    }
    if (!form.paidTo.trim()) {
      setError('Please enter staff member name');
      return;
    }
    setError(null);
    try {
      const payload = {
        categoryId: salaryCategoryId,
        staffRole: form.staffRole,
        paidTo: form.paidTo.trim(),
        title: form.title.trim() || `${form.staffRole} Salary`,
        expenseDate: form.expenseDate,
        amount: Number(form.amount),
        paidAmount: Number(form.paidAmount || form.amount || 0),
        paymentMethod: form.paymentMethod,
        description: form.description.trim() || null,
      };

      if (editing) {
        await apiClient.put(`/expenses/${editing.id}`, payload);
      } else {
        await apiClient.post('/expenses', payload);
      }
      setFormOpen(false);
      await loadSalaries();
    } catch (err: any) {
      setError(err?.response?.data?.message || 'Failed to save salary');
    }
  };

  return (
    <Box>
      <PageHeader
        title="Employee Salary"
        subtitle="Category-wise salary management for Chef, Waiter & Owner"
        actionLabel="Add Salary"
        onAction={openAddDialog}
      />

      {error && (
        <Alert severity="error" sx={{ mb: 2 }} onClose={() => setError(null)}>
          {error}
        </Alert>
      )}

      <Grid container spacing={1.25} mb={2}>
        <Grid size={{ xs: 6, sm: 3 }}>
          <Card sx={{ bgcolor: '#EFF6FF' }}>
            <CardContent sx={{ p: 1.5, '&:last-child': { pb: 1.5 } }}>
              <Typography variant="caption" color="text.secondary" fontWeight={600}>
                Chef Salary
              </Typography>
              <Typography variant="h6" fontWeight={800} color="primary.dark">
                {formatINR(totals.chef)}
              </Typography>
            </CardContent>
          </Card>
        </Grid>
        <Grid size={{ xs: 6, sm: 3 }}>
          <Card sx={{ bgcolor: '#F0F9FF' }}>
            <CardContent sx={{ p: 1.5, '&:last-child': { pb: 1.5 } }}>
              <Typography variant="caption" color="text.secondary" fontWeight={600}>
                Waiter Salary
              </Typography>
              <Typography variant="h6" fontWeight={800} color="secondary.dark">
                {formatINR(totals.waiter)}
              </Typography>
            </CardContent>
          </Card>
        </Grid>
        <Grid size={{ xs: 6, sm: 3 }}>
          <Card>
            <CardContent sx={{ p: 1.5, '&:last-child': { pb: 1.5 } }}>
              <Typography variant="caption" color="text.secondary" fontWeight={600}>
                Owner Salary
              </Typography>
              <Typography variant="h6" fontWeight={800}>
                {formatINR(totals.owner)}
              </Typography>
            </CardContent>
          </Card>
        </Grid>
        <Grid size={{ xs: 6, sm: 3 }}>
          <Card>
            <CardContent sx={{ p: 1.5, '&:last-child': { pb: 1.5 } }}>
              <Typography variant="caption" color="text.secondary" fontWeight={600}>
                Pending Balance
              </Typography>
              <Typography variant="h6" fontWeight={800} color="error.main">
                {formatINR(totals.pending)}
              </Typography>
            </CardContent>
          </Card>
        </Grid>
      </Grid>

      <Tabs
        value={roleTab}
        onChange={(_e, v) => setRoleTab(v)}
        variant="scrollable"
        scrollButtons="auto"
        sx={{ mb: 1.5 }}
      >
        <Tab label="All Staff" value="ALL" />
        <Tab label="Chef" value="Chef" />
        <Tab label="Waiter" value="Waiter" />
        <Tab label="Owner" value="Owner" />
      </Tabs>

      <TextField
        placeholder="Search staff name or salary title..."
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
        {filteredSalaries.map((sal) => (
          <Grid key={sal.id} size={{ xs: 12, md: 6 }}>
            <Card>
              <CardContent>
                <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 1 }}>
                  <Box>
                    <Stack direction="row" spacing={1} alignItems="center">
                      <Typography variant="subtitle1" fontWeight={800}>
                        {sal.paidTo || sal.title}
                      </Typography>
                      {sal.staffRole && (
                        <Chip size="small" color="primary" variant="outlined" label={sal.staffRole} />
                      )}
                    </Stack>
                    <Typography variant="caption" color="text.secondary">
                      {sal.title} • {formatDate(sal.expenseDate)} • {sal.paymentMethod}
                    </Typography>
                  </Box>
                  <Chip
                    size="small"
                    label={sal.paymentStatus.replace('_', ' ')}
                    color={getStatusChipColor(sal.paymentStatus)}
                  />
                </Box>

                <Stack
                  direction="row"
                  justifyContent="space-between"
                  sx={{ p: 1, bgcolor: '#F8FAFC', borderRadius: 2, mb: 1.5 }}
                >
                  <Typography variant="caption">
                    Salary: <strong>{formatINR(sal.amount)}</strong>
                  </Typography>
                  <Typography variant="caption" color="success.dark">
                    Paid: <strong>{formatINR(sal.paidAmount)}</strong>
                  </Typography>
                  <Typography variant="caption" color="error.main">
                    Pending: <strong>{formatINR(sal.pendingAmount)}</strong>
                  </Typography>
                </Stack>

                {sal.paymentStatus !== 'CANCELLED' && (
                  <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap>
                    <Button
                      size="small"
                      variant="outlined"
                      startIcon={<Edit />}
                      onClick={() => {
                        setEditing(sal);
                        setForm({
                          staffRole: (sal.staffRole as StaffRole) || 'Chef',
                          paidTo: sal.paidTo || '',
                          title: sal.title,
                          expenseDate: sal.expenseDate.slice(0, 10),
                          amount: String(sal.amount),
                          paidAmount: String(sal.paidAmount),
                          paymentMethod: sal.paymentMethod,
                          description: sal.description || '',
                        });
                        setFormOpen(true);
                      }}
                    >
                      Edit
                    </Button>
                    {Number(sal.pendingAmount) > 0 && (
                      <Button
                        size="small"
                        variant="contained"
                        color="success"
                        startIcon={<Payment />}
                        onClick={() => setPayTarget(sal)}
                      >
                        Pay Balance
                      </Button>
                    )}
                    <Button
                      size="small"
                      color="error"
                      startIcon={<Cancel />}
                      onClick={async () => {
                        const reason = window.prompt('Enter cancellation reason:');
                        if (!reason || reason.trim().length < 3) return;
                        await apiClient.post(`/expenses/${sal.id}/cancel`, { reason });
                        await loadSalaries();
                      }}
                    >
                      Cancel
                    </Button>
                  </Stack>
                )}
              </CardContent>
            </Card>
          </Grid>
        ))}

        {filteredSalaries.length === 0 && (
          <Grid size={12}>
            <Card>
              <CardContent sx={{ textAlign: 'center', py: 4 }}>
                <Typography color="text.secondary">
                  No salary entries found for this category.
                </Typography>
              </CardContent>
            </Card>
          </Grid>
        )}
      </Grid>

      <Dialog open={formOpen} onClose={() => setFormOpen(false)} fullWidth maxWidth="sm">
        <DialogTitle fontWeight={700}>
          {editing ? 'Edit Employee Salary' : 'Add Employee Salary'}
        </DialogTitle>
        <DialogContent>
          <Stack spacing={2} sx={{ mt: 1 }}>
            <TextField
              select
              label="Staff Category"
              value={form.staffRole}
              onChange={(e) => setForm((f) => ({ ...f, staffRole: e.target.value as StaffRole }))}
            >
              <MenuItem value="Chef">Chef</MenuItem>
              <MenuItem value="Waiter">Waiter</MenuItem>
              <MenuItem value="Owner">Owner</MenuItem>
            </TextField>
            <TextField
              label="Staff Member Name"
              value={form.paidTo}
              onChange={(e) => setForm((f) => ({ ...f, paidTo: e.target.value }))}
            />
            <TextField
              label="Salary Title / Period"
              value={form.title}
              onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))}
              placeholder="e.g. December Salary"
            />
            <TextField
              label="Salary Date"
              type="date"
              InputLabelProps={{ shrink: true }}
              value={form.expenseDate}
              onChange={(e) => setForm((f) => ({ ...f, expenseDate: e.target.value }))}
            />
            <Stack direction="row" spacing={1.5}>
              <TextField
                label="Total Salary (₹)"
                type="number"
                inputProps={{ inputMode: 'decimal' }}
                value={form.amount}
                onChange={(e) => setForm((f) => ({ ...f, amount: e.target.value }))}
              />
              <TextField
                label="Paid Amount (₹)"
                type="number"
                inputProps={{ inputMode: 'decimal' }}
                placeholder="Defaults to full"
                value={form.paidAmount}
                onChange={(e) => setForm((f) => ({ ...f, paidAmount: e.target.value }))}
              />
            </Stack>
            <TextField
              select
              label="Payment Method"
              value={form.paymentMethod}
              onChange={(e) =>
                setForm((f) => ({ ...f, paymentMethod: e.target.value as PaymentMethod }))
              }
            >
              <MenuItem value="CASH">Cash</MenuItem>
              <MenuItem value="UPI">UPI</MenuItem>
              <MenuItem value="CARD">Card</MenuItem>
              <MenuItem value="BANK_TRANSFER">Bank Transfer</MenuItem>
            </TextField>
            <TextField
              label="Notes (Optional)"
              multiline
              rows={2}
              value={form.description}
              onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
            />
          </Stack>
        </DialogContent>
        <DialogActions sx={{ p: 2 }}>
          <Button onClick={() => setFormOpen(false)}>Cancel</Button>
          <Button variant="contained" onClick={handleSave}>
            Save Salary
          </Button>
        </DialogActions>
      </Dialog>

      <PaymentRecordDialog
        open={!!payTarget}
        onClose={() => setPayTarget(null)}
        title={`Pay Salary Balance — ${payTarget?.paidTo || payTarget?.title}`}
        maxAmount={Number(payTarget?.pendingAmount ?? 0)}
        onSubmit={async ({ amount }) => {
          if (!payTarget) return;
          await apiClient.post(`/expenses/${payTarget.id}/payments`, { amount });
          await loadSalaries();
        }}
      />
    </Box>
  );
};
