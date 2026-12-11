import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../config/prisma';
import { authenticate, requirePermission } from '../middleware/auth';
import { AppError } from '../middleware/errorHandler';
import { upload } from '../middleware/upload';
import { createAuditLog } from '../utils/audit';

export const menuRouter = Router();

menuRouter.use(authenticate);

// Combined menu tree for fast invoice & menu loading
menuRouter.get('/tree', async (req, res, next) => {
  try {
    const includeInactive = req.query.includeInactive === 'true';
    const categories = await prisma.foodCategory.findMany({
      where: includeInactive ? undefined : { isActive: true },
      orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }],
      include: {
        subcategories: {
          where: includeInactive ? undefined : { isActive: true },
          orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }],
        },
        foodItems: {
          where: includeInactive ? undefined : { isAvailable: true },
          orderBy: [{ name: 'asc' }],
        },
      },
    });
    res.json({ categories });
  } catch (err) {
    next(err);
  }
});

// Categories
menuRouter.get('/categories', async (_req, res, next) => {
  try {
    const categories = await prisma.foodCategory.findMany({
      orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }],
      include: {
        subcategories: { orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }] },
        _count: { select: { foodItems: true } },
      },
    });
    res.json({ categories });
  } catch (err) {
    next(err);
  }
});

const categorySchema = z.object({
  name: z.string().trim().min(1, 'Category name is required'),
  description: z.string().trim().optional().nullable(),
  hasSubcategories: z.boolean().default(true),
  isActive: z.boolean().default(true),
  sortOrder: z.number().int().default(0),
});

menuRouter.post('/categories', requirePermission('MENU_MANAGE'), async (req, res, next) => {
  try {
    const data = categorySchema.parse(req.body);
    const category = await prisma.foodCategory.create({ data });
    await createAuditLog(prisma, {
      userId: req.user!.id,
      action: 'CREATE_CATEGORY',
      entityType: 'FoodCategory',
      entityId: category.id,
      details: { name: category.name },
    });
    res.status(201).json({ category });
  } catch (err) {
    next(err);
  }
});

menuRouter.put('/categories/:id', requirePermission('MENU_MANAGE'), async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    const data = categorySchema.partial().parse(req.body);
    const category = await prisma.foodCategory.update({ where: { id }, data });
    await createAuditLog(prisma, {
      userId: req.user!.id,
      action: 'UPDATE_CATEGORY',
      entityType: 'FoodCategory',
      entityId: category.id,
      details: data,
    });
    res.json({ category });
  } catch (err) {
    next(err);
  }
});

menuRouter.patch('/categories/:id/toggle', requirePermission('MENU_MANAGE'), async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    const existing = await prisma.foodCategory.findUniqueOrThrow({ where: { id } });
    const category = await prisma.foodCategory.update({
      where: { id },
      data: { isActive: !existing.isActive },
    });
    res.json({ category });
  } catch (err) {
    next(err);
  }
});

menuRouter.delete('/categories/:id', requirePermission('MENU_MANAGE'), async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    const itemsCount = await prisma.foodItem.count({ where: { categoryId: id } });
    if (itemsCount > 0) {
      throw new AppError(
        'Cannot delete category that still has food items. Deactivate it or remove its items first.',
        400
      );
    }
    await prisma.foodCategory.delete({ where: { id } });
    await createAuditLog(prisma, {
      userId: req.user!.id,
      action: 'DELETE_CATEGORY',
      entityType: 'FoodCategory',
      entityId: id,
    });
    res.json({ message: 'Category deleted' });
  } catch (err) {
    next(err);
  }
});

// Subcategories
const subcategorySchema = z.object({
  categoryId: z.number().int().positive(),
  name: z.string().trim().min(1, 'Subcategory name is required'),
  isActive: z.boolean().default(true),
  sortOrder: z.number().int().default(0),
});

menuRouter.post('/subcategories', requirePermission('MENU_MANAGE'), async (req, res, next) => {
  try {
    const data = subcategorySchema.parse(req.body);
    const cat = await prisma.foodCategory.findUniqueOrThrow({ where: { id: data.categoryId } });
    if (!cat.hasSubcategories) {
      await prisma.foodCategory.update({
        where: { id: cat.id },
        data: { hasSubcategories: true },
      });
    }
    const subcategory = await prisma.foodSubcategory.create({ data });
    res.status(201).json({ subcategory });
  } catch (err) {
    next(err);
  }
});

menuRouter.put('/subcategories/:id', requirePermission('MENU_MANAGE'), async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    const data = subcategorySchema.partial().parse(req.body);
    const subcategory = await prisma.foodSubcategory.update({ where: { id }, data });
    res.json({ subcategory });
  } catch (err) {
    next(err);
  }
});

