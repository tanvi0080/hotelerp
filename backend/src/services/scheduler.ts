import cron from 'node-cron';
import { prisma } from '../config/prisma';

function formatTime12h(hhmm: string): string {
  const [hStr, mStr] = hhmm.split(':');
  const h = Number(hStr);
  const suffix = h >= 12 ? 'PM' : 'AM';
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${h12}:${mStr} ${suffix}`;
}

async function getBookingAlertRecipientIds(): Promise<number[]> {
  const users = await prisma.user.findMany({
    where: { isActive: true },
    include: {
      role: { include: { permissions: { include: { permission: true } } } },
      userPermissions: { include: { permission: true } },
    },
  });

  const ids: number[] = [];
  for (const u of users) {
    if (u.role.name === 'SUPER_ADMIN') {
      ids.push(u.id);
      continue;
    }
    const permSet = new Set(u.role.permissions.map((rp) => rp.permission.code));
    for (const up of u.userPermissions) {
      if (up.granted) permSet.add(up.permission.code);
      else permSet.delete(up.permission.code);
    }
    if (permSet.has('BOOKING_VIEW') || permSet.has('ALERTS_VIEW')) {
      ids.push(u.id);
    }
  }
  return ids;
}

export async function processBookingReminders() {
  const settings = await prisma.restaurantSetting.findUnique({ where: { id: 1 } });
  const leadMinutes = settings?.reminderMinutesBefore ?? 60;

  const now = new Date();
  const windowEnd = new Date(now.getTime() + leadMinutes * 60 * 1000);

  // 1. One-hour (or configured lead time) upcoming booking alerts
  const upcomingBookings = await prisma.advanceBooking.findMany({
    where: {
      reminderSent: false,
      status: { in: ['CONFIRMED', 'PARTIALLY_PAID', 'FULLY_PAID'] },
      bookingDateTime: {
        gt: now,
        lte: windowEnd,
      },
    },
    include: { customer: true },
  });

  if (upcomingBookings.length > 0) {
    const recipientIds = await getBookingAlertRecipientIds();
    for (const b of upcomingBookings) {
      const timeLabel = formatTime12h(b.bookingTime);
      const message = `Upcoming booking: ${b.customer.name}, ${b.numberOfPersons} persons, ${timeLabel}.`;

      for (const userId of recipientIds) {
        const dedupeKey = `booking-1hr-${b.id}-user-${userId}`;
        await prisma.notification.upsert({
          where: { dedupeKey },
          update: {},
          create: {
            userId,
            type: 'ONE_HOUR_REMINDER',
            title: '1-Hour Booking Reminder',
            message,
            relatedType: 'ADVANCE_BOOKING',
            relatedId: b.id,
            dedupeKey,
          },
        });
      }

      await prisma.advanceBooking.update({
        where: { id: b.id },
        data: { reminderSent: true },
      });
    }
  }

  // 2. Overdue booking alerts (past bookingDateTime by > 15 min and still not converted/cancelled)
  const overdueCutoff = new Date(now.getTime() - 15 * 60 * 1000);
  const overdueBookings = await prisma.advanceBooking.findMany({
    where: {
      overdueAlertSent: false,
      status: { in: ['CONFIRMED', 'PARTIALLY_PAID', 'FULLY_PAID'] },
      bookingDateTime: { lte: overdueCutoff },
    },
    include: { customer: true },
  });

  if (overdueBookings.length > 0) {
    const recipientIds = await getBookingAlertRecipientIds();
    for (const b of overdueBookings) {
      const timeLabel = formatTime12h(b.bookingTime);
      const message = `Overdue booking (${b.bookingNumber}): ${b.customer.name}, ${b.numberOfPersons} persons scheduled at ${timeLabel}.`;

      for (const userId of recipientIds) {
        const dedupeKey = `booking-overdue-${b.id}-user-${userId}`;
        await prisma.notification.upsert({
          where: { dedupeKey },
          update: {},
          create: {
            userId,
            type: 'OVERDUE_BOOKING',
            title: 'Overdue Booking Alert',
            message,
            relatedType: 'ADVANCE_BOOKING',
            relatedId: b.id,
            dedupeKey,
          },
        });
      }

      await prisma.advanceBooking.update({
        where: { id: b.id },
        data: { overdueAlertSent: true },
      });
    }
  }
}

export function startBookingScheduler() {
  // Run immediately at startup and then every minute
  processBookingReminders().catch((err) => {
    console.error('Initial booking reminder check failed:', err);
  });

  cron.schedule('* * * * *', () => {
    processBookingReminders().catch((err) => {
      console.error('Scheduled booking reminder check failed:', err);
    });
  });

  console.log('Booking reminder scheduler started (runs every 1 minute).');
}
