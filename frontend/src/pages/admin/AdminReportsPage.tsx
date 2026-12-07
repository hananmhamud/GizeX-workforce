import { Download, Printer } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { api, extractApiError } from '../../lib/api';

const DEPARTMENTS = ['Engineering', 'Product Design', 'Operations', 'Finance', 'People & HR'];

interface EmployeeReportRow {
  user_id: number;
  full_name: string;
  email: string;
  employee_code: string | null;
  department: string;
  shift_name: string;
  present: number;
  late: number;
  onLeave: number;
  halfDay: number;
  absent: number;
  total: number;
  lateMinutes: number;
  workedHours: number;
  overtimeHours: number;
  estimatedGross: number;
  percentage: number;
}

interface DepartmentReportRow {
  department: string;
  employees: number;
  totalSessions: number;
  overtimeHours: number;
  attendanceRate: number;
}

interface ReportResponse {
  period: 'weekly' | 'monthly' | 'yearly';
  startDate: string;
  endDate: string;
  rangeLabel: string;
  summary: {
    totalEmployees: number;
    totalSessions: number;
    averageAttendanceRate: number;
    totalWorkedHours: number;
    totalOvertimeHours: number;
  };
  employeeRows: EmployeeReportRow[];
  departmentRows: DepartmentReportRow[];
}

