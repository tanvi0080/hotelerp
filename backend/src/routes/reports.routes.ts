import { Router } from 'express';
import ExcelJS from 'exceljs';
import PDFDocument from 'pdfkit';
import { prisma } from '../config/prisma';
import { authenticate, requirePermission } from '../middleware/auth';

export const reportsRouter = Router();
reportsRouter.use(authenticate);
reportsRouter.use(requirePermission('REPORTS_VIEW'));

async function computeSalesReport(fromDateStr?: string, toDateStr?: string, adminId?: number) {
  const today = new Date().toISOString().slice(0, 10);
  const from = fromDateStr || today;
  const to = toDateStr || from;

  const start = new Date(`${from}T00:00:00.000Z`);
  const end = new Date(`${to}T23:59:59.999Z`);

  const [prodInvoices, finalInvoices, expenses, payments] = await Promise.all([
    prisma.productionInvoice.findMany({
      where: {
        invoiceDate: { gte: start, lte: end },
        status: { notIn: ['CANCELLED', 'DRAFT'] },
        ...(adminId ? { createdById: adminId } : {}),
      },
      include: {
        items: true,
        createdBy: { select: { id: true, name: true, username: true } },
        customer: { select: { name: true, mobile: true } },
      },
    }),
    prisma.finalInvoice.findMany({
      where: {
        invoiceDate: { gte: start, lte: end },
        status: { not: 'CANCELLED' },
        ...(adminId ? { createdById: adminId } : {}),
      },
      include: {
        items: true,
        createdBy: { select: { id: true, name: true, username: true } },
        customer: { select: { name: true, mobile: true } },
      },
    }),
    prisma.expense.findMany({
      where: {
        expenseDate: { gte: start, lte: end },
        paymentStatus: { not: 'CANCELLED' },
      },
      include: { category: true },
    }),
    prisma.invoicePayment.findMany({
      where: {
        paymentDate: { gte: start, lte: end },
      },
    }),
  ]);

  const totalInvoices = prodInvoices.length + finalInvoices.length;

  let totalFoodSales = 0;
  let totalAdditionalItems = 0;
  let totalDiscounts = 0;
  let totalRecognizedRevenue = 0;
  let totalOutstandingAmount = 0;

  const dateWiseMap = new Map<string, { date: string; invoices: number; sales: number; expenses: number }>();
  const foodWiseMap = new Map<string, { foodName: string; categoryName: string; quantity: number; sales: number }>();
  const categoryWiseMap = new Map<string, { categoryName: string; quantity: number; sales: number }>();
  const adminWiseMap = new Map<number, { adminId: number; adminName: string; username: string; invoices: number; sales: number }>();

  const processInvoice = (
    dateObj: Date,
    subtotal: number,
    additionalCharges: number,
    discount: number,
    grandTotal: number,
    pending: number,
    createdBy: { id: number; name: string; username: string },
    items: Array<{ foodName: string; categoryName: string; quantity: unknown; totalAmount: unknown }>
  ) => {
    totalFoodSales += subtotal;
    totalAdditionalItems += additionalCharges;
    totalDiscounts += discount;
    totalRecognizedRevenue += grandTotal;
    totalOutstandingAmount += pending;

    const dKey = dateObj.toISOString().slice(0, 10);
    const dRow = dateWiseMap.get(dKey) ?? { date: dKey, invoices: 0, sales: 0, expenses: 0 };
    dRow.invoices += 1;
    dRow.sales += grandTotal;
    dateWiseMap.set(dKey, dRow);

    const aRow = adminWiseMap.get(createdBy.id) ?? {
      adminId: createdBy.id,
      adminName: createdBy.name,
      username: createdBy.username,
      invoices: 0,
      sales: 0,
    };
    aRow.invoices += 1;
    aRow.sales += grandTotal;
    adminWiseMap.set(createdBy.id, aRow);

    for (const item of items) {
      const qty = Number(item.quantity);
      const amt = Number(item.totalAmount);

      const fRow = foodWiseMap.get(item.foodName) ?? {
        foodName: item.foodName,
        categoryName: item.categoryName,
        quantity: 0,
        sales: 0,
      };
      fRow.quantity += qty;
      fRow.sales += amt;
      foodWiseMap.set(item.foodName, fRow);

      const cRow = categoryWiseMap.get(item.categoryName) ?? {
        categoryName: item.categoryName,
        quantity: 0,
        sales: 0,
      };
      cRow.quantity += qty;
      cRow.sales += amt;
      categoryWiseMap.set(item.categoryName, cRow);
    }
  };

  for (const p of prodInvoices) {
    processInvoice(
      p.invoiceDate,
      Number(p.subtotal),
      Number(p.additionalCharges),
      Number(p.discount),
      Number(p.grandTotal),
      Number(p.pendingAmount),
      p.createdBy,
      p.items
    );
  }
  for (const f of finalInvoices) {
    processInvoice(
      f.invoiceDate,
      Number(f.subtotal),
      Number(f.additionalCharges),
      Number(f.discount),
      Number(f.grandTotal),
      Number(f.remainingBalance),
      f.createdBy,
      f.items
    );
  }

  let totalExpenses = 0;
  for (const e of expenses) {
    const amt = Number(e.amount);
    totalExpenses += amt;
    const dKey = e.expenseDate.toISOString().slice(0, 10);
    const dRow = dateWiseMap.get(dKey) ?? { date: dKey, invoices: 0, sales: 0, expenses: 0 };
    dRow.expenses += amt;
    dateWiseMap.set(dKey, dRow);
  }

  // Payment method breakdown (separating earned payments vs advance deposits)
  let earnedReceivedPayments = 0;
  let advanceDepositsCollected = 0;
  const paymentMethodMap = new Map<string, { method: string; earnedAmount: number; advanceDepositAmount: number; totalAmount: number }>();

  for (const pay of payments) {
    const amt = Number(pay.amount);
    const row = paymentMethodMap.get(pay.paymentMethod) ?? {
      method: pay.paymentMethod,
      earnedAmount: 0,
      advanceDepositAmount: 0,
      totalAmount: 0,
    };
    if (pay.isAdvanceDeposit) {
      advanceDepositsCollected += amt;
      row.advanceDepositAmount += amt;
    } else {
      earnedReceivedPayments += amt;
      row.earnedAmount += amt;
    }
    row.totalAmount += amt;
    paymentMethodMap.set(pay.paymentMethod, row);
  }

  const dailyNetProfit = Number((totalRecognizedRevenue - totalExpenses).toFixed(2));

  return {
    range: { from, to },
    summary: {
      totalInvoices,
      totalFoodSales: Number(totalFoodSales.toFixed(2)),
      totalAdditionalItems: Number(totalAdditionalItems.toFixed(2)),
      totalDiscounts: Number(totalDiscounts.toFixed(2)),
      totalRecognizedRevenue: Number(totalRecognizedRevenue.toFixed(2)),
      totalReceivedPayments: Number(earnedReceivedPayments.toFixed(2)),
      advanceDepositsCollected: Number(advanceDepositsCollected.toFixed(2)),
      totalOutstandingAmount: Number(totalOutstandingAmount.toFixed(2)),
      totalExpenses: Number(totalExpenses.toFixed(2)),
      dailyNetProfit,
    },
    dateWiseSales: Array.from(dateWiseMap.values()).sort((a, b) => a.date.localeCompare(b.date)),
    foodWiseSales: Array.from(foodWiseMap.values()).sort((a, b) => b.sales - a.sales),
    categoryWiseSales: Array.from(categoryWiseMap.values()).sort((a, b) => b.sales - a.sales),
    adminWiseSales: Array.from(adminWiseMap.values()).sort((a, b) => b.sales - a.sales),
    paymentMethodSales: Array.from(paymentMethodMap.values()),
  };
}

