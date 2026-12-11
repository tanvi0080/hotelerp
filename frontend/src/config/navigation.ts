export interface NavItem {
  label: string;
  path: string;
  permission?: string;
  shortcut?: string;
}

export const SIDEBAR_NAV_ITEMS: NavItem[] = [
  { label: 'Home / Dashboard', path: '/', permission: 'DASHBOARD_VIEW', shortcut: 'Ctrl+D' },
  { label: 'Food Menu', path: '/menu', permission: 'MENU_MANAGE' },
  { label: 'Advance Booking', path: '/bookings', permission: 'BOOKING_VIEW' },
  {
    label: 'Production Billing',
    path: '/production-invoices',
    permission: 'PRODUCTION_VIEW',
    shortcut: 'Ctrl+B',
  },
  {
    label: 'Final Billing',
    path: '/final-invoices',
    permission: 'FINAL_INVOICE_VIEW',
  },
  { label: 'Billing History', path: '/invoices', shortcut: 'Ctrl+Shift+B' },
  { label: 'Customer Management', path: '/customers', permission: 'CUSTOMER_MANAGE', shortcut: 'Ctrl+C' },
  { label: 'Expense Management', path: '/expenses', permission: 'EXPENSE_MANAGE', shortcut: 'Ctrl+E' },
  { label: 'Worker Management', path: '/workers', permission: 'EXPENSE_MANAGE', shortcut: 'Ctrl+S' },
  { label: 'Daily Sales Report', path: '/reports/daily-sales', permission: 'REPORTS_VIEW', shortcut: 'Ctrl+Shift+D' },
  { label: 'Alerts & Notifications', path: '/alerts', permission: 'ALERTS_VIEW', shortcut: 'Ctrl+A' },
  { label: 'Admin Management', path: '/admins', permission: 'ADMIN_MANAGE' },
  { label: 'Settings', path: '/settings' },
];
