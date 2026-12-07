import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { Layout } from './components/Layout';
import { ProtectedRoute } from './components/ProtectedRoute';
import { AuthProvider, useAuth } from './context/AuthContext';
import { AdminAttendancePage } from './pages/admin/AdminAttendancePage';
import { AdminDashboard } from './pages/admin/AdminDashboard';
import { AdminReportsPage } from './pages/admin/AdminReportsPage';
import { EmployeeDirectoryPage } from './pages/admin/EmployeeDirectoryPage';
import { LeaveApprovalsPage } from './pages/admin/LeaveApprovalsPage';
import { EmployeeDashboard } from './pages/employee/EmployeeDashboard';
import { MyHistoryPage } from './pages/employee/MyHistoryPage';
import { ProfilePayslipPage } from './pages/employee/ProfilePayslipPage';
import { SubmitLeavePage } from './pages/employee/SubmitLeavePage';
import { LandingPage } from './pages/LandingPage';
import { LoginPage } from './pages/LoginPage';
import { RegisterPage } from './pages/RegisterPage';

function FallbackRedirect() {
  const { isAuthenticated, user } = useAuth();
  if (!isAuthenticated || !user) {
    return <Navigate to="/" replace />;
  }
  return (
    <Navigate
      to={user.role === 'admin' ? '/admin/dashboard' : '/employee/dashboard'}
      replace
    />
  );
}

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/" element={<LandingPage />} />
          <Route path="/login" element={<LoginPage />} />
          <Route path="/register" element={<RegisterPage />} />

          {/* Employee Portal */}
          <Route element={<ProtectedRoute allowedRoles={['employee']} />}>
            <Route element={<Layout />}>
              <Route path="/employee/dashboard" element={<EmployeeDashboard />} />
              <Route path="/employee/leave/new" element={<SubmitLeavePage />} />
              <Route path="/employee/history" element={<MyHistoryPage />} />
              <Route path="/employee/payslip" element={<ProfilePayslipPage />} />
            </Route>
          </Route>

          {/* Employer / HR Admin Portal */}
          <Route element={<ProtectedRoute allowedRoles={['admin']} />}>
            <Route element={<Layout />}>
              <Route path="/admin/dashboard" element={<AdminDashboard />} />
              <Route path="/admin/attendance" element={<AdminAttendancePage />} />
              <Route path="/admin/approvals" element={<LeaveApprovalsPage />} />
              <Route path="/admin/directory" element={<EmployeeDirectoryPage />} />
              <Route path="/admin/reports" element={<AdminReportsPage />} />
            </Route>
          </Route>

          <Route path="*" element={<FallbackRedirect />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}