reportsRouter.get('/daily-sales', async (req, res, next) => {
  try {
    const from = typeof req.query.fromDate === 'string' ? req.query.fromDate : undefined;
    const to = typeof req.query.toDate === 'string' ? req.query.toDate : undefined;
    const adminId = req.query.adminId ? Number(req.query.adminId) : undefined;
    const report = await computeSalesReport(from, to, adminId);
    res.json(report);
  } catch (err) {
    next(err);
  }
});

reportsRouter.get('/daily-sales/export/excel', async (req, res, next) => {
  try {
    const from = typeof req.query.fromDate === 'string' ? req.query.fromDate : undefined;
    const to = typeof req.query.toDate === 'string' ? req.query.toDate : undefined;
    const adminId = req.query.adminId ? Number(req.query.adminId) : undefined;
    const report = await computeSalesReport(from, to, adminId);

    const wb = new ExcelJS.Workbook();
    const summarySheet = wb.addWorksheet('Summary');
    summarySheet.addRow(['HotelERP Sales & Profit Report']);
    summarySheet.addRow(['Date Range', `${report.range.from} to ${report.range.to}`]);
    summarySheet.addRow([]);
    summarySheet.addRow(['Metric', 'Value (INR)']);
    summarySheet.addRow(['Total Invoices', report.summary.totalInvoices]);
    summarySheet.addRow(['Total Food Sales', report.summary.totalFoodSales]);
    summarySheet.addRow(['Total Additional Items', report.summary.totalAdditionalItems]);
    summarySheet.addRow(['Total Discounts', report.summary.totalDiscounts]);
    summarySheet.addRow(['Recognized Revenue', report.summary.totalRecognizedRevenue]);
    summarySheet.addRow(['Earned Payments Received', report.summary.totalReceivedPayments]);
    summarySheet.addRow(['Advance Deposits (Liability)', report.summary.advanceDepositsCollected]);
    summarySheet.addRow(['Outstanding Customer Balance', report.summary.totalOutstandingAmount]);
    summarySheet.addRow(['Total Expenses', report.summary.totalExpenses]);
    summarySheet.addRow(['Net Profit', report.summary.dailyNetProfit]);

    const foodSheet = wb.addWorksheet('Food-wise Sales');
    foodSheet.addRow(['Dish Name', 'Category', 'Quantity Sold', 'Total Sales (INR)']);
    for (const f of report.foodWiseSales) {
      foodSheet.addRow([f.foodName, f.categoryName, f.quantity, f.sales]);
    }

    const catSheet = wb.addWorksheet('Category-wise Sales');
    catSheet.addRow(['Category', 'Quantity Sold', 'Total Sales (INR)']);
    for (const c of report.categoryWiseSales) {
      catSheet.addRow([c.categoryName, c.quantity, c.sales]);
    }

    res.setHeader(
      'Content-Type',
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
    );
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="sales-report-${report.range.from}-to-${report.range.to}.xlsx"`
    );
    await wb.xlsx.write(res);
    res.end();
  } catch (err) {
    next(err);
  }
});

reportsRouter.get('/daily-sales/export/pdf', async (req, res, next) => {
  try {
    const from = typeof req.query.fromDate === 'string' ? req.query.fromDate : undefined;
    const to = typeof req.query.toDate === 'string' ? req.query.toDate : undefined;
    const adminId = req.query.adminId ? Number(req.query.adminId) : undefined;
    const report = await computeSalesReport(from, to, adminId);

    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="sales-report-${report.range.from}.pdf"`
    );

    const doc = new PDFDocument({ margin: 40, size: 'A4' });
    doc.pipe(res);

    doc.fontSize(18).text('HotelERP - Sales & Profit Report', { align: 'center' });
    doc.fontSize(11).text(`Period: ${report.range.from} to ${report.range.to}`, { align: 'center' });
    doc.moveDown();

    doc.fontSize(13).text('Financial Summary');
    doc.fontSize(10);
    doc.text(`Total Invoices: ${report.summary.totalInvoices}`);
    doc.text(`Total Food Sales: Rs. ${report.summary.totalFoodSales.toFixed(2)}`);
    doc.text(`Additional Items: Rs. ${report.summary.totalAdditionalItems.toFixed(2)}`);
    doc.text(`Discounts: Rs. ${report.summary.totalDiscounts.toFixed(2)}`);
    doc.text(`Recognized Revenue: Rs. ${report.summary.totalRecognizedRevenue.toFixed(2)}`);
    doc.text(`Earned Payments Received: Rs. ${report.summary.totalReceivedPayments.toFixed(2)}`);
    doc.text(`Advance Deposits Collected: Rs. ${report.summary.advanceDepositsCollected.toFixed(2)}`);
    doc.text(`Outstanding Balance: Rs. ${report.summary.totalOutstandingAmount.toFixed(2)}`);
    doc.text(`Total Expenses: Rs. ${report.summary.totalExpenses.toFixed(2)}`);
    doc.fontSize(12).text(`Net Profit: Rs. ${report.summary.dailyNetProfit.toFixed(2)}`);
    doc.moveDown();

    doc.fontSize(13).text('Category-wise Sales');
    doc.fontSize(10);
    for (const c of report.categoryWiseSales) {
      doc.text(`${c.categoryName}: Qty ${c.quantity} | Rs. ${c.sales.toFixed(2)}`);
    }
    doc.moveDown();

    doc.fontSize(13).text('Top Food Dishes');
    doc.fontSize(10);
    for (const f of report.foodWiseSales.slice(0, 20)) {
      doc.text(`${f.foodName} (${f.categoryName}): Qty ${f.quantity} | Rs. ${f.sales.toFixed(2)}`);
    }

    doc.end();
  } catch (err) {
    next(err);
  }
});

