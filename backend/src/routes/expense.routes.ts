import { Router } from 'express';
import { ExpensePaymentStatus, PaymentMethod, Prisma } from '@prisma/client';
import { z } from 'zod';
import { prisma } from '../config/prisma';
import { authenticate, requirePermission } from '../middleware/auth';
import { AppError } from '../middleware/errorHandler';
import { upload } from '../middleware/upload';
import { createAuditLog } from '../utils/audit';
import { generateDocumentCode } from '../utils/invoiceNumber';

export const expenseRouter = Router();
expenseRouter.use(authenticate);

expenseRouter.get('/categories', async (_req, res, next) => {
  try {
    const categories = await prisma.expenseCategory.findMany({
      where: { isActive: true },
      orderBy: { sortOrder: 'asc' },
    });
    res.json({ categories });
  } catch (err) {
    next(err);
  }
});

expenseRouter.get('/summary/categories', requirePermission('EXPENSE_MANAGE'), async (req, res, next) => {
  try {
    const fromDate = typeof req.query.fromDate === 'string' ? req.query.fromDate : undefined;
    const toDate = typeof req.query.toDate === 'string' ? req.query.toDate : undefined;

    const expenses = await prisma.expense.findMany({
      where: {
        paymentStatus: { not: 'CANCELLED' },
        ...(fromDate || toDate
          ? {
              expenseDate: {
                ...(fromDate ? { gte: new Date(`${fromDate}T00:00:00.000Z`) } : {}),
                ...(toDate ? { lte: new Date(`${toDate}T23:59:59.999Z`) } : {}),
              },
            }
          : {}),
      },
      include: { category: true },
    });

    const summaryMap = new Map<
      number,
      { categoryId: number; categoryName: string; slug: string; totalAmount: number; count: number }
    >();

    for (const e of expenses) {
      const existing = summaryMap.get(e.categoryId) ?? {
        categoryId: e.categoryId,
        categoryName: e.category.name,
        slug: e.category.slug,
        totalAmount: 0,
        count: 0,
      };
      existing.totalAmount += Number(e.amount);
      existing.count += 1;
      summaryMap.set(e.categoryId, existing);
    }

    res.json({ summary: Array.from(summaryMap.values()) });
  } catch (err) {
    next(err);
  }
});

expenseRouter.get('/', requirePermission('EXPENSE_MANAGE'), async (req, res, next) => {
  try {
    const categorySlug = typeof req.query.categorySlug === 'string' ? req.query.categorySlug : undefined;
    const staffRole = typeof req.query.staffRole === 'string' ? req.query.staffRole : undefined;
    const status = typeof req.query.status === 'string' ? (req.query.status as ExpensePaymentStatus) : undefined;
    const search = typeof req.query.search === 'string' ? req.query.search.trim() : '';
    const fromDate = typeof req.query.fromDate === 'string' ? req.query.fromDate : undefined;
    const toDate = typeof req.query.toDate === 'string' ? req.query.toDate : undefined;

    const where: Prisma.ExpenseWhereInput = {
      ...(status ? { paymentStatus: status } : {}),
      ...(staffRole ? { staffRole } : {}),
      ...(categorySlug === 'other'
        ? { category: { slug: { notIn: ['electricity-bill', 'water-bill'] } } }
        : categorySlug
        ? { category: { slug: categorySlug } }
        : {}),
      ...(fromDate || toDate
        ? {
            expenseDate: {
              ...(fromDate ? { gte: new Date(`${fromDate}T00:00:00.000Z`) } : {}),
              ...(toDate ? { lte: new Date(`${toDate}T23:59:59.999Z`) } : {}),
            },
          }
        : {}),
      ...(search
        ? {
            OR: [
              { expenseCode: { contains: search, mode: 'insensitive' } },
              { title: { contains: search, mode: 'insensitive' } },
              { billNumber: { contains: search, mode: 'insensitive' } },
              { paidTo: { contains: search, mode: 'insensitive' } },
            ],
          }
        : {}),
    };

    const expenses = await prisma.expense.findMany({
      where,
      include: {
        category: true,
        createdBy: { select: { id: true, name: true, username: true } },
      },
      orderBy: [{ expenseDate: 'desc' }, { createdAt: 'desc' }],
      take: 200,
    });

    res.json({ expenses });
  } catch (err) {
    next(err);
  }
});

const expenseSchema = z.object({
  categoryId: z.coerce.number().int().positive(),
  title: z.string().trim().min(1),
  billNumber: z.string().trim().optional().nullable(),
  expenseDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  amount: z.coerce.number().positive(),
  paidAmount: z.coerce.number().min(0).default(0),
  paymentMethod: z.nativeEnum(PaymentMethod).default('CASH'),
  paidTo: z.string().trim().optional().nullable(),
  staffRole: z.string().trim().optional().nullable(),
  description: z.string().trim().optional().nullable(),
});

