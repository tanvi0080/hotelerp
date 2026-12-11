import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { z } from 'zod';
import { prisma } from '../config/prisma';
import { authenticate, requirePermission, requireSuperAdmin } from '../middleware/auth';
import { AppError } from '../middleware/errorHandler';
import { upload } from '../middleware/upload';
import { createAuditLog } from '../utils/audit';

export const adminRouter = Router();
adminRouter.use(authenticate);

// Lightweight list of admins for filter dropdowns (Invoice History, Reports)
adminRouter.get('/list-basic', async (_req, res, next) => {
  try {
    const admins = await prisma.user.findMany({
      select: { id: true, name: true, username: true, isActive: true },
      orderBy: { name: 'asc' },
    });
    res.json({ admins });
  } catch (err) {
    next(err);
  }
});

adminRouter.get('/my-stats', async (req, res, next) => {
  try {
    const userId = req.user!.id;
    const now = new Date();
    const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);

    const [
      prodCount,
      finalCount,
      bookingCount,
      prodToday,
      finalToday,
      prodMonth,
      finalMonth,
      prodSum,
      finalSum,
      paymentsCollected,
      recentProds,
      recentFinals,
    ] = await Promise.all([
      prisma.productionInvoice.count({ where: { createdById: userId, status: { not: 'CANCELLED' } } }),
      prisma.finalInvoice.count({ where: { createdById: userId, status: { not: 'CANCELLED' } } }),
      prisma.advanceBooking.count({ where: { createdById: userId, status: { not: 'CANCELLED' } } }),
      prisma.productionInvoice.count({
        where: { createdById: userId, status: { not: 'CANCELLED' }, createdAt: { gte: todayStart } },
      }),
      prisma.finalInvoice.count({
        where: { createdById: userId, status: { not: 'CANCELLED' }, createdAt: { gte: todayStart } },
      }),
      prisma.productionInvoice.count({
        where: { createdById: userId, status: { not: 'CANCELLED' }, createdAt: { gte: monthStart } },
      }),
      prisma.finalInvoice.count({
        where: { createdById: userId, status: { not: 'CANCELLED' }, createdAt: { gte: monthStart } },
      }),
      prisma.productionInvoice.aggregate({
        where: { createdById: userId, status: { notIn: ['CANCELLED', 'DRAFT'] } },
        _sum: { grandTotal: true },
      }),
      prisma.finalInvoice.aggregate({
        where: { createdById: userId, status: { not: 'CANCELLED' } },
        _sum: { grandTotal: true },
      }),
      prisma.invoicePayment.aggregate({
        where: { receivedById: userId },
        _sum: { amount: true },
      }),
      prisma.productionInvoice.findMany({
        where: { createdById: userId },
        include: { customer: { select: { name: true, mobile: true } } },
        orderBy: { createdAt: 'desc' },
        take: 10,
      }),
      prisma.finalInvoice.findMany({
        where: { createdById: userId },
        include: { customer: { select: { name: true, mobile: true } } },
        orderBy: { createdAt: 'desc' },
        take: 10,
      }),
    ]);

    const recentInvoices = [
      ...recentProds.map((p) => ({
        id: p.id,
        type: 'PRODUCTION',
        invoiceNumber: p.invoiceNumber,
        customerName: p.customer.name,
        amount: Number(p.grandTotal),
        status: p.status,
        createdAt: p.createdAt,
      })),
      ...recentFinals.map((f) => ({
        id: f.id,
        type: 'FINAL',
        invoiceNumber: f.invoiceNumber,
        customerName: f.customer.name,
        amount: Number(f.grandTotal),
        status: f.status,
        createdAt: f.createdAt,
      })),
    ]
      .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())
      .slice(0, 12);

    res.json({
      stats: {
        totalInvoicesCreated: prodCount + finalCount,
        totalBookingsCreated: bookingCount,
        todayInvoices: prodToday + finalToday,
        monthlyInvoices: prodMonth + finalMonth,
        totalInvoiceAmount:
          Number(prodSum._sum.grandTotal ?? 0) + Number(finalSum._sum.grandTotal ?? 0),
        paymentCollection: Number(paymentsCollected._sum.amount ?? 0),
      },
      recentInvoices,
    });
  } catch (err) {
    next(err);
  }
});

