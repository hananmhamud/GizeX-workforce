import {
  ArrowLeft,
  Building2,
  Clock3,
  Hash,
  Hexagon,
  Lock,
  Mail,
  User as UserIcon,
} from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { extractApiError } from '../lib/api';

const DEPARTMENTS = ['Engineering', 'Product Design', 'Operations', 'Finance', 'People & HR'];
const SHIFTS = [
  { name: 'Morning Shift', detail: '09:00 – 17:00' },
  { name: 'Remote', detail: '09:30 – 18:00' },
  { name: 'Night Shift', detail: '22:00 – 06:00' },
];

export function LoginPage() {
  const { login, register } = useAuth();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();

  const initialTab = searchParams.get('tab') === 'register' ? 'register' : 'signin';
  const [mode, setMode] = useState<'signin' | 'register'>(initialTab);

  // Sign-in state
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');

  // Employee self-registration state
  const [regName, setRegName] = useState('');
  const [regEmail, setRegEmail] = useState('');
  const [regPassword, setRegPassword] = useState('');
  const [regDepartment, setRegDepartment] = useState('Engineering');
  const [regShift, setRegShift] = useState('Morning Shift');
  const [regCode, setRegCode] = useState('');

  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    const paramTab = searchParams.get('tab') === 'register' ? 'register' : 'signin';
    setMode(paramTab);
  }, [searchParams]);

  const switchMode = (next: 'signin' | 'register') => {
    setMode(next);
    setError('');
    if (next === 'register') {
      setSearchParams({ tab: 'register' });
    } else {
      setSearchParams({});
    }
  };

  const handleSignIn = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const user = await login(email.trim(), password);
      navigate(user.role === 'admin' ? '/admin/dashboard' : '/employee/dashboard', {
        replace: true,
      });
    } catch (err) {
      setError(extractApiError(err, 'Invalid email or password.'));
    } finally {
      setSubmitting(false);
    }
  };

  const handleEmployeeRegister = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      await register({
        full_name: regName.trim(),
        email: regEmail.trim(),
        password: regPassword,
        employee_code: regCode.trim() || undefined,
        department: regDepartment,
        shift_name: regShift,
      });
      navigate('/employee/dashboard', { replace: true });
    } catch (err) {
      setError(extractApiError(err, 'Unable to create employee account. Please check your details.'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#090D16] text-slate-100 flex flex-col justify-center py-8 px-4 sm:px-6 lg:px-8">
      <div className="sm:mx-auto sm:w-full sm:max-w-lg">
        <Link
          to="/"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-400 hover:text-white mb-4"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>Back to GizeX Home</span>
        </Link>

        <div className="flex items-center gap-2.5">
          <span className="w-10 h-10 rounded-xl bg-gradient-to-br from-[#6366F1] to-[#06B6D4] text-white flex items-center justify-center shadow-[0_0_20px_rgba(6,182,212,0.3)]">
            <Hexagon className="w-5 h-5" />
          </span>
          <span className="font-display font-bold text-2xl tracking-tight text-white">GizeX</span>
        </div>
        <h1 className="mt-3 text-2xl font-display font-bold text-white">
          {mode === 'signin' ? 'Workspace Access' : 'Employee Onboarding'}
        </h1>
        <p className="mt-1 text-sm text-slate-400">
          {mode === 'signin'
            ? 'Access your Employee Portal or Employer / HR Command Center'
            : 'Register with your email and shift to enter the Employee Portal'}
        </p>
      </div>

      <div className="mt-5 sm:mx-auto sm:w-full sm:max-w-lg">
        <div className="bg-[rgba(30,41,59,0.55)] backdrop-blur-xl border border-slate-700/70 rounded-2xl p-5 sm:p-7">
          {/* Subtle Mode Switcher (non-gradient so the primary submit CTA remains singular) */}
          <div className="grid grid-cols-2 border-b border-slate-700/80 mb-5">
            <button
              type="button"
              onClick={() => switchMode('signin')}
              className={`pb-3 text-xs sm:text-sm font-semibold border-b-2 transition-colors whitespace-nowrap ${
                mode === 'signin'
                  ? 'border-[#06B6D4] text-white'
                  : 'border-transparent text-slate-400 hover:text-slate-200'
              }`}
            >
              Account Login
            </button>
            <button
              type="button"
              onClick={() => switchMode('register')}
              className={`pb-3 text-xs sm:text-sm font-semibold border-b-2 transition-colors whitespace-nowrap ${
                mode === 'register'
                  ? 'border-[#06B6D4] text-white'
                  : 'border-transparent text-slate-400 hover:text-slate-200'
              }`}
            >
              Create Employee Account
            </button>
          </div>

          {error && (
            <div
              role="alert"
              className="mb-5 p-3.5 rounded-lg bg-rose-500/15 border border-rose-500/30 text-sm text-rose-200"
            >
              {error}
            </div>
          )}

          {mode === 'signin' ? (
            <form onSubmit={handleSignIn} className="space-y-4">
              <div>
                <label htmlFor="login-email" className="block text-sm font-medium text-slate-300 mb-1.5">
                  Email Address
                </label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    id="login-email"
                    type="email"
                    required
                    autoComplete="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="name@company.com"
                    className="w-full min-h-[44px] pl-10 pr-3.5 py-2.5 text-sm bg-[#090D16] text-white border border-slate-700 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#06B6D4] focus:border-[#06B6D4]"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="login-password" className="block text-sm font-medium text-slate-300 mb-1.5">
                  Password
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    id="login-password"
                    type="password"
                    required
                    autoComplete="current-password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Enter your password"
                    className="w-full min-h-[44px] pl-10 pr-3.5 py-2.5 text-sm bg-[#090D16] text-white border border-slate-700 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#06B6D4] focus:border-[#06B6D4]"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="w-full min-h-[44px] py-2.5 px-4 bg-gradient-to-r from-[#6366F1] to-[#06B6D4] hover:opacity-95 disabled:opacity-60 text-white text-sm font-semibold rounded-lg transition-opacity"
              >
                {submitting ? 'Signing in...' : 'Sign In'}
              </button>
            </form>
          ) : (
            <form onSubmit={handleEmployeeRegister} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="sm:col-span-2">
                  <label htmlFor="reg-name" className="block text-sm font-medium text-slate-300 mb-1.5">
                    Full Name
                  </label>
                  <div className="relative">
                    <UserIcon className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      id="reg-name"
                      type="text"
                      required
                      value={regName}
                      onChange={(e) => setRegName(e.target.value)}
                      placeholder="Jordan Alvarez"
                      className="w-full min-h-[44px] pl-10 pr-3.5 py-2.5 text-sm bg-[#090D16] text-white border border-slate-700 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#06B6D4]"
                    />
                  </div>
                </div>

                <div className="sm:col-span-2">
                  <label htmlFor="reg-email" className="block text-sm font-medium text-slate-300 mb-1.5">
                    Email Address
                  </label>
                  <div className="relative">
                    <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      id="reg-email"
                      type="email"
                      required
                      autoComplete="email"
                      value={regEmail}
                      onChange={(e) => setRegEmail(e.target.value)}
                      placeholder="jordan@company.com"
                      className="w-full min-h-[44px] pl-10 pr-3.5 py-2.5 text-sm bg-[#090D16] text-white border border-slate-700 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#06B6D4]"
                    />
                  </div>
                </div>

                <div>
                  <label htmlFor="reg-dept" className="block text-sm font-medium text-slate-300 mb-1.5">
                    Department
                  </label>
                  <div className="relative">
                    <Building2 className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <select
                      id="reg-dept"
                      value={regDepartment}
                      onChange={(e) => setRegDepartment(e.target.value)}
                      className="w-full min-h-[44px] pl-10 pr-3.5 py-2.5 text-sm bg-[#090D16] text-white border border-slate-700 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#06B6D4]"
                    >
                      {DEPARTMENTS.map((d) => (
                        <option key={d} value={d}>
                          {d}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div>
                  <label htmlFor="reg-shift" className="block text-sm font-medium text-slate-300 mb-1.5">
                    Assigned Shift
                  </label>
                  <div className="relative">
                    <Clock3 className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <select
                      id="reg-shift"
                      value={regShift}
                      onChange={(e) => setRegShift(e.target.value)}
                      className="w-full min-h-[44px] pl-10 pr-3.5 py-2.5 text-sm bg-[#090D16] text-white border border-slate-700 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#06B6D4]"
                    >
                      {SHIFTS.map((s) => (
                        <option key={s.name} value={s.name}>
                          {s.name} ({s.detail})
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div>
                  <label htmlFor="reg-password" className="block text-sm font-medium text-slate-300 mb-1.5">
                    Password
                  </label>
                  <div className="relative">
                    <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      id="reg-password"
                      type="password"
                      required
                      minLength={6}
                      autoComplete="new-password"
                      value={regPassword}
                      onChange={(e) => setRegPassword(e.target.value)}
                      placeholder="Min 6 characters"
                      className="w-full min-h-[44px] pl-10 pr-3.5 py-2.5 text-sm bg-[#090D16] text-white border border-slate-700 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#06B6D4]"
                    />
                  </div>
                </div>

                <div>
                  <label htmlFor="reg-code" className="block text-sm font-medium text-slate-300 mb-1.5">
                    Employee Code (Optional)
                  </label>
                  <div className="relative">
                    <Hash className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      id="reg-code"
                      type="text"
                      value={regCode}
                      onChange={(e) => setRegCode(e.target.value)}
                      placeholder="Auto-generated"
                      className="w-full min-h-[44px] pl-10 pr-3.5 py-2.5 text-sm font-mono bg-[#090D16] text-white border border-slate-700 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#06B6D4]"
                    />
                  </div>
                </div>
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="w-full min-h-[44px] py-2.5 px-4 bg-gradient-to-r from-[#6366F1] to-[#06B6D4] hover:opacity-95 disabled:opacity-60 text-white text-sm font-semibold rounded-lg transition-opacity"
              >
                {submitting ? 'Creating Account...' : 'Register & Enter Portal'}
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
