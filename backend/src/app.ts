import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';
import { env } from './config/env';
import { errorHandler } from './middleware/errorHandler';
import { authRouter } from './routes/auth.routes';
import { menuRouter } from './routes/menu.routes';
import { customerRouter } from './routes/customer.routes';
import { bookingRouter } from './routes/booking.routes';
import { productionRouter } from './routes/production.routes';
import { finalInvoiceRouter } from './routes/finalInvoice.routes';
import { invoiceHistoryRouter } from './routes/invoiceHistory.routes';
import { expenseRouter } from './routes/expense.routes';
import { adminRouter } from './routes/admin.routes';
import { dashboardRouter } from './routes/dashboard.routes';
import { reportsRouter } from './routes/reports.routes';
import { notificationRouter } from './routes/notification.routes';
import { settingsRouter } from './routes/settings.routes';
import { workerRouter } from './routes/worker.routes';

export function createApp() {
  const app = express();

  app.use(helmet({ crossOriginResourcePolicy: { policy: 'cross-origin' } }));
  app.use(
    cors({
      origin: env.corsOrigin.split(',').map((s) => s.trim()),
      credentials: true,
    })
  );
  app.use(express.json({ limit: '5mb' }));
  app.use(express.urlencoded({ extended: true }));
  app.use(morgan('dev'));

  app.use('/uploads', express.static(env.uploadDir));

  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok', service: 'hotelerp-backend', timestamp: new Date().toISOString() });
  });

  app.use('/api/auth', authRouter);
  app.use('/api/menu', menuRouter);
  app.use('/api/customers', customerRouter);
  app.use('/api/bookings', bookingRouter);
  app.use('/api/production-invoices', productionRouter);
  app.use('/api/final-invoices', finalInvoiceRouter);
  app.use('/api/invoices', invoiceHistoryRouter);
  app.use('/api/expenses', expenseRouter);
  app.use('/api/admins', adminRouter);
  app.use('/api/dashboard', dashboardRouter);
  app.use('/api/reports', reportsRouter);
  app.use('/api/notifications', notificationRouter);
  app.use('/api/settings', settingsRouter);
  app.use('/api/workers', workerRouter);

  app.use(errorHandler);
  return app;
}
