import { Router } from 'express';
import { prisma } from '../config/prisma';
import { authenticate } from '../middleware/auth';

export const invoiceHistoryRouter = Router();
invoiceHistoryRouter.use(authenticate);

function getDateRange(preset?: string, fromDate?: string, toDate?: string) {
  const now = new Date();
  const startOfDay = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate(), 0, 0, 0, 0);
  const endOfDay = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate(), 23, 59, 59, 999);

  if (preset === 'today') {
    return { gte: startOfDay(now), lte: endOfDay(now) };
  }
  if (preset === 'yesterday') {
    const y = new Date(now);
    y.setDate(y.getDate() - 1);
    return { gte: startOfDay(y), lte: endOfDay(y) };
  }
  if (preset === 'week') {
    const w = new Date(now);
    w.setDate(w.getDate() - 6);
    return { gte: startOfDay(w), lte: endOfDay(now) };
  }
  if (preset === 'month') {
    const m = new Date(now.getFullYear(), now.getMonth(), 1);
    return { gte: m, lte: endOfDay(now) };
  }
  if (fromDate || toDate) {
    return {
      ...(fromDate ? { gte: new Date(`${fromDate}T00:00:00.000Z`) } : {}),
      ...(toDate ? { lte: new Date(`${toDate}T23:59:59.999Z`) } : {}),
    };
  }
  return undefined;
}

invoiceHistoryRouter.get('/history', async (req, res, next) => {
  try {
    const type = typeof req.query.type === 'string' ? req.query.type : 'ALL';
    const search = typeof req.query.search === 'string' ? req.query.search.trim() : '';
    const createdById = req.query.createdById ? Number(req.query.createdById) : undefined;
    const dateRange = getDateRange(
      req.query.datePreset as string | undefined,
      req.query.fromDate as string | undefined,
      req.query.toDate as string | undefined
    );

    const customerSearch = search
      ? {
          OR: [
            { customer: { name: { contains: search, mode: 'insensitive' as const } } },
            { customer: { mobile: { contains: search, mode: 'insensitive' as const } } },
          ],
        }
      : undefined;

    const results: Array<{
      id: number;
      invoiceType: 'ADVANCE_BOOKING' | 'PRODUCTION_INVOICE' | 'FINAL_INVOICE';
      invoiceNumber: string;
      customerId: number;
      customerName: string;
      mobile: string;
      city: string | null;
      invoiceDate: Date;
      totalAmount: number;
      paidAmount: number;
      pendingAmount: number;
      status: string;
      createdById: number;
      createdByName: string;
      createdByUsername: string;
      createdAt: Date;
      linkedBookingNumber?: string | null;
    }> = [];

    if (type === 'ALL' || type === 'ADVANCE_BOOKING') {
      const bookings = await prisma.advanceBooking.findMany({
        where: {
          createdById,
          ...(dateRange ? { bookingDate: dateRange } : {}),
          ...(search
            ? {
                OR: [
                  { bookingNumber: { contains: search, mode: 'insensitive' } },
                  ...(customerSearch ? [customerSearch] : []),
                ],
              }
            : {}),
        },
        include: {
          customer: true,
          createdBy: { select: { id: true, name: true, username: true } },
        },
        orderBy: { createdAt: 'desc' },
        take: 100,
      });

      for (const b of bookings) {
        results.push({
          id: b.id,
          invoiceType: 'ADVANCE_BOOKING',
          invoiceNumber: b.bookingNumber,
          customerId: b.customerId,
          customerName: b.customer.name,
          mobile: b.customer.mobile,
          city: b.customer.city,
          invoiceDate: b.bookingDate,
          totalAmount: Number(b.grandTotal),
          paidAmount: Number(b.advancePaid),
          pendingAmount: Number(b.pendingAmount),
          status: b.status,
          createdById: b.createdById,
          createdByName: b.createdBy.name,
          createdByUsername: b.createdBy.username,
          createdAt: b.createdAt,
        });
      }
    }

    if (type === 'ALL' || type === 'PRODUCTION_INVOICE') {
      const prods = await prisma.productionInvoice.findMany({
        where: {
          createdById,
          ...(dateRange ? { invoiceDate: dateRange } : {}),
          ...(search
            ? {
                OR: [
                  { invoiceNumber: { contains: search, mode: 'insensitive' } },
                  ...(customerSearch ? [customerSearch] : []),
                ],
              }
            : {}),
        },
        include: {
          customer: true,
          createdBy: { select: { id: true, name: true, username: true } },
        },
        orderBy: { createdAt: 'desc' },
        take: 100,
      });

      for (const p of prods) {
        results.push({
          id: p.id,
          invoiceType: 'PRODUCTION_INVOICE',
          invoiceNumber: p.invoiceNumber,
          customerId: p.customerId,
          customerName: p.customer.name,
          mobile: p.customer.mobile,
          city: p.customer.city,
          invoiceDate: p.invoiceDate,
          totalAmount: Number(p.grandTotal),
          paidAmount: Number(p.paidAmount),
          pendingAmount: Number(p.pendingAmount),
          status: p.status,
          createdById: p.createdById,
          createdByName: p.createdBy.name,
          createdByUsername: p.createdBy.username,
          createdAt: p.createdAt,
        });
      }
    }

    if (type === 'ALL' || type === 'FINAL_INVOICE') {
      const finals = await prisma.finalInvoice.findMany({
        where: {
          createdById,
          ...(dateRange ? { invoiceDate: dateRange } : {}),
          ...(search
            ? {
                OR: [
                  { invoiceNumber: { contains: search, mode: 'insensitive' } },
                  ...(customerSearch ? [customerSearch] : []),
                ],
              }
            : {}),
        },
        include: {
          customer: true,
          advanceBooking: { select: { bookingNumber: true } },
          createdBy: { select: { id: true, name: true, username: true } },
        },
        orderBy: { createdAt: 'desc' },
        take: 100,
      });

      for (const f of finals) {
        results.push({
          id: f.id,
          invoiceType: 'FINAL_INVOICE',
          invoiceNumber: f.invoiceNumber,
          customerId: f.customerId,
          customerName: f.customer.name,
          mobile: f.customer.mobile,
          city: f.customer.city,
          invoiceDate: f.invoiceDate,
          totalAmount: Number(f.grandTotal),
          paidAmount: Number(f.advanceAdjusted) + Number(f.paidAmount),
          pendingAmount: Number(f.remainingBalance),
          status: f.status,
          createdById: f.createdById,
          createdByName: f.createdBy.name,
          createdByUsername: f.createdBy.username,
          createdAt: f.createdAt,
          linkedBookingNumber: f.advanceBooking?.bookingNumber ?? null,
        });
      }
    }

    results.sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
    res.json({ invoices: results });
  } catch (err) {
    next(err);
  }
});
