import React from 'react';
import { Routes, Route, Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { LoadingSpinner } from '../components/common/LoadingSpinner';

// Layouts
import { CustomerLayout } from '../layouts/CustomerLayout';
import { AdminLayout } from '../layouts/AdminLayout';
import { DeliveryLayout } from '../layouts/DeliveryLayout';

// Public & Customer Pages
import { HomePage } from '../pages/HomePage';
import { ShopPage } from '../pages/ShopPage';
import { MedicineDetailPage } from '../pages/MedicineDetailPage';
import { CartPage } from '../pages/CartPage';
import { CheckoutPage } from '../pages/CheckoutPage';
import { LoginPage } from '../pages/LoginPage';
import { RegisterPage } from '../pages/RegisterPage';
import { ForgotPasswordPage } from '../pages/ForgotPasswordPage';
import { ResetPasswordPage } from '../pages/ResetPasswordPage';
import { OrdersPage } from '../pages/OrdersPage';
import { OrderTrackingPage } from '../pages/OrderTrackingPage';
import { PrescriptionsPage } from '../pages/PrescriptionsPage';
import { CustomerInvoicesPage } from '../pages/CustomerInvoicesPage';
import { CustomerReviewsPage } from '../pages/CustomerReviewsPage';
import { ProfilePage } from '../pages/ProfilePage';
import { SupportPage } from '../pages/SupportPage';

// Store Admin Pages
import { AdminDashboardPage } from '../pages/AdminDashboardPage';
import { AdminPosPage } from '../pages/AdminPosPage';
import { AdminMedicinesPage } from '../pages/AdminMedicinesPage';
import { AdminCategoriesPage } from '../pages/AdminCategoriesPage';
import { AdminInventoryPage } from '../pages/AdminInventoryPage';
import { AdminStockReceiptsPage } from '../pages/AdminStockReceiptsPage';
import { AdminSuppliersPage } from '../pages/AdminSuppliersPage';
import { AdminOrdersPage } from '../pages/AdminOrdersPage';
import { AdminPrescriptionsPage } from '../pages/AdminPrescriptionsPage';
import { AdminInvoicesPage } from '../pages/AdminInvoicesPage';
import { AdminDeliveryFleetPage } from '../pages/AdminDeliveryFleetPage';
import { AdminReviewsPage } from '../pages/AdminReviewsPage';
import { AdminReportsPage } from '../pages/AdminReportsPage';
import { AdminSettingsPage } from '../pages/AdminSettingsPage';
import { AdminAuditLogsPage } from '../pages/AdminAuditLogsPage';

// Delivery Person Pages
import { DeliveryDashboardPage } from '../pages/DeliveryDashboardPage';
import { DeliveryActivePage } from '../pages/DeliveryActivePage';
import { DeliveryHistoryPage } from '../pages/DeliveryHistoryPage';
import { DeliveryProfilePage } from '../pages/DeliveryProfilePage';

// Role Guard Component
export const RoleRoute = ({ allowedRoles, children }) => {
  const { user, token, isLoading } = useAuth();
  const location = useLocation();

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50">
        <LoadingSpinner size="lg" />
      </div>
    );
  }

  if (!token || !user) {
    const redirectUrl = location.pathname + location.search;
    return <Navigate to={`/login?redirect=${encodeURIComponent(redirectUrl)}`} replace />;
  }

  if (allowedRoles && !allowedRoles.includes(user.role)) {
    // Redirect based on their actual role
    if (user.role === 'STORE_ADMIN') return <Navigate to="/admin" replace />;
    if (user.role === 'DELIVERY_PERSON') return <Navigate to="/delivery" replace />;
    return <Navigate to="/" replace />;
  }

  return children;
};

