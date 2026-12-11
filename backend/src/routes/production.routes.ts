import { Router } from 'express';
import { InvoiceStatus, PaymentMethod, Prisma } from '@prisma/client';
import { z } from 'zod';
import { prisma } from '../config/prisma';
import { authenticate, requirePermission } from '../middleware/auth';
import { AppError } from '../middleware/errorHandler';
import { createAuditLog } from '../utils/audit';
import { generateSequenceNumber } from '../utils/invoiceNumber';
import { upsertCustomerWithCode } from '../utils/customerUpsert';

export const productionRouter = Router();
productionRouter.use(authenticate);

const lineItemSchema = z.object({
  foodItemId: z.number().int().positive().nullable().optional(),
  categoryName: z.string().trim().min(1),
  subcategoryName: z.string().trim().nullable().optional(),
  foodName: z.string().trim().min(1),
  unit: z.string().trim().min(1).default('Plate'),
  quantity: z.coerce.number().positive(),
  price: z.coerce.number().min(0),
});

const productionSchema = z.object({
  customerName: z.string().trim().min(1),
  mobile: z.string().trim().min(8),
  city: z.string().trim().optional().nullable(),
  invoiceDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  productionDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  items: z.array(lineItemSchema).min(1),
  additionalCharges: z.coerce.number().min(0).default(0),
  discount: z.coerce.number().min(0).default(0),
  paidAmount: z.coerce.number().min(0).default(0),
  paymentMethod: z.nativeEnum(PaymentMethod).default('CASH'),
  notes: z.string().trim().optional().nullable(),
  saveAsDraft: z.boolean().default(false),
});

function computeItems(items: z.infer<typeof lineItemSchema>[]) {
  return items.map((item) => ({
    foodItemId: item.foodItemId ?? null,
    categoryName: item.categoryName,
    subcategoryName: item.subcategoryName ?? null,
    foodName: item.foodName,
    unit: item.unit,
    quantity: item.quantity,
    price: item.price,
    totalAmount: Number((item.quantity * item.price).toFixed(2)),
  }));
}

function resolveStatus(grandTotal: number, paid: number, isDraft: boolean): InvoiceStatus {
  if (isDraft) return 'DRAFT';
  if (paid >= grandTotal && grandTotal > 0) return 'PAID';
  if (paid > 0) return 'PARTIALLY_PAID';
  return 'PENDING';
}

