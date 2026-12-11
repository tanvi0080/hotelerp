# HotelERP — Mobile-First Restaurant ERP Management System

Complete physical restaurant ERP built with **React + TypeScript + Material UI (PWA)** and **Node.js + Express + TypeScript + PostgreSQL + Prisma ORM**.

## Features Implemented
1. **Mobile-First Navigation**: Compact header with unread alerts badge, bottom navigation bar (`Home`, `Booking`, `Production`, `Invoices`, `More`), and a 15-module responsive drawer/collapsible sidebar.
2. **Home / Dashboard**: Financial KPIs, operational counts, Recharts daily/monthly sales, expenses, profit & loss charts, trending dishes, trending categories, and recent activity.
3. **Dynamic Food Menu Management**: PostgreSQL-backed categories (`Gujarati`, `Punjabi`, `South Indian`, `Chinese`), subcategories, direct items without subcategories, Gujarati names, images, prices, plate types, and availability toggles.
4. **Advance Booking Management**: Customer info, persons, date/time, multi-item picker, additional charges, discounts, advance payment recording, draft/confirmed/paid/converted/cancelled workflow, printable/PDF invoice.
5. **Automatic 1-Hour Booking Alert Scheduler**: Persistent `node-cron` background job generating deduplicated 1-hour-before reminders (`"Upcoming booking: Rahul, 10 persons, 12:00 PM."`) and overdue alerts in PostgreSQL.
6. **Production Invoice Management**: Auto-numbered (`PROD-YYYYMMDD-XXXX`) production invoices with draft editing, sticky mobile total/save bar, payment tracking, and PDF/print export.
7. **Advance Booking → Final Invoice Conversion**: Atomic transaction converting an advance booking into a Final Invoice (`FINAL-YYYYMMDD-XXXX`), carrying over advance received (`advanceAdjusted`), allowing actual item/quantity changes, preventing duplicate conversions, and avoiding double-counting revenue.
8. **Centralized Invoice History**: Unified search & filter across Advance, Production, and Final invoices (Today, Yesterday, Week, Month, Custom Date Range, Type, Customer/Mobile, Admin Creator).
9. **Complete Expense Management**: All 15 seeded categories plus dedicated **Electricity Bill**, **Water Bill**, **Other Expenses**, and **Category Summary** views, bill image/PDF attachments, partial payments, and audit-safe cancellation.
10. **Daily Sales & Profit Report**: Date-wise, food-wise, category-wise, admin-wise, and payment-method-wise breakdowns (separating earned payments from advance deposits) with **PDF** and **Excel (`.xlsx`)** export.
11. **Multi-Admin & Permissions + My Profile + OTP Reset**: Super Admin user/role/permission management, activity logs, personal invoice stats, password change, and rate-limited hashed OTP password reset.
12. **PWA, Docker & Nginx**: Installable PWA (`vite-plugin-pwa`) plus `Dockerfile`s, `nginx/nginx.conf`, and `docker-compose.yml`.

## Local Development Setup

### 1. Database Setup (PostgreSQL)
Update `backend/.env` with your PostgreSQL connection string:
```env
DATABASE_URL="postgresql://postgres:YOUR_PASSWORD@localhost:5432/hotelerp?schema=public"
```
Then push schema & seed initial data:
```bash
npm --prefix backend run prisma:push
npm --prefix backend run prisma:seed
```

### 2. Run Backend & Frontend
```bash
# Terminal 1
npm run dev:backend

# Terminal 2
npm run dev:frontend
```
Open `http://localhost:5173`.

## Seeded Admin Accounts
- **Super Admin**: `superadmin` / `SuperAdmin@123`
- **Admin 1 (Manager)**: `admin1` / `SecurePassword1`
- **Admin 2 (Billing)**: `admin2` / `SecurePassword2`
- **Admin 3 (Billing)**: `admin3` / `SecurePassword3`

## Docker Deployment
```bash
docker compose up --build -d
```
Nginx serves the app on port `80` and proxies `/api/` and `/uploads/` to the backend service.
# hotelerp
