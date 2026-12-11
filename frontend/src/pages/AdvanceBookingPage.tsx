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
  Divider,
  Grid2 as Grid,
  IconButton,
  InputAdornment,
  MenuItem,
  Stack,
  TextField,
  Typography,
  useMediaQuery,
  useTheme,
} from '@mui/material';
import {
  Add,
  Cancel,
  CheckCircle,
  Delete,
  Edit,
  Payment,
  Print,
  Remove,
  Search,
  SwapHoriz,
} from '@mui/icons-material';
import { useSearchParams } from 'react-router-dom';
import { apiClient } from '../api/client';
import { AdvanceBooking, FoodItem, InvoiceLineItem, PaymentMethod } from '../types';
import { PageHeader, StickySummaryBar } from '../components/common/PageComponents';
import { useUnsavedChangesGuard } from '../context/ShortcutContext';
import { FoodPickerDialog } from '../components/invoices/FoodPickerDialog';
import { PaymentRecordDialog } from '../components/invoices/PaymentRecordDialog';
import { InvoicePrintDialog, PrintableInvoiceData } from '../components/invoices/InvoicePrintDialog';
import { formatDate, formatINR, getStatusChipColor, todayISO } from '../utils/format';

export const AdvanceBookingPage: React.FC = () => {
  const theme = useTheme();
  const fullScreen = useMediaQuery(theme.breakpoints.down('sm'));
  const [searchParams] = useSearchParams();

  const [tab, setTab] = useState<'list' | 'create'>('list');
  const [bookings, setBookings] = useState<AdvanceBooking[]>([]);
  const [filterMode, setFilterMode] = useState<'upcoming' | 'all' | 'CONVERTED' | 'CANCELLED'>(
    'upcoming'
  );
  const [search, setSearch] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  // Create/Edit Booking Form State
  const [editingId, setEditingId] = useState<number | null>(null);
  const [customerName, setCustomerName] = useState('');
  const [mobile, setMobile] = useState('');
  const [city, setCity] = useState('');
  const [numberOfPersons, setNumberOfPersons] = useState('10');
  const [bookingDate, setBookingDate] = useState(todayISO());
  const [bookingTime, setBookingTime] = useState('12:00');
  const [bookingType, setBookingType] = useState('Dine-In Group');
  const [specialInstructions, setSpecialInstructions] = useState('');
  const [adminNotes, setAdminNotes] = useState('');
  const [items, setItems] = useState<InvoiceLineItem[]>([]);
  const [additionalCharges, setAdditionalCharges] = useState('0');
  const [discount, setDiscount] = useState('0');
  const [advancePaid, setAdvancePaid] = useState('0');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('CASH');
  const [saving, setSaving] = useState(false);

  const isFormDirty =
    tab === 'create' &&
    Boolean(
      customerName.trim() ||
        mobile.trim() ||
        items.length > 0 ||
        specialInstructions.trim() ||
        adminNotes.trim()
    );
  useUnsavedChangesGuard('advance-booking-form', isFormDirty);

  const [pickerOpen, setPickerOpen] = useState(false);
  const [mealTemplates, setMealTemplates] = useState<FoodItem[]>([]);
  const [thaliMenus, setThaliMenus] = useState<Record<string, string[]>>({});
  const [newThaliItem, setNewThaliItem] = useState<Record<string, string>>({});
  const [paymentTarget, setPaymentTarget] = useState<AdvanceBooking | null>(null);
  const [printInvoice, setPrintInvoice] = useState<PrintableInvoiceData | null>(null);

  // Convert to Final Invoice State
  const [convertTarget, setConvertTarget] = useState<AdvanceBooking | null>(null);
  const [convertItems, setConvertItems] = useState<InvoiceLineItem[]>([]);
  const [convertExtra, setConvertExtra] = useState('0');
  const [convertDiscount, setConvertDiscount] = useState('0');
  const [convertImmediatePay, setConvertImmediatePay] = useState('0');
  const [convertPayMethod, setConvertPayMethod] = useState<PaymentMethod>('CASH');
  const [convertNotes, setConvertNotes] = useState('');
  const [convertPickerOpen, setConvertPickerOpen] = useState(false);
  const [converting, setConverting] = useState(false);

  const loadBookings = useCallback(async () => {
    try {
      const params: Record<string, string> = {};
      if (filterMode === 'upcoming') params.upcoming = 'true';
      else if (filterMode !== 'all') params.status = filterMode;
      if (search.trim()) params.search = search.trim();

      const { data } = await apiClient.get<{ bookings: AdvanceBooking[] }>('/bookings', { params });
      setBookings(data.bookings);
    } catch (err: any) {
      setError(err?.response?.data?.message || 'Failed to load bookings');
    }
  }, [filterMode, search]);

  useEffect(() => {
    const t = setTimeout(loadBookings, 200);
    return () => clearTimeout(t);
  }, [loadBookings]);

  useEffect(() => {
    apiClient
      .get<{ items: FoodItem[] }>('/menu/items', { params: { availableOnly: 'true' } })
      .then(({ data }) => {
        const meals = data.items.filter(
          (i) => i.name === 'Lunch Full Plate' || i.name === 'Dinner Full Plate'
        );
        setMealTemplates(meals);
      })
      .catch(() => {});
  }, []);

  const openPrintForBooking = useCallback(async (id: number) => {
    try {
      const { data } = await apiClient.get<{ booking: AdvanceBooking }>(`/bookings/${id}`);
      const b = data.booking;
      setPrintInvoice({
        typeLabel: 'Advance Booking Invoice',
        invoiceNumber: b.bookingNumber,
        invoiceDate: b.bookingDate,
        status: b.status,
        customerName: b.customer.name,
        mobile: b.customer.mobile,
        city: b.customer.city,
        metaLines: [
          { label: 'Booking For', value: `${formatDate(b.bookingDate)} at ${b.bookingTime}` },
          { label: 'Persons', value: String(b.numberOfPersons) },
          { label: 'Booking Type', value: b.bookingType },
        ],
        items: b.items.map((i) => ({ ...i, quantity: Number(i.quantity), price: Number(i.price), totalAmount: Number(i.totalAmount) })),
        subtotal: Number(b.subtotal),
        additionalCharges: Number(b.additionalCharges),
        discount: Number(b.discount),
        grandTotal: Number(b.grandTotal),
        paidAmount: Number(b.advancePaid),
        remainingBalance: Number(b.pendingAmount),
        notes: b.specialInstructions,
        createdByName: b.createdBy?.name,
        payments: b.payments,
      });
    } catch (err: any) {
      setError(err?.response?.data?.message || 'Failed to load booking details');
    }
  }, []);

  useEffect(() => {
    const viewId = searchParams.get('id');
    if (viewId) {
      openPrintForBooking(Number(viewId));
    }
  }, [searchParams, openPrintForBooking]);

  const resetForm = () => {
    setEditingId(null);
    setCustomerName('');
    setMobile('');
    setCity('');
    setNumberOfPersons('10');
    setBookingDate(todayISO());
    setBookingTime('12:00');
    setBookingType('Dine-In Group');
    setSpecialInstructions('');
    setAdminNotes('');
    setItems([]);
    setThaliMenus({});
    setNewThaliItem({});
    setAdditionalCharges('0');
    setDiscount('0');
    setAdvancePaid('0');
    setPaymentMethod('CASH');
  };

  const subtotal = useMemo(
    () => items.reduce((sum, i) => sum + i.quantity * i.price, 0),
    [items]
  );
  const grandTotal = useMemo(
    () => Math.max(0, subtotal + Number(additionalCharges || 0) - Number(discount || 0)),
    [subtotal, additionalCharges, discount]
  );

  const handleAddOrMergeItem = (
    setter: React.Dispatch<React.SetStateAction<InvoiceLineItem[]>>,
    newItem: InvoiceLineItem
  ) => {
    setter((prev) => {
      const idx = prev.findIndex(
        (p) =>
          p.foodItemId && newItem.foodItemId
            ? p.foodItemId === newItem.foodItemId
            : p.foodName === newItem.foodName && p.price === newItem.price
      );
      if (idx >= 0) {
        const copy = [...prev];
        const qty = copy[idx].quantity + 1;
        copy[idx] = { ...copy[idx], quantity: qty, totalAmount: qty * copy[idx].price };
        return copy;
      }
      return [...prev, newItem];
    });
  };

  const updateItemPrice = (
    setter: React.Dispatch<React.SetStateAction<InvoiceLineItem[]>>,
    index: number,
    newPrice: number
  ) => {
    setter((prev) =>
      prev.map((item, i) => {
        if (i !== index) return item;
        const safePrice = Math.max(0, newPrice);
        return { ...item, price: safePrice, totalAmount: item.quantity * safePrice };
      })
    );
  };

  const handleAddMealTemplate = (meal: FoodItem) => {
    const price = Number(meal.price);
    const defaultQty = Math.max(1, Number(numberOfPersons || 1));
    if (meal.description) {
      setThaliMenus((prev) => ({
        ...prev,
        [meal.name]: prev[meal.name]
          ? prev[meal.name]
          : meal.description!
              .split(',')
              .map((s) => s.trim())
              .filter(Boolean),
      }));
    }
    setItems((prev) => {
      const idx = prev.findIndex((p) => p.foodItemId === meal.id);
      if (idx >= 0) {
        const copy = [...prev];
        const qty = copy[idx].quantity + 1;
        copy[idx] = { ...copy[idx], quantity: qty, totalAmount: qty * copy[idx].price };
        return copy;
      }
      return [
        ...prev,
        {
          foodItemId: meal.id,
          categoryId: meal.categoryId,
          subcategoryId: meal.subcategoryId ?? null,
          categoryName: meal.category?.name ?? 'Gujarati',
          subcategoryName: meal.subcategory?.name ?? 'Subji',
          foodName: meal.name,
          unit: meal.plateType || 'Full Plate',
          quantity: defaultQty,
          price,
          totalAmount: defaultQty * price,
        },
      ];
    });
  };

  const updateItemQty = (
    setter: React.Dispatch<React.SetStateAction<InvoiceLineItem[]>>,
    index: number,
    delta: number,
    explicitQty?: number
  ) => {
    setter((prev) =>
      prev
        .map((item, i) => {
          if (i !== index) return item;
          const nextQty = explicitQty !== undefined ? explicitQty : item.quantity + delta;
          if (nextQty <= 0) return null;
          return { ...item, quantity: nextQty, totalAmount: nextQty * item.price };
        })
        .filter((x): x is InvoiceLineItem => x !== null)
    );
  };

  const handleSaveBooking = async (saveAsDraft: boolean) => {
    setError(null);
    setSuccessMsg(null);
    if (!customerName.trim() || !mobile.trim()) {
      setError('Customer name and mobile number are required');
      return;
    }
    if (items.length === 0) {
      setError('Add at least one food item to the booking');
      return;
    }
    setSaving(true);
    try {
      const thaliLines = items
        .filter((i) => thaliMenus[i.foodName]?.length)
        .map((i) => `${i.foodName} Menu: ${thaliMenus[i.foodName].join(', ')}`);
      const combinedInstructions = [specialInstructions.trim(), ...thaliLines]
        .filter(Boolean)
        .join(' | ');

      const payload = {
        customerName: customerName.trim(),
        mobile: mobile.trim(),
        city: city.trim() || null,
        numberOfPersons: Number(numberOfPersons || 1),
        bookingDate,
        bookingTime,
        bookingType,
        specialInstructions: combinedInstructions || null,
        adminNotes: adminNotes.trim() || null,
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
        advancePaid: Number(advancePaid || 0),
        paymentMethod,
        saveAsDraft,
      };

      if (editingId) {
        await apiClient.put(`/bookings/${editingId}`, payload);
        setSuccessMsg('Advance booking updated successfully');
      } else {
        await apiClient.post('/bookings', payload);
        setSuccessMsg('Advance booking created and saved!');
      }
      resetForm();
      setTab('list');
      await loadBookings();
    } catch (err: any) {
      setError(err?.response?.data?.message || 'Failed to save booking');
    } finally {
      setSaving(false);
    }
  };

  const startEditBooking = (b: AdvanceBooking) => {
    setEditingId(b.id);
    setCustomerName(b.customer.name);
    setMobile(b.customer.mobile);
    setCity(b.customer.city || '');
    setNumberOfPersons(String(b.numberOfPersons));
    setBookingDate(b.bookingDate.slice(0, 10));
    setBookingTime(b.bookingTime);
    setBookingType(b.bookingType);
    setSpecialInstructions(b.specialInstructions || '');
    setAdminNotes(b.adminNotes || '');
    setItems(
      b.items.map((i) => ({
        ...i,
        quantity: Number(i.quantity),
        price: Number(i.price),
        totalAmount: Number(i.totalAmount),
      }))
    );
    setAdditionalCharges(String(b.additionalCharges));
    setDiscount(String(b.discount));
    setAdvancePaid(String(b.advancePaid));
    setTab('create');
  };

  const openConvertDialog = (b: AdvanceBooking) => {
    setConvertTarget(b);
    setConvertItems(
      b.items.map((i) => ({
        ...i,
        quantity: Number(i.quantity),
        price: Number(i.price),
        totalAmount: Number(i.totalAmount),
      }))
    );
    setConvertExtra(String(b.additionalCharges));
    setConvertDiscount(String(b.discount));
    setConvertImmediatePay('0');
    setConvertPayMethod('CASH');
    setConvertNotes(b.specialInstructions || '');
  };

  const convertSubtotal = useMemo(
    () => convertItems.reduce((s, i) => s + i.quantity * i.price, 0),
    [convertItems]
  );
  const convertGrandTotal = useMemo(
    () => Math.max(0, convertSubtotal + Number(convertExtra || 0) - Number(convertDiscount || 0)),
    [convertSubtotal, convertExtra, convertDiscount]
  );
  const convertAdvance = Number(convertTarget?.advancePaid ?? 0);
  const convertNetAfterAdvance = Math.max(0, convertGrandTotal - convertAdvance);
  const convertRemaining = Math.max(
    0,
    convertNetAfterAdvance - Number(convertImmediatePay || 0)
  );

  const handleConfirmConversion = async () => {
    if (!convertTarget) return;
    setConverting(true);
    setError(null);
    try {
      const { data } = await apiClient.post(`/bookings/${convertTarget.id}/convert`, {
        items: convertItems.map((i) => ({
          foodItemId: i.foodItemId ?? null,
          categoryName: i.categoryName,
          subcategoryName: i.subcategoryName ?? null,
          foodName: i.foodName,
          unit: i.unit,
          quantity: i.quantity,
          price: i.price,
        })),
        additionalCharges: Number(convertExtra || 0),
        discount: Number(convertDiscount || 0),
        immediatePayment: Number(convertImmediatePay || 0),
        paymentMethod: convertPayMethod,
        notes: convertNotes.trim() || null,
      });
      setConvertTarget(null);
      setSuccessMsg(
        `Converted to Final Invoice ${data.finalInvoice.invoiceNumber}!`
      );
      await loadBookings();
    } catch (err: any) {
      setError(err?.response?.data?.message || 'Failed to convert booking');
    } finally {
      setConverting(false);
    }
  };

  return (
    <Box>
      <PageHeader
        title="Advance Booking"
        subtitle="Future dining bookings, advance deposits & final invoice conversion"
        actionLabel={tab === 'list' ? 'New Booking' : 'View Bookings'}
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

      {tab === 'list' && (
        <Stack spacing={1.5}>
          <TextField
            placeholder="Search booking #, customer name or mobile..."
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

          <Box sx={{ display: 'flex', gap: 0.75, overflowX: 'auto', pb: 0.5 }}>
            {[
              { key: 'upcoming', label: 'Upcoming' },
              { key: 'all', label: 'All Bookings' },
              { key: 'CONVERTED', label: 'Converted' },
              { key: 'CANCELLED', label: 'Cancelled' },
            ].map((f) => (
              <Chip
                key={f.key}
                label={f.label}
                color={filterMode === f.key ? 'primary' : 'default'}
                onClick={() => setFilterMode(f.key as typeof filterMode)}
              />
            ))}
          </Box>

          <Grid container spacing={1.5}>
            {bookings.map((b) => (
              <Grid key={b.id} size={{ xs: 12, md: 6 }}>
                <Card>
                  <CardContent>
                    <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', mb: 1 }}>
                      <Box>
                        <Typography variant="subtitle1" fontWeight={800}>
                          {b.customer.name} ({b.numberOfPersons} persons)
                        </Typography>
                        <Typography variant="caption" color="text.secondary">
                          {b.bookingNumber} • {b.customer.mobile}
                          {b.customer.city ? ` • ${b.customer.city}` : ''}
                        </Typography>
                      </Box>
                      <Chip
                        size="small"
                        label={b.status.replace('_', ' ')}
                        color={getStatusChipColor(b.status)}
                      />
                    </Box>

                    <Box sx={{ p: 1.2, bgcolor: '#F8FAFC', borderRadius: 2, mb: 1.5 }}>
                      <Typography variant="body2" fontWeight={700} color="primary.dark">
                        {formatDate(b.bookingDate)} at {b.bookingTime} • {b.bookingType}
                      </Typography>
                      <Stack direction="row" justifyContent="space-between" mt={0.75}>
                        <Typography variant="caption">
                          Total: <strong>{formatINR(b.grandTotal)}</strong>
                        </Typography>
                        <Typography variant="caption" color="success.dark">
                          Advance: <strong>{formatINR(b.advancePaid)}</strong>
                        </Typography>
                        <Typography variant="caption" color="error.main">
                          Pending: <strong>{formatINR(b.pendingAmount)}</strong>
                        </Typography>
                      </Stack>
                      {b.finalInvoice && (
                        <Typography variant="caption" color="secondary.dark" fontWeight={700} display="block" mt={0.5}>
                          Converted → {b.finalInvoice.invoiceNumber}
                        </Typography>
                      )}
                    </Box>

                    <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap>
                      <Button
                        size="small"
                        variant="outlined"
                        startIcon={<Print />}
                        onClick={() => openPrintForBooking(b.id)}
                      >
                        Invoice
                      </Button>

                      {b.status !== 'CONVERTED' && b.status !== 'CANCELLED' && (
                        <>
                          {Number(b.pendingAmount) > 0 && (
                            <Button
                              size="small"
                              variant="outlined"
                              color="success"
                              startIcon={<Payment />}
                              onClick={() => setPaymentTarget(b)}
                            >
                              Pay Advance
                            </Button>
                          )}
                          <Button
                            size="small"
                            variant="outlined"
                            startIcon={<Edit />}
                            onClick={() => startEditBooking(b)}
                          >
                            Edit
                          </Button>
                          <Button
                            size="small"
                            variant="contained"
                            color="secondary"
                            startIcon={<SwapHoriz />}
                            onClick={() => openConvertDialog(b)}
                          >
                            Convert to Final Invoice
                          </Button>
                          <Button
                            size="small"
                            color="error"
                            startIcon={<Cancel />}
                            onClick={async () => {
                              const reason = window.prompt('Enter cancellation reason:');
                              if (!reason || reason.trim().length < 3) return;
                              try {
                                await apiClient.post(`/bookings/${b.id}/cancel`, { reason });
                                await loadBookings();
                              } catch (err: any) {
                                setError(err?.response?.data?.message || 'Cancel failed');
                              }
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
            {bookings.length === 0 && (
              <Grid size={12}>
                <Card>
                  <CardContent sx={{ textAlign: 'center', py: 4 }}>
                    <Typography color="text.secondary">No bookings match this filter.</Typography>
                  </CardContent>
                </Card>
              </Grid>
            )}
          </Grid>
        </Stack>
      )}

      {tab === 'create' && (
        <Box>
          <Stack spacing={2}>
            <Card>
              <CardContent>
                <Typography variant="subtitle1" fontWeight={700} mb={1.5}>
                  1. Customer & Booking Details
                </Typography>
                <Grid container spacing={1.5}>
                  <Grid size={{ xs: 12, sm: 6 }}>
                    <TextField
                      label="Customer Name"
                      value={customerName}
                      onChange={(e) => setCustomerName(e.target.value)}
                    />
                  </Grid>
                  <Grid size={{ xs: 12, sm: 6 }}>
                    <TextField
                      label="Mobile Number"
                      inputProps={{ inputMode: 'tel' }}
                      value={mobile}
                      onChange={(e) => setMobile(e.target.value)}
                    />
                  </Grid>
                  <Grid size={{ xs: 6, sm: 4 }}>
                    <TextField
                      label="City"
                      value={city}
                      onChange={(e) => setCity(e.target.value)}
                    />
                  </Grid>
                  <Grid size={{ xs: 6, sm: 4 }}>
                    <TextField
                      label="Persons"
                      type="number"
                      inputProps={{ inputMode: 'numeric', min: 1 }}
                      value={numberOfPersons}
                      onChange={(e) => setNumberOfPersons(e.target.value)}
                    />
                  </Grid>
                  <Grid size={{ xs: 12, sm: 4 }}>
                    <TextField
                      select
                      label="Booking Type"
                      value={bookingType}
                      onChange={(e) => setBookingType(e.target.value)}
                    >
                      <MenuItem value="Dine-In Group">Dine-In Group</MenuItem>
                      <MenuItem value="Family Function">Family Function</MenuItem>
                      <MenuItem value="Corporate / Office">Corporate / Office</MenuItem>
                    </TextField>
                  </Grid>
                  <Grid size={{ xs: 6, sm: 6 }}>
                    <TextField
                      label="Booking Date"
                      type="date"
                      InputLabelProps={{ shrink: true }}
                      value={bookingDate}
                      onChange={(e) => setBookingDate(e.target.value)}
                    />
                  </Grid>
                  <Grid size={{ xs: 6, sm: 6 }}>
                    <TextField
                      label="Booking Time"
                      type="time"
                      InputLabelProps={{ shrink: true }}
                      value={bookingTime}
                      onChange={(e) => setBookingTime(e.target.value)}
                    />
                  </Grid>
                  <Grid size={{ xs: 12, sm: 6 }}>
                    <TextField
                      label="Special Instructions"
                      value={specialInstructions}
                      onChange={(e) => setSpecialInstructions(e.target.value)}
                    />
                  </Grid>
                  <Grid size={{ xs: 12, sm: 6 }}>
                    <TextField
                      label="Admin Notes"
                      value={adminNotes}
                      onChange={(e) => setAdminNotes(e.target.value)}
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
                    2. Food Selection ({items.length})
                  </Typography>
                  <Button variant="contained" startIcon={<Add />} onClick={() => setPickerOpen(true)}>
                    Add Food Item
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
                            onClick={() => handleAddMealTemplate(meal)}
                            sx={{ mt: 'auto' }}
                          >
                            Add {meal.name}
                          </Button>
                        </Box>
                      </Grid>
                    ))}
                  </Grid>
                )}

                <Stack spacing={1.2}>
                  {items.map((item, idx) => (
                    <Box
                      key={idx}
                      sx={{
                        p: 1.25,
                        border: '1px solid #E2E8F0',
                        borderRadius: 2,
                        display: 'flex',
                        flexWrap: 'wrap',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: 1,
                      }}
                    >
                      <Box sx={{ minWidth: 150, flex: 1 }}>
                        <Typography fontWeight={700}>{item.foodName}</Typography>
                        <Typography variant="caption" color="text.secondary">
                          {item.categoryName} • {item.unit}
                        </Typography>
                      </Box>

                      <TextField
                        label="Price (₹)"
                        type="number"
                        size="small"
                        value={item.price}
                        onChange={(e) => updateItemPrice(setItems, idx, Number(e.target.value))}
                        inputProps={{ inputMode: 'decimal', min: 0 }}
                        sx={{ width: 98 }}
                      />

                      <Stack direction="row" alignItems="center" spacing={1}>
                        <IconButton
                          size="small"
                          onClick={() => updateItemQty(setItems, idx, -1)}
                          sx={{ border: '1px solid #CBD5E1' }}
                        >
                          <Remove fontSize="small" />
                        </IconButton>
                        <TextField
                          value={item.quantity}
                          onChange={(e) =>
                            updateItemQty(setItems, idx, 0, Math.max(0, Number(e.target.value)))
                          }
                          inputProps={{
                            inputMode: 'decimal',
                            style: { textAlign: 'center', width: 48, padding: '6px' },
                          }}
                          sx={{ width: 68 }}
                        />
                        <IconButton
                          size="small"
                          onClick={() => updateItemQty(setItems, idx, 1)}
                          sx={{ border: '1px solid #CBD5E1' }}
                        >
                          <Add fontSize="small" />
                        </IconButton>
                      </Stack>

                      <Stack direction="row" alignItems="center" spacing={1}>
                        <Typography fontWeight={800} sx={{ minWidth: 74, textAlign: 'right' }}>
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

                      {thaliMenus[item.foodName] && (
                        <Box
                          sx={{
                            width: '100%',
                            mt: 1,
                            pt: 1,
                            borderTop: '1px dashed #CBD5E1',
                          }}
                        >
                          <Typography variant="caption" fontWeight={700} color="primary.dark" display="block" mb={0.75}>
                            Included Subji & Items (tap chip to edit, × to remove):
                          </Typography>
                          <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 0.75, mb: 1 }}>
                            {thaliMenus[item.foodName].map((subItem, sIdx) => (
                              <Chip
                                key={`${subItem}-${sIdx}`}
                                size="small"
                                label={subItem}
                                color="primary"
                                variant="outlined"
                                onClick={() => {
                                  const updated = window.prompt('Edit subji / item name:', subItem);
                                  if (!updated || !updated.trim()) return;
                                  setThaliMenus((prev) => ({
                                    ...prev,
                                    [item.foodName]: prev[item.foodName].map((v, vi) =>
                                      vi === sIdx ? updated.trim() : v
                                    ),
                                  }));
                                }}
                                onDelete={() => {
                                  setThaliMenus((prev) => ({
                                    ...prev,
                                    [item.foodName]: prev[item.foodName].filter((_, vi) => vi !== sIdx),
                                  }));
                                }}
                              />
                            ))}
                          </Box>
                          <Stack direction="row" spacing={1}>
                            <TextField
                              size="small"
                              placeholder="Add new subji or item to thali..."
                              value={newThaliItem[item.foodName] || ''}
                              onChange={(e) =>
                                setNewThaliItem((prev) => ({
                                  ...prev,
                                  [item.foodName]: e.target.value,
                                }))
                              }
                            />
                            <Button
                              size="small"
                              variant="outlined"
                              onClick={() => {
                                const val = (newThaliItem[item.foodName] || '').trim();
                                if (!val) return;
                                setThaliMenus((prev) => ({
                                  ...prev,
                                  [item.foodName]: [...(prev[item.foodName] || []), val],
                                }));
                                setNewThaliItem((prev) => ({ ...prev, [item.foodName]: '' }));
                              }}
                            >
                              Add
                            </Button>
                          </Stack>
                        </Box>
                      )}
                    </Box>
                  ))}
                  {items.length === 0 && (
                    <Typography variant="body2" color="text.secondary" textAlign="center" py={2}>
                      Tap &ldquo;Add Food Item&rdquo; to select dishes for this booking.
                    </Typography>
                  )}
                </Stack>
              </CardContent>
            </Card>

            <Card>
              <CardContent>
                <Typography variant="subtitle1" fontWeight={700} mb={1.5}>
                  3. Charges, Discount & Advance Payment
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
                  {!editingId && (
                    <>
                      <Grid size={{ xs: 6, sm: 3 }}>
                        <TextField
                          label="Advance Received (₹)"
                          type="number"
                          inputProps={{ inputMode: 'decimal' }}
                          value={advancePaid}
                          onChange={(e) => setAdvancePaid(e.target.value)}
                        />
                      </Grid>
                      <Grid size={{ xs: 6, sm: 3 }}>
                        <TextField
                          select
                          label="Payment Method"
                          value={paymentMethod}
                          onChange={(e) => setPaymentMethod(e.target.value as PaymentMethod)}
                        >
                          <MenuItem value="CASH">Cash</MenuItem>
                          <MenuItem value="UPI">UPI</MenuItem>
                          <MenuItem value="CARD">Card</MenuItem>
                          <MenuItem value="BANK_TRANSFER">Bank Transfer</MenuItem>
                        </TextField>
                      </Grid>
                    </>
                  )}
                </Grid>

                <Stack direction="row" spacing={1.5} mt={2}>
                  <Button
                    variant="outlined"
                    onClick={() => handleSaveBooking(true)}
                    disabled={saving}
                  >
                    Save Draft
                  </Button>
                </Stack>
              </CardContent>
            </Card>
          </Stack>

          <StickySummaryBar
            label="Booking Grand Total"
            amount={formatINR(grandTotal)}
            secondaryText={`Subtotal ${formatINR(subtotal)} • Advance ${formatINR(advancePaid)}`}
            actionLabel={editingId ? 'Update Booking' : 'Confirm Booking'}
            onAction={() => handleSaveBooking(false)}
            loading={saving}
          />
        </Box>
      )}

      <FoodPickerDialog
        open={pickerOpen}
        onClose={() => setPickerOpen(false)}
        onSelectItem={(item) => handleAddOrMergeItem(setItems, item)}
      />

      <FoodPickerDialog
        open={convertPickerOpen}
        onClose={() => setConvertPickerOpen(false)}
        onSelectItem={(item) => handleAddOrMergeItem(setConvertItems, item)}
      />

      <PaymentRecordDialog
        open={!!paymentTarget}
        onClose={() => setPaymentTarget(null)}
        title={`Advance Payment — ${paymentTarget?.bookingNumber}`}
        maxAmount={Number(paymentTarget?.pendingAmount ?? 0)}
        onSubmit={async (payload) => {
          if (!paymentTarget) return;
          await apiClient.post(`/bookings/${paymentTarget.id}/payments`, payload);
          await loadBookings();
        }}
      />

      <InvoicePrintDialog
        open={!!printInvoice}
        onClose={() => setPrintInvoice(null)}
        invoice={printInvoice}
      />

      {/* Convert Advance Booking to Final Invoice Dialog */}
      <Dialog
        open={!!convertTarget}
        onClose={() => setConvertTarget(null)}
        fullScreen={fullScreen}
        fullWidth
        maxWidth="sm"
      >
        <DialogTitle fontWeight={800}>
          Convert to Final Invoice — {convertTarget?.bookingNumber}
        </DialogTitle>
        <DialogContent dividers>
          {convertTarget && (
            <Stack spacing={2}>
              <Alert severity="info">
                Customer: <strong>{convertTarget.customer.name}</strong> ({convertTarget.customer.mobile}) •
                Advance Already Received: <strong>{formatINR(convertAdvance)}</strong>
              </Alert>

              <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <Typography variant="subtitle2" fontWeight={700}>
                  Actual Food Items Served
                </Typography>
                <Button
                  size="small"
                  variant="outlined"
                  startIcon={<Add />}
                  onClick={() => setConvertPickerOpen(true)}
                >
                  Add Extra Item
                </Button>
              </Box>

              {convertItems.map((item, idx) => (
                <Box
                  key={idx}
                  sx={{
                    p: 1,
                    border: '1px solid #E2E8F0',
                    borderRadius: 2,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 1,
                  }}
                >
                  <Box sx={{ flex: 1 }}>
                    <Typography variant="body2" fontWeight={700}>
                      {item.foodName}
                    </Typography>
                    <Typography variant="caption" color="text.secondary">
                      {formatINR(item.price)} / {item.unit}
                    </Typography>
                  </Box>
                  <Stack direction="row" alignItems="center" spacing={0.5}>
                    <IconButton
                      size="small"
                      onClick={() => updateItemQty(setConvertItems, idx, -1)}
                    >
                      <Remove fontSize="small" />
                    </IconButton>
                    <Typography fontWeight={700} sx={{ minWidth: 28, textAlign: 'center' }}>
                      {item.quantity}
                    </Typography>
                    <IconButton
                      size="small"
                      onClick={() => updateItemQty(setConvertItems, idx, 1)}
                    >
                      <Add fontSize="small" />
                    </IconButton>
                  </Stack>
                  <Typography fontWeight={800} sx={{ minWidth: 68, textAlign: 'right' }}>
                    {formatINR(item.quantity * item.price)}
                  </Typography>
                </Box>
              ))}

              <Grid container spacing={1.5}>
                <Grid size={6}>
                  <TextField
                    label="Additional Charges (₹)"
                    type="number"
                    inputProps={{ inputMode: 'decimal' }}
                    value={convertExtra}
                    onChange={(e) => setConvertExtra(e.target.value)}
                  />
                </Grid>
                <Grid size={6}>
                  <TextField
                    label="Discount (₹)"
                    type="number"
                    inputProps={{ inputMode: 'decimal' }}
                    value={convertDiscount}
                    onChange={(e) => setConvertDiscount(e.target.value)}
                  />
                </Grid>
                <Grid size={6}>
                  <TextField
                    label="Collect Balance Now (₹)"
                    type="number"
                    inputProps={{ inputMode: 'decimal' }}
                    value={convertImmediatePay}
                    onChange={(e) => setConvertImmediatePay(e.target.value)}
                  />
                </Grid>
                <Grid size={6}>
                  <TextField
                    select
                    label="Payment Method"
                    value={convertPayMethod}
                    onChange={(e) => setConvertPayMethod(e.target.value as PaymentMethod)}
                  >
                    <MenuItem value="CASH">Cash</MenuItem>
                    <MenuItem value="UPI">UPI</MenuItem>
                    <MenuItem value="CARD">Card</MenuItem>
                    <MenuItem value="BANK_TRANSFER">Bank Transfer</MenuItem>
                  </TextField>
                </Grid>
                <Grid size={12}>
                  <TextField
                    label="Notes"
                    value={convertNotes}
                    onChange={(e) => setConvertNotes(e.target.value)}
                  />
                </Grid>
              </Grid>

              <Divider />
              <Stack spacing={0.5} sx={{ p: 1.5, bgcolor: '#EFF6FF', borderRadius: 2 }}>
                <Box sx={{ display: 'flex', justifyContent: 'space-between' }}>
                  <Typography variant="body2">Actual Final Total</Typography>
                  <Typography variant="body2" fontWeight={700}>
                    {formatINR(convertGrandTotal)}
                  </Typography>
                </Box>
                <Box sx={{ display: 'flex', justifyContent: 'space-between' }}>
                  <Typography variant="body2" color="secondary.dark">
                    Less Advance Received
                  </Typography>
                  <Typography variant="body2" fontWeight={700} color="secondary.dark">
                    -{formatINR(convertAdvance)}
                  </Typography>
                </Box>
                <Box sx={{ display: 'flex', justifyContent: 'space-between' }}>
                  <Typography variant="subtitle1" fontWeight={800} color="error.main">
                    Remaining Balance
                  </Typography>
                  <Typography variant="subtitle1" fontWeight={800} color="error.main">
                    {formatINR(convertRemaining)}
                  </Typography>
                </Box>
              </Stack>
            </Stack>
          )}
        </DialogContent>
        <DialogActions sx={{ p: 2 }}>
          <Button onClick={() => setConvertTarget(null)}>Cancel</Button>
          <Button
            variant="contained"
            color="secondary"
            startIcon={<CheckCircle />}
            onClick={handleConfirmConversion}
            disabled={converting || convertItems.length === 0}
          >
            {converting ? 'Converting...' : 'Generate Final Invoice'}
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
};