productionRouter.get('/', requirePermission('PRODUCTION_VIEW'), async (req, res, next) => {
  try {
    const status = typeof req.query.status === 'string' ? (req.query.status as InvoiceStatus) : undefined;
    const search = typeof req.query.search === 'string' ? req.query.search.trim() : '';

    const where: Prisma.ProductionInvoiceWhereInput = {
      status,
      ...(search
        ? {
            OR: [
              { invoiceNumber: { contains: search, mode: 'insensitive' } },
              { customer: { name: { contains: search, mode: 'insensitive' } } },
              { customer: { mobile: { contains: search, mode: 'insensitive' } } },
            ],
          }
        : {}),
    };

    const invoices = await prisma.productionInvoice.findMany({
      where,
      include: {
        customer: true,
        items: true,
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

productionRouter.get('/:id', requirePermission('PRODUCTION_VIEW'), async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    const invoice = await prisma.productionInvoice.findUniqueOrThrow({
      where: { id },
      include: {
        customer: true,
        items: true,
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

productionRouter.post('/', requirePermission('PRODUCTION_CREATE'), async (req, res, next) => {
  try {
    const data = productionSchema.parse(req.body);
    const computedItems = computeItems(data.items);
    const subtotal = Number(computedItems.reduce((s, i) => s + i.totalAmount, 0).toFixed(2));
    const grandTotal = Number(
      Math.max(0, subtotal + data.additionalCharges - data.discount).toFixed(2)
    );
    const paidAmount = data.saveAsDraft ? 0 : Number(Math.min(data.paidAmount, grandTotal).toFixed(2));
    const pendingAmount = Number(Math.max(0, grandTotal - paidAmount).toFixed(2));
    const status = resolveStatus(grandTotal, paidAmount, data.saveAsDraft);

    const invoice = await prisma.$transaction(async (tx) => {
      const customer = await upsertCustomerWithCode(tx, {
        name: data.customerName,
        mobile: data.mobile,
        city: data.city ?? null,
      });

      const invoiceNumber = await generateSequenceNumber(tx, 'PROD');

      const created = await tx.productionInvoice.create({
        data: {
          invoiceNumber,
          customerId: customer.id,
          invoiceDate: new Date(`${data.invoiceDate}T00:00:00.000Z`),
          productionDate: new Date(`${data.productionDate}T00:00:00.000Z`),
          subtotal,
          additionalCharges: data.additionalCharges,
          discount: data.discount,
          grandTotal,
          paidAmount,
          pendingAmount,
          status,
          notes: data.notes ?? null,
          createdById: req.user!.id,
          items: { create: computedItems },
        },
        include: {
          customer: true,
          items: true,
          createdBy: { select: { id: true, name: true, username: true } },
        },
      });

      if (paidAmount > 0) {
        await tx.invoicePayment.create({
          data: {
            referenceType: 'PRODUCTION_INVOICE',
            productionInvoiceId: created.id,
            amount: paidAmount,
            paymentMethod: data.paymentMethod,
            notes: `Initial payment for ${invoiceNumber}`,
            isAdvanceDeposit: false,
            receivedById: req.user!.id,
          },
        });
      }

      await tx.notification.create({
        data: {
          type: 'INVOICE_CREATED',
          title: 'Production Invoice Created',
          message: `Production Invoice ${invoiceNumber} for ${customer.name} (₹${grandTotal}) created.`,
          relatedType: 'PRODUCTION_INVOICE',
          relatedId: created.id,
          dedupeKey: `prod-invoice-${created.id}`,
        },
      });

      await createAuditLog(tx, {
        userId: req.user!.id,
        action: 'CREATE_PRODUCTION_INVOICE',
        entityType: 'ProductionInvoice',
        entityId: created.id,
        details: { invoiceNumber, grandTotal, paidAmount, status },
      });

      return created;
    });

    res.status(201).json({ invoice });
  } catch (err) {
    next(err);
  }
});

productionRouter.put('/:id', requirePermission('PRODUCTION_CREATE'), async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    const data = productionSchema.parse(req.body);
    const existing = await prisma.productionInvoice.findUniqueOrThrow({ where: { id } });

    if (existing.status !== 'DRAFT') {
      throw new AppError('Only draft production invoices can be edited directly', 400);
    }

    const computedItems = computeItems(data.items);
    const subtotal = Number(computedItems.reduce((s, i) => s + i.totalAmount, 0).toFixed(2));
    const grandTotal = Number(
      Math.max(0, subtotal + data.additionalCharges - data.discount).toFixed(2)
    );
    const paidAmount = data.saveAsDraft ? 0 : Number(Math.min(data.paidAmount, grandTotal).toFixed(2));
    const pendingAmount = Number(Math.max(0, grandTotal - paidAmount).toFixed(2));
    const status = resolveStatus(grandTotal, paidAmount, data.saveAsDraft);

    const invoice = await prisma.$transaction(async (tx) => {
      const customer = await upsertCustomerWithCode(tx, {
        name: data.customerName,
        mobile: data.mobile,
        city: data.city ?? null,
      });

      await tx.productionInvoiceItem.deleteMany({ where: { productionInvoiceId: id } });

      const updated = await tx.productionInvoice.update({
        where: { id },
        data: {
          customerId: customer.id,
          invoiceDate: new Date(`${data.invoiceDate}T00:00:00.000Z`),
          productionDate: new Date(`${data.productionDate}T00:00:00.000Z`),
          subtotal,
          additionalCharges: data.additionalCharges,
          discount: data.discount,
          grandTotal,
          paidAmount,
          pendingAmount,
          status,
          notes: data.notes ?? null,
          items: { create: computedItems },
        },
        include: {
          customer: true,
          items: true,
          createdBy: { select: { id: true, name: true, username: true } },
        },
      });

      if (paidAmount > 0) {
        await tx.invoicePayment.create({
          data: {
            referenceType: 'PRODUCTION_INVOICE',
            productionInvoiceId: id,
            amount: paidAmount,
            paymentMethod: data.paymentMethod,
            notes: `Payment on finalizing ${existing.invoiceNumber}`,
            isAdvanceDeposit: false,
            receivedById: req.user!.id,
          },
        });
      }

      await createAuditLog(tx, {
        userId: req.user!.id,
        action: 'UPDATE_PRODUCTION_INVOICE',
        entityType: 'ProductionInvoice',
        entityId: id,
        details: { grandTotal, status },
      });

      return updated;
    });

    res.json({ invoice });
  } catch (err) {
    next(err);
  }
});

productionRouter.post('/:id/payments', requirePermission('PRODUCTION_CREATE'), async (req, res, next) => {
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
      const existing = await tx.productionInvoice.findUniqueOrThrow({ where: { id } });
      if (existing.status === 'CANCELLED') {
        throw new AppError('Cannot record payment on cancelled invoice', 400);
      }
      const pending = Number(existing.pendingAmount);
      if (amount > pending) {
        throw new AppError(`Payment exceeds pending balance of ₹${pending}`, 400);
      }

      const newPaid = Number((Number(existing.paidAmount) + amount).toFixed(2));
      const newPending = Number(Math.max(0, Number(existing.grandTotal) - newPaid).toFixed(2));
      const newStatus: InvoiceStatus = newPending <= 0 ? 'PAID' : 'PARTIALLY_PAID';

      await tx.invoicePayment.create({
        data: {
          referenceType: 'PRODUCTION_INVOICE',
          productionInvoiceId: id,
          amount,
          paymentMethod,
          notes: notes ?? `Payment for ${existing.invoiceNumber}`,
          isAdvanceDeposit: false,
          receivedById: req.user!.id,
        },
      });

      const updated = await tx.productionInvoice.update({
        where: { id },
        data: { paidAmount: newPaid, pendingAmount: newPending, status: newStatus },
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
        action: 'PRODUCTION_INVOICE_PAYMENT',
        entityType: 'ProductionInvoice',
        entityId: id,
        details: { amount, paymentMethod, newPaid },
      });

      return updated;
    });

    res.json({ invoice });
  } catch (err) {
    next(err);
  }
});

productionRouter.post('/:id/cancel', requirePermission('INVOICE_CANCEL'), async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    const { reason } = z.object({ reason: z.string().trim().min(3) }).parse(req.body);

    const invoice = await prisma.$transaction(async (tx) => {
      const existing = await tx.productionInvoice.findUniqueOrThrow({ where: { id } });
      if (existing.status === 'CANCELLED') {
        throw new AppError('Invoice is already cancelled', 400);
      }
      const updated = await tx.productionInvoice.update({
        where: { id },
        data: { status: 'CANCELLED', cancelReason: reason },
      });
      await createAuditLog(tx, {
        userId: req.user!.id,
        action: 'CANCEL_PRODUCTION_INVOICE',
        entityType: 'ProductionInvoice',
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
