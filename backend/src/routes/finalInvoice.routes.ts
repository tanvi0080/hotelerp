import { Router } from 'express';
import { InvoiceStatus, PaymentMethod, Prisma } from '@prisma/client';
import { z } from 'zod';
import { prisma } from '../config/prisma';
import { authenticate, requirePermission } from '../middleware/auth';
import { AppError } from '../middleware/errorHandler';
import { createAuditLog } from '../utils/audit';

export const finalInvoiceRouter = Router();
finalInvoiceRouter.use(authenticate);

finalInvoiceRouter.get('/', requirePermission('FINAL_INVOICE_VIEW'), async (req, res, next) => {
  try {
    const status = typeof req.query.status === 'string' ? (req.query.status as InvoiceStatus) : undefined;
    const search = typeof req.query.search === 'string' ? req.query.search.trim() : '';

    const where: Prisma.FinalInvoiceWhereInput = {
      status,
      ...(search
        ? {
            OR: [
              { invoiceNumber: { contains: search, mode: 'insensitive' } },
              { customer: { name: { contains: search, mode: 'insensitive' } } },
              { customer: { mobile: { contains: search, mode: 'insensitive' } } },
              { advanceBooking: { bookingNumber: { contains: search, mode: 'insensitive' } } },
            ],
          }
        : {}),
    };

    const invoices = await prisma.finalInvoice.findMany({
      where,
      include: {
        customer: true,
        items: true,
        advanceBooking: {
          select: { id: true, bookingNumber: true, bookingDate: true, bookingTime: true },
        },
        createdBy: { select: { id: true, name: true, username: true } },
      },
      orderBy: { createdAt: 'desc' },
      take: 150,
    });

    res.json({ invoices });
  } catch (err) {
    next(err);
  }
});

finalInvoiceRouter.get('/:id', requirePermission('FINAL_INVOICE_VIEW'), async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    const invoice = await prisma.finalInvoice.findUniqueOrThrow({
      where: { id },
      include: {
        customer: true,
        items: true,
        advanceBooking: {
          select: {
            id: true,
            bookingNumber: true,
            bookingDate: true,
            bookingTime: true,
            payments: {
              include: { receivedBy: { select: { id: true, name: true, username: true } } },
            },
          },
        },
        createdBy: { select: { id: true, name: true, username: true } },
        payments: {
          include: { receivedBy: { select: { id: true, name: true, username: true } } },
          orderBy: { paymentDate: 'desc' },
        },
      },
    });
    res.json({ invoice });
  } catch (err) {
    next(err);
  }
});

finalInvoiceRouter.post('/:id/payments', requirePermission('FINAL_INVOICE_CONVERT'), async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    const { amount, paymentMethod, notes } = z
      .object({
        amount: z.coerce.number().positive(),
        paymentMethod: z.nativeEnum(PaymentMethod).default('CASH'),
        notes: z.string().trim().optional(),
      })
      .parse(req.body);

    const invoice = await prisma.$transaction(async (tx) => {
      const existing = await tx.finalInvoice.findUniqueOrThrow({ where: { id } });
      if (existing.status === 'CANCELLED') {
        throw new AppError('Cannot record payment on cancelled invoice', 400);
      }

      const remaining = Number(existing.remainingBalance);
      if (amount > remaining) {
        throw new AppError(`Payment exceeds remaining balance of ₹${remaining}`, 400);
      }

      const newPaid = Number((Number(existing.paidAmount) + amount).toFixed(2));
      const newRemaining = Number(Math.max(0, remaining - amount).toFixed(2));
      const newStatus: InvoiceStatus = newRemaining <= 0 ? 'PAID' : 'PARTIALLY_PAID';

      await tx.invoicePayment.create({
        data: {
          referenceType: 'FINAL_INVOICE',
          finalInvoiceId: id,
          amount,
          paymentMethod,
          notes: notes ?? `Payment for ${existing.invoiceNumber}`,
          isAdvanceDeposit: false,
          receivedById: req.user!.id,
        },
      });

      const updated = await tx.finalInvoice.update({
        where: { id },
        data: {
          paidAmount: newPaid,
          remainingBalance: newRemaining,
          status: newStatus,
        },
        include: {
          customer: true,
          items: true,
          payments: {
            include: { receivedBy: { select: { id: true, name: true, username: true } } },
          },
        },
      });

      await createAuditLog(tx, {
        userId: req.user!.id,
        action: 'FINAL_INVOICE_PAYMENT',
        entityType: 'FinalInvoice',
        entityId: id,
        details: { amount, paymentMethod, newRemaining },
      });

      return updated;
    });

    res.json({ invoice });
  } catch (err) {
    next(err);
  }
});

finalInvoiceRouter.post('/:id/cancel', requirePermission('INVOICE_CANCEL'), async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    const { reason } = z.object({ reason: z.string().trim().min(3) }).parse(req.body);

    const invoice = await prisma.$transaction(async (tx) => {
      const existing = await tx.finalInvoice.findUniqueOrThrow({ where: { id } });
      if (existing.status === 'CANCELLED') {
        throw new AppError('Invoice is already cancelled', 400);
      }
      const updated = await tx.finalInvoice.update({
        where: { id },
        data: { status: 'CANCELLED', cancelReason: reason },
      });
      await createAuditLog(tx, {
        userId: req.user!.id,
        action: 'CANCEL_FINAL_INVOICE',
        entityType: 'FinalInvoice',
        entityId: id,
        details: { reason },
      });
      return updated;
    });

    res.json({ invoice });
  } catch (err) {
    next(err);
  }
});
