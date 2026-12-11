import React, { useState } from 'react';
import {
  Alert,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  MenuItem,
  Stack,
  TextField,
  Typography,
} from '@mui/material';
import { PaymentMethod } from '../../types';
import { formatINR } from '../../utils/format';

interface PaymentRecordDialogProps {
  open: boolean;
  onClose: () => void;
  title: string;
  maxAmount: number;
  onSubmit: (payload: { amount: number; paymentMethod: PaymentMethod; notes?: string }) => Promise<void>;
}

export const PaymentRecordDialog: React.FC<PaymentRecordDialogProps> = ({
  open,
  onClose,
  title,
  maxAmount,
  onSubmit,
}) => {
  const [amount, setAmount] = useState(String(maxAmount || ''));
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('CASH');
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  React.useEffect(() => {
    if (open) {
      setAmount(maxAmount > 0 ? String(maxAmount) : '');
      setNotes('');
      setError(null);
    }
  }, [open, maxAmount]);

  const handleSave = async () => {
    const num = Number(amount);
    if (!num || num <= 0) {
      setError('Enter a valid positive amount');
      return;
    }
    if (num > maxAmount) {
      setError(`Amount cannot exceed pending balance (${formatINR(maxAmount)})`);
      return;
    }
    setSaving(true);
    setError(null);
    try {
      await onSubmit({ amount: num, paymentMethod, notes: notes.trim() || undefined });
      onClose();
    } catch (err: any) {
      setError(err?.response?.data?.message || 'Failed to record payment');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onClose={onClose} fullWidth maxWidth="xs">
      <DialogTitle fontWeight={700}>{title}</DialogTitle>
      <DialogContent>
        <Stack spacing={2} sx={{ mt: 1 }}>
          <Typography variant="body2" color="text.secondary">
            Pending Balance: <strong>{formatINR(maxAmount)}</strong>
          </Typography>
          {error && <Alert severity="error">{error}</Alert>}
          <TextField
            label="Payment Amount (₹)"
            type="number"
            inputProps={{ inputMode: 'decimal', min: 1, max: maxAmount }}
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
          />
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
          <TextField
            label="Notes (optional)"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
          />
        </Stack>
      </DialogContent>
      <DialogActions sx={{ p: 2 }}>
        <Button onClick={onClose} variant="outlined">
          Cancel
        </Button>
        <Button onClick={handleSave} variant="contained" disabled={saving}>
          {saving ? 'Saving...' : 'Record Payment'}
        </Button>
      </DialogActions>
    </Dialog>
  );
};
