import { Router } from 'express';
import { NotificationType } from '@prisma/client';
import { prisma } from '../config/prisma';
import { authenticate, requirePermission } from '../middleware/auth';

export const notificationRouter = Router();
notificationRouter.use(authenticate);

notificationRouter.get('/unread-count', async (req, res, next) => {
  try {
    const unreadCount = await prisma.notification.count({
      where: {
        isRead: false,
        OR: [{ userId: req.user!.id }, { userId: null }],
      },
    });
    res.json({ unreadCount });
  } catch (err) {
    next(err);
  }
});

notificationRouter.get('/', requirePermission('ALERTS_VIEW'), async (req, res, next) => {
  try {
    const type =
      typeof req.query.type === 'string' && req.query.type !== 'ALL'
        ? (req.query.type as NotificationType)
        : undefined;
    const unreadOnly = req.query.unreadOnly === 'true';

    const notifications = await prisma.notification.findMany({
      where: {
        OR: [{ userId: req.user!.id }, { userId: null }],
        ...(type ? { type } : {}),
        ...(unreadOnly ? { isRead: false } : {}),
      },
      orderBy: { createdAt: 'desc' },
      take: 150,
    });

    const unreadCount = await prisma.notification.count({
      where: {
        isRead: false,
        OR: [{ userId: req.user!.id }, { userId: null }],
      },
    });

    res.json({ notifications, unreadCount });
  } catch (err) {
    next(err);
  }
});

notificationRouter.patch('/:id/read', async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    const notification = await prisma.notification.update({
      where: { id },
      data: { isRead: true, readAt: new Date() },
    });
    res.json({ notification });
  } catch (err) {
    next(err);
  }
});

notificationRouter.patch('/read-all', async (req, res, next) => {
  try {
    await prisma.notification.updateMany({
      where: {
        isRead: false,
        OR: [{ userId: req.user!.id }, { userId: null }],
      },
      data: { isRead: true, readAt: new Date() },
    });
    res.json({ message: 'All notifications marked as read' });
  } catch (err) {
    next(err);
  }
});
