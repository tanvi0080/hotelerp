import React from 'react';
import {
  Box,
  Button,
  Chip,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Divider,
  IconButton,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableRow,
  Typography,
  useMediaQuery,
  useTheme,
} from '@mui/material';
import { Close, Download, Print } from '@mui/icons-material';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import { InvoiceLineItem, InvoicePayment } from '../../types';
import { formatDate, formatDateTime, formatINR, getStatusChipColor } from '../../utils/format';

export interface PrintableInvoiceData {
  typeLabel: string;
  invoiceNumber: string;
  invoiceDate: string;
  status: string;
  customerName: string;
  mobile: string;
  city?: string | null;
  metaLines?: Array<{ label: string; value: string }>;
  items: InvoiceLineItem[];
  subtotal: number;
  additionalCharges: number;
  discount: number;
  grandTotal: number;
  advanceBookingNumber?: string | null;
  advanceAdjusted?: number;
  paidAmount: number;
  remainingBalance: number;
  notes?: string | null;
  createdByName?: string;
  payments?: InvoicePayment[];
}

interface InvoicePrintDialogProps {
  open: boolean;
  onClose: () => void;
  invoice: PrintableInvoiceData | null;
}

export const InvoicePrintDialog: React.FC<InvoicePrintDialogProps> = ({
  open,
  onClose,
  invoice,
}) => {
  const theme = useTheme();
  const fullScreen = useMediaQuery(theme.breakpoints.down('sm'));

  if (!invoice) return null;

  const handleDownloadPdf = () => {
    const doc = new jsPDF();
    doc.setFontSize(18);
    doc.text('HotelERP Restaurant', 14, 18);
    doc.setFontSize(12);
    doc.text(`${invoice.typeLabel} — ${invoice.invoiceNumber}`, 14, 26);
    doc.setFontSize(10);
    doc.text(`Date: ${formatDate(invoice.invoiceDate)} | Status: ${invoice.status}`, 14, 33);
    doc.text(
      `Customer: ${invoice.customerName} (${invoice.mobile})${invoice.city ? ` • ${invoice.city}` : ''}`,
      14,
      39
    );

    let y = 45;
    if (invoice.advanceBookingNumber) {
      doc.text(`Original Advance Booking: ${invoice.advanceBookingNumber}`, 14, y);
      y += 6;
    }

    autoTable(doc, {
      startY: y,
      head: [['Item', 'Category', 'Qty', 'Price', 'Total']],
      body: invoice.items.map((item) => [
        item.foodName,
        item.subcategoryName ? `${item.categoryName} (${item.subcategoryName})` : item.categoryName,
        `${item.quantity} ${item.unit}`,
        `Rs. ${Number(item.price).toFixed(2)}`,
        `Rs. ${Number(item.totalAmount).toFixed(2)}`,
      ]),
    });

    const finalY = (doc as any).lastAutoTable?.finalY ? (doc as any).lastAutoTable.finalY + 10 : y + 40;
    doc.setFontSize(10);
    doc.text(`Subtotal: Rs. ${invoice.subtotal.toFixed(2)}`, 14, finalY);
    doc.text(`Additional Charges: Rs. ${invoice.additionalCharges.toFixed(2)}`, 14, finalY + 6);
    doc.text(`Discount: Rs. ${invoice.discount.toFixed(2)}`, 14, finalY + 12);
    doc.setFontSize(12);
    doc.text(`Grand Total: Rs. ${invoice.grandTotal.toFixed(2)}`, 14, finalY + 20);
    doc.setFontSize(10);

    let offset = 27;
    if (invoice.advanceAdjusted !== undefined && invoice.advanceAdjusted > 0) {
      doc.text(`Less Advance Received: Rs. ${invoice.advanceAdjusted.toFixed(2)}`, 14, finalY + offset);
      offset += 6;
    }
    doc.text(`Paid Amount: Rs. ${invoice.paidAmount.toFixed(2)}`, 14, finalY + offset);
    offset += 6;
    doc.setFontSize(11);
    doc.text(`Remaining Balance: Rs. ${invoice.remainingBalance.toFixed(2)}`, 14, finalY + offset);

    doc.save(`${invoice.invoiceNumber}.pdf`);
  };

  return (
    <Dialog open={open} onClose={onClose} fullScreen={fullScreen} fullWidth maxWidth="sm">
      <DialogTitle
        className="no-print"
        sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}
      >
        <Typography variant="h6" fontWeight={700}>
          {invoice.typeLabel}
        </Typography>
        <IconButton onClick={onClose}>
          <Close />
        </IconButton>
      </DialogTitle>

      <DialogContent dividers>
        <Stack spacing={2}>
          <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
            <Box>
              <Typography variant="h6" fontWeight={800} color="primary.dark">
                HotelERP Restaurant
              </Typography>
              <Typography variant="body2" fontWeight={700}>
                {invoice.invoiceNumber}
              </Typography>
              <Typography variant="caption" color="text.secondary">
                Date: {formatDate(invoice.invoiceDate)}
              </Typography>
            </Box>
            <Chip
              label={invoice.status.replace('_', ' ')}
              color={getStatusChipColor(invoice.status)}
              size="small"
            />
          </Box>

          <Box sx={{ p: 1.5, bgcolor: '#F8FAFC', borderRadius: 2 }}>
            <Typography variant="subtitle2" fontWeight={700}>
              {invoice.customerName}
            </Typography>
            <Typography variant="body2" color="text.secondary">
              Mobile: {invoice.mobile}
              {invoice.city ? ` • ${invoice.city}` : ''}
            </Typography>
            {invoice.advanceBookingNumber && (
              <Typography variant="body2" color="secondary.dark" fontWeight={700} mt={0.5}>
                Linked Advance Booking: {invoice.advanceBookingNumber}
              </Typography>
            )}
            {invoice.metaLines?.map((m) => (
              <Typography key={m.label} variant="body2" color="text.secondary">
                {m.label}: <strong>{m.value}</strong>
              </Typography>
            ))}
            {invoice.createdByName && (
              <Typography variant="caption" color="text.secondary" display="block" mt={0.5}>
                Created By: {invoice.createdByName}
              </Typography>
            )}
          </Box>

          <Table size="small">
            <TableHead>
              <TableRow>
                <TableCell>Item</TableCell>
                <TableCell align="right">Qty</TableCell>
                <TableCell align="right">Rate</TableCell>
                <TableCell align="right">Total</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {invoice.items.map((item, idx) => (
                <TableRow key={idx}>
                  <TableCell>
                    <Typography variant="body2" fontWeight={600}>
                      {item.foodName}
                    </Typography>
                    <Typography variant="caption" color="text.secondary">
                      {item.categoryName}
                      {item.subcategoryName ? ` / ${item.subcategoryName}` : ''}
                    </Typography>
                  </TableCell>
                  <TableCell align="right">
                    {item.quantity} {item.unit}
                  </TableCell>
                  <TableCell align="right">{formatINR(item.price)}</TableCell>
                  <TableCell align="right" sx={{ fontWeight: 700 }}>
                    {formatINR(item.totalAmount)}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>

          <Divider />

          <Stack spacing={0.75}>
            <Box sx={{ display: 'flex', justifyContent: 'space-between' }}>
              <Typography variant="body2">Subtotal</Typography>
              <Typography variant="body2">{formatINR(invoice.subtotal)}</Typography>
            </Box>
            {invoice.additionalCharges > 0 && (
              <Box sx={{ display: 'flex', justifyContent: 'space-between' }}>
                <Typography variant="body2">Additional Charges</Typography>
                <Typography variant="body2">{formatINR(invoice.additionalCharges)}</Typography>
              </Box>
            )}
            {invoice.discount > 0 && (
              <Box sx={{ display: 'flex', justifyContent: 'space-between' }}>
                <Typography variant="body2">Discount</Typography>
                <Typography variant="body2" color="error.main">
                  -{formatINR(invoice.discount)}
                </Typography>
              </Box>
            )}
            <Box sx={{ display: 'flex', justifyContent: 'space-between' }}>
              <Typography variant="subtitle1" fontWeight={800}>
                Grand Total
              </Typography>
              <Typography variant="subtitle1" fontWeight={800}>
                {formatINR(invoice.grandTotal)}
              </Typography>
            </Box>
            {invoice.advanceAdjusted !== undefined && invoice.advanceAdjusted > 0 && (
              <Box sx={{ display: 'flex', justifyContent: 'space-between' }}>
                <Typography variant="body2" color="secondary.dark" fontWeight={600}>
                  Less Advance Received
                </Typography>
                <Typography variant="body2" color="secondary.dark" fontWeight={700}>
                  -{formatINR(invoice.advanceAdjusted)}
                </Typography>
              </Box>
            )}
            <Box sx={{ display: 'flex', justifyContent: 'space-between' }}>
              <Typography variant="body2" color="success.dark" fontWeight={600}>
                Paid Amount
              </Typography>
              <Typography variant="body2" color="success.dark" fontWeight={700}>
                {formatINR(invoice.paidAmount)}
              </Typography>
            </Box>
            <Box sx={{ display: 'flex', justifyContent: 'space-between' }}>
              <Typography variant="subtitle2" color="error.main" fontWeight={800}>
                Remaining Balance
              </Typography>
              <Typography variant="subtitle2" color="error.main" fontWeight={800}>
                {formatINR(invoice.remainingBalance)}
              </Typography>
            </Box>
          </Stack>

          {invoice.payments && invoice.payments.length > 0 && (
            <>
              <Divider />
              <Box>
                <Typography variant="subtitle2" fontWeight={700} gutterBottom>
                  Payment History
                </Typography>
                <Stack spacing={0.75}>
                  {invoice.payments.map((p) => (
                    <Box
                      key={p.id}
                      sx={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        p: 1,
                        bgcolor: '#F8FAFC',
                        borderRadius: 1.5,
                      }}
                    >
                      <Box>
                        <Typography variant="caption" fontWeight={700} display="block">
                          {p.paymentMethod} {p.isAdvanceDeposit ? '(Advance Deposit)' : ''}
                        </Typography>
                        <Typography variant="caption" color="text.secondary">
                          {formatDateTime(p.paymentDate)} • {p.receivedBy?.name}
                        </Typography>
                      </Box>
                      <Typography variant="body2" fontWeight={700} color="success.dark">
                        {formatINR(p.amount)}
                      </Typography>
                    </Box>
                  ))}
                </Stack>
              </Box>
            </>
          )}

          {invoice.notes && (
            <Typography variant="caption" color="text.secondary">
              Notes: {invoice.notes}
            </Typography>
          )}
        </Stack>
      </DialogContent>

      <DialogActions className="no-print" sx={{ p: 1.5, gap: 1 }}>
        <Button startIcon={<Download />} variant="outlined" onClick={handleDownloadPdf}>
          PDF
        </Button>
        <Button startIcon={<Print />} variant="contained" onClick={() => window.print()}>
          Print
        </Button>
      </DialogActions>
    </Dialog>
  );
};
