import { createApp } from './app';
import { env } from './config/env';
import { prisma } from './config/prisma';
import { startBookingScheduler } from './services/scheduler';

async function bootstrap() {
  await prisma.$connect();
  console.log('Connected to PostgreSQL via Prisma.');

  const app = createApp();
  startBookingScheduler();

  app.listen(env.port, () => {
    console.log(`HotelERP Backend running on http://localhost:${env.port}`);
  });
}

bootstrap().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