export function AdminReportsPage() {
  const now = new Date();
  const [period, setPeriod] = useState<'weekly' | 'monthly' | 'yearly'>('monthly');
  const [refDate, setRefDate] = useState(now.toISOString().slice(0, 10));
  const [month, setMonth] = useState(now.toISOString().slice(0, 7));
  const [year, setYear] = useState(String(now.getFullYear()));
  const [department, setDepartment] = useState('');

  const [report, setReport] = useState<ReportResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadReport = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.get<ReportResponse>('/admin/reports', {
        params: {
          period,
          date: period === 'weekly' ? refDate : undefined,
          month: period === 'monthly' ? month : undefined,
          year: period === 'yearly' ? year : undefined,
          department: department || undefined,
        },
      });
      setReport(res.data);
      setError('');
    } catch (err) {
      setError(extractApiError(err, 'Unable to generate workforce report.'));
    } finally {
      setLoading(false);
    }
  }, [period, refDate, month, year, department]);

  useEffect(() => {
    loadReport();
  }, [loadReport]);

  const handleExportCsv = () => {
    if (!report) return;
    const headers = [
      'Employee Name',
      'Code',
      'Department',
      'Shift',
      'Present',
      'Late',
      'On Leave',
      'Half-Day',
      'Absent',
      'Total Sessions',
      'Late Minutes',
      'Worked Hours',
      'Overtime Hours',
      'Estimated Gross ($)',
      'Attendance %',
    ];
    const escape = (val: string | number | null) => {
      const str = String(val ?? '');
      return /[",\n]/.test(str) ? `"${str.replace(/"/g, '""')}"` : str;
    };

    const lines = [
      headers.map(escape).join(','),
      ...report.employeeRows.map((r) =>
        [
          r.full_name,
          r.employee_code || '',
          r.department,
          r.shift_name,
          r.present,
          r.late,
          r.onLeave,
          r.halfDay,
          r.absent,
          r.total,
          r.lateMinutes,
          r.workedHours,
          r.overtimeHours,
          r.estimatedGross.toFixed(2),
          `${r.percentage.toFixed(1)}%`,
        ]
          .map(escape)
          .join(',')
      ),
    ];

    // Add UTF-8 BOM for clean Excel opening
    const blob = new Blob(['\uFEFF' + lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `gizex-workforce-${report.period}-${report.startDate}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-2xl font-bold text-white">
            Workforce &amp; Overtime Reports
          </h2>
          <p className="mt-1 text-sm text-slate-400">
            Weekly, monthly, and yearly attendance percentages, overtime hours, and payroll-ready exports
          </p>
        </div>

        <div className="w-full sm:w-auto grid grid-cols-2 sm:flex items-center gap-2.5 no-print self-start sm:self-auto">
          <button
            type="button"
            disabled={!report || report.employeeRows.length === 0}
            onClick={handleExportCsv}
            className="min-h-[42px] sm:min-h-0 inline-flex items-center justify-center gap-1.5 px-3 sm:px-3.5 py-2 text-xs font-semibold text-slate-200 bg-[#1E293B] hover:bg-slate-800 border border-slate-700 disabled:opacity-50 rounded-lg whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5 shrink-0" />
            <span>Export CSV</span>
          </button>
          <button
            type="button"
            disabled={!report}
            onClick={() => window.print()}
            className="min-h-[42px] sm:min-h-0 inline-flex items-center justify-center gap-1.5 px-3 sm:px-3.5 py-2 text-xs font-semibold text-white bg-[#6366F1] hover:bg-indigo-500 disabled:opacity-50 rounded-lg whitespace-nowrap"
          >
            <Printer className="w-3.5 h-3.5 shrink-0" />
            <span>Print PDF</span>
          </button>
        </div>
      </div>

      {/* Controls */}
      <div className="bg-[rgba(30,41,59,0.55)] backdrop-blur-xl border border-slate-700/60 rounded-2xl p-3.5 sm:p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 sm:gap-4 no-print">
        <div className="w-full sm:w-auto grid grid-cols-3 sm:flex items-center gap-1 p-1 bg-[#0F172A] border border-slate-700 rounded-lg">
          {(['weekly', 'monthly', 'yearly'] as const).map((p) => (
            <button
              key={p}
              type="button"
              onClick={() => setPeriod(p)}
              className={`min-h-[38px] sm:min-h-0 px-3 sm:px-3.5 py-1.5 text-xs font-semibold rounded-md capitalize transition-colors whitespace-nowrap ${
                period === p ? 'bg-[#6366F1] text-white' : 'text-slate-400 hover:text-white'
              }`}
            >
              {p}
            </button>
          ))}
        </div>

        <div className="w-full sm:w-auto grid grid-cols-1 sm:flex sm:flex-wrap items-center gap-3">
          {period === 'weekly' && (
            <input
              type="date"
              value={refDate}
              onChange={(e) => setRefDate(e.target.value)}
              className="w-full sm:w-auto min-h-[40px] sm:min-h-0 px-3 py-1.5 text-xs font-mono bg-[#0F172A] text-white border border-slate-700 rounded-lg"
            />
          )}
          {period === 'monthly' && (
            <input
              type="month"
              value={month}
              onChange={(e) => setMonth(e.target.value)}
              className="w-full sm:w-auto min-h-[40px] sm:min-h-0 px-3 py-1.5 text-xs font-mono bg-[#0F172A] text-white border border-slate-700 rounded-lg"
            />
          )}
          {period === 'yearly' && (
            <input
              type="number"
              min={2020}
              max={2035}
              value={year}
              onChange={(e) => setYear(e.target.value)}
              className="w-full sm:w-24 min-h-[40px] sm:min-h-0 px-3 py-1.5 text-xs font-mono bg-[#0F172A] text-white border border-slate-700 rounded-lg"
            />
          )}

          <select
            value={department}
            onChange={(e) => setDepartment(e.target.value)}
            className="w-full sm:w-auto min-h-[40px] sm:min-h-0 px-3 py-1.5 text-xs bg-[#0F172A] text-white border border-slate-700 rounded-lg"
          >
            <option value="">All Departments</option>
            {DEPARTMENTS.map((d) => (
              <option key={d} value={d}>
                {d}
              </option>
            ))}
          </select>
        </div>
      </div>

      {error && (
        <div className="p-3.5 rounded-lg bg-rose-500/15 border border-rose-500/30 text-sm text-rose-200">
          {error}
        </div>
      )}

      {loading ? (
        <div className="h-72 bg-[rgba(30,41,59,0.55)] backdrop-blur-xl border border-slate-700/60 rounded-2xl animate-pulse" />
      ) : report ? (
        <div className="space-y-6">
          {/* Summary */}
          <div className="bg-[rgba(30,41,59,0.55)] backdrop-blur-xl border border-slate-700/60 rounded-2xl p-4 sm:p-5 print-surface">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-4 border-b border-slate-700/70">
              <div>
                <h3 className="font-display font-semibold text-base text-white">{report.rangeLabel}</h3>
                <p className="text-xs text-slate-400 font-mono tabular-nums mt-0.5">
                  {report.startDate} to {report.endDate}
                </p>
              </div>
              <div className="text-left sm:text-right">
                <span className="text-xs text-slate-400">Workforce Attendance Average</span>
                <p className="text-2xl font-display font-bold text-emerald-400 tabular-nums">
                  {report.summary.averageAttendanceRate.toFixed(1)}%
                </p>
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 pt-4 text-xs tabular-nums">
              <div>
                <span className="text-slate-400">Employees</span>
                <p className="mt-1 text-lg font-semibold text-white">{report.summary.totalEmployees}</p>
              </div>
              <div>
                <span className="text-slate-400">Total Sessions</span>
                <p className="mt-1 text-lg font-semibold text-white">{report.summary.totalSessions}</p>
              </div>
              <div>
                <span className="text-slate-400">Worked Hours</span>
                <p className="mt-1 text-lg font-semibold text-indigo-300">{report.summary.totalWorkedHours}h</p>
              </div>
              <div>
                <span className="text-slate-400">Overtime Hours</span>
                <p className="mt-1 text-lg font-semibold text-amber-300">{report.summary.totalOvertimeHours}h</p>
              </div>
            </div>
          </div>

          {/* Department Rollup */}
          <div className="bg-[rgba(30,41,59,0.55)] backdrop-blur-xl border border-slate-700/60 rounded-2xl overflow-hidden print-surface">
            <div className="px-4 sm:px-5 py-3.5 border-b border-slate-700/70">
              <h3 className="font-display font-semibold text-sm text-white">Department Summary</h3>
            </div>
            <div className="md:hidden print:hidden divide-y divide-slate-700/60">
              {report.departmentRows.map((d) => (
                <div key={d.department} className="p-4 space-y-2.5">
                  <div className="flex items-center justify-between gap-3">
                    <span className="font-medium text-white text-sm">{d.department}</span>
                    <span className="font-mono text-xs font-semibold text-white tabular-nums">
                      {d.attendanceRate.toFixed(1)}%
                    </span>
                  </div>
                  <div className="h-2 bg-[#0F172A] rounded-full overflow-hidden">
                    <div
                      className="h-full bg-[#6366F1] rounded-full"
                      style={{ width: `${Math.min(100, d.attendanceRate)}%` }}
                    />
                  </div>
                  <div className="flex items-center justify-between text-xs font-mono tabular-nums text-slate-400">
                    <span>{d.employees} staff · {d.totalSessions} sessions</span>
                    <span className="text-amber-300">{d.overtimeHours}h OT</span>
                  </div>
                </div>
              ))}
            </div>
            <div className="hidden md:block print:block overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-[#0F172A]/60 border-b border-slate-700/70 text-xs font-medium text-slate-400">
                  <tr>
                    <th className="px-5 py-3">Department</th>
                    <th className="px-4 py-3 text-right">Headcount</th>
                    <th className="px-4 py-3 text-right">Sessions</th>
                    <th className="px-4 py-3 text-right">Overtime</th>
                    <th className="px-5 py-3 w-52">Attendance Rate</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-700/60">
                  {report.departmentRows.map((d) => (
                    <tr key={d.department}>
                      <td className="px-5 py-3 font-medium text-white">{d.department}</td>
                      <td className="px-4 py-3 text-right font-mono text-xs text-slate-300 tabular-nums">
                        {d.employees}
                      </td>
                      <td className="px-4 py-3 text-right font-mono text-xs text-slate-300 tabular-nums">
                        {d.totalSessions}
                      </td>
                      <td className="px-4 py-3 text-right font-mono text-xs text-amber-300 tabular-nums">
                        {d.overtimeHours}h
                      </td>
                      <td className="px-5 py-3">
                        <div className="flex items-center gap-3">
                          <div className="flex-1 h-2 bg-[#0F172A] rounded-full overflow-hidden">
                            <div
                              className="h-full bg-[#6366F1] rounded-full"
                              style={{ width: `${Math.min(100, d.attendanceRate)}%` }}
                            />
                          </div>
                          <span className="font-mono text-xs font-semibold text-white tabular-nums w-12 text-right">
                            {d.attendanceRate.toFixed(1)}%
                          </span>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Per-Employee Report */}
          <div className="bg-[rgba(30,41,59,0.55)] backdrop-blur-xl border border-slate-700/60 rounded-2xl overflow-hidden print-surface">
            <div className="px-4 sm:px-5 py-3.5 border-b border-slate-700/70">
              <h3 className="font-display font-semibold text-sm text-white">
                Employee Attendance &amp; Payroll Summary
              </h3>
            </div>
            <div className="md:hidden print:hidden divide-y divide-slate-700/60">
              {report.employeeRows.map((r) => {
                const barColor =
                  r.percentage >= 85
                    ? 'bg-emerald-500'
                    : r.percentage >= 70
                    ? 'bg-amber-500'
                    : 'bg-rose-500';
                return (
                  <div key={r.user_id} className="p-4 space-y-3">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="font-medium text-white truncate">{r.full_name}</p>
                        <p className="text-xs text-slate-400 font-mono truncate">
                          {r.department} · {r.shift_name}
                        </p>
                      </div>
                      <span className="font-mono text-xs font-semibold text-white tabular-nums shrink-0">
                        {r.total > 0 ? `${r.percentage.toFixed(1)}%` : '—'}
                      </span>
                    </div>

                    <div className="h-2 bg-[#0F172A] rounded-full overflow-hidden">
                      <div
                        className={`h-full rounded-full ${barColor}`}
                        style={{ width: `${Math.min(100, r.percentage)}%` }}
                      />
                    </div>

                    <div className="grid grid-cols-4 gap-2 text-center text-[11px] font-mono tabular-nums bg-[#0F172A]/70 border border-slate-800 rounded-lg p-2">
                      <div>
                        <span className="text-slate-500 block font-sans">Present</span>
                        <span className="text-emerald-300 font-semibold">{r.present}</span>
                      </div>
                      <div>
                        <span className="text-slate-500 block font-sans">Late</span>
                        <span className="text-amber-300 font-semibold">{r.late}</span>
                      </div>
                      <div>
                        <span className="text-slate-500 block font-sans">Leave</span>
                        <span className="text-indigo-300 font-semibold">{r.onLeave}</span>
                      </div>
                      <div>
                        <span className="text-slate-500 block font-sans">Absent</span>
                        <span className="text-rose-300 font-semibold">{r.absent}</span>
                      </div>
                    </div>

                    <div className="flex items-center justify-between text-xs font-mono tabular-nums">
                      <span className="text-slate-300">
                        {r.workedHours}h worked · <span className="text-amber-300">{r.overtimeHours}h OT</span>
                      </span>
                      <span className="font-semibold text-white">
                        ${r.estimatedGross.toLocaleString('en-US', { minimumFractionDigits: 2 })}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
            <div className="hidden md:block print:block overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-[#0F172A]/60 border-b border-slate-700/70 text-xs font-medium text-slate-400">
                  <tr>
                    <th className="px-5 py-3.5">Employee</th>
                    <th className="px-3 py-3.5 text-right">Present</th>
                    <th className="px-3 py-3.5 text-right">Late</th>
                    <th className="px-3 py-3.5 text-right">Leave</th>
                    <th className="px-3 py-3.5 text-right">Absent</th>
                    <th className="px-3 py-3.5 text-right">Worked</th>
                    <th className="px-3 py-3.5 text-right">Overtime</th>
                    <th className="px-4 py-3.5 text-right">Est. Gross</th>
                    <th className="px-5 py-3.5 w-48">Rate %</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-700/60">
                  {report.employeeRows.map((r) => {
                    const barColor =
                      r.percentage >= 85
                        ? 'bg-emerald-500'
                        : r.percentage >= 70
                        ? 'bg-amber-500'
                        : 'bg-rose-500';
                    return (
                      <tr key={r.user_id} className="hover:bg-slate-800/40">
                        <td className="px-5 py-3">
                          <p className="font-medium text-white">{r.full_name}</p>
                          <p className="text-xs text-slate-400 font-mono">
                            {r.department} · {r.shift_name}
                          </p>
                        </td>
                        <td className="px-3 py-3 text-right font-mono text-xs text-emerald-300 tabular-nums">
                          {r.present}
                        </td>
                        <td className="px-3 py-3 text-right font-mono text-xs text-amber-300 tabular-nums">
                          {r.late}
                        </td>
                        <td className="px-3 py-3 text-right font-mono text-xs text-indigo-300 tabular-nums">
                          {r.onLeave}
                        </td>
                        <td className="px-3 py-3 text-right font-mono text-xs text-rose-300 tabular-nums">
                          {r.absent}
                        </td>
                        <td className="px-3 py-3 text-right font-mono text-xs text-slate-200 tabular-nums">
                          {r.workedHours}h
                        </td>
                        <td className="px-3 py-3 text-right font-mono text-xs text-amber-300 tabular-nums">
                          {r.overtimeHours}h
                        </td>
                        <td className="px-4 py-3 text-right font-mono text-xs font-semibold text-white tabular-nums">
                          ${r.estimatedGross.toLocaleString('en-US', { minimumFractionDigits: 2 })}
                        </td>
                        <td className="px-5 py-3">
                          <div className="flex items-center gap-2.5">
                            <div className="flex-1 h-2 bg-[#0F172A] rounded-full overflow-hidden">
                              <div
                                className={`h-full rounded-full ${barColor}`}
                                style={{ width: `${Math.min(100, r.percentage)}%` }}
                              />
                            </div>
                            <span className="font-mono text-xs font-semibold text-white tabular-nums w-11 text-right">
                              {r.total > 0 ? `${r.percentage.toFixed(1)}%` : '—'}
                            </span>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
