import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext.tsx';
import { StoreProvider } from './context/StoreContext.tsx';
import { AdminLayout } from './layouts/AdminLayout.tsx';
import { CustomerLayout } from './layouts/CustomerLayout.tsx';
import { AboutPage } from './pages/AboutPage.tsx';
import { ExplorePage } from './pages/ExplorePage.tsx';
import { HomePage } from './pages/HomePage.tsx';
import { LoginPage } from './pages/LoginPage.tsx';
import { ProductDetailPage } from './pages/ProductDetailPage.tsx';
import { AdminAccountingPage } from './pages/admin/AdminAccountingPage.tsx';
import { AdminAiInsightsPage } from './pages/admin/AdminAiInsightsPage.tsx';
import { AdminAnalyticsPage } from './pages/admin/AdminAnalyticsPage.tsx';
import { AdminBillingPage } from './pages/admin/AdminBillingPage.tsx';
import { AdminCustomersPage } from './pages/admin/AdminCustomersPage.tsx';
import { AdminDashboardPage } from './pages/admin/AdminDashboardPage.tsx';
import { AdminExpensesPage } from './pages/admin/AdminExpensesPage.tsx';
import { AdminGstPage } from './pages/admin/AdminGstPage.tsx';
import { AdminInventoryPage } from './pages/admin/AdminInventoryPage.tsx';
import { AdminPaymentsPage } from './pages/admin/AdminPaymentsPage.tsx';
import { AdminPurchasesPage } from './pages/admin/AdminPurchasesPage.tsx';
import { AdminRatesPage } from './pages/admin/AdminRatesPage.tsx';
import { AdminSuppliersPage } from './pages/admin/AdminSuppliersPage.tsx';

export default function App() {
  return (
    <AuthProvider>
      <StoreProvider>
        <BrowserRouter>
          <Routes>
            {/* Customer Storefront & Intelligent Discovery */}
            <Route element={<CustomerLayout />}>
              <Route path="/" element={<HomePage />} />
              <Route path="/explore" element={<ExplorePage />} />
              <Route path="/design/:id" element={<ProductDetailPage />} />
              <Route path="/about" element={<AboutPage />} />
              <Route path="/login" element={<LoginPage />} />
            </Route>

            {/* Protected Business Workspace */}
            <Route path="/admin" element={<AdminLayout />}>
              <Route index element={<AdminDashboardPage />} />
              <Route path="billing" element={<AdminBillingPage />} />
              <Route path="inventory" element={<AdminInventoryPage />} />
              <Route path="purchases" element={<AdminPurchasesPage />} />
              <Route path="customers" element={<AdminCustomersPage />} />
              <Route path="suppliers" element={<AdminSuppliersPage />} />
              <Route path="payments" element={<AdminPaymentsPage />} />
              <Route path="expenses" element={<AdminExpensesPage />} />
              <Route path="gst" element={<AdminGstPage />} />
              <Route path="accounting" element={<AdminAccountingPage />} />
              <Route path="rates" element={<AdminRatesPage />} />
              <Route path="analytics" element={<AdminAnalyticsPage />} />
              <Route path="ai" element={<AdminAiInsightsPage />} />
            </Route>

            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </BrowserRouter>
      </StoreProvider>
    </AuthProvider>
  );
}