reportsRouter.get('/trending-dishes', async (req, res, next) => {
  try {
    const days = req.query.days ? Number(req.query.days) : 30;
    const since = new Date();
    since.setDate(since.getDate() - days);

    const [prodItems, finalItems] = await Promise.all([
      prisma.productionInvoiceItem.findMany({
        where: {
          productionInvoice: {
            invoiceDate: { gte: since },
            status: { notIn: ['CANCELLED', 'DRAFT'] },
          },
        },
        include: { foodItem: { select: { imageUrl: true, gujaratiName: true, plateType: true } } },
      }),
      prisma.finalInvoiceItem.findMany({
        where: {
          finalInvoice: {
            invoiceDate: { gte: since },
            status: { not: 'CANCELLED' },
          },
        },
        include: { foodItem: { select: { imageUrl: true, gujaratiName: true, plateType: true } } },
      }),
    ]);

    const map = new Map<
      string,
      {
        foodName: string;
        gujaratiName: string | null;
        categoryName: string;
        imageUrl: string | null;
        plateType: string;
        quantitySold: number;
        totalSales: number;
      }
    >();

    for (const item of [...prodItems, ...finalItems]) {
      const entry = map.get(item.foodName) ?? {
        foodName: item.foodName,
        gujaratiName: item.foodItem?.gujaratiName ?? null,
        categoryName: item.categoryName,
        imageUrl: item.foodItem?.imageUrl ?? null,
        plateType: item.foodItem?.plateType ?? item.unit,
        quantitySold: 0,
        totalSales: 0,
      };
      entry.quantitySold += Number(item.quantity);
      entry.totalSales += Number(item.totalAmount);
      map.set(item.foodName, entry);
    }

    const dishes = Array.from(map.values()).sort((a, b) => b.quantitySold - a.quantitySold);
    res.json({ dishes });
  } catch (err) {
    next(err);
  }
});

