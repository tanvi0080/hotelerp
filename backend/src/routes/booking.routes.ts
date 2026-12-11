import { Router } from 'express';
import { BookingStatus, InvoiceStatus, PaymentMethod, Prisma } from '@prisma/client';
import { z } from 'zod';
import { prisma } from '../config/prisma';
import { authenticate, requirePermission } from '../middleware/auth';
import { AppError } from '../middleware/errorHandler';
import { createAuditLog } from '../utils/audit';
import { generateSequenceNumber } from '../utils/invoiceNumber';
import { upsertCustomerWithCode } from '../utils/customerUpsert';

export const bookingRouter = Router();
bookingRouter.use(authenticate);

const lineItemSchema = z.object({
  foodItemId: z.number().int().positive().nullable().optional(),
  categoryName: z.string().trim().min(1),
  subcategoryName: z.string().trim().nullable().optional(),
  foodName: z.string().trim().min(1),
  unit: z.string().trim().min(1).default('Plate'),
  quantity: z.coerce.number().positive(),
  price: z.coerce.number().min(0),
});

const createBookingSchema = z.object({
  customerName: z.string().trim().min(1),
  mobile: z.string().trim().min(8),
  city: z.string().trim().optional().nullable(),
  numberOfPersons: z.coerce.number().int().positive(),
  bookingDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  bookingTime: z.string().regex(/^\d{2}:\d{2}$/),
  bookingType: z.string().trim().default('Dine-In Group'),
  specialInstructions: z.string().trim().optional().nullable(),
  adminNotes: z.string().trim().optional().nullable(),
  items: z.array(lineItemSchema).min(1, 'At least one food item is required'),
  additionalCharges: z.coerce.number().min(0).default(0),
  discount: z.coerce.number().min(0).default(0),
  advancePaid: z.coerce.number().min(0).default(0),
  paymentMethod: z.nativeEnum(PaymentMethod).default('CASH'),
  saveAsDraft: z.boolean().default(false),
});

function computeLineTotals(items: z.infer<typeof lineItemSchema>[]) {
  return items.map((item) => {
    const totalAmount = Number((item.quantity * item.price).toFixed(2));
    return {
      foodItemId: item.foodItemId ?? null,
      categoryName: item.categoryName,
      subcategoryName: item.subcategoryName ?? null,
      foodName: item.foodName,
      unit: item.unit,
      quantity: item.quantity,
      price: item.price,
      totalAmount,
    };
  });
}

function resolveBookingStatus(
  grandTotal: number,
  advancePaid: number,
  saveAsDraft: boolean
): BookingStatus {
  if (saveAsDraft) return 'DRAFT';
  if (advancePaid >= grandTotal && grandTotal > 0) return 'FULLY_PAID';
  if (advancePaid > 0) return 'PARTIALLY_PAID';
  return 'CONFIRMED';
}

bookingRouter.get('/', requirePermission('BOOKING_VIEW'), async (req, res, next) => {
  try {
    const status = typeof req.query.status === 'string' ? (req.query.status as BookingStatus) : undefined;
    const upcomingOnly = req.query.upcoming === 'true';
    const search = typeof req.query.search === 'string' ? req.query.search.trim() : '';
    const date = typeof req.query.date === 'string' ? req.query.date : undefined;

    const where: Prisma.AdvanceBookingWhereInput = {
      status,
      ...(upcomingOnly
        ? {
            bookingDateTime: { gte: new Date(Date.now() - 60 * 60 * 1000) },
            status: { notIn: ['CONVERTED', 'CANCELLED'] },
          }
        : {}),
      ...(date ? { bookingDate: new Date(`${date}T00:00:00.000Z`) } : {}),
      ...(search
        ? {
            OR: [
              { bookingNumber: { contains: search, mode: 'insensitive' } },
              { customer: { name: { contains: search, mode: 'insensitive' } } },
              { customer: { mobile: { contains: search, mode: 'insensitive' } } },
            ],
          }
        : {}),
    };

    const bookings = await prisma.advanceBooking.findMany({
      where,
      include: {
        customer: true,
        items: true,
        createdBy: { select: { id: true, name: true, username: true } },
        finalInvoice: { select: { id: true, invoiceNumber: true } },
      },
      orderBy: [{ bookingDateTime: 'asc' }, { createdAt: 'desc' }],
      take: 150,
    });

    res.json({ bookings });
  } catch (err) {
    next(err);
  }
});

bookingRouter.get('/:id', requirePermission('BOOKING_VIEW'), async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    const booking = await prisma.advanceBooking.findUniqueOrThrow({
      where: { id },
      include: {
        customer: true,
        items: true,
        createdBy: { select: { id: true, name: true, username: true } },
        finalInvoice: { select: { id: true, invoiceNumber: true } },
        payments: {
          include: { receivedBy: { select: { id: true, name: true, username: true } } },
          orderBy: { paymentDate: 'desc' },
        },
      },
    });
    res.json({ booking });
  } catch (err) {
    next(err);
  }
});

