import { Router } from 'express';
import { prisma } from '../config/prisma';
import { authenticate, requirePermission } from '../middleware/auth';

export const dashboardRouter = Router();
dashboardRouter.use(authenticate);

function toDateKey(d: Date): string {
  return d.toISOString().slice(0, 10);
}

dashboardRouter.get('/summary', requirePermission('DASHBOARD_VIEW'), async (_req, res, next) => {
  try {
    const now = new Date();
    const todayStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(
      now.getDate()
    ).padStart(2, '0')}`;
    const todayDate = new Date(`${todayStr}T00:00:00.000Z`);
    const todayEnd = new Date(`${todayStr}T23:59:59.999Z`);

    const thirtyDaysAgo = new Date(todayDate);
    thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 29);

    const sixMonthsAgo = new Date(now.getFullYear(), now.getMonth() - 5, 1);

    const [
      todayProdSum,
      todayFinalSum,
      todayExpenseSum,
      totalAdvanceBookingsSum,
      pendingProdSum,
      pendingFinalSum,
      totalProdCount,
      totalFinalCount,
      totalBookingCount,
      todayBookingsCount,
      upcomingBookingsCount,
      todayProdCount,
      completedProdCount,
      completedFinalCount,
      pendingProdCount,
      pendingFinalCount,
      recentProds,
      recentFinals,
      recentBookings,
      recentExpenses,
      latestAlerts,
      salesProdWindow,
      salesFinalWindow,
      expensesWindow,
      prodItemsAll,
      finalItemsAll,
    ] = await Promise.all([
      prisma.productionInvoice.aggregate({
        where: { invoiceDate: todayDate, status: { notIn: ['CANCELLED', 'DRAFT'] } },
        _sum: { grandTotal: true },
      }),
      prisma.finalInvoice.aggregate({
        where: { invoiceDate: todayDate, status: { not: 'CANCELLED' } },
        _sum: { grandTotal: true },
      }),
      prisma.expense.aggregate({
        where: { expenseDate: todayDate, paymentStatus: { not: 'CANCELLED' } },
        _sum: { amount: true },
      }),
      // Total advance received (deposits on non-cancelled bookings)
      prisma.advanceBooking.aggregate({
        where: { status: { not: 'CANCELLED' } },
        _sum: { advancePaid: true },
      }),
      prisma.productionInvoice.aggregate({
        where: { status: { in: ['PENDING', 'PARTIALLY_PAID'] } },
        _sum: { pendingAmount: true },
      }),
      prisma.finalInvoice.aggregate({
        where: { status: { in: ['PENDING', 'PARTIALLY_PAID'] } },
        _sum: { remainingBalance: true },
      }),
      prisma.productionInvoice.count({ where: { status: { not: 'CANCELLED' } } }),
      prisma.finalInvoice.count({ where: { status: { not: 'CANCELLED' } } }),
      prisma.advanceBooking.count({ where: { status: { not: 'CANCELLED' } } }),
      prisma.advanceBooking.count({
        where: { bookingDate: todayDate, status: { not: 'CANCELLED' } },
      }),
      prisma.advanceBooking.count({
        where: {
          bookingDateTime: { gte: now },
          status: { notIn: ['CANCELLED', 'CONVERTED'] },
        },
      }),
      prisma.productionInvoice.count({
        where: { invoiceDate: todayDate, status: { not: 'CANCELLED' } },
      }),
      prisma.productionInvoice.count({ where: { status: 'PAID' } }),
      prisma.finalInvoice.count({ where: { status: 'PAID' } }),
      prisma.productionInvoice.count({ where: { status: { in: ['PENDING', 'PARTIALLY_PAID'] } } }),
      prisma.finalInvoice.count({ where: { status: { in: ['PENDING', 'PARTIALLY_PAID'] } } }),
      prisma.productionInvoice.findMany({
        include: { customer: { select: { name: true, mobile: true } } },
        orderBy: { createdAt: 'desc' },
        take: 5,
      }),
      prisma.finalInvoice.findMany({
        include: { customer: { select: { name: true, mobile: true } } },
        orderBy: { createdAt: 'desc' },
        take: 5,
      }),
      prisma.advanceBooking.findMany({
        include: { customer: { select: { name: true, mobile: true } } },
        orderBy: { createdAt: 'desc' },
        take: 5,
      }),
      prisma.expense.findMany({
        include: { category: { select: { name: true } } },
        orderBy: { createdAt: 'desc' },
        take: 5,
      }),
      prisma.notification.findMany({
        orderBy: { createdAt: 'desc' },
        take: 6,
      }),
      prisma.productionInvoice.findMany({
        where: {
          invoiceDate: { gte: sixMonthsAgo, lte: todayEnd },
          status: { notIn: ['CANCELLED', 'DRAFT'] },
        },
        select: { invoiceDate: true, grandTotal: true },
      }),
      prisma.finalInvoice.findMany({
        where: {
          invoiceDate: { gte: sixMonthsAgo, lte: todayEnd },
          status: { not: 'CANCELLED' },
        },
        select: { invoiceDate: true, grandTotal: true },
      }),
      prisma.expense.findMany({
        where: {
          expenseDate: { gte: sixMonthsAgo, lte: todayEnd },
          paymentStatus: { not: 'CANCELLED' },
        },
        select: { expenseDate: true, amount: true },
      }),
      prisma.productionInvoiceItem.findMany({
        where: { productionInvoice: { status: { notIn: ['CANCELLED', 'DRAFT'] } } },
        include: { foodItem: { select: { imageUrl: true } } },
      }),
      prisma.finalInvoiceItem.findMany({
        where: { finalInvoice: { status: { not: 'CANCELLED' } } },
        include: { foodItem: { select: { imageUrl: true } } },
      }),
    ]);

    const todayTotalSales =
      Number(todayProdSum._sum.grandTotal ?? 0) + Number(todayFinalSum._sum.grandTotal ?? 0);
    const todayTotalExpenses = Number(todayExpenseSum._sum.amount ?? 0);
    const todayNetProfit = Number((todayTotalSales - todayTotalExpenses).toFixed(2));
    const totalAdvanceReceived = Number(totalAdvanceBookingsSum._sum.advancePaid ?? 0);
    const pendingCustomerPayments =
      Number(pendingProdSum._sum.pendingAmount ?? 0) +
      Number(pendingFinalSum._sum.remainingBalance ?? 0);

    // Daily Sales Chart (last 14 days)
    const dailyMap = new Map<string, { date: string; sales: number; expenses: number; profit: number }>();
    for (let i = 13; i >= 0; i--) {
      const d = new Date(todayDate);
      d.setDate(d.getDate() - i);
      const key = toDateKey(d);
      dailyMap.set(key, {
        date: d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short' }),
        sales: 0,
        expenses: 0,
        profit: 0,
      });
    }

    for (const p of salesProdWindow) {
      const key = toDateKey(p.invoiceDate);
      const row = dailyMap.get(key);
      if (row) row.sales += Number(p.grandTotal);
    }
    for (const f of salesFinalWindow) {
      const key = toDateKey(f.invoiceDate);
      const row = dailyMap.get(key);
      if (row) row.sales += Number(f.grandTotal);
    }
    for (const e of expensesWindow) {
      const key = toDateKey(e.expenseDate);
      const row = dailyMap.get(key);
      if (row) row.expenses += Number(e.amount);
    }
    for (const row of dailyMap.values()) {
      row.profit = Number((row.sales - row.expenses).toFixed(2));
    }

    // Monthly Sales, Expenses, and Profit & Loss (last 6 months)
    const monthlyMap = new Map<
      string,
      { month: string; sales: number; expenses: number; profit: number }
    >();
    for (let i = 5; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
      monthlyMap.set(key, {
        month: d.toLocaleDateString('en-IN', { month: 'short', year: '2-digit' }),
        sales: 0,
        expenses: 0,
        profit: 0,
      });
    }

    for (const p of salesProdWindow) {
      const key = toDateKey(p.invoiceDate).slice(0, 7);
      const row = monthlyMap.get(key);
      if (row) row.sales += Number(p.grandTotal);
    }
    for (const f of salesFinalWindow) {
      const key = toDateKey(f.invoiceDate).slice(0, 7);
      const row = monthlyMap.get(key);
      if (row) row.sales += Number(f.grandTotal);
    }
    for (const e of expensesWindow) {
      const key = toDateKey(e.expenseDate).slice(0, 7);
      const row = monthlyMap.get(key);
      if (row) row.expenses += Number(e.amount);
    }
    for (const row of monthlyMap.values()) {
      row.profit = Number((row.sales - row.expenses).toFixed(2));
    }

    // Trending Dishes & Trending Categories
    const dishMap = new Map<
      string,
      { foodName: string; categoryName: string; imageUrl: string | null; quantitySold: number; totalSales: number }
    >();
    const catMap = new Map<
      string,
      { categoryName: string; quantitySold: number; totalSales: number }
    >();

    for (const item of [...prodItemsAll, ...finalItemsAll]) {
      const qty = Number(item.quantity);
      const amt = Number(item.totalAmount);

      const dEntry = dishMap.get(item.foodName) ?? {
        foodName: item.foodName,
        categoryName: item.categoryName,
        imageUrl: item.foodItem?.imageUrl ?? null,
        quantitySold: 0,
        totalSales: 0,
      };
      dEntry.quantitySold += qty;
      dEntry.totalSales += amt;
      if (!dEntry.imageUrl && item.foodItem?.imageUrl) {
        dEntry.imageUrl = item.foodItem.imageUrl;
      }
      dishMap.set(item.foodName, dEntry);

      const cEntry = catMap.get(item.categoryName) ?? {
        categoryName: item.categoryName,
        quantitySold: 0,
        totalSales: 0,
      };
      cEntry.quantitySold += qty;
      cEntry.totalSales += amt;
      catMap.set(item.categoryName, cEntry);
    }

    const trendingDishes = Array.from(dishMap.values())
      .sort((a, b) => b.quantitySold - a.quantitySold)
      .slice(0, 6);

    const trendingCategories = Array.from(catMap.values()).sort(
      (a, b) => b.totalSales - a.totalSales
    );

    const recentInvoices = [
      ...recentProds.map((p) => ({
        id: p.id,
        type: 'PRODUCTION',
        number: p.invoiceNumber,
        customerName: p.customer.name,
        amount: Number(p.grandTotal),
        status: p.status,
        createdAt: p.createdAt,
      })),
      ...recentFinals.map((f) => ({
        id: f.id,
        type: 'FINAL',
        number: f.invoiceNumber,
        customerName: f.customer.name,
        amount: Number(f.grandTotal),
        status: f.status,
        createdAt: f.createdAt,
      })),
    ]
      .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())
      .slice(0, 6);

    res.json({
      financialSummary: {
        todayTotalSales,
        todayTotalExpenses,
        todayNetProfit,
        totalAdvanceReceived,
        pendingCustomerPayments,
        totalInvoices: totalProdCount + totalFinalCount,
        totalBookings: totalBookingCount,
      },
      operationalSummary: {
        todayAdvanceBookings: todayBookingsCount,
        upcomingBookings: upcomingBookingsCount,
        todayProductionInvoices: todayProdCount,
        completedInvoices: completedProdCount + completedFinalCount,
        pendingInvoices: pendingProdCount + pendingFinalCount,
      },
      charts: {
        dailySales: Array.from(dailyMap.values()),
        monthlyFinancials: Array.from(monthlyMap.values()),
      },
      trendingDishes,
      trendingCategories,
      recentActivity: {
        recentInvoices,
        recentBookings: recentBookings.map((b) => ({
          id: b.id,
          bookingNumber: b.bookingNumber,
          customerName: b.customer.name,
          bookingDate: b.bookingDate,
          bookingTime: b.bookingTime,
          numberOfPersons: b.numberOfPersons,
          grandTotal: Number(b.grandTotal),
          status: b.status,
        })),
        recentExpenses: recentExpenses.map((e) => ({
          id: e.id,
          title: e.title,
          categoryName: e.category.name,
          amount: Number(e.amount),
          expenseDate: e.expenseDate,
          paymentStatus: e.paymentStatus,
        })),
        latestAlerts,
      },
    });
  } catch (err) {
    next(err);
  }
});