adminRouter.put('/my-profile', upload.single('profileImage'), async (req, res, next) => {
  try {
    const data = z
      .object({
        name: z.string().trim().min(1),
        email: z.string().trim().email().optional().nullable(),
        mobile: z.string().trim().min(8),
      })
      .parse(req.body);

    const profileImage = req.file ? `/uploads/${req.file.filename}` : undefined;

    const user = await prisma.user.update({
      where: { id: req.user!.id },
      data: {
        name: data.name,
        email: data.email ?? null,
        mobile: data.mobile,
        ...(profileImage ? { profileImage } : {}),
      },
      select: {
        id: true,
        name: true,
        username: true,
        email: true,
        mobile: true,
        profileImage: true,
      },
    });

    res.json({ user });
  } catch (err) {
    next(err);
  }
});

adminRouter.get('/roles', requirePermission('ADMIN_MANAGE'), async (_req, res, next) => {
  try {
    const roles = await prisma.role.findMany({
      include: { permissions: { include: { permission: true } } },
      orderBy: { id: 'asc' },
    });
    res.json({ roles });
  } catch (err) {
    next(err);
  }
});

adminRouter.get('/permissions', requirePermission('ADMIN_MANAGE'), async (_req, res, next) => {
  try {
    const permissions = await prisma.permission.findMany({ orderBy: { id: 'asc' } });
    res.json({ permissions });
  } catch (err) {
    next(err);
  }
});

adminRouter.get('/', requirePermission('ADMIN_MANAGE'), async (_req, res, next) => {
  try {
    const admins = await prisma.user.findMany({
      select: {
        id: true,
        name: true,
        username: true,
        email: true,
        mobile: true,
        isActive: true,
        profileImage: true,
        lastLoginAt: true,
        createdAt: true,
        role: {
          include: { permissions: { include: { permission: true } } },
        },
        userPermissions: { include: { permission: true } },
        _count: {
          select: {
            advanceBookings: true,
            productionInvoices: true,
            finalInvoices: true,
          },
        },
      },
      orderBy: { createdAt: 'asc' },
    });

    res.json({ admins });
  } catch (err) {
    next(err);
  }
});

adminRouter.get('/:id/activity', requirePermission('ADMIN_MANAGE'), async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    const [logs, prodInvoices, finalInvoices, bookings] = await Promise.all([
      prisma.auditLog.findMany({
        where: { userId: id },
        orderBy: { createdAt: 'desc' },
        take: 40,
      }),
      prisma.productionInvoice.findMany({
        where: { createdById: id },
        include: { customer: { select: { name: true, mobile: true } } },
        orderBy: { createdAt: 'desc' },
        take: 20,
      }),
      prisma.finalInvoice.findMany({
        where: { createdById: id },
        include: { customer: { select: { name: true, mobile: true } } },
        orderBy: { createdAt: 'desc' },
        take: 20,
      }),
      prisma.advanceBooking.findMany({
        where: { createdById: id },
        include: { customer: { select: { name: true, mobile: true } } },
        orderBy: { createdAt: 'desc' },
        take: 20,
      }),
    ]);

    res.json({ logs, prodInvoices, finalInvoices, bookings });
  } catch (err) {
    next(err);
  }
});

const createAdminSchema = z.object({
  name: z.string().trim().min(1),
  username: z.string().trim().min(3),
  email: z.string().trim().email().optional().nullable(),
  mobile: z.string().trim().min(8),
  password: z.string().min(8),
  roleId: z.coerce.number().int().positive(),
  isActive: z.boolean().default(true),
  permissionIds: z.array(z.number().int().positive()).optional(),
});