bookingRouter.post('/', requirePermission('BOOKING_CREATE'), async (req, res, next) => {
  try {
    const data = createBookingSchema.parse(req.body);
    const computedItems = computeLineTotals(data.items);
    const subtotal = Number(
      computedItems.reduce((sum, i) => sum + i.totalAmount, 0).toFixed(2)
    );
    const grandTotal = Number(
      Math.max(0, subtotal + data.additionalCharges - data.discount).toFixed(2)
    );
    const advancePaid = Number(Math.min(data.advancePaid, grandTotal).toFixed(2));
    const pendingAmount = Number(Math.max(0, grandTotal - advancePaid).toFixed(2));
    const status = resolveBookingStatus(grandTotal, advancePaid, data.saveAsDraft);
    const bookingDateTime = new Date(`${data.bookingDate}T${data.bookingTime}:00`);

    const booking = await prisma.$transaction(async (tx) => {
      const customer = await upsertCustomerWithCode(tx, {
        name: data.customerName,
        mobile: data.mobile,
        city: data.city ?? null,
      });

      const bookingNumber = await generateSequenceNumber(tx, 'ADV');

      const created = await tx.advanceBooking.create({
        data: {
          bookingNumber,
          customerId: customer.id,
          numberOfPersons: data.numberOfPersons,
          bookingDate: new Date(`${data.bookingDate}T00:00:00.000Z`),
          bookingTime: data.bookingTime,
          bookingDateTime,
          bookingType: data.bookingType,
          specialInstructions: data.specialInstructions ?? null,
          adminNotes: data.adminNotes ?? null,
          subtotal,
          additionalCharges: data.additionalCharges,
          discount: data.discount,
          grandTotal,
          advancePaid,
          pendingAmount,
          status,
          createdById: req.user!.id,
          items: {
            create: computedItems,
          },
        },
        include: {
          customer: true,
          items: true,
          createdBy: { select: { id: true, name: true, username: true } },
        },
      });

      if (advancePaid > 0) {
        await tx.invoicePayment.create({
          data: {
            referenceType: 'ADVANCE_BOOKING',
            advanceBookingId: created.id,
            amount: advancePaid,
            paymentMethod: data.paymentMethod,
            notes: `Initial advance deposit for ${bookingNumber}`,
            isAdvanceDeposit: true,
            receivedById: req.user!.id,
          },
        });
      }

      await tx.notification.create({
        data: {
          type: 'NEW_BOOKING',
          title: 'New Advance Booking',
          message: `New booking ${bookingNumber}: ${customer.name}, ${data.numberOfPersons} persons on ${data.bookingDate} at ${data.bookingTime}.`,
          relatedType: 'ADVANCE_BOOKING',
          relatedId: created.id,
          dedupeKey: `new-booking-${created.id}`,
        },
      });

      await createAuditLog(tx, {
        userId: req.user!.id,
        action: 'CREATE_ADVANCE_BOOKING',
        entityType: 'AdvanceBooking',
        entityId: created.id,
        details: { bookingNumber, grandTotal, advancePaid },
      });

      return created;
    });

    res.status(201).json({ booking });
  } catch (err) {
    next(err);
  }
});

bookingRouter.put('/:id', requirePermission('BOOKING_EDIT'), async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    const data = createBookingSchema.parse(req.body);

    const existing = await prisma.advanceBooking.findUniqueOrThrow({ where: { id } });
    if (existing.status === 'CONVERTED' || existing.status === 'CANCELLED') {
      throw new AppError(`Cannot edit a ${existing.status.toLowerCase()} booking`, 400);
    }

    const computedItems = computeLineTotals(data.items);
    const subtotal = Number(computedItems.reduce((s, i) => s + i.totalAmount, 0).toFixed(2));
    const grandTotal = Number(
      Math.max(0, subtotal + data.additionalCharges - data.discount).toFixed(2)
    );
    const currentAdvance = Number(existing.advancePaid);
    const pendingAmount = Number(Math.max(0, grandTotal - currentAdvance).toFixed(2));
    const status = resolveBookingStatus(grandTotal, currentAdvance, data.saveAsDraft);
    const bookingDateTime = new Date(`${data.bookingDate}T${data.bookingTime}:00`);

    const booking = await prisma.$transaction(async (tx) => {
      const customer = await upsertCustomerWithCode(tx, {
        name: data.customerName,
        mobile: data.mobile,
        city: data.city ?? null,
      });

      await tx.advanceBookingItem.deleteMany({ where: { advanceBookingId: id } });

      const updated = await tx.advanceBooking.update({
        where: { id },
        data: {
          customerId: customer.id,
          numberOfPersons: data.numberOfPersons,
          bookingDate: new Date(`${data.bookingDate}T00:00:00.000Z`),
          bookingTime: data.bookingTime,
          bookingDateTime,
          bookingType: data.bookingType,
          specialInstructions: data.specialInstructions ?? null,
          adminNotes: data.adminNotes ?? null,
          subtotal,
          additionalCharges: data.additionalCharges,
          discount: data.discount,
          grandTotal,
          pendingAmount,
          status,
          reminderSent: false, // Reset reminder if date/time changed
          items: { create: computedItems },
        },
        include: {
          customer: true,
          items: true,
          createdBy: { select: { id: true, name: true, username: true } },
        },
      });

      await createAuditLog(tx, {
        userId: req.user!.id,
        action: 'UPDATE_ADVANCE_BOOKING',
        entityType: 'AdvanceBooking',
        entityId: id,
        details: { grandTotal, pendingAmount },
      });

      return updated;
    });

    res.json({ booking });
  } catch (err) {
    next(err);
  }
});

