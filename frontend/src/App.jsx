import React from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import { useAuth } from './context/AuthContext';
import { Layout } from './components/Layout';
import { LoginPage } from './pages/LoginPage';
import { RegisterPage } from './pages/RegisterPage';
import { AdminDashboardPage } from './pages/AdminDashboardPage';
import { ManufacturerDashboardPage } from './pages/ManufacturerDashboardPage';
import { SupplierDashboardPage } from './pages/SupplierDashboardPage';
import { DistributorDashboardPage } from './pages/DistributorDashboardPage';
import { RetailerDashboardPage } from './pages/RetailerDashboardPage';
import { ProductRegistrationPage } from './pages/ProductRegistrationPage';
import { ProductManagementPage } from './pages/ProductManagementPage';
import { ProductTrackingPage } from './pages/ProductTrackingPage';
import { QRGeneratorPage } from './pages/QRGeneratorPage';
import { QRScannerPage } from './pages/QRScannerPage';
import { TransactionsPage } from './pages/TransactionsPage';
import { UserManagementPage } from './pages/UserManagementPage';
import { AnalyticsPage } from './pages/AnalyticsPage';

// Route Guard by Role
const RoleHomeRedirect = () => {
  const { user, isAuthenticated } = useAuth();
  if (!isAuthenticated || !user) {
    return <Navigate to="/login" replace />;
  }
  switch (user.role?.toUpperCase()) {
    case 'ADMIN':
      return <Navigate to="/admin" replace />;
    case 'MANUFACTURER':
      return <Navigate to="/manufacturer" replace />;
    case 'SUPPLIER':
      return <Navigate to="/supplier" replace />;
    case 'DISTRIBUTOR':
      return <Navigate to="/distributor" replace />;
    case 'RETAILER':
      return <Navigate to="/retailer" replace />;
    default:
      return <Navigate to="/verify" replace />;
  }
};

export default function App() {
  return (
    <Routes>
      {/* Public Pages */}
      <Route path="/login" element={<LoginPage />} />
      <Route path="/register" element={<RegisterPage />} />

      {/* Authenticated Dashboard Pages wrapped in App Layout */}
      <Route element={<Layout />}>
        <Route path="/" element={<RoleHomeRedirect />} />

        {/* Role Dashboards */}
        <Route path="/admin" element={<AdminDashboardPage />} />
        <Route path="/manufacturer" element={<ManufacturerDashboardPage />} />
        <Route path="/supplier" element={<SupplierDashboardPage />} />
        <Route path="/distributor" element={<DistributorDashboardPage />} />
        <Route path="/retailer" element={<RetailerDashboardPage />} />

        {/* Product & Blockchain Operations */}
        <Route path="/products" element={<ProductManagementPage />} />
        <Route path="/products/new" element={<ProductRegistrationPage />} />
        <Route path="/tracking" element={<ProductTrackingPage />} />
        <Route path="/qr/generate" element={<QRGeneratorPage />} />
        <Route path="/verify" element={<QRScannerPage />} />
        <Route path="/scan" element={<QRScannerPage />} />

        {/* Admin, Ledger & User Management */}
        <Route path="/transactions" element={<TransactionsPage />} />
        <Route path="/users" element={<UserManagementPage />} />
        <Route path="/analytics" element={<AnalyticsPage />} />
      </Route>

      {/* Fallback */}
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
