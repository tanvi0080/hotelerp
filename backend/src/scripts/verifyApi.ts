import http from 'http';
import { createApp } from '../app';
import { prisma } from '../config/prisma';
import { processBookingReminders } from '../services/scheduler';

function assert(cond: unknown, msg: string) {
  if (!cond) throw new Error(`ASSERTION FAILED: ${msg}`);
}

async function runTests() {
  await prisma.$connect();
  const app = createApp();
  const server = http.createServer(app);
  await new Promise<void>((resolve) => server.listen(0, resolve));
  const addr = server.address() as { port: number };
  const baseUrl = `http://127.0.0.1:${addr.port}/api`;

  const req = async (method: string, path: string, body?: unknown, token?: string) => {
    const res = await fetch(`${baseUrl}${path}`, {
      method,
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
    const text = await res.text();
    let json: any = null;
    try {
      json = JSON.parse(text);
    } catch {
      json = text;
    }
    return { status: res.status, data: json };
  };

  try {
    console.log('1. Checking /api/health...');
    const health = await req('GET', '/health');
    assert(health.status === 200 && health.data.status === 'ok', 'Health check failed');

    console.log('2. Testing Admin Login...');
    const login = await req('POST', '/auth/login', {
      username: 'admin1',
      password: 'SecurePassword1',
    });
    assert(login.status === 200 && login.data.token, 'Admin1 login failed');
    const token = login.data.token as string;

    console.log('3. Testing Dynamic Food Menu Tree...');
    const tree = await req('GET', '/menu/tree', undefined, token);
    assert(tree.status === 200 && tree.data.categories.length >= 4, 'Menu categories missing');
    const chinese = tree.data.categories.find((c: any) => c.name === 'Chinese');
    assert(chinese && chinese.hasSubcategories === false, 'Chinese should have no subcategories');

    console.log('4. Testing Advance Booking + 1-Hour Reminder Alert...');
    const soon = new Date(Date.now() + 30 * 60 * 1000);
    const bDate = soon.toISOString().slice(0, 10);
    const bTime = `${String(soon.getHours()).padStart(2, '0')}:${String(soon.getMinutes()).padStart(
      2,
      '0'
    )}`;

    const bookingRes = await req(
      'POST',
      '/bookings',
      {
        customerName: 'Rahul Test',
        mobile: '9876543210',
        city: 'Ahmedabad',
        numberOfPersons: 10,
        bookingDate: bDate,
        bookingTime: bTime,
        bookingType: 'Dine-In Group',
        items: [
          {
            categoryName: 'Gujarati',
            subcategoryName: 'Subji',
            foodName: 'Gujarati Full Plate',
            unit: 'Full Plate',
            quantity: 10,
            price: 200,
          },
          {
            categoryName: 'Additional Items',
            foodName: 'Soft Drink',
            unit: 'Piece',
            quantity: 10,
            price: 20,
          },
        ],
        advancePaid: 500,
        paymentMethod: 'UPI',
      },
      token
    );
    assert(bookingRes.status === 201, `Booking creation failed: ${JSON.stringify(bookingRes.data)}`);
    const bookingId = bookingRes.data.booking.id;
    assert(Number(bookingRes.data.booking.grandTotal) === 2200, 'Booking grandTotal should be 2200');
    assert(Number(bookingRes.data.booking.advancePaid) === 500, 'Booking advancePaid should be 500');

    // Run scheduler twice to ensure deduplication
    await processBookingReminders();
    await processBookingReminders();
    const alertsRes = await req('GET', '/notifications?type=ONE_HOUR_REMINDER', undefined, token);
    assert(alertsRes.status === 200, 'Failed to fetch notifications');
    const matchingAlerts = alertsRes.data.notifications.filter(
      (n: any) => n.relatedId === bookingId && n.type === 'ONE_HOUR_REMINDER'
    );
    assert(matchingAlerts.length === 1, `Expected 1 deduplicated 1-hr alert, got ${matchingAlerts.length}`);

    console.log('5. Testing Advance Booking -> Final Invoice Conversion...');
    const convertRes = await req(
      'POST',
      `/bookings/${bookingId}/convert`,
      {
        items: [
          {
            categoryName: 'Gujarati',
            subcategoryName: 'Subji',
            foodName: 'Gujarati Full Plate',
            unit: 'Full Plate',
            quantity: 11,
            price: 200,
          },
          {
            categoryName: 'Additional Items',
            foodName: 'Soft Drink',
            unit: 'Piece',
            quantity: 10,
            price: 20,
          },
        ],
        immediatePayment: 0,
      },
      token
    );
    assert(convertRes.status === 201, `Conversion failed: ${JSON.stringify(convertRes.data)}`);
    assert(Number(convertRes.data.finalInvoice.grandTotal) === 2400, 'Final total should be 2400');
    assert(Number(convertRes.data.finalInvoice.advanceAdjusted) === 500, 'Advance adjusted should be 500');
    assert(Number(convertRes.data.finalInvoice.remainingBalance) === 1900, 'Remaining balance should be 1900');

    // Duplicate conversion must fail with 409
    const dupConvert = await req('POST', `/bookings/${bookingId}/convert`, {}, token);
    assert(dupConvert.status === 409, `Duplicate conversion should return 409, got ${dupConvert.status}`);

    console.log('6. Testing Production Invoice & Partial Payment...');
    const today = new Date().toISOString().slice(0, 10);
    const prodRes = await req(
      'POST',
      '/production-invoices',
      {
        customerName: 'Amit Patel',
        mobile: '9876540000',
        city: 'Ahmedabad',
        invoiceDate: today,
        productionDate: today,
        items: [
          {
            categoryName: 'Gujarati',
            foodName: 'Gujarati Full Plate',
            unit: 'Full Plate',
            quantity: 10,
            price: 200,
          },
        ],
        paidAmount: 1000,
        paymentMethod: 'CASH',
      },
      token
    );
    assert(prodRes.status === 201, 'Production invoice creation failed');
    assert(Number(prodRes.data.invoice.pendingAmount) === 1000, 'Pending should be 1000');

    console.log('7. Testing Expense Creation...');
    const expCats = await req('GET', '/expenses/categories', undefined, token);
    const elecCat = expCats.data.categories.find((c: any) => c.slug === 'electricity-bill');
    assert(!!elecCat, 'Electricity Bill category missing');
    const expRes = await req(
      'POST',
      '/expenses',
      {
        categoryId: elecCat.id,
        title: 'Test Electricity Bill',
        expenseDate: today,
        amount: 500,
        paidAmount: 500,
        paymentMethod: 'UPI',
      },
      token
    );
    assert(expRes.status === 201, 'Expense creation failed');

    console.log('8. Testing Dashboard & Daily Sales Report...');
    const dashRes = await req('GET', '/dashboard/summary', undefined, token);
    assert(dashRes.status === 200 && dashRes.data.financialSummary, 'Dashboard failed');
    const reportRes = await req(
      'GET',
      `/reports/daily-sales?fromDate=${today}&toDate=${today}`,
      undefined,
      token
    );
    assert(reportRes.status === 200, 'Daily sales report failed');
    assert(
      Number(reportRes.data.summary.totalRecognizedRevenue) >= 4400,
      'Recognized revenue should include Final (2400) + Prod (2000) without double counting advance'
    );

    console.log('9. Testing Invoice History & My Stats...');
    const histRes = await req('GET', '/invoices/history?datePreset=today', undefined, token);
    assert(histRes.status === 200 && histRes.data.invoices.length >= 3, 'Invoice history missing records');

    const myStats = await req('GET', '/admins/my-stats', undefined, token);
    assert(myStats.status === 200 && myStats.data.stats.totalInvoicesCreated >= 2, 'My stats failed');

    console.log('ALL BACKEND API & DB VERIFICATION TESTS PASSED!');
  } finally {
    server.close();
    await prisma.$disconnect();
  }
}

runTests().catch((err) => {
  console.error(err);
  process.exit(1);
});