adminRouter.post('/', requireSuperAdmin, async (req, res, next) => {
  try {
    const data = createAdminSchema.parse(req.body);
    const passwordHash = await bcrypt.hash(data.password, 10);

    const admin = await prisma.$transaction(async (tx) => {
      const created = await tx.user.create({
        data: {
          name: data.name,
          username: data.username,
          email: data.email ?? null,
          mobile: data.mobile,
          passwordHash,
          roleId: data.roleId,
          isActive: data.isActive,
        },
        select: {
          id: true,
          name: true,
          username: true,
          email: true,
          mobile: true,
          isActive: true,
          roleId: true,
          createdAt: true,
        },
      });

      if (data.permissionIds) {
        const allPerms = await tx.permission.findMany();
        const selected = new Set(data.permissionIds);
        for (const perm of allPerms) {
          await tx.userPermission.create({
            data: {
              userId: created.id,
              permissionId: perm.id,
              granted: selected.has(perm.id),
            },
          });
        }
      }

      await createAuditLog(tx, {
        userId: req.user!.id,
        action: 'CREATE_ADMIN_USER',
        entityType: 'User',
        entityId: created.id,
        details: { username: created.username, roleId: created.roleId },
      });

      return created;
    });

    res.status(201).json({ admin });
  } catch (err) {
    next(err);
  }
});

const updateAdminSchema = z.object({
  name: z.string().trim().min(1).optional(),
  email: z.string().trim().email().optional().nullable(),
  mobile: z.string().trim().min(8).optional(),
  roleId: z.coerce.number().int().positive().optional(),
  isActive: z.boolean().optional(),
  permissionIds: z.array(z.number().int().positive()).optional(),
});

adminRouter.put('/:id', requireSuperAdmin, async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    const data = updateAdminSchema.parse(req.body);

    if (id === req.user!.id && data.isActive === false) {
      throw new AppError('You cannot deactivate your own active Super Admin account', 400);
    }

    const admin = await prisma.$transaction(async (tx) => {
      const updated = await tx.user.update({
        where: { id },
        data: {
          ...(data.name !== undefined ? { name: data.name } : {}),
          ...(data.email !== undefined ? { email: data.email } : {}),
          ...(data.mobile !== undefined ? { mobile: data.mobile } : {}),
          ...(data.roleId !== undefined ? { roleId: data.roleId } : {}),
          ...(data.isActive !== undefined ? { isActive: data.isActive } : {}),
        },
        select: {
          id: true,
          name: true,
          username: true,
          email: true,
          mobile: true,
          isActive: true,
          roleId: true,
        },
      });

      if (data.permissionIds !== undefined) {
        await tx.userPermission.deleteMany({ where: { userId: id } });
        const allPerms = await tx.permission.findMany();
        const selected = new Set(data.permissionIds);
        for (const perm of allPerms) {
          await tx.userPermission.create({
            data: {
              userId: id,
              permissionId: perm.id,
              granted: selected.has(perm.id),
            },
          });
        }
      }

      await createAuditLog(tx, {
        userId: req.user!.id,
        action: 'UPDATE_ADMIN_USER',
        entityType: 'User',
        entityId: id,
        details: { isActive: data.isActive, roleId: data.roleId },
      });

      return updated;
    });

    res.json({ admin });
  } catch (err) {
    next(err);
  }
});

adminRouter.post('/:id/reset-password', requireSuperAdmin, async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    const { newPassword } = z.object({ newPassword: z.string().min(8) }).parse(req.body);
    const passwordHash = await bcrypt.hash(newPassword, 10);

    await prisma.user.update({
      where: { id },
      data: { passwordHash },
    });

    await createAuditLog(prisma, {
      userId: req.user!.id,
      action: 'ADMIN_RESET_PASSWORD',
      entityType: 'User',
      entityId: id,
    });

    res.json({ message: 'Admin password reset successfully' });
  } catch (err) {
    next(err);
  }
});
