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
  IconButton,
  InputAdornment,
  MenuItem,
  Stack,
  TextField,
  Typography,
} from '@mui/material';
import { Add, Cancel, Delete, Edit, Payment, Print, Remove, Search } from '@mui/icons-material';
import { useSearchParams } from 'react-router-dom';
import { apiClient } from '../api/client';
import { FoodItem, InvoiceLineItem, PaymentMethod, ProductionInvoice } from '../types';
import { PageHeader, StickySummaryBar } from '../components/common/PageComponents';
import { useUnsavedChangesGuard } from '../context/ShortcutContext';
import { FoodPickerDialog } from '../components/invoices/FoodPickerDialog';
import { PaymentRecordDialog } from '../components/invoices/PaymentRecordDialog';
import { InvoicePrintDialog, PrintableInvoiceData } from '../components/invoices/InvoicePrintDialog';
import { formatDate, formatINR, getStatusChipColor, todayISO } from '../utils/format';

export const ProductionInvoicePage: React.FC = () => {
  const [searchParams] = useSearchParams();
  const [tab, setTab] = useState<'create' | 'list'>('list');
  const [invoices, setInvoices] = useState<ProductionInvoice[]>([]);
  const [search, setSearch] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const [editingId, setEditingId] = useState<number | null>(null);
  const [customerName, setCustomerName] = useState('');
  const [mobile, setMobile] = useState('');
  const [city, setCity] = useState('');
  const [invoiceDate, setInvoiceDate] = useState(todayISO());
  const [productionDate, setProductionDate] = useState(todayISO());
  const [items, setItems] = useState<InvoiceLineItem[]>([]);
  const [additionalCharges, setAdditionalCharges] = useState('0');
  const [discount, setDiscount] = useState('0');
  const [paidAmount, setPaidAmount] = useState('0');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('CASH');
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);
  const [saveChoiceOpen, setSaveChoiceOpen] = useState(false);

  const isFormDirty =
    tab === 'create' &&
    Boolean(customerName.trim() || mobile.trim() || items.length > 0 || notes.trim());
  useUnsavedChangesGuard('production-invoice-form', isFormDirty);

  const [pickerOpen, setPickerOpen] = useState(false);
  const [mealTemplates, setMealTemplates] = useState<FoodItem[]>([]);
  const [paymentTarget, setPaymentTarget] = useState<ProductionInvoice | null>(null);
  const [printInvoice, setPrintInvoice] = useState<PrintableInvoiceData | null>(null);

  const loadInvoices = useCallback(async () => {
    try {
      const { data } = await apiClient.get<{ invoices: ProductionInvoice[] }>('/production-invoices', {
        params: search.trim() ? { search: search.trim() } : undefined,
      });
      setInvoices(data.invoices);
    } catch (err: any) {
      setError(err?.response?.data?.message || 'Failed to load production invoices');
    }
  }, [search]);

  useEffect(() => {
    const t = setTimeout(loadInvoices, 200);
    return () => clearTimeout(t);
  }, [loadInvoices]);

  useEffect(() => {
    apiClient
      .get<{ items: FoodItem[] }>('/menu/items', { params: { availableOnly: 'true' } })
      .then(({ data }) => {
        setMealTemplates(
          data.items.filter((i) => i.name === 'Lunch Full Plate' || i.name === 'Dinner Full Plate')
        );
      })
      .catch(() => {});
  }, []);

  const openPrint = useCallback(async (id: number) => {
    try {
      const { data } = await apiClient.get<{ invoice: ProductionInvoice }>(`/production-invoices/${id}`);
      const inv = data.invoice;
      setPrintInvoice({
        typeLabel: 'Production Invoice',
        invoiceNumber: inv.invoiceNumber,
        invoiceDate: inv.invoiceDate,
        status: inv.status,
        customerName: inv.customer.name,
        mobile: inv.customer.mobile,
        city: inv.customer.city,
        metaLines: [{ label: 'Production Date', value: formatDate(inv.productionDate) }],
        items: inv.items.map((i) => ({ ...i, quantity: Number(i.quantity), price: Number(i.price), totalAmount: Number(i.totalAmount) })),
        subtotal: Number(inv.subtotal),
        additionalCharges: Number(inv.additionalCharges),
        discount: Number(inv.discount),
        grandTotal: Number(inv.grandTotal),
        paidAmount: Number(inv.paidAmount),
        remainingBalance: Number(inv.pendingAmount),
        notes: inv.notes,
        createdByName: inv.createdBy?.name,
        payments: inv.payments,
      });
    } catch (err: any) {
      setError(err?.response?.data?.message || 'Failed to load invoice');
    }
  }, []);

  useEffect(() => {
    const viewId = searchParams.get('id');
    if (viewId) {
      setTab('list');
      openPrint(Number(viewId));
    }
  }, [searchParams, openPrint]);

  const resetForm = () => {
    setEditingId(null);
    setCustomerName('');
    setMobile('');
    setCity('');
    setInvoiceDate(todayISO());
    setProductionDate(todayISO());
    setItems([]);
    setAdditionalCharges('0');
    setDiscount('0');
    setPaidAmount('0');
    setPaymentMethod('CASH');
    setNotes('');
  };

  const subtotal = useMemo(
    () => items.reduce((s, i) => s + i.quantity * i.price, 0),
    [items]
  );
  const grandTotal = useMemo(
    () => Math.max(0, subtotal + Number(additionalCharges || 0) - Number(discount || 0)),
    [subtotal, additionalCharges, discount]
  );

  const handleAddItem = (newItem: InvoiceLineItem) => {
    setItems((prev) => {
      const idx = prev.findIndex((p) =>
        p.foodItemId && newItem.foodItemId
          ? p.foodItemId === newItem.foodItemId
          : p.foodName === newItem.foodName && p.price === newItem.price
      );
      if (idx >= 0) {
        const copy = [...prev];
        const q = copy[idx].quantity + 1;
        copy[idx] = { ...copy[idx], quantity: q, totalAmount: q * copy[idx].price };
        return copy;
      }
      return [...prev, newItem];
    });
  };

  const updateQty = (index: number, delta: number, explicit?: number) => {
    setItems((prev) =>
      prev
        .map((item, i) => {
          if (i !== index) return item;
          const q = explicit !== undefined ? explicit : item.quantity + delta;
          if (q <= 0) return null;
          return { ...item, quantity: q, totalAmount: q * item.price };
        })
        .filter((x): x is InvoiceLineItem => x !== null)
    );
  };

  const handleSave = async (saveAsDraft: boolean) => {
    setError(null);
    setSuccessMsg(null);
    if (!customerName.trim() || !mobile.trim()) {
      setError('Customer name and mobile number are required');
      return;
    }
    if (items.length === 0) {
      setError('Please add at least one food item');
      return;
    }
    setSaving(true);
    try {
      const payload = {
        customerName: customerName.trim(),
        mobile: mobile.trim(),
        city: city.trim() || null,
        invoiceDate,
        productionDate,
        items: items.map((i) => ({
          foodItemId: i.foodItemId ?? null,
          categoryName: i.categoryName,
          subcategoryName: i.subcategoryName ?? null,
          foodName: i.foodName,
          unit: i.unit,
          quantity: i.quantity,
          price: i.price,
        })),
        additionalCharges: Number(additionalCharges || 0),
        discount: Number(discount || 0),
        paidAmount: Number(paidAmount || 0),
        paymentMethod,
        notes: notes.trim() || null,
        saveAsDraft,
      };

      if (editingId) {
        await apiClient.put(`/production-invoices/${editingId}`, payload);
        setSuccessMsg('Production invoice updated!');
      } else {
        const { data } = await apiClient.post('/production-invoices', payload);
        setSuccessMsg(`Saved Production Invoice ${data.invoice.invoiceNumber}!`);
      }
      resetForm();
      setSaveChoiceOpen(false);
      setTab('list');
      await loadInvoices();
    } catch (err: any) {
      setError(err?.response?.data?.message || 'Failed to save production invoice');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Box>
      <PageHeader
        title="Production Billing"
        subtitle="Fast daily production & customer supply billing"
        actionLabel={tab === 'list' ? 'New Billing' : 'View Billing List'}
        onAction={() => {
          if (tab === 'list') {
            resetForm();
            setTab('create');
          } else {
            setTab('list');
          }
        }}
      />

      {error && (
        <Alert severity="error" sx={{ mb: 2 }} onClose={() => setError(null)}>
          {error}
        </Alert>
      )}
      {successMsg && (
        <Alert severity="success" sx={{ mb: 2 }} onClose={() => setSuccessMsg(null)}>
          {successMsg}
        </Alert>
      )}

      {tab === 'create' && (
        <Box>
          <Stack spacing={2}>
            <Card>
              <CardContent>
                <Typography variant="subtitle1" fontWeight={700} mb={1.5}>
                  1. Customer & Dates
                </Typography>
                <Grid container spacing={1.5}>
                  <Grid size={{ xs: 12, sm: 4 }}>
                    <TextField
                      label="Customer Name"
                      value={customerName}
                      onChange={(e) => setCustomerName(e.target.value)}
                    />
                  </Grid>
                  <Grid size={{ xs: 12, sm: 4 }}>
                    <TextField
                      label="Mobile Number"
                      inputProps={{ inputMode: 'tel' }}
                      value={mobile}
                      onChange={(e) => setMobile(e.target.value)}
                    />
                  </Grid>
                  <Grid size={{ xs: 12, sm: 4 }}>
                    <TextField label="City" value={city} onChange={(e) => setCity(e.target.value)} />
                  </Grid>
                  <Grid size={6}>
                    <TextField
                      label="Invoice Date"
                      type="date"
                      InputLabelProps={{ shrink: true }}
                      value={invoiceDate}
                      onChange={(e) => setInvoiceDate(e.target.value)}
                    />
                  </Grid>
                  <Grid size={6}>
                    <TextField
                      label="Production Date"
                      type="date"
                      InputLabelProps={{ shrink: true }}
                      value={productionDate}
                      onChange={(e) => setProductionDate(e.target.value)}
                    />
                  </Grid>
                </Grid>
              </CardContent>
            </Card>

            <Card>
              <CardContent>
                <Box
                  sx={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    mb: 1.5,
                  }}
                >
                  <Typography variant="subtitle1" fontWeight={700}>
                    2. Food Items ({items.length})
                  </Typography>
                  <Button variant="contained" startIcon={<Add />} onClick={() => setPickerOpen(true)}>
                    Add Item
                  </Button>
                </Box>

                {mealTemplates.length > 0 && (
                  <Grid container spacing={1.25} mb={2}>
                    {mealTemplates.map((meal) => (
                      <Grid key={meal.id} size={{ xs: 12, sm: 6 }}>
                        <Box
                          sx={{
                            p: 1.5,
                            borderRadius: 2,
                            border: '1px solid #BFDBFE',
                            bgcolor: '#EFF6FF',
                            display: 'flex',
                            flexDirection: 'column',
                            gap: 1,
                            height: '100%',
                          }}
                        >
                          <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                            <Typography variant="subtitle2" fontWeight={800} color="primary.dark">
                              {meal.name}
                            </Typography>
                            <Chip
                              size="small"
                              color="primary"
                              label={`${formatINR(meal.price)} / plate`}
                            />
                          </Box>
                          {meal.description && (
                            <Typography variant="caption" color="text.secondary">
                              {meal.description}
                            </Typography>
                          )}
                          <Button
                            size="small"
                            variant="contained"
                            startIcon={<Add />}
                            onClick={() =>
                              handleAddItem({
                                foodItemId: meal.id,
                                categoryId: meal.categoryId,
                                subcategoryId: meal.subcategoryId ?? null,
                                categoryName: meal.category?.name ?? 'Gujarati',
                                subcategoryName: meal.subcategory?.name ?? 'Subji',
                                foodName: meal.name,
                                unit: meal.plateType || 'Full Plate',
                                quantity: 1,
                                price: Number(meal.price),
                                totalAmount: Number(meal.price),
                              })
                            }
                            sx={{ mt: 'auto' }}
                          >
                            Add {meal.name}
                          </Button>
                        </Box>
                      </Grid>
                    ))}
                  </Grid>
                )}

                <Stack spacing={1}>
                  {items.map((item, idx) => (
                    <Box
                      key={idx}
                      sx={{
                        p: 1.2,
                        border: '1px solid #E2E8F0',
                        borderRadius: 2,
                        display: 'flex',
                        flexWrap: 'wrap',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: 1,
                      }}
                    >
                      <Box sx={{ flex: 1, minWidth: 150 }}>
                        <Typography fontWeight={700}>{item.foodName}</Typography>
                        <Typography variant="caption" color="text.secondary">
                          {item.categoryName}
                          {item.subcategoryName ? ` / ${item.subcategoryName}` : ''} • {item.unit}
                        </Typography>
                      </Box>
                      <TextField
                        label="Price (₹)"
                        type="number"
                        size="small"
                        value={item.price}
                        onChange={(e) => {
                          const safePrice = Math.max(0, Number(e.target.value));
                          setItems((prev) =>
                            prev.map((it, i) =>
                              i === idx
                                ? { ...it, price: safePrice, totalAmount: it.quantity * safePrice }
                                : it
                            )
                          );
                        }}
                        inputProps={{ inputMode: 'decimal', min: 0 }}
                        sx={{ width: 98 }}
                      />
                      <Stack direction="row" alignItems="center" spacing={0.75}>
                        <IconButton size="small" onClick={() => updateQty(idx, -1)}>
                          <Remove fontSize="small" />
                        </IconButton>
                        <TextField
                          value={item.quantity}
                          onChange={(e) =>
                            updateQty(idx, 0, Math.max(0, Number(e.target.value)))
                          }
                          inputProps={{
                            inputMode: 'decimal',
                            style: { textAlign: 'center', width: 46, padding: '6px' },
                          }}
                          sx={{ width: 64 }}
                        />
                        <IconButton size="small" onClick={() => updateQty(idx, 1)}>
                          <Add fontSize="small" />
                        </IconButton>
                      </Stack>
                      <Stack direction="row" alignItems="center" spacing={1}>
                        <Typography fontWeight={800}>
                          {formatINR(item.quantity * item.price)}
                        </Typography>
                        <IconButton
                          size="small"
                          color="error"
                          onClick={() => setItems((p) => p.filter((_, i) => i !== idx))}
                        >
                          <Delete fontSize="small" />
                        </IconButton>
                      </Stack>
                    </Box>
                  ))}
                  {items.length === 0 && (
                    <Typography variant="body2" color="text.secondary" textAlign="center" py={2}>
                      Tap &ldquo;Add Item&rdquo; to build this production invoice.
                    </Typography>
                  )}
                </Stack>
              </CardContent>
            </Card>

            <Card>
              <CardContent>
                <Typography variant="subtitle1" fontWeight={700} mb={1.5}>
                  3. Charges & Payment
                </Typography>
                <Grid container spacing={1.5}>
                  <Grid size={{ xs: 6, sm: 3 }}>
                    <TextField
                      label="Additional Charges (₹)"
                      type="number"
                      inputProps={{ inputMode: 'decimal' }}
                      value={additionalCharges}
                      onChange={(e) => setAdditionalCharges(e.target.value)}
                    />
                  </Grid>
                  <Grid size={{ xs: 6, sm: 3 }}>
                    <TextField
                      label="Discount (₹)"
                      type="number"
                      inputProps={{ inputMode: 'decimal' }}
                      value={discount}
                      onChange={(e) => setDiscount(e.target.value)}
                    />
                  </Grid>
                  <Grid size={{ xs: 6, sm: 3 }}>
                    <TextField
                      label="Paid Amount (₹)"
                      type="number"
                      inputProps={{ inputMode: 'decimal' }}
                      value={paidAmount}
                      onChange={(e) => setPaidAmount(e.target.value)}
                    />
                  </Grid>
                  <Grid size={{ xs: 6, sm: 3 }}>
                    <TextField
                      select
                      label="Method"
                      value={paymentMethod}
                      onChange={(e) => setPaymentMethod(e.target.value as PaymentMethod)}
                    >
                      <MenuItem value="CASH">Cash</MenuItem>
                      <MenuItem value="UPI">UPI</MenuItem>
                      <MenuItem value="CARD">Card</MenuItem>
                      <MenuItem value="BANK_TRANSFER">Bank Transfer</MenuItem>
                    </TextField>
                  </Grid>
                  <Grid size={12}>
                    <TextField
                      label="Notes (optional)"
                      value={notes}
                      onChange={(e) => setNotes(e.target.value)}
                    />
                  </Grid>
                </Grid>

                <Stack direction="row" spacing={1} mt={2}>
                  <Button
                    variant="text"
                    onClick={() => setPaidAmount(String(grandTotal))}
                  >
                    Mark Full Paid ({formatINR(grandTotal)})
                  </Button>
                </Stack>
              </CardContent>
            </Card>
          </Stack>

          <StickySummaryBar
            label="Grand Total"
            amount={formatINR(grandTotal)}
            secondaryText={`Paid ${formatINR(paidAmount)} • Pending ${formatINR(
              Math.max(0, grandTotal - Number(paidAmount || 0))
            )}`}
            actionLabel="Save Invoice"
            onAction={() => {
              setError(null);
              if (!customerName.trim() || !mobile.trim()) {
                setError('Customer name and mobile number are required');
                return;
              }
              if (items.length === 0) {
                setError('Please add at least one food item');
                return;
              }
              setSaveChoiceOpen(true);
            }}
            loading={saving}
          />
        </Box>
      )}

      {tab === 'list' && (
        <Stack spacing={1.5}>
          <TextField
            placeholder="Search invoice #, customer or mobile..."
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
                      </Box>
                      <Chip
                        size="small"
                        label={inv.status.replace('_', ' ')}
                        color={getStatusChipColor(inv.status)}
                      />
                    </Box>

                    <Stack
                      direction="row"
                      justifyContent="space-between"
                      sx={{ p: 1, bgcolor: '#F8FAFC', borderRadius: 2, mb: 1.5 }}
                    >
                      <Typography variant="caption">
                        Total: <strong>{formatINR(inv.grandTotal)}</strong>
                      </Typography>
                      <Typography variant="caption" color="success.dark">
                        Paid: <strong>{formatINR(inv.paidAmount)}</strong>
                      </Typography>
                      <Typography variant="caption" color="error.main">
                        Pending: <strong>{formatINR(inv.pendingAmount)}</strong>
                      </Typography>
                    </Stack>

                    <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap>
                      <Button
                        size="small"
                        variant="outlined"
                        startIcon={<Print />}
                        onClick={() => openPrint(inv.id)}
                      >
                        View / PDF
                      </Button>
                      {inv.status === 'DRAFT' && (
                        <Button
                          size="small"
                          variant="outlined"
                          startIcon={<Edit />}
                          onClick={() => {
                            setEditingId(inv.id);
                            setCustomerName(inv.customer.name);
                            setMobile(inv.customer.mobile);
                            setCity(inv.customer.city || '');
                            setInvoiceDate(inv.invoiceDate.slice(0, 10));
                            setProductionDate(inv.productionDate.slice(0, 10));
                            setItems(
                              inv.items.map((i) => ({
                                ...i,
                                quantity: Number(i.quantity),
                                price: Number(i.price),
                                totalAmount: Number(i.totalAmount),
                              }))
                            );
                            setAdditionalCharges(String(inv.additionalCharges));
                            setDiscount(String(inv.discount));
                            setNotes(inv.notes || '');
                            setTab('create');
                          }}
                        >
                          Edit Draft
                        </Button>
                      )}
                      {inv.status !== 'CANCELLED' &&
                        inv.status !== 'DRAFT' &&
                        Number(inv.pendingAmount) > 0 && (
                          <Button
                            size="small"
                            variant="contained"
                            color="success"
                            startIcon={<Payment />}
                            onClick={() => setPaymentTarget(inv)}
                          >
                            Record Payment
                          </Button>
                        )}
                      {inv.status !== 'CANCELLED' && (
                        <Button
                          size="small"
                          color="error"
                          startIcon={<Cancel />}
                          onClick={async () => {
                            const reason = window.prompt('Reason for cancelling invoice:');
                            if (!reason || reason.trim().length < 3) return;
                            try {
                              await apiClient.post(`/production-invoices/${inv.id}/cancel`, {
                                reason,
                              });
                              await loadInvoices();
                            } catch (err: any) {
                              setError(err?.response?.data?.message || 'Failed to cancel invoice');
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
          </Grid>
        </Stack>
      )}

      <FoodPickerDialog
        open={pickerOpen}
        onClose={() => setPickerOpen(false)}
        onSelectItem={handleAddItem}
      />

      <PaymentRecordDialog
        open={!!paymentTarget}
        onClose={() => setPaymentTarget(null)}
        title={`Record Payment — ${paymentTarget?.invoiceNumber}`}
        maxAmount={Number(paymentTarget?.pendingAmount ?? 0)}
        onSubmit={async (payload) => {
          if (!paymentTarget) return;
          await apiClient.post(`/production-invoices/${paymentTarget.id}/payments`, payload);
          await loadInvoices();
        }}
      />

      <InvoicePrintDialog
        open={!!printInvoice}
        onClose={() => setPrintInvoice(null)}
        invoice={printInvoice}
      />

      <Dialog open={saveChoiceOpen} onClose={() => setSaveChoiceOpen(false)} fullWidth maxWidth="xs">
        <DialogTitle fontWeight={800}>Save Production Billing</DialogTitle>
        <DialogContent>
          <Typography variant="body2" color="text.secondary" mb={1}>
            Choose how you want to save this bill for <strong>{customerName}</strong>:
          </Typography>
          <Box sx={{ p: 1.5, bgcolor: '#EFF6FF', borderRadius: 2 }}>
            <Typography variant="subtitle1" fontWeight={800} color="primary.dark">
              Grand Total: {formatINR(grandTotal)}
            </Typography>
            <Typography variant="caption" color="text.secondary">
              Paid: {formatINR(paidAmount)} • Pending:{' '}
              {formatINR(Math.max(0, grandTotal - Number(paidAmount || 0)))}
            </Typography>
          </Box>
        </DialogContent>
        <DialogActions sx={{ p: 2, gap: 1, flexWrap: 'wrap' }}>
          <Button onClick={() => setSaveChoiceOpen(false)} disabled={saving}>
            Cancel
          </Button>
          <Button
            variant="outlined"
            onClick={() => handleSave(true)}
            disabled={saving}
          >
            Save as Draft
          </Button>
          <Button
            variant="contained"
            onClick={() => handleSave(false)}
            disabled={saving}
          >
            {saving ? 'Submitting...' : 'Submit'}
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
};