export const AppRoutes = () => {
  return (
    <Routes>
      {/* ================= PUBLIC & CUSTOMER ROUTES ================= */}
      <Route element={<CustomerLayout />}>
        <Route path="/" element={<HomePage />} />
        <Route path="/shop" element={<ShopPage />} />
        <Route path="/categories" element={<ShopPage />} />
        <Route path="/medicines" element={<ShopPage />} />
        <Route path="/medicines/:id" element={<MedicineDetailPage />} />
        <Route path="/medicine/:id" element={<MedicineDetailPage />} />
        <Route path="/cart" element={<CartPage />} />
        <Route path="/login" element={<LoginPage />} />
        <Route path="/register" element={<RegisterPage />} />
        <Route path="/forgot-password" element={<ForgotPasswordPage />} />
        <Route path="/reset-password" element={<ResetPasswordPage />} />
        <Route path="/support" element={<SupportPage />} />
        <Route path="/privacy" element={<SupportPage />} />
        <Route path="/terms" element={<SupportPage />} />

        {/* Protected Customer Routes */}
        <Route
          path="/checkout"
          element={
            <RoleRoute allowedRoles={['CUSTOMER', 'STORE_ADMIN']}>
              <CheckoutPage />
            </RoleRoute>
          }
        />
        <Route
          path="/orders"
          element={
            <RoleRoute allowedRoles={['CUSTOMER', 'STORE_ADMIN']}>
              <OrdersPage />
            </RoleRoute>
          }
        />
        <Route
          path="/orders/track/:orderNumber"
          element={
            <RoleRoute allowedRoles={['CUSTOMER', 'STORE_ADMIN', 'DELIVERY_PERSON']}>
              <OrderTrackingPage />
            </RoleRoute>
          }
        />
        <Route
          path="/prescriptions"
          element={
            <RoleRoute allowedRoles={['CUSTOMER', 'STORE_ADMIN']}>
              <PrescriptionsPage />
            </RoleRoute>
          }
        />
        <Route
          path="/invoices"
          element={
            <RoleRoute allowedRoles={['CUSTOMER', 'STORE_ADMIN']}>
              <CustomerInvoicesPage />
            </RoleRoute>
          }
        />
        <Route
          path="/reviews"
          element={
            <RoleRoute allowedRoles={['CUSTOMER', 'STORE_ADMIN']}>
              <CustomerReviewsPage />
            </RoleRoute>
          }
        />
        <Route
          path="/profile"
          element={
            <RoleRoute allowedRoles={['CUSTOMER', 'STORE_ADMIN', 'DELIVERY_PERSON']}>
              <ProfilePage />
            </RoleRoute>
          }
        />
      </Route>

      {/* ================= STORE ADMIN ROUTES ================= */}
      <Route
        path="/admin"
        element={
          <RoleRoute allowedRoles={['STORE_ADMIN']}>
            <AdminLayout />
          </RoleRoute>
        }
      >
        <Route index element={<AdminDashboardPage />} />
        <Route path="pos" element={<AdminPosPage />} />
        <Route path="medicines" element={<AdminMedicinesPage />} />
        <Route path="categories" element={<AdminCategoriesPage />} />
        <Route path="inventory" element={<AdminInventoryPage />} />
        <Route path="stock-receipts" element={<AdminStockReceiptsPage />} />
        <Route path="suppliers" element={<AdminSuppliersPage />} />
        <Route path="orders" element={<AdminOrdersPage />} />
        <Route path="prescriptions" element={<AdminPrescriptionsPage />} />
        <Route path="invoices" element={<AdminInvoicesPage />} />
        <Route path="delivery" element={<AdminDeliveryFleetPage />} />
        <Route path="reviews" element={<AdminReviewsPage />} />
        <Route path="reports" element={<AdminReportsPage />} />
        <Route path="settings" element={<AdminSettingsPage />} />
        <Route path="audit-logs" element={<AdminAuditLogsPage />} />
      </Route>

      {/* ================= DELIVERY PERSON ROUTES ================= */}
      <Route
        path="/delivery"
        element={
          <RoleRoute allowedRoles={['DELIVERY_PERSON', 'STORE_ADMIN']}>
            <DeliveryLayout />
          </RoleRoute>
        }
      >
        <Route index element={<DeliveryDashboardPage />} />
        <Route path="active" element={<DeliveryActivePage />} />
        <Route path="history" element={<DeliveryHistoryPage />} />
        <Route path="profile" element={<DeliveryProfilePage />} />
      </Route>

      {/* Catch-all */}
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
};
