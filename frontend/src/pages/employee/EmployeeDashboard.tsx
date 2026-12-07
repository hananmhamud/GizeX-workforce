import {
  CalendarCheck,
  Clock,
  LogIn,
  LogOut,
  Megaphone,
  Palmtree,
  Timer,
} from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { StatusBadge } from '../../components/StatusBadge';
import { api, extractApiError } from '../../lib/api';
import type { Announcement, AttendanceRecord, LeaveRequest, User } from '../../types';

interface DashboardResponse {
  profile: User;
  todayAttendance: AttendanceRecord | null;
  metrics: {
    punctualityScore: number;
    leaveBalance: number;
    monthWorkedHours: number;
    monthOvertimeHours: number;
    pendingRequests: number;
  };
  recentLeaves: LeaveRequest[];
  announcements: Announcement[];
}

function computeElapsedTimer(clockIn: string | null | undefined, now: Date): string {
  if (!clockIn) return '00:00:00';
  const [hh, mm, ss] = clockIn.split(':').map(Number);
  if (Number.isNaN(hh) || Number.isNaN(mm)) return '00:00:00';
  const start = new Date(now);
  start.setHours(hh, mm, ss || 0, 0);
  let diffSec = Math.floor((now.getTime() - start.getTime()) / 1000);
  if (diffSec < 0) diffSec = 0;
  const h = Math.floor(diffSec / 3600);
  const m = Math.floor((diffSec % 3600) / 60);
  const s = diffSec % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export function EmployeeDashboard() {
  const [data, setData] = useState<DashboardResponse | null>(null);
  const [now, setNow] = useState(() => new Date());
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState(false);
  const [error, setError] = useState('');
  const [statusMessage, setStatusMessage] = useState('');

  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(id);
  }, []);

  const loadDashboard = useCallback(async () => {
    try {
      const res = await api.get<DashboardResponse>('/employee/dashboard');
      setData(res.data);
      setError('');
    } catch (err) {
      setError(extractApiError(err, 'Unable to load dashboard.'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  const handleClockIn = async () => {
    setActionLoading(true);
    setError('');
    setStatusMessage('');
    try {
      await api.post('/employee/clock-in');
      setStatusMessage('Clock-in recorded for today.');
      await loadDashboard();
    } catch (err) {
      setError(extractApiError(err, 'Unable to clock in.'));
    } finally {
      setActionLoading(false);
    }
  };

  const handleClockOut = async () => {
    setActionLoading(true);
    setError('');
    setStatusMessage('');
    try {
      await api.post('/employee/clock-out');
      setStatusMessage('Clock-out saved. Worked and overtime hours updated.');
      await loadDashboard();
    } catch (err) {
      setError(extractApiError(err, 'Unable to clock out.'));
    } finally {
      setActionLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="space-y-6">
        <div className="h-44 bg-[#1E293B] border border-slate-700/70 rounded-xl animate-pulse" />
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-28 bg-[#1E293B] border border-slate-700/70 rounded-xl animate-pulse" />
          ))}
        </div>
      </div>
    );
  }

  if (!data) {
    return (
      <div className="p-6 bg-[#1E293B] border border-rose-500/40 rounded-xl text-sm text-rose-200">
        {error || 'Dashboard unavailable.'}
      </div>
    );
  }

  const { profile, todayAttendance, metrics, recentLeaves, announcements } = data;
  const isClockedIn = Boolean(todayAttendance?.clock_in && !todayAttendance?.clock_out);
  const isCompletedToday = Boolean(todayAttendance?.clock_in && todayAttendance?.clock_out);
  const isOnLeaveToday = todayAttendance?.status === 'On Leave';

  const elapsedDisplay = isClockedIn
    ? computeElapsedTimer(todayAttendance?.clock_in, now)
    : isCompletedToday && todayAttendance
    ? `${Math.floor(todayAttendance.worked_minutes / 60)}h ${todayAttendance.worked_minutes % 60}m`
    : '00:00:00';

  const punctualityRingRadius = 22;
  const punctualityCircumference = 2 * Math.PI * punctualityRingRadius;
  const punctualityDashOffset =
    punctualityCircumference * (1 - Math.min(100, Math.max(0, metrics.punctualityScore)) / 100);

  return (
    <div className="space-y-6">
      {error && (
        <div role="alert" className="p-3.5 rounded-lg bg-rose-500/15 border border-rose-500/30 text-sm text-rose-200">
          {error}
        </div>
      )}
      {statusMessage && (
        <div role="status" className="p-3.5 rounded-lg bg-emerald-500/15 border border-emerald-500/30 text-sm text-emerald-200">
          {statusMessage}
        </div>
      )}

      {/* Live Digital Clock & One-Click Clock-In/Out Hero Panel */}
      <div className="bg-[rgba(30,41,59,0.55)] backdrop-blur-xl border border-slate-700/60 rounded-2xl p-4 sm:p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-5 sm:gap-6">
        <div className="space-y-2 min-w-0">
          <p className="text-xs font-medium text-[#06B6D4]">
            {profile.department} · {profile.shift_name} ({profile.shift_start} – {profile.shift_end})
          </p>
          <div className="flex flex-wrap items-baseline gap-2 sm:gap-4">
            <span className="font-mono text-3xl sm:text-5xl font-bold text-white tabular-nums tracking-tight">
              {now.toLocaleTimeString('en-US', { hour12: false })}
            </span>
            <span className="text-xs sm:text-sm text-slate-400">
              {now.toLocaleDateString('en-US', {
                weekday: 'long',
                month: 'short',
                day: 'numeric',
                year: 'numeric',
              })}
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-3 sm:gap-4 text-xs text-slate-300 pt-1 tabular-nums">
            <span>
              Today&apos;s Status:{' '}
              {todayAttendance ? <StatusBadge status={todayAttendance.status} /> : <span className="text-slate-400">Not Clocked In</span>}
            </span>
            {todayAttendance?.clock_in && (
              <span className="font-mono text-slate-300">In: {todayAttendance.clock_in}</span>
            )}
            {todayAttendance?.clock_out && (
              <span className="font-mono text-slate-300">Out: {todayAttendance.clock_out}</span>
            )}
          </div>
        </div>

        <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 sm:gap-4 bg-[#090D16]/85 border border-slate-700/70 rounded-xl p-4">
          <div className="px-1 sm:px-2">
            <p className="text-xs text-slate-400">Active Shift Timer</p>
            <p className="mt-0.5 font-mono text-2xl font-bold text-[#10B981] tabular-nums">
              {elapsedDisplay}
            </p>
          </div>

          {!todayAttendance?.clock_in && !isOnLeaveToday && (
            <button
              type="button"
              disabled={actionLoading}
              onClick={handleClockIn}
              className="w-full sm:w-auto min-h-[44px] inline-flex items-center justify-center gap-2 px-5 py-3 text-sm font-semibold text-slate-950 bg-[#10B981] hover:bg-emerald-400 disabled:opacity-60 rounded-lg transition-colors whitespace-nowrap"
            >
              <LogIn className="w-4 h-4" />
              <span>{actionLoading ? 'Recording...' : 'Clock In Now'}</span>
            </button>
          )}

          {isClockedIn && (
            <button
              type="button"
              disabled={actionLoading}
              onClick={handleClockOut}
              className="w-full sm:w-auto min-h-[44px] inline-flex items-center justify-center gap-2 px-5 py-3 text-sm font-semibold text-slate-950 bg-[#F59E0B] hover:bg-amber-400 disabled:opacity-60 rounded-lg transition-colors whitespace-nowrap"
            >
              <LogOut className="w-4 h-4" />
              <span>{actionLoading ? 'Saving...' : 'Clock Out'}</span>
            </button>
          )}

          {isCompletedToday && (
            <div className="px-4 py-2.5 text-center text-xs font-semibold text-emerald-300 bg-emerald-500/15 border border-emerald-500/30 rounded-lg whitespace-nowrap">
              Shift Completed
            </div>
          )}

          {isOnLeaveToday && (
            <div className="px-4 py-2.5 text-center text-xs font-semibold text-indigo-300 bg-indigo-500/15 border border-indigo-500/30 rounded-lg whitespace-nowrap">
              Approved On Leave
            </div>
          )}
        </div>
      </div>

      {/* KPI Metrics */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-[rgba(30,41,59,0.55)] backdrop-blur-xl border border-slate-700/60 rounded-2xl p-5 flex items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-1.5 text-xs font-medium text-slate-400">
              <CalendarCheck className="w-4 h-4 text-[#10B981]" />
              <span>Monthly Punctuality</span>
            </div>
            <p className="mt-2.5 text-3xl font-display font-bold text-white tabular-nums">
              {metrics.punctualityScore.toFixed(1)}%
            </p>
            <p className="mt-1 text-xs text-slate-400">On-time &amp; leave rate</p>
          </div>
          <svg className="w-14 h-14 -rotate-90 shrink-0" viewBox="0 0 56 56" aria-hidden="true">
            <circle cx="28" cy="28" r={punctualityRingRadius} fill="none" stroke="#1E293B" strokeWidth="6" />
            <circle
              cx="28"
              cy="28"
              r={punctualityRingRadius}
              fill="none"
              stroke="#10B981"
              strokeWidth="6"
              strokeLinecap="round"
              strokeDasharray={punctualityCircumference}
              strokeDashoffset={punctualityDashOffset}
            />
          </svg>
        </div>

        <div className="bg-[rgba(30,41,59,0.55)] backdrop-blur-xl border border-slate-700/60 rounded-2xl p-5">
          <div className="flex items-center justify-between text-xs font-medium text-slate-400">
            <span>Paid Leave Balance</span>
            <Palmtree className="w-4 h-4 text-[#06B6D4]" />
          </div>
          <p className="mt-3 text-3xl font-display font-bold text-white tabular-nums">
            {metrics.leaveBalance} <span className="text-sm font-normal text-slate-400">days</span>
          </p>
          <p className="mt-1 text-xs text-slate-400">Remaining annual quota</p>
        </div>

        <div className="bg-[rgba(30,41,59,0.55)] backdrop-blur-xl border border-slate-700/60 rounded-2xl p-5">
          <div className="flex items-center justify-between text-xs font-medium text-slate-400">
            <span>Hours Worked (Month)</span>
            <Timer className="w-4 h-4 text-[#6366F1]" />
          </div>
          <p className="mt-3 text-3xl font-display font-bold text-white tabular-nums">
            {metrics.monthWorkedHours.toFixed(1)}h
          </p>
          <p className="mt-1 text-xs text-slate-400 tabular-nums">
            {metrics.monthOvertimeHours.toFixed(1)}h overtime logged
          </p>
        </div>

        <div className="bg-[rgba(30,41,59,0.55)] backdrop-blur-xl border border-slate-700/60 rounded-2xl p-5">
          <div className="flex items-center justify-between text-xs font-medium text-slate-400">
            <span>Pending Leaves</span>
            <Clock className="w-4 h-4 text-[#F59E0B]" />
          </div>
          <p className="mt-3 text-3xl font-display font-bold text-white tabular-nums">
            {metrics.pendingRequests}
          </p>
          <Link
            to="/employee/leave/new"
            className="mt-1 inline-block text-xs font-semibold text-[#06B6D4] hover:text-cyan-300"
          >
            Submit new request
          </Link>
        </div>
      </div>

      {/* Announcements & Recent Requests */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="bg-[rgba(30,41,59,0.55)] backdrop-blur-xl border border-slate-700/60 rounded-2xl p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="font-display font-semibold text-base text-white">Company Announcements</h3>
            <Megaphone className="w-4 h-4 text-[#06B6D4]" />
          </div>

          {announcements.length === 0 ? (
            <p className="text-sm text-slate-400 py-4">No company announcements right now.</p>
          ) : (
            <div className="space-y-3">
              {announcements.map((a) => (
                <div
                  key={a.id}
                  className="p-3.5 rounded-xl bg-[#090D16]/80 border border-slate-700/70 space-y-1.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <h4 className="text-sm font-semibold text-white">{a.title}</h4>
                    {a.priority === 'Important' && (
                      <span className="text-[11px] font-semibold text-[#F59E0B] whitespace-nowrap">
                        Important
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-slate-300 leading-relaxed">{a.message}</p>
                  <p className="text-[11px] text-slate-500 font-mono">
                    {a.created_at.slice(0, 10)}
                  </p>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="lg:col-span-2 bg-[rgba(30,41,59,0.55)] backdrop-blur-xl border border-slate-700/60 rounded-2xl overflow-hidden flex flex-col">
          <div className="px-5 py-4 border-b border-slate-700/70 flex items-center justify-between gap-4">
            <div>
              <h3 className="font-display font-semibold text-base text-white">Recent Leave Requests</h3>
              <p className="text-xs text-slate-400 mt-0.5">Approval decisions and manager feedback</p>
            </div>
            <Link
              to="/employee/history"
              className="text-xs font-semibold text-indigo-400 hover:text-indigo-300 whitespace-nowrap"
            >
              Full history
            </Link>
          </div>

          {recentLeaves.length === 0 ? (
            <div className="p-10 text-center flex-1 flex flex-col items-center justify-center">
              <p className="text-sm font-medium text-white">No leave requests submitted</p>
              <p className="text-xs text-slate-400 mt-1 max-w-sm">
                Submit Sick Leave, Annual Leave, or Emergency Absence requests with supporting PDFs or receipts.
              </p>
              <Link
                to="/employee/leave/new"
                className="mt-4 px-4 py-2 text-xs font-semibold text-white bg-[#6366F1] hover:bg-indigo-500 rounded-lg"
              >
                Request Leave
              </Link>
            </div>
          ) : (
            <>
              <div className="sm:hidden divide-y divide-slate-700/60">
                {recentLeaves.map((req) => (
                  <div key={req.id} className="p-4 space-y-2">
                    <div className="flex items-center justify-between gap-3">
                      <span className="text-sm font-semibold text-white">{req.leave_type}</span>
                      <StatusBadge status={req.status} />
                    </div>
                    <p className="font-mono text-xs text-slate-300 tabular-nums">
                      {req.start_date}
                      {req.end_date !== req.start_date ? ` – ${req.end_date}` : ''} ({req.total_days}d)
                    </p>
                    <p className="text-xs text-slate-400">
                      {req.admin_comment || 'Pending HR review'}
                    </p>
                  </div>
                ))}
              </div>
              <div className="hidden sm:block overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="bg-[#0F172A]/60 border-b border-slate-700/70 text-xs font-medium text-slate-400">
                    <tr>
                      <th className="px-5 py-3">Type</th>
                      <th className="px-5 py-3">Dates</th>
                      <th className="px-5 py-3">Status</th>
                      <th className="px-5 py-3">Manager Feedback</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-700/60">
                    {recentLeaves.map((req) => (
                      <tr key={req.id} className="hover:bg-slate-800/50">
                        <td className="px-5 py-3 font-medium text-white whitespace-nowrap">
                          {req.leave_type}
                        </td>
                        <td className="px-5 py-3 font-mono text-xs text-slate-300 tabular-nums whitespace-nowrap">
                          {req.start_date}
                          {req.end_date !== req.start_date ? ` – ${req.end_date}` : ''} ({req.total_days}d)
                        </td>
                        <td className="px-5 py-3">
                          <StatusBadge status={req.status} />
                        </td>
                        <td className="px-5 py-3 text-xs text-slate-400 max-w-xs truncate">
                          {req.admin_comment || 'Pending HR review'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
