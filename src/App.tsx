import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { ErrorBoundary } from './components/ErrorBoundary';
import { AuthProvider } from './context/AuthContext';
import { ToastProvider } from './context/ToastContext';
import { LandingPage } from './pages/LandingPage';
import { LoginPage } from './pages/LoginPage';
import { PublicRestaurantPage } from './pages/PublicRestaurantPage';
import { DashboardPage } from './pages/DashboardPage';
import { WaiterDashboardPage } from './pages/WaiterDashboardPage';
import { SuperAdminPage } from './pages/SuperAdminPage';

export default function App() {
  return (
    <ErrorBoundary>
      <AuthProvider>
        <ToastProvider>
          <BrowserRouter>
            <Routes>
              <Route path="/" element={<LandingPage />} />
              <Route path="/login" element={<LoginPage />} />
              <Route path="/r/:slug" element={<PublicRestaurantPage />} />
              <Route path="/dashboard" element={<DashboardPage />} />
              <Route path="/waiter" element={<WaiterDashboardPage />} />
              <Route path="/admin" element={<SuperAdminPage />} />
              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </BrowserRouter>
        </ToastProvider>
      </AuthProvider>
    </ErrorBoundary>
  );
}