reportsRouter.get('/trending-categories', async (req, res, next) => {
  try {
    const days = req.query.days ? Number(req.query.days) : 30;
    const since = new Date();
    since.setDate(since.getDate() - days);

    const [prodItems, finalItems] = await Promise.all([
      prisma.productionInvoiceItem.findMany({
        where: {
          productionInvoice: {
            invoiceDate: { gte: since },
            status: { notIn: ['CANCELLED', 'DRAFT'] },
          },
        },
      }),
      prisma.finalInvoiceItem.findMany({
        where: {
          finalInvoice: {
            invoiceDate: { gte: since },
            status: { not: 'CANCELLED' },
          },
        },
      }),
    ]);

    const map = new Map<
      string,
      { categoryName: string; quantitySold: number; totalSales: number; itemCount: number }
    >();

    for (const item of [...prodItems, ...finalItems]) {
      const entry = map.get(item.categoryName) ?? {
        categoryName: item.categoryName,
        quantitySold: 0,
        totalSales: 0,
        itemCount: 0,
      };
      entry.quantitySold += Number(item.quantity);
      entry.totalSales += Number(item.totalAmount);
      entry.itemCount += 1;
      map.set(item.categoryName, entry);
    }

    const categories = Array.from(map.values()).sort((a, b) => b.totalSales - a.totalSales);
    res.json({ categories });
  } catch (err) {
    next(err);
  }
});