expenseRouter.post(
  '/',
  requirePermission('EXPENSE_MANAGE'),
  upload.single('attachment'),
  async (req, res, next) => {
    try {
      const data = expenseSchema.parse(req.body);
      const paidAmount = Number(Math.min(data.paidAmount, data.amount).toFixed(2));
      const pendingAmount = Number(Math.max(0, data.amount - paidAmount).toFixed(2));
      const paymentStatus: ExpensePaymentStatus =
        pendingAmount === 0 ? 'PAID' : paidAmount > 0 ? 'PARTIALLY_PAID' : 'PENDING';
      const attachmentUrl = req.file ? `/uploads/${req.file.filename}` : null;

      const expense = await prisma.$transaction(async (tx) => {
        const expenseCode = await generateDocumentCode(tx, 'EXP');
        const created = await tx.expense.create({
          data: {
            expenseCode,
            categoryId: data.categoryId,
            title: data.title,
            billNumber: data.billNumber ?? null,
            expenseDate: new Date(`${data.expenseDate}T00:00:00.000Z`),
            amount: data.amount,
            paidAmount,
            pendingAmount,
            paymentMethod: data.paymentMethod,
            paidTo: data.paidTo ?? null,
            staffRole: data.staffRole ?? null,
            description: data.description ?? null,
            attachmentUrl,
            paymentStatus,
            createdById: req.user!.id,
          },
          include: {
            category: true,
            createdBy: { select: { id: true, name: true, username: true } },
          },
        });

        await tx.notification.create({
          data: {
            type: 'EXPENSE_ADDED',
            title: 'New Expense Recorded',
            message: `${created.category.name}: ${created.title} (₹${data.amount}) added by ${req.user!.name}.`,
            relatedType: 'EXPENSE',
            relatedId: created.id,
            dedupeKey: `expense-${created.id}`,
          },
        });

        await createAuditLog(tx, {
          userId: req.user!.id,
          action: 'CREATE_EXPENSE',
          entityType: 'Expense',
          entityId: created.id,
          details: { title: created.title, amount: data.amount, paymentStatus },
        });

        return created;
      });

      res.status(201).json({ expense });
    } catch (err) {
      next(err);
    }
  }
);

expenseRouter.put(
  '/:id',
  requirePermission('EXPENSE_MANAGE'),
  upload.single('attachment'),
  async (req, res, next) => {
    try {
      const id = Number(req.params.id);
      const data = expenseSchema.parse(req.body);
      const existing = await prisma.expense.findUniqueOrThrow({ where: { id } });
      if (existing.paymentStatus === 'CANCELLED' || existing.paymentStatus === 'PAID') {
        throw new AppError(`${existing.paymentStatus.toLowerCase()} expense cannot be edited`, 400);
      }

      const paidAmount = Number(Math.min(data.paidAmount, data.amount).toFixed(2));
      const pendingAmount = Number(Math.max(0, data.amount - paidAmount).toFixed(2));
      const paymentStatus: ExpensePaymentStatus =
        pendingAmount === 0 ? 'PAID' : paidAmount > 0 ? 'PARTIALLY_PAID' : 'PENDING';
      const attachmentUrl = req.file ? `/uploads/${req.file.filename}` : existing.attachmentUrl;

      const expense = await prisma.expense.update({
        where: { id },
        data: {
          categoryId: data.categoryId,
          title: data.title,
          billNumber: data.billNumber ?? null,
          expenseDate: new Date(`${data.expenseDate}T00:00:00.000Z`),
          amount: data.amount,
          paidAmount,
          pendingAmount,
          paymentMethod: data.paymentMethod,
          paidTo: data.paidTo ?? null,
          staffRole: data.staffRole ?? null,
          description: data.description ?? null,
          attachmentUrl,
          paymentStatus,
        },
        include: {
          category: true,
          createdBy: { select: { id: true, name: true, username: true } },
        },
      });

      res.json({ expense });
    } catch (err) {
      next(err);
    }
  }
);

expenseRouter.post('/:id/payments', requirePermission('EXPENSE_MANAGE'), async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    const { amount } = z.object({ amount: z.coerce.number().positive() }).parse(req.body);
    const existing = await prisma.expense.findUniqueOrThrow({ where: { id } });
    if (existing.paymentStatus === 'CANCELLED') {
      throw new AppError('Cancelled expense cannot be paid', 400);
    }
    const pending = Number(existing.pendingAmount);
    if (amount > pending) {
      throw new AppError(`Payment exceeds pending amount of ₹${pending}`, 400);
    }

    const newPaid = Number((Number(existing.paidAmount) + amount).toFixed(2));
    const newPending = Number(Math.max(0, Number(existing.amount) - newPaid).toFixed(2));
    const paymentStatus: ExpensePaymentStatus = newPending === 0 ? 'PAID' : 'PARTIALLY_PAID';

    const expense = await prisma.expense.update({
      where: { id },
      data: { paidAmount: newPaid, pendingAmount: newPending, paymentStatus },
      include: { category: true, createdBy: { select: { id: true, name: true, username: true } } },
    });

    res.json({ expense });
  } catch (err) {
    next(err);
  }
});

expenseRouter.post('/:id/cancel', requirePermission('EXPENSE_MANAGE'), async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    const { reason } = z.object({ reason: z.string().trim().min(3) }).parse(req.body);
    const expense = await prisma.expense.update({
      where: { id },
      data: { paymentStatus: 'CANCELLED', cancelReason: reason },
    });
    await createAuditLog(prisma, {
      userId: req.user!.id,
      action: 'CANCEL_EXPENSE',
      entityType: 'Expense',
      entityId: id,
      details: { reason },
    });
    res.json({ expense });
  } catch (err) {
    next(err);
  }
});
