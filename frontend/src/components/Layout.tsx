import {
  BarChart3,
  CalendarCheck2,
  CalendarClock,
  ClipboardList,
  Clock3,
  FilePlus2,
  Hexagon,
  Inbox,
  LayoutDashboard,
  LogOut,
  Menu,
  Users,
  Wallet,
  X,
} from 'lucide-react';
import { motion } from 'motion/react';
import { useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

interface NavItem {
  to: string;
  label: string;
  icon: typeof LayoutDashboard;
}

const EMPLOYEE_NAV: NavItem[] = [
  { to: '/employee/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { to: '/employee/leave/new', label: 'Leave Request', icon: FilePlus2 },
  { to: '/employee/history', label: 'Attendance & History', icon: ClipboardList },
  { to: '/employee/payslip', label: 'Payslip Estimator', icon: Wallet },
];

const ADMIN_NAV: NavItem[] = [
  { to: '/admin/dashboard', label: 'Executive Analytics', icon: LayoutDashboard },
  { to: '/admin/attendance', label: 'Attendance CRUD', icon: CalendarCheck2 },
  { to: '/admin/approvals', label: 'Leave Approvals', icon: Inbox },
  { to: '/admin/directory', label: 'Employee & Shifts', icon: Users },
  { to: '/admin/reports', label: 'Workforce Reports', icon: BarChart3 },
];

const ROUTE_TITLES: Record<string, string> = {
  '/employee/dashboard': 'Employee Portal',
  '/employee/leave/new': 'Leave & Absence Request',
  '/employee/history': 'Attendance & Leave History',
  '/employee/payslip': 'Payslip & Overtime Estimator',
  '/admin/dashboard': 'Executive Analytics',
  '/admin/attendance': 'Attendance Management',
  '/admin/approvals': 'Leave Approval Center',
  '/admin/directory': 'Employee & Shift Directory',
  '/admin/reports': 'Advanced Workforce Reports',
};

export function Layout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [mobileOpen, setMobileOpen] = useState(false);

  if (!user) return null;

  const isAdmin = user.role === 'admin';
  const navItems = isAdmin ? ADMIN_NAV : EMPLOYEE_NAV;
  const portalLabel = isAdmin ? 'Employer Command Center' : 'Employee Portal';
  const pageTitle = ROUTE_TITLES[location.pathname] || portalLabel;

  const primaryAction = isAdmin
    ? { label: 'Log Attendance', to: '/admin/attendance' }
    : { label: 'Request Leave', to: '/employee/leave/new' };

  const handleLogout = () => {
    logout();
    navigate('/', { replace: true });
  };

  const sidebarContent = (
    <div className="flex flex-col h-full bg-[#0E1424] border-r border-slate-800/80">
      <div className="h-16 px-5 flex items-center justify-between border-b border-slate-800/80">
        <Link
          to={isAdmin ? '/admin/dashboard' : '/employee/dashboard'}
          className="flex items-center gap-2.5 text-white font-display font-bold text-lg tracking-tight whitespace-nowrap shrink-0"
          onClick={() => setMobileOpen(false)}
        >
          <span className="w-8 h-8 rounded-lg bg-gradient-to-br from-[#6366F1] to-[#06B6D4] text-white flex items-center justify-center shadow-[0_0_16px_rgba(6,182,212,0.3)] shrink-0">
            <Hexagon className="w-4 h-4" />
          </span>
          <span>GizeX</span>
        </Link>
        <button
          type="button"
          onClick={() => setMobileOpen(false)}
          className="lg:hidden p-1.5 rounded-md text-slate-400 hover:text-white hover:bg-slate-800"
          aria-label="Close navigation"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      <nav className="flex-1 px-3 py-5 space-y-1 overflow-y-auto" aria-label="Portal Navigation">
        {navItems.map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.to}
              to={item.to}
              onClick={() => setMobileOpen(false)}
              className={({ isActive }) =>
                `flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-colors whitespace-nowrap ${
                  isActive
                    ? 'bg-gradient-to-r from-[#6366F1]/25 to-[#06B6D4]/15 text-white border border-cyan-400/35'
                    : 'text-slate-300 hover:text-white hover:bg-slate-800/70 border border-transparent'
                }`
              }
            >
              <Icon className="w-4 h-4 shrink-0 text-[#06B6D4]" aria-hidden="true" />
              <span className="truncate">{item.label}</span>
            </NavLink>
          );
        })}
      </nav>

      <div className="p-4 border-t border-slate-800/80 space-y-3">
        <div className="min-w-0 space-y-1">
          <p className="text-sm font-semibold text-white truncate">{user.full_name}</p>
          <p className="text-xs text-slate-400 truncate">
            {isAdmin ? 'HR Command' : user.department}
            {user.employee_code ? ` · ${user.employee_code}` : ''}
          </p>
          <div className="flex items-center gap-1.5 text-xs text-slate-400 font-mono tabular-nums">
            <Clock3 className="w-3.5 h-3.5 text-[#06B6D4] shrink-0" />
            <span className="truncate">
              {user.shift_name} ({user.shift_start}–{user.shift_end})
            </span>
          </div>
        </div>
        <button
          type="button"
          onClick={handleLogout}
          className="w-full flex items-center justify-center gap-2 px-3 py-2 text-xs font-medium text-slate-200 bg-slate-800/90 hover:bg-slate-700 border border-slate-700 rounded-lg transition-colors whitespace-nowrap"
        >
          <LogOut className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          <span>Sign Out</span>
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex bg-[#090D16] text-slate-100 overflow-x-clip">
      <aside className="hidden lg:block w-64 shrink-0 sticky top-0 h-screen">{sidebarContent}</aside>

      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-black/65"
            onClick={() => setMobileOpen(false)}
            aria-hidden="true"
          />
          <div className="relative w-72 max-w-[85vw] h-full z-10">{sidebarContent}</div>
        </div>
      )}

      <div className="flex-1 min-w-0 flex flex-col">
        <header className="h-16 bg-[#0E1424]/90 backdrop-blur-xl border-b border-slate-800/80 px-3 sm:px-6 lg:px-8 flex items-center justify-between gap-3 sm:gap-6 sticky top-0 z-30">
          <div className="flex items-center gap-2 sm:gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="lg:hidden min-h-[44px] min-w-[44px] -ml-1.5 inline-flex items-center justify-center rounded-lg text-slate-300 hover:text-white hover:bg-slate-800"
              aria-label="Open navigation menu"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="flex items-center gap-2 text-sm min-w-0">
              <CalendarClock className="w-4 h-4 text-[#06B6D4] shrink-0 hidden sm:block" />
              <span className="text-slate-400 hidden sm:inline whitespace-nowrap">{portalLabel}</span>
              <span className="text-slate-600 hidden sm:inline" aria-hidden="true">
                /
              </span>
              <h1 className="font-display font-semibold text-white truncate text-sm sm:text-base">{pageTitle}</h1>
            </div>
          </div>

          <div className="flex items-center gap-2 sm:gap-3 shrink-0">
            <Link
              to={primaryAction.to}
              className="inline-flex items-center justify-center px-3 sm:px-4 min-h-[40px] sm:min-h-[36px] text-xs font-semibold text-white bg-gradient-to-r from-[#6366F1] to-[#06B6D4] hover:opacity-95 rounded-lg transition-opacity whitespace-nowrap shrink-0"
            >
              {primaryAction.label}
            </Link>
          </div>
        </header>

        <main className="flex-1 px-3 sm:px-6 lg:px-8 py-4 sm:py-6 max-w-[1400px] w-full mx-auto">
          <motion.div
            key={location.pathname}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
          >
            <Outlet />
          </motion.div>
        </main>
      </div>
    </div>
  );
}