bookingRouter.post('/:id/payments', requirePermission('BOOKING_EDIT'), async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    const { amount, paymentMethod, notes } = z
      .object({
        amount: z.coerce.number().positive(),
        paymentMethod: z.nativeEnum(PaymentMethod).default('CASH'),
        notes: z.string().trim().optional(),
      })
      .parse(req.body);

    const booking = await prisma.$transaction(async (tx) => {
      const existing = await tx.advanceBooking.findUniqueOrThrow({ where: { id } });
      if (existing.status === 'CANCELLED' || existing.status === 'CONVERTED') {
        throw new AppError(`Cannot add payment to ${existing.status.toLowerCase()} booking`, 400);
      }

      const maxAllowed = Number(existing.pendingAmount);
      if (amount > maxAllowed) {
        throw new AppError(`Payment exceeds pending amount of ₹${maxAllowed}`, 400);
      }

      const newAdvance = Number((Number(existing.advancePaid) + amount).toFixed(2));
      const newPending = Number((Number(existing.grandTotal) - newAdvance).toFixed(2));
      const newStatus: BookingStatus =
        newPending <= 0 ? 'FULLY_PAID' : 'PARTIALLY_PAID';

      await tx.invoicePayment.create({
        data: {
          referenceType: 'ADVANCE_BOOKING',
          advanceBookingId: id,
          amount,
          paymentMethod,
          notes: notes ?? `Advance payment for ${existing.bookingNumber}`,
          isAdvanceDeposit: true,
          receivedById: req.user!.id,
        },
      });

      const updated = await tx.advanceBooking.update({
        where: { id },
        data: {
          advancePaid: newAdvance,
          pendingAmount: Math.max(0, newPending),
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
        action: 'ADVANCE_BOOKING_PAYMENT',
        entityType: 'AdvanceBooking',
        entityId: id,
        details: { amount, paymentMethod, newAdvance },
      });

      return updated;
    });

    res.json({ booking });
  } catch (err) {
    next(err);
  }
});

bookingRouter.post('/:id/cancel', requirePermission('INVOICE_CANCEL'), async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    const { reason } = z.object({ reason: z.string().trim().min(3) }).parse(req.body);

    const booking = await prisma.$transaction(async (tx) => {
      const existing = await tx.advanceBooking.findUniqueOrThrow({
        where: { id },
        include: { customer: true },
      });

      if (existing.status === 'CONVERTED') {
        throw new AppError('Converted bookings cannot be cancelled', 400);
      }
      if (existing.status === 'CANCELLED') {
        throw new AppError('Booking is already cancelled', 400);
      }

      const updated = await tx.advanceBooking.update({
        where: { id },
        data: { status: 'CANCELLED', cancelReason: reason },
      });

      await tx.notification.create({
        data: {
          type: 'BOOKING_CANCELLED',
          title: 'Booking Cancelled',
          message: `Booking ${existing.bookingNumber} (${existing.customer.name}) was cancelled: ${reason}`,
          relatedType: 'ADVANCE_BOOKING',
          relatedId: id,
          dedupeKey: `booking-cancelled-${id}`,
        },
      });

      await createAuditLog(tx, {
        userId: req.user!.id,
        action: 'CANCEL_ADVANCE_BOOKING',
        entityType: 'AdvanceBooking',
        entityId: id,
        details: { reason },
      });

      return updated;
    });

    res.json({ booking });
  } catch (err) {
    next(err);
  }
});

