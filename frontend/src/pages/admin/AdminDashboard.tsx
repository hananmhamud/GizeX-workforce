import { CalendarOff, Clock, Inbox, Megaphone, Plus, Trash2, Users } from 'lucide-react';
import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { StatusBadge } from '../../components/StatusBadge';
import { api, extractApiError } from '../../lib/api';
import type { Announcement, AttendanceStatus } from '../../types';

interface AdminDashboardData {
  summary: {
    totalActiveEmployees: number;
    clockedInToday: number;
    lateToday: number;
    onLeaveToday: number;
    absentToday: number;
    pendingLeavesCount: number;
  };
  whoIsInToday: Array<{
    user_id: number;
    clock_in: string | null;
    clock_out: string | null;
    status: AttendanceStatus;
    late_minutes: number;
    full_name: string;
    department: string;
    shift_name: string;
  }>;
  dailyTrend: Array<{
    date: string;
    Present: number;
    Late: number;
    Absent: number;
    OnLeave: number;
  }>;
  departmentPunctuality: Array<{ department: string; punctuality: number }>;
  pendingAlerts: Array<{
    id: number;
    leave_type: string;
    start_date: string;
    end_date: string;
    total_days: number;
    employee_name: string;
    department: string;
  }>;
  announcements: Announcement[];
}

