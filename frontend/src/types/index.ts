export type PermissionCode =
  | 'DASHBOARD_VIEW'
  | 'MENU_MANAGE'
  | 'BOOKING_VIEW'
  | 'BOOKING_CREATE'
  | 'BOOKING_EDIT'
  | 'PRODUCTION_VIEW'
  | 'PRODUCTION_CREATE'
  | 'FINAL_INVOICE_VIEW'
  | 'FINAL_INVOICE_CONVERT'
  | 'INVOICE_CANCEL'
  | 'CUSTOMER_MANAGE'
  | 'EXPENSE_MANAGE'
  | 'REPORTS_VIEW'
  | 'ALERTS_VIEW'
  | 'ADMIN_MANAGE';

export interface UserProfile {
  id: number;
  name: string;
  username: string;
  email: string | null;
  mobile: string;
  role: {
    id: number;
    name: string;
    description?: string | null;
  };
  profileImage?: string | null;
  isActive: boolean;
  createdAt: string;
  permissions: string[];
}

export interface Customer {
  id: number;
  customerCode?: string | null;
  name: string;
  mobile: string;
  city?: string | null;
  address?: string | null;
  notes?: string | null;
  createdAt: string;
  updatedAt: string;
  _count?: {
    advanceBookings: number;
    productionInvoices: number;
    finalInvoices: number;
  };
}

export interface FoodSubcategory {
  id: number;
  categoryId: number;
  name: string;
  isActive: boolean;
  sortOrder: number;
}

export interface FoodCategory {
  id: number;
  name: string;
  description?: string | null;
  hasSubcategories: boolean;
  isActive: boolean;
  sortOrder: number;
  subcategories: FoodSubcategory[];
  _count?: { foodItems: number };
}

export interface FoodItem {
  id: number;
  categoryId: number;
  subcategoryId?: number | null;
  name: string;
  gujaratiName?: string | null;
  description?: string | null;
  imageUrl?: string | null;
  price: string | number;
  plateType: string;
  isAvailable: boolean;
  createdAt: string;
  updatedAt: string;
  category?: { id: number; name: string; hasSubcategories: boolean };
  subcategory?: { id: number; name: string } | null;
}

export type BookingStatus =
  | 'DRAFT'
  | 'CONFIRMED'
  | 'PARTIALLY_PAID'
  | 'FULLY_PAID'
  | 'CONVERTED'
  | 'CANCELLED';

export type InvoiceStatus =
  | 'DRAFT'
  | 'PENDING'
  | 'PARTIALLY_PAID'
  | 'PAID'
  | 'CANCELLED';

export type PaymentMethod = 'CASH' | 'UPI' | 'CARD' | 'BANK_TRANSFER';

export interface InvoiceLineItem {
  id?: number;
  foodItemId?: number | null;
  categoryId?: number | null;
  subcategoryId?: number | null;
  categoryName: string;
  subcategoryName?: string | null;
  foodName: string;
  unit: string;
  quantity: number;
  price: number;
  totalAmount: number;
}

export interface AdvanceBooking {
  id: number;
  bookingNumber: string;
  customerId: number;
  customer: Customer;
  numberOfPersons: number;
  bookingDate: string;
  bookingTime: string;
  bookingType: string;
  specialInstructions?: string | null;
  adminNotes?: string | null;
  subtotal: string | number;
  additionalCharges: string | number;
  discount: string | number;
  grandTotal: string | number;
  advancePaid: string | number;
  pendingAmount: string | number;
  status: BookingStatus;
  createdById: number;
  createdBy: { id: number; name: string; username: string };
  createdAt: string;
  updatedAt: string;
  items: InvoiceLineItem[];
  finalInvoice?: { id: number; invoiceNumber: string } | null;
  payments?: InvoicePayment[];
}

export interface ProductionInvoice {
  id: number;
  invoiceNumber: string;
  customerId: number;
  customer: Customer;
  invoiceDate: string;
  productionDate: string;
  subtotal: string | number;
  additionalCharges: string | number;
  discount: string | number;
  grandTotal: string | number;
  paidAmount: string | number;
  pendingAmount: string | number;
  status: InvoiceStatus;
  notes?: string | null;
  cancelReason?: string | null;
  createdById: number;
  createdBy: { id: number; name: string; username: string };
  createdAt: string;
  updatedAt: string;
  items: InvoiceLineItem[];
  payments?: InvoicePayment[];
}

