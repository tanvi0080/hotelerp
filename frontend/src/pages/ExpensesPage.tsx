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
  Grid2 as Grid,
  InputAdornment,
  Link,
  MenuItem,
  Stack,
  Tab,
  Tabs,
  TextField,
  Typography,
} from '@mui/material';
import { AttachFile, Cancel, Edit, Payment, Search } from '@mui/icons-material';
import { apiClient } from '../api/client';
import { Expense, ExpenseCategory, PaymentMethod } from '../types';
import { PageHeader } from '../components/common/PageComponents';
import { PaymentRecordDialog } from '../components/invoices/PaymentRecordDialog';
import { formatDate, formatINR, getStatusChipColor, todayISO } from '../utils/format';

export const ExpensesPage: React.FC = () => {
  const [tab, setTab] = useState<
    'all' | 'electricity-bill' | 'water-bill' | 'employee-salary' | 'other' | 'summary'
  >('all');
  const [staffRoleFilter, setStaffRoleFilter] = useState<'ALL' | 'Chef' | 'Waiter' | 'Owner'>('ALL');
  const [categories, setCategories] = useState<ExpenseCategory[]>([]);
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [summary, setSummary] = useState<
    Array<{ categoryId: number; categoryName: string; slug: string; totalAmount: number; count: number }>
  >([]);
  const [search, setSearch] = useState('');
  const [error, setError] = useState<string | null>(null);

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Expense | null>(null);
  const [form, setForm] = useState({
    categoryId: '',
    title: '',
    expenseDate: todayISO(),
    amount: '',
    paidAmount: '',
    paymentMethod: 'CASH' as PaymentMethod,
    paidTo: '',
    staffRole: 'Chef',
    description: '',
  });
  const [attachmentFile, setAttachmentFile] = useState<File | null>(null);
  const [payTarget, setPayTarget] = useState<Expense | null>(null);

  useEffect(() => {
    apiClient
      .get<{ categories: ExpenseCategory[] }>('/expenses/categories')
      .then(({ data }) => setCategories(data.categories))
      .catch(() => {});
  }, []);

  const loadData = useCallback(async () => {
    try {
      if (tab === 'summary') {
        const { data } = await apiClient.get('/expenses/summary/categories');
        setSummary(data.summary);
        return;
      }
      const params: Record<string, string> = {};
      if (tab !== 'all') params.categorySlug = tab;
      if (tab === 'employee-salary' && staffRoleFilter !== 'ALL') {
        params.staffRole = staffRoleFilter;
      }
      if (search.trim()) params.search = search.trim();
      const { data } = await apiClient.get<{ expenses: Expense[] }>('/expenses', { params });
      setExpenses(data.expenses);
    } catch (err: any) {
      setError(err?.response?.data?.message || 'Failed to load expenses');
    }
  }, [tab, staffRoleFilter, search]);

  useEffect(() => {
    const t = setTimeout(loadData, 200);
    return () => clearTimeout(t);
  }, [loadData]);

  const openAddDialog = () => {
    setEditing(null);
    let defaultCatId = categories[0]?.id ? String(categories[0].id) : '';
    if (tab === 'electricity-bill' || tab === 'water-bill' || tab === 'employee-salary') {
      const match = categories.find((c) => c.slug === tab);
      if (match) defaultCatId = String(match.id);
    }
    setForm({
      categoryId: defaultCatId,
      title:
        tab === 'electricity-bill'
          ? 'Monthly Electricity Bill'
          : tab === 'water-bill'
          ? 'Monthly Water Bill'
          : tab === 'employee-salary'
          ? 'Monthly Salary'
          : '',
      expenseDate: todayISO(),
      amount: '',
      paidAmount: '',
      paymentMethod: 'CASH',
      paidTo: '',
      staffRole: 'Chef',
      description: '',
    });
    setAttachmentFile(null);
    setFormOpen(true);
  };

  const handleSave = async () => {
    setError(null);
    try {
      const selectedCat = categories.find((c) => String(c.id) === form.categoryId);
      const isSalary = selectedCat?.slug === 'employee-salary';

      const fd = new FormData();
      fd.append('categoryId', form.categoryId);
      fd.append('title', form.title);
      fd.append('expenseDate', form.expenseDate);
      fd.append('amount', form.amount);
      fd.append('paidAmount', form.paidAmount || form.amount || '0');
      fd.append('paymentMethod', form.paymentMethod);
      fd.append('paidTo', form.paidTo);
      if (isSalary) fd.append('staffRole', form.staffRole);
      fd.append('description', form.description);
      if (attachmentFile) fd.append('attachment', attachmentFile);

      if (editing) {
        await apiClient.put(`/expenses/${editing.id}`, fd, {
          headers: { 'Content-Type': 'multipart/form-data' },
        });
      } else {
        await apiClient.post('/expenses', fd, {
          headers: { 'Content-Type': 'multipart/form-data' },
        });
      }
      setFormOpen(false);
      await loadData();
    } catch (err: any) {
      setError(err?.response?.data?.message || 'Failed to save expense');
    }
  };

  return (
    <Box>
      <PageHeader
        title="Expense Management"
        subtitle="Bills, raw materials, salaries, attachments & pending payments"
        actionLabel="Add Expense"
        onAction={openAddDialog}
      />

      {error && (
        <Alert severity="error" sx={{ mb: 2 }} onClose={() => setError(null)}>
          {error}
        </Alert>
      )}

      <Tabs
        value={tab}
        onChange={(_e, v) => setTab(v)}
        variant="scrollable"
        scrollButtons="auto"
        sx={{ mb: 2 }}
      >
        <Tab label="All Expenses" value="all" />
        <Tab label="Electricity Bill" value="electricity-bill" />
        <Tab label="Water Bill" value="water-bill" />
        <Tab label="Employee Salary" value="employee-salary" />
        <Tab label="Other Expenses" value="other" />
        <Tab label="Category Summary" value="summary" />
      </Tabs>

      {tab === 'summary' ? (
        <Grid container spacing={1.5}>
          {summary.map((s) => (
            <Grid key={s.categoryId} size={{ xs: 12, sm: 6, md: 4 }}>
              <Card>
                <CardContent>
                  <Typography variant="subtitle1" fontWeight={700}>
                    {s.categoryName}
                  </Typography>
                  <Typography variant="h5" fontWeight={800} color="primary.dark" mt={0.5}>
                    {formatINR(s.totalAmount)}
                  </Typography>
                  <Typography variant="caption" color="text.secondary">
                    {s.count} expense entries
                  </Typography>
                </CardContent>
              </Card>
            </Grid>
          ))}
        </Grid>
      ) : (
        <Stack spacing={1.5}>
          <TextField
            placeholder="Search title or staff / vendor..."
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

          {tab === 'employee-salary' && (
            <Box sx={{ display: 'flex', gap: 0.75, overflowX: 'auto', pb: 0.5 }}>
              {(['ALL', 'Chef', 'Waiter', 'Owner'] as const).map((role) => (
                <Chip
                  key={role}
                  label={role === 'ALL' ? 'All Staff' : role}
                  color={staffRoleFilter === role ? 'primary' : 'default'}
                  onClick={() => setStaffRoleFilter(role)}
                />
              ))}
            </Box>
          )}

          <Grid container spacing={1.5}>
            {expenses.map((exp) => (
              <Grid key={exp.id} size={{ xs: 12, md: 6 }}>
                <Card>
                  <CardContent>
                    <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 1 }}>
                      <Box>
                        <Typography variant="subtitle1" fontWeight={800}>
                          {exp.title}
                        </Typography>
                        {exp.expenseCode && (
                          <Typography variant="caption" color="primary.dark" fontWeight={700} display="block">
                            {exp.expenseCode}
                          </Typography>
                        )}
                        <Typography variant="caption" color="text.secondary">
                          {exp.category?.name} • {formatDate(exp.expenseDate)}
                          {exp.staffRole ? ` • Role: ${exp.staffRole}` : ''}
                        </Typography>
                        {exp.paidTo && (
                          <Typography variant="caption" display="block" color="text.secondary">
                            Paid To: {exp.paidTo} ({exp.paymentMethod})
                          </Typography>
                        )}
                      </Box>
                      <Chip
                        size="small"
                        label={exp.paymentStatus.replace('_', ' ')}
                        color={getStatusChipColor(exp.paymentStatus)}
                      />
                    </Box>

                    <Stack
                      direction="row"
                      justifyContent="space-between"
                      sx={{ p: 1, bgcolor: '#F8FAFC', borderRadius: 2, mb: 1.5 }}
                    >
                      <Typography variant="caption">
                        Amount: <strong>{formatINR(exp.amount)}</strong>
                      </Typography>
                      <Typography variant="caption" color="success.dark">
                        Paid: <strong>{formatINR(exp.paidAmount)}</strong>
                      </Typography>
                      <Typography variant="caption" color="error.main">
                        Pending: <strong>{formatINR(exp.pendingAmount)}</strong>
                      </Typography>
                    </Stack>

                    <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap>
                      {exp.attachmentUrl && (
                        <Button
                          size="small"
                          variant="outlined"
                          component={Link}
                          href={exp.attachmentUrl}
                          target="_blank"
                          startIcon={<AttachFile />}
                        >
                          Bill
                        </Button>
                      )}
                      {exp.paymentStatus !== 'CANCELLED' && (
                        <>
                          {exp.paymentStatus !== 'PAID' && (
                            <Button
                              size="small"
                              variant="outlined"
                              startIcon={<Edit />}
                              onClick={() => {
                                setEditing(exp);
                                setForm({
                                  categoryId: String(exp.categoryId),
                                  title: exp.title,
                                  expenseDate: exp.expenseDate.slice(0, 10),
                                  amount: String(exp.amount),
                                  paidAmount: String(exp.paidAmount),
                                  paymentMethod: exp.paymentMethod,
                                  paidTo: exp.paidTo || '',
                                  staffRole: exp.staffRole || 'Chef',
                                  description: exp.description || '',
                                });
                                setAttachmentFile(null);
                                setFormOpen(true);
                              }}
                            >
                              Edit
                            </Button>
                          )}
                          {Number(exp.pendingAmount) > 0 && (
                            <Button
                              size="small"
                              variant="contained"
                              color="success"
                              startIcon={<Payment />}
                              onClick={() => setPayTarget(exp)}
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
                              await apiClient.post(`/expenses/${exp.id}/cancel`, { reason });
                              await loadData();
                            }}
                          >
                            Cancel
                          </Button>
                        </>
                      )}
                    </Stack>
                  </CardContent>
                </Card>
              </Grid>
            ))}
          </Grid>
        </Stack>
      )}

      {/* Expense Dialog */}
      <Dialog open={formOpen} onClose={() => setFormOpen(false)} fullWidth maxWidth="sm">
        <DialogTitle fontWeight={700}>{editing ? 'Edit Expense' : 'Add Expense'}</DialogTitle>
        <DialogContent>
          <Stack spacing={2} sx={{ mt: 1 }}>
            <TextField
              select
              label="Expense Category"
              value={form.categoryId}
              onChange={(e) => setForm((f) => ({ ...f, categoryId: e.target.value }))}
            >
              {categories.map((c) => (
                <MenuItem key={c.id} value={String(c.id)}>
                  {c.name}
                </MenuItem>
              ))}
            </TextField>
            <TextField
              label="Expense Title"
              value={form.title}
              onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))}
            />
            {categories.find((c) => String(c.id) === form.categoryId)?.slug ===
              'employee-salary' && (
              <TextField
                select
                label="Staff Category (Role)"
                value={form.staffRole}
                onChange={(e) => setForm((f) => ({ ...f, staffRole: e.target.value }))}
              >
                <MenuItem value="Chef">Chef</MenuItem>
                <MenuItem value="Waiter">Waiter</MenuItem>
                <MenuItem value="Owner">Owner</MenuItem>
              </TextField>
            )}
            <TextField
              label="Expense Date"
              type="date"
              InputLabelProps={{ shrink: true }}
              value={form.expenseDate}
              onChange={(e) => setForm((f) => ({ ...f, expenseDate: e.target.value }))}
            />
            <Stack direction="row" spacing={1.5}>
              <TextField
                label="Total Amount (₹)"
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
            <Stack direction="row" spacing={1.5}>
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
                label="Paid To (Vendor / Staff)"
                value={form.paidTo}
                onChange={(e) => setForm((f) => ({ ...f, paidTo: e.target.value }))}
              />
            </Stack>
            <TextField
              label="Description"
              multiline
              rows={2}
              value={form.description}
              onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
            />
            <Button variant="outlined" component="label" startIcon={<AttachFile />}>
              {attachmentFile
                ? `Selected: ${attachmentFile.name}`
                : 'Attach Bill Image or PDF (Optional)'}
              <input
                type="file"
                hidden
                accept="image/*,application/pdf"
                onChange={(e) => setAttachmentFile(e.target.files?.[0] ?? null)}
              />
            </Button>
          </Stack>
        </DialogContent>
        <DialogActions sx={{ p: 2 }}>
          <Button onClick={() => setFormOpen(false)}>Cancel</Button>
          <Button variant="contained" onClick={handleSave}>
            Save Expense
          </Button>
        </DialogActions>
      </Dialog>

      <PaymentRecordDialog
        open={!!payTarget}
        onClose={() => setPayTarget(null)}
        title={`Pay Expense — ${payTarget?.title}`}
        maxAmount={Number(payTarget?.pendingAmount ?? 0)}
        onSubmit={async ({ amount }) => {
          if (!payTarget) return;
          await apiClient.post(`/expenses/${payTarget.id}/payments`, { amount });
          await loadData();
        }}
      />
    </Box>
  );
};