const convertBookingSchema = z.object({
  items: z.array(lineItemSchema).min(1).optional(),
  additionalCharges: z.coerce.number().min(0).optional(),
  discount: z.coerce.number().min(0).optional(),
  immediatePayment: z.coerce.number().min(0).default(0),
  paymentMethod: z.nativeEnum(PaymentMethod).default('CASH'),
  notes: z.string().trim().optional().nullable(),
});

bookingRouter.post('/:id/convert', requirePermission('FINAL_INVOICE_CONVERT'), async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    const data = convertBookingSchema.parse(req.body);

    const finalInvoice = await prisma.$transaction(async (tx) => {
      const booking = await tx.advanceBooking.findUniqueOrThrow({
        where: { id },
        include: {
          customer: true,
          items: true,
          finalInvoice: true,
        },
      });

      if (booking.status === 'CANCELLED') {
        throw new AppError('Cancelled booking cannot be converted to final invoice', 400);
      }
      if (booking.status === 'CONVERTED' || booking.finalInvoice) {
        throw new AppError('This booking has already been converted to a Final Invoice', 409);
      }

      const sourceItems =
        data.items ??
        booking.items.map((item) => ({
          foodItemId: item.foodItemId,
          categoryName: item.categoryName,
          subcategoryName: item.subcategoryName,
          foodName: item.foodName,
          unit: item.unit,
          quantity: Number(item.quantity),
          price: Number(item.price),
        }));

      const computedItems = computeLineTotals(sourceItems);
      const subtotal = Number(computedItems.reduce((s, i) => s + i.totalAmount, 0).toFixed(2));
      const additionalCharges = data.additionalCharges ?? Number(booking.additionalCharges);
      const discount = data.discount ?? Number(booking.discount);
      const grandTotal = Number(Math.max(0, subtotal + additionalCharges - discount).toFixed(2));

      const advanceAdjusted = Number(booking.advancePaid);
      const netDueAfterAdvance = Number(Math.max(0, grandTotal - advanceAdjusted).toFixed(2));
      const immediatePayment = Number(Math.min(data.immediatePayment, netDueAfterAdvance).toFixed(2));
      const remainingBalance = Number(Math.max(0, netDueAfterAdvance - immediatePayment).toFixed(2));

      let status: InvoiceStatus = 'PENDING';
      if (remainingBalance === 0) {
        status = 'PAID';
      } else if (immediatePayment > 0 || advanceAdjusted > 0) {
        status = 'PARTIALLY_PAID';
      }

      const invoiceNumber = await generateSequenceNumber(tx, 'FINAL');

      const created = await tx.finalInvoice.create({
        data: {
          invoiceNumber,
          advanceBookingId: booking.id,
          customerId: booking.customerId,
          invoiceDate: new Date(),
          subtotal,
          additionalCharges,
          discount,
          grandTotal,
          advanceAdjusted,
          paidAmount: immediatePayment,
          remainingBalance,
          status,
          notes: data.notes ?? booking.specialInstructions ?? null,
          createdById: req.user!.id,
          items: { create: computedItems },
        },
        include: {
          customer: true,
          items: true,
          advanceBooking: {
            select: { id: true, bookingNumber: true, bookingDate: true, bookingTime: true },
          },
          createdBy: { select: { id: true, name: true, username: true } },
        },
      });

      if (immediatePayment > 0) {
        await tx.invoicePayment.create({
          data: {
            referenceType: 'FINAL_INVOICE',
            finalInvoiceId: created.id,
            amount: immediatePayment,
            paymentMethod: data.paymentMethod,
            notes: `Settlement payment for ${invoiceNumber} (Booking ${booking.bookingNumber})`,
            isAdvanceDeposit: false,
            receivedById: req.user!.id,
          },
        });
      }

      await tx.advanceBooking.update({
        where: { id: booking.id },
        data: { status: 'CONVERTED' },
      });

      await tx.notification.create({
        data: {
          type: 'INVOICE_CREATED',
          title: 'Final Invoice Generated',
          message: `Booking ${booking.bookingNumber} converted to Final Invoice ${invoiceNumber} (₹${grandTotal}).`,
          relatedType: 'FINAL_INVOICE',
          relatedId: created.id,
          dedupeKey: `final-invoice-${created.id}`,
        },
      });

      await createAuditLog(tx, {
        userId: req.user!.id,
        action: 'CONVERT_BOOKING_TO_FINAL_INVOICE',
        entityType: 'FinalInvoice',
        entityId: created.id,
        details: {
          bookingId: booking.id,
          bookingNumber: booking.bookingNumber,
          invoiceNumber,
          grandTotal,
          advanceAdjusted,
          remainingBalance,
        },
      });

      return created;
    });

    res.status(201).json({ finalInvoice });
  } catch (err) {
    next(err);
  }
});