export interface FinalInvoice {
  id: number;
  invoiceNumber: string;
  advanceBookingId?: number | null;
  advanceBooking?: {
    id: number;
    bookingNumber: string;
    bookingDate: string;
    bookingTime: string;
  } | null;
  customerId: number;
  customer: Customer;
  invoiceDate: string;
  subtotal: string | number;
  additionalCharges: string | number;
  discount: string | number;
  grandTotal: string | number;
  advanceAdjusted: string | number;
  paidAmount: string | number;
  remainingBalance: string | number;
  status: InvoiceStatus;
  notes?: string | null;
  cancelReason?: string | null;
  createdById: number;
  createdBy: { id: number; name: string; username: string };
  createdAt: string;
  updatedAt: string;
  items: InvoiceLineItem[];
  payments?: InvoicePayment[];
}

export interface InvoicePayment {
  id: number;
  referenceType: 'ADVANCE_BOOKING' | 'PRODUCTION_INVOICE' | 'FINAL_INVOICE';
  amount: string | number;
  paymentMethod: PaymentMethod;
  paymentDate: string;
  notes?: string | null;
  isAdvanceDeposit: boolean;
  receivedBy: { id: number; name: string; username: string };
}

export interface ExpenseCategory {
  id: number;
  name: string;
  slug: string;
  isActive: boolean;
}

export interface Expense {
  id: number;
  expenseCode?: string | null;
  categoryId: number;
  category: ExpenseCategory;
  title: string;
  billNumber?: string | null;
  expenseDate: string;
  amount: string | number;
  paidAmount: string | number;
  pendingAmount: string | number;
  paymentMethod: PaymentMethod;
  paidTo?: string | null;
  staffRole?: string | null;
  description?: string | null;
  attachmentUrl?: string | null;
  paymentStatus: 'PENDING' | 'PARTIALLY_PAID' | 'PAID' | 'CANCELLED';
  cancelReason?: string | null;
  createdBy: { id: number; name: string; username: string };
  createdAt: string;
}

export interface NotificationAlert {
  id: number;
  type:
    | 'UPCOMING_BOOKING'
    | 'ONE_HOUR_REMINDER'
    | 'OVERDUE_BOOKING'
    | 'BOOKING_CANCELLED'
    | 'NEW_BOOKING'
    | 'PAYMENT_PENDING'
    | 'INVOICE_CREATED'
    | 'EXPENSE_ADDED'
    | 'SYSTEM';
  title: string;
  message: string;
  relatedType?: string | null;
  relatedId?: number | null;
  isRead: boolean;
  createdAt: string;
}

export type SalaryType = 'MONTHLY' | 'DAILY' | 'HOURLY' | 'PER_SHIFT';

export interface WorkerSalary {
  id: number;
  workerId: number;
  salaryMonth: number;
  salaryYear: number;
  salaryType: SalaryType;
  baseRate: string | number;
  basicSalary: string | number;
  workingDays: number;
  presentDays: string | number;
  absentDays: string | number;
  overtimeHours: string | number;
  overtimeAmount: string | number;
  bonus: string | number;
  grossSalary: string | number;
  advanceDeduction: string | number;
  otherDeductions: string | number;
  netSalary: string | number;
  paidAmount: string | number;
  remainingAmount: string | number;
  paymentDate?: string | null;
  paymentMode: PaymentMethod;
  paymentStatus: 'DRAFT' | 'PENDING' | 'PARTIALLY_PAID' | 'PAID' | 'CANCELLED';
  remarks?: string | null;
  createdAt: string;
  worker?: {
    id: number;
    workerCode: string;
    name: string;
    department: string;
    designation?: string | null;
  };
}

export interface WorkerUpad {
  id: number;
  workerId: number;
  amount: string | number;
  upadDate: string;
  paymentMode: PaymentMethod;
  notes?: string | null;
  status: 'PENDING' | 'SETTLED' | 'CANCELLED';
  settledSalaryId?: number | null;
  createdAt: string;
  worker?: {
    id: number;
    workerCode: string;
    name: string;
    department: string;
  };
}

export interface Worker {
  id: number;
  workerCode: string;
  name: string;
  mobile: string;
  address?: string | null;
  joiningDate: string;
  department: string;
  designation?: string | null;
  salaryType: SalaryType;
  baseRate: string | number;
  bankDetails?: string | null;
  isActive: boolean;
  notes?: string | null;
  createdAt: string;
  updatedAt: string;
  _count?: { salaries: number };
  salaries?: WorkerSalary[];
  upads?: WorkerUpad[];
}
