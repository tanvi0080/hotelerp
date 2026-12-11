import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../config/prisma';
import { authenticate, requirePermission } from '../middleware/auth';
import { upsertCustomerWithCode } from '../utils/customerUpsert';

export const customerRouter = Router();

customerRouter.use(authenticate);

customerRouter.get('/', async (req, res, next) => {
  try {
    const search = typeof req.query.search === 'string' ? req.query.search.trim() : '';
    const customers = await prisma.customer.findMany({
      where: search
        ? {
            OR: [
              { customerCode: { contains: search, mode: 'insensitive' } },
              { name: { contains: search, mode: 'insensitive' } },
              { mobile: { contains: search, mode: 'insensitive' } },
              { city: { contains: search, mode: 'insensitive' } },
            ],
          }
        : undefined,
      include: {
        _count: {
          select: {
            advanceBookings: true,
            productionInvoices: true,
            finalInvoices: true,
          },
        },
      },
      orderBy: { updatedAt: 'desc' },
      take: 100,
    });
    res.json({ customers });
  } catch (err) {
    next(err);
  }
});

customerRouter.get('/:id', async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    const customer = await prisma.customer.findUniqueOrThrow({
      where: { id },
      include: {
        advanceBookings: {
          orderBy: { createdAt: 'desc' },
          take: 25,
          include: { createdBy: { select: { id: true, name: true, username: true } } },
        },
        productionInvoices: {
          orderBy: { createdAt: 'desc' },
          take: 25,
          include: { createdBy: { select: { id: true, name: true, username: true } } },
        },
        finalInvoices: {
          orderBy: { createdAt: 'desc' },
          take: 25,
          include: { createdBy: { select: { id: true, name: true, username: true } } },
        },
      },
    });
    res.json({ customer });
  } catch (err) {
    next(err);
  }
});

const customerSchema = z.object({
  name: z.string().trim().min(1, 'Customer name is required'),
  mobile: z.string().trim().min(8, 'Valid mobile number is required'),
  city: z.string().trim().optional().nullable(),
  address: z.string().trim().optional().nullable(),
  notes: z.string().trim().optional().nullable(),
});

customerRouter.post('/', requirePermission('CUSTOMER_MANAGE'), async (req, res, next) => {
  try {
    const data = customerSchema.parse(req.body);
    const customer = await prisma.$transaction((tx) => upsertCustomerWithCode(tx, data));
    res.status(201).json({ customer });
  } catch (err) {
    next(err);
  }
});

customerRouter.put('/:id', requirePermission('CUSTOMER_MANAGE'), async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    const data = customerSchema.partial().parse(req.body);
    const customer = await prisma.customer.update({ where: { id }, data });
    res.json({ customer });
  } catch (err) {
    next(err);
  }
});