export function AdminDashboard() {
  const [data, setData] = useState<AdminDashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [annTitle, setAnnTitle] = useState('');
  const [annMessage, setAnnMessage] = useState('');
  const [annPriority, setAnnPriority] = useState<'Normal' | 'Important'>('Normal');
  const [postingAnn, setPostingAnn] = useState(false);

  const loadDashboard = useCallback(async () => {
    try {
      const res = await api.get<AdminDashboardData>('/admin/dashboard');
      setData(res.data);
      setError('');
    } catch (err) {
      setError(extractApiError(err, 'Unable to load executive analytics.'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  const handleCreateAnnouncement = async (e: FormEvent) => {
    e.preventDefault();
    if (!annTitle.trim() || !annMessage.trim()) return;
    setPostingAnn(true);
    try {
      await api.post('/admin/announcements', {
        title: annTitle,
        message: annMessage,
        priority: annPriority,
      });
      setAnnTitle('');
      setAnnMessage('');
      setAnnPriority('Normal');
      await loadDashboard();
    } catch (err) {
      setError(extractApiError(err, 'Failed to publish announcement.'));
    } finally {
      setPostingAnn(false);
    }
  };

  const handleDeleteAnnouncement = async (id: number) => {
    try {
      await api.delete(`/admin/announcements/${id}`);
      await loadDashboard();
    } catch (err) {
      setError(extractApiError(err, 'Failed to remove announcement.'));
    }
  };

  if (loading) {
    return (
      <div className="space-y-6">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-28 bg-[#1E293B] border border-slate-700/70 rounded-xl animate-pulse" />
          ))}
        </div>
        <div className="h-80 bg-[#1E293B] border border-slate-700/70 rounded-xl animate-pulse" />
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

  const { summary, whoIsInToday, dailyTrend, departmentPunctuality, pendingAlerts, announcements } =
    data;

  return (
    <div className="space-y-6">
      {error && (
        <div className="p-3.5 rounded-lg bg-rose-500/15 border border-rose-500/30 text-sm text-rose-200">
          {error}
        </div>
      )}

      {/* Executive KPIs */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-[rgba(30,41,59,0.55)] backdrop-blur-xl border border-slate-700/60 rounded-2xl p-5">
          <div className="flex items-center justify-between text-xs font-medium text-slate-400">
            <span>Who Is In Today</span>
            <Users className="w-4 h-4 text-emerald-400" />
          </div>
          <p className="mt-3 text-3xl font-display font-bold text-white tabular-nums">
            {summary.clockedInToday}{' '}
            <span className="text-sm font-normal text-slate-400">/ {summary.totalActiveEmployees}</span>
          </p>
          <p className="mt-1 text-xs text-slate-400">Active staff clocked in</p>
        </div>

        <div className="bg-[rgba(30,41,59,0.55)] backdrop-blur-xl border border-slate-700/60 rounded-2xl p-5">
          <div className="flex items-center justify-between text-xs font-medium text-slate-400">
            <span>Late Arrivals Today</span>
            <Clock className="w-4 h-4 text-amber-400" />
          </div>
          <p className="mt-3 text-3xl font-display font-bold text-amber-300 tabular-nums">
            {summary.lateToday}
          </p>
          <p className="mt-1 text-xs text-slate-400">Beyond shift grace window</p>
        </div>

        <div className="bg-[rgba(30,41,59,0.55)] backdrop-blur-xl border border-slate-700/60 rounded-2xl p-5">
          <div className="flex items-center justify-between text-xs font-medium text-slate-400">
            <span>On Leave Today</span>
            <CalendarOff className="w-4 h-4 text-indigo-400" />
          </div>
          <p className="mt-3 text-3xl font-display font-bold text-white tabular-nums">
            {summary.onLeaveToday}
          </p>
          <p className="mt-1 text-xs text-slate-400 tabular-nums">
            {summary.absentToday} unexcused absent
          </p>
        </div>

        <div className="bg-[rgba(30,41,59,0.55)] backdrop-blur-xl border border-slate-700/60 rounded-2xl p-5">
          <div className="flex items-center justify-between text-xs font-medium text-slate-400">
            <span>Pending Approvals</span>
            <Inbox className="w-4 h-4 text-[#6366F1]" />
          </div>
          <p className="mt-3 text-3xl font-display font-bold text-white tabular-nums">
            {summary.pendingLeavesCount}
          </p>
          <Link
            to="/admin/approvals"
            className="mt-1 inline-block text-xs font-semibold text-indigo-400 hover:text-indigo-300"
          >
            Review requests
          </Link>
        </div>
      </div>

      {/* Charts Row */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 bg-[rgba(30,41,59,0.55)] backdrop-blur-xl border border-slate-700/60 rounded-2xl p-4 sm:p-5 min-w-0">
          <div className="mb-4">
            <h3 className="font-display font-semibold text-base text-white">
              Workforce Attendance &amp; Absenteeism Trend
            </h3>
            <p className="text-xs text-slate-400 mt-0.5">Recent daily distribution across shifts</p>
          </div>
          <div className="h-64 sm:h-72 min-w-0">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={dailyTrend} margin={{ top: 8, right: 12, left: -16, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#334155" vertical={false} />
                <XAxis
                  dataKey="date"
                  tick={{ fontSize: 11, fill: '#94A3B8' }}
                  tickFormatter={(val: string) => val.slice(5)}
                />
                <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#94A3B8' }} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#090D16',
                    borderColor: '#334155',
                    color: '#F8FAFC',
                    fontSize: '12px',
                  }}
                />
                <Legend wrapperStyle={{ fontSize: '12px', color: '#CBD5E1' }} />
                <Bar dataKey="Present" stackId="a" fill="#10B981" />
                <Bar dataKey="Late" stackId="a" fill="#F59E0B" />
                <Bar dataKey="OnLeave" name="On Leave" stackId="a" fill="#06B6D4" />
                <Bar dataKey="Absent" stackId="a" fill="#EF4444" radius={[3, 3, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="bg-[rgba(30,41,59,0.55)] backdrop-blur-xl border border-slate-700/60 rounded-2xl p-5 flex flex-col">
          <div className="mb-4">
            <h3 className="font-display font-semibold text-base text-white">
              Department Punctuality
            </h3>
            <p className="text-xs text-slate-400 mt-0.5">On-time percentage by department</p>
          </div>
          <div className="space-y-4 flex-1">
            {departmentPunctuality.map((dept) => (
              <div key={dept.department} className="space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-medium text-slate-200">{dept.department}</span>
                  <span className="font-mono font-semibold text-white tabular-nums">
                    {dept.punctuality.toFixed(1)}%
                  </span>
                </div>
                <div className="h-2 bg-[#0F172A] rounded-full overflow-hidden">
                  <div
                    className={`h-full rounded-full ${
                      dept.punctuality >= 85
                        ? 'bg-emerald-500'
                        : dept.punctuality >= 70
                        ? 'bg-amber-500'
                        : 'bg-rose-500'
                    }`}
                    style={{ width: `${Math.min(100, dept.punctuality)}%` }}
                  />
                </div>
              </div>
            ))}
          </div>

          {pendingAlerts.length > 0 && (
            <div className="mt-6 pt-4 border-t border-slate-700/70 space-y-2">
              <p className="text-xs font-semibold text-amber-300">Pending Action Alerts</p>
              {pendingAlerts.slice(0, 3).map((al) => (
                <Link
                  key={al.id}
                  to="/admin/approvals"
                  className="block p-2.5 rounded-lg bg-[#0F172A]/80 hover:bg-[#0F172A] border border-slate-700/70 text-xs"
                >
                  <span className="font-medium text-white">{al.employee_name}</span>
                  <span className="text-slate-400">
                    {' '}
                    · {al.leave_type} ({al.total_days}d)
                  </span>
                </Link>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Who Is In Today + Company Announcements */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 bg-[rgba(30,41,59,0.55)] backdrop-blur-xl border border-slate-700/60 rounded-2xl overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-700/70 flex items-center justify-between">
            <div>
              <h3 className="font-display font-semibold text-base text-white">
                Today&apos;s Workforce Roster
              </h3>
              <p className="text-xs text-slate-400 mt-0.5">Live check-in status across shifts</p>
            </div>
            <Link
              to="/admin/attendance"
              className="text-xs font-semibold text-indigo-400 hover:text-indigo-300"
            >
              Manage records
            </Link>
          </div>
          {whoIsInToday.length === 0 ? (
            <div className="p-8 text-center text-sm text-slate-400">
              No attendance entries logged for today yet.
            </div>
          ) : (
            <>
              <div className="sm:hidden divide-y divide-slate-700/60">
                {whoIsInToday.map((row) => (
                  <div key={row.user_id} className="p-4 space-y-2">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="font-medium text-white truncate">{row.full_name}</p>
                        <p className="text-xs text-slate-400 truncate">
                          {row.department} · {row.shift_name}
                        </p>
                      </div>
                      <StatusBadge status={row.status} />
                    </div>
                    <div className="flex items-center justify-between text-xs font-mono tabular-nums text-slate-300">
                      <span>In: {row.clock_in || '—'}</span>
                      <span className={row.late_minutes > 0 ? 'text-amber-300' : 'text-slate-500'}>
                        Late: {row.late_minutes}m
                      </span>
                    </div>
                  </div>
                ))}
              </div>
              <div className="hidden sm:block overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="bg-[#0F172A]/60 border-b border-slate-700/70 text-xs font-medium text-slate-400">
                    <tr>
                      <th className="px-5 py-3">Employee</th>
                      <th className="px-5 py-3">Shift</th>
                      <th className="px-5 py-3">Clock In</th>
                      <th className="px-5 py-3">Status</th>
                      <th className="px-5 py-3 text-right">Late</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-700/60">
                    {whoIsInToday.map((row) => (
                      <tr key={row.user_id} className="hover:bg-slate-800/40">
                        <td className="px-5 py-3">
                          <p className="font-medium text-white">{row.full_name}</p>
                          <p className="text-xs text-slate-400">{row.department}</p>
                        </td>
                        <td className="px-5 py-3 text-xs text-slate-300">{row.shift_name}</td>
                        <td className="px-5 py-3 font-mono text-xs text-slate-300 tabular-nums">
                          {row.clock_in || '—'}
                        </td>
                        <td className="px-5 py-3">
                          <StatusBadge status={row.status} />
                        </td>
                        <td className="px-5 py-3 text-right font-mono text-xs tabular-nums">
                          {row.late_minutes > 0 ? (
                            <span className="text-amber-300">{row.late_minutes}m</span>
                          ) : (
                            <span className="text-slate-500">0m</span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </div>

        <div className="bg-[rgba(30,41,59,0.55)] backdrop-blur-xl border border-slate-700/60 rounded-2xl p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="font-display font-semibold text-base text-white">Announcements</h3>
            <Megaphone className="w-4 h-4 text-indigo-400" />
          </div>

          <form onSubmit={handleCreateAnnouncement} className="space-y-2.5 pb-4 border-b border-slate-700/70">
            <input
              type="text"
              required
              value={annTitle}
              onChange={(e) => setAnnTitle(e.target.value)}
              placeholder="Announcement headline..."
              className="w-full px-3 py-2 text-xs bg-[#0F172A] text-white border border-slate-700 rounded-lg"
            />
            <textarea
              rows={2}
              required
              value={annMessage}
              onChange={(e) => setAnnMessage(e.target.value)}
              placeholder="Notice for all employees..."
              className="w-full px-3 py-2 text-xs bg-[#0F172A] text-white border border-slate-700 rounded-lg"
            />
            <div className="flex items-center justify-between gap-2">
              <select
                value={annPriority}
                onChange={(e) => setAnnPriority(e.target.value as 'Normal' | 'Important')}
                className="px-2.5 py-1.5 text-xs bg-[#0F172A] text-white border border-slate-700 rounded-lg"
              >
                <option value="Normal">Normal</option>
                <option value="Important">Important</option>
              </select>
              <button
                type="submit"
                disabled={postingAnn}
                className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold text-white bg-[#6366F1] hover:bg-indigo-500 rounded-lg"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>{postingAnn ? 'Posting...' : 'Publish'}</span>
              </button>
            </div>
          </form>

          <div className="space-y-2.5 max-h-60 overflow-y-auto">
            {announcements.map((a) => (
              <div
                key={a.id}
                className="p-3 rounded-lg bg-[#0F172A]/80 border border-slate-700/70 flex items-start justify-between gap-2"
              >
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-white truncate">{a.title}</p>
                  <p className="text-[11px] text-slate-400 mt-0.5 line-clamp-2">{a.message}</p>
                </div>
                <button
                  type="button"
                  onClick={() => handleDeleteAnnouncement(a.id)}
                  className="p-1 text-slate-500 hover:text-rose-400 shrink-0"
                  aria-label="Remove announcement"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
