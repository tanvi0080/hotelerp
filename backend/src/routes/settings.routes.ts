import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../config/prisma';
import { authenticate, requireSuperAdmin } from '../middleware/auth';
import { createAuditLog } from '../utils/audit';

export const settingsRouter = Router();
settingsRouter.use(authenticate);

settingsRouter.get('/', async (_req, res, next) => {
  try {
    const settings = await prisma.restaurantSetting.upsert({
      where: { id: 1 },
      update: {},
      create: { id: 1 },
    });
    res.json({ settings });
  } catch (err) {
    next(err);
  }
});

const settingsSchema = z.object({
  restaurantName: z.string().trim().min(1),
  tagline: z.string().trim().optional().nullable(),
  phone: z.string().trim().optional().nullable(),
  address: z.string().trim().optional().nullable(),
  gstNumber: z.string().trim().optional().nullable(),
  invoiceFooter: z.string().trim().optional().nullable(),
  reminderMinutesBefore: z.coerce.number().int().min(15).max(240).default(60),
});

settingsRouter.put('/', requireSuperAdmin, async (req, res, next) => {
  try {
    const data = settingsSchema.parse(req.body);
    const settings = await prisma.restaurantSetting.upsert({
      where: { id: 1 },
      update: data,
      create: { id: 1, ...data },
    });
    await createAuditLog(prisma, {
      userId: req.user!.id,
      action: 'UPDATE_SETTINGS',
      entityType: 'RestaurantSetting',
      entityId: 1,
      details: data,
    });
    res.json({ settings });
  } catch (err) {
    next(err);
  }
});