menuRouter.delete('/subcategories/:id', requirePermission('MENU_MANAGE'), async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    const itemsCount = await prisma.foodItem.count({ where: { subcategoryId: id } });
    if (itemsCount > 0) {
      throw new AppError('Cannot delete subcategory with existing food items', 400);
    }
    await prisma.foodSubcategory.delete({ where: { id } });
    res.json({ message: 'Subcategory deleted' });
  } catch (err) {
    next(err);
  }
});

// Food Items
menuRouter.get('/items', async (req, res, next) => {
  try {
    const categoryId = req.query.categoryId ? Number(req.query.categoryId) : undefined;
    const subcategoryId = req.query.subcategoryId ? Number(req.query.subcategoryId) : undefined;
    const availableOnly = req.query.availableOnly === 'true';
    const search = typeof req.query.search === 'string' ? req.query.search.trim() : undefined;

    const items = await prisma.foodItem.findMany({
      where: {
        categoryId,
        subcategoryId,
        isAvailable: availableOnly ? true : undefined,
        OR: search
          ? [
              { name: { contains: search, mode: 'insensitive' } },
              { gujaratiName: { contains: search, mode: 'insensitive' } },
            ]
          : undefined,
      },
      include: {
        category: { select: { id: true, name: true, hasSubcategories: true } },
        subcategory: { select: { id: true, name: true } },
      },
      orderBy: [{ category: { sortOrder: 'asc' } }, { name: 'asc' }],
    });
    res.json({ items });
  } catch (err) {
    next(err);
  }
});

const foodItemSchema = z.object({
  categoryId: z.coerce.number().int().positive(),
  subcategoryId: z.preprocess(
    (v) => (v === '' || v === null || v === undefined ? null : Number(v)),
    z.number().int().positive().nullable()
  ),
  name: z.string().trim().min(1, 'Food name is required'),
  gujaratiName: z.string().trim().optional().nullable(),
  description: z.string().trim().optional().nullable(),
  imageUrl: z.string().trim().optional().nullable(),
  price: z.coerce.number().min(0, 'Price must be non-negative'),
  plateType: z.string().trim().min(1).default('Full Plate'),
  isAvailable: z.preprocess((v) => v === true || v === 'true', z.boolean()).default(true),
});

menuRouter.post(
  '/items',
  requirePermission('MENU_MANAGE'),
  upload.single('image'),
  async (req, res, next) => {
    try {
      const parsed = foodItemSchema.parse(req.body);
      const imageUrl = req.file ? `/uploads/${req.file.filename}` : parsed.imageUrl ?? null;

      const item = await prisma.foodItem.create({
        data: {
          ...parsed,
          imageUrl,
        },
        include: {
          category: { select: { id: true, name: true, hasSubcategories: true } },
          subcategory: { select: { id: true, name: true } },
        },
      });

      await createAuditLog(prisma, {
        userId: req.user!.id,
        action: 'CREATE_FOOD_ITEM',
        entityType: 'FoodItem',
        entityId: item.id,
        details: { name: item.name, price: item.price },
      });

      res.status(201).json({ item });
    } catch (err) {
      next(err);
    }
  }
);

menuRouter.put(
  '/items/:id',
  requirePermission('MENU_MANAGE'),
  upload.single('image'),
  async (req, res, next) => {
    try {
      const id = Number(req.params.id);
      const parsed = foodItemSchema.partial().parse(req.body);
      const imageUrl = req.file ? `/uploads/${req.file.filename}` : parsed.imageUrl;

      const item = await prisma.foodItem.update({
        where: { id },
        data: {
          ...parsed,
          ...(imageUrl !== undefined ? { imageUrl } : {}),
        },
        include: {
          category: { select: { id: true, name: true, hasSubcategories: true } },
          subcategory: { select: { id: true, name: true } },
        },
      });

      await createAuditLog(prisma, {
        userId: req.user!.id,
        action: 'UPDATE_FOOD_ITEM',
        entityType: 'FoodItem',
        entityId: item.id,
        details: parsed,
      });

      res.json({ item });
    } catch (err) {
      next(err);
    }
  }
);

menuRouter.patch('/items/:id/availability', requirePermission('MENU_MANAGE'), async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    const existing = await prisma.foodItem.findUniqueOrThrow({ where: { id } });
    const item = await prisma.foodItem.update({
      where: { id },
      data: { isAvailable: !existing.isAvailable },
    });
    res.json({ item });
  } catch (err) {
    next(err);
  }
});

menuRouter.delete('/items/:id', requirePermission('MENU_MANAGE'), async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    await prisma.foodItem.delete({ where: { id } });
    await createAuditLog(prisma, {
      userId: req.user!.id,
      action: 'DELETE_FOOD_ITEM',
      entityType: 'FoodItem',
      entityId: id,
    });
    res.json({ message: 'Food item deleted' });
  } catch (err) {
    next(err);
  }
});
