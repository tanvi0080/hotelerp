import React, { useMemo } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { CssBaseline, ThemeProvider } from '@mui/material';
import { createAppTheme } from './theme/theme';
import { ThemeModeProvider, useThemeMode } from './context/ThemeModeContext';
import { AuthProvider } from './context/AuthContext';
import { NotificationProvider } from './context/NotificationContext';
import { ShortcutProvider } from './context/ShortcutContext';
import { ResponsiveLayout } from './components/layout/ResponsiveLayout';
import { ProtectedRoute } from './components/common/ProtectedRoute';
import { LoginPage } from './pages/LoginPage';
import { ForgotPasswordPage } from './pages/ForgotPasswordPage';
import { DashboardPage } from './pages/DashboardPage';
import { FoodMenuPage } from './pages/FoodMenuPage';
import { AdvanceBookingPage } from './pages/AdvanceBookingPage';
import { ProductionInvoicePage } from './pages/ProductionInvoicePage';
import { FinalInvoicePage } from './pages/FinalInvoicePage';
import { InvoiceHistoryPage } from './pages/InvoiceHistoryPage';
import { CustomersPage } from './pages/CustomersPage';
import { ExpensesPage } from './pages/ExpensesPage';
import { WorkerManagementPage } from './pages/WorkerManagementPage';
import { DailySalesReportPage } from './pages/DailySalesReportPage';
import { TrendingDishesPage } from './pages/TrendingDishesPage';
import { TrendingCategoriesPage } from './pages/TrendingCategoriesPage';
import { AlertsPage } from './pages/AlertsPage';
import { AdminManagementPage } from './pages/AdminManagementPage';
import { ProfilePage } from './pages/ProfilePage';
import { SettingsPage } from './pages/SettingsPage';

const AppShell: React.FC = () => {
  const { mode } = useThemeMode();
  const appTheme = useMemo(() => createAppTheme(mode), [mode]);

  return (
    <ThemeProvider theme={appTheme}>
      <CssBaseline />
      <AuthProvider>
        <NotificationProvider>
          <BrowserRouter>
            <ShortcutProvider>
              <Routes>
                <Route path="/login" element={<LoginPage />} />
                <Route path="/forgot-password" element={<ForgotPasswordPage />} />

                <Route element={<ProtectedRoute />}>
                  <Route element={<ResponsiveLayout />}>
                    <Route element={<ProtectedRoute permission="DASHBOARD_VIEW" />}>
                      <Route path="/" element={<DashboardPage />} />
                    </Route>
                    <Route element={<ProtectedRoute permission="MENU_MANAGE" />}>
                      <Route path="/menu" element={<FoodMenuPage />} />
                    </Route>
                    <Route element={<ProtectedRoute permission="BOOKING_VIEW" />}>
                      <Route path="/bookings" element={<AdvanceBookingPage />} />
                    </Route>
                    <Route element={<ProtectedRoute permission="PRODUCTION_VIEW" />}>
                      <Route path="/production-invoices" element={<ProductionInvoicePage />} />
                    </Route>
                    <Route element={<ProtectedRoute permission="FINAL_INVOICE_VIEW" />}>
                      <Route path="/final-invoices" element={<FinalInvoicePage />} />
                    </Route>
                    <Route path="/invoices" element={<InvoiceHistoryPage />} />
                    <Route element={<ProtectedRoute permission="CUSTOMER_MANAGE" />}>
                      <Route path="/customers" element={<CustomersPage />} />
                    </Route>
                    <Route element={<ProtectedRoute permission="EXPENSE_MANAGE" />}>
                      <Route path="/expenses" element={<ExpensesPage />} />
                      <Route path="/workers" element={<WorkerManagementPage />} />
                      <Route path="/salaries" element={<Navigate to="/workers" replace />} />
                    </Route>
                    <Route element={<ProtectedRoute permission="REPORTS_VIEW" />}>
                      <Route path="/reports/daily-sales" element={<DailySalesReportPage />} />
                      <Route path="/trending-dishes" element={<TrendingDishesPage />} />
                      <Route path="/trending-categories" element={<TrendingCategoriesPage />} />
                    </Route>
                    <Route element={<ProtectedRoute permission="ALERTS_VIEW" />}>
                      <Route path="/alerts" element={<AlertsPage />} />
                    </Route>
                    <Route element={<ProtectedRoute permission="ADMIN_MANAGE" />}>
                      <Route path="/admins" element={<AdminManagementPage />} />
                    </Route>
                    <Route path="/profile" element={<ProfilePage />} />
                    <Route path="/settings" element={<SettingsPage />} />
                  </Route>
                </Route>

                <Route path="*" element={<Navigate to="/" replace />} />
              </Routes>
            </ShortcutProvider>
          </BrowserRouter>
        </NotificationProvider>
      </AuthProvider>
    </ThemeProvider>
  );
};

export const App: React.FC = () => (
  <ThemeModeProvider>
    <AppShell />
  </ThemeModeProvider>
);

export default App;
