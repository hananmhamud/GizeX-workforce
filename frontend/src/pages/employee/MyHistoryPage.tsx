import { CalendarDays, FileText, List } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { AttachmentModal } from '../../components/AttachmentModal';
import { StatusBadge } from '../../components/StatusBadge';
import { api, extractApiError } from '../../lib/api';
import { fetchAttachmentBlob, type LoadedAttachment } from '../../lib/files';
import type { AttendanceRecord, LeaveRequest } from '../../types';

export function MyHistoryPage() {
  const currentMonth = new Date().toISOString().slice(0, 7);
  const [tab, setTab] = useState<'attendance' | 'leaves'>('attendance');
  const [attendanceView, setAttendanceView] = useState<'table' | 'calendar'>('table');
  const [monthFilter, setMonthFilter] = useState(currentMonth);
  const [statusFilter, setStatusFilter] = useState('');

  const [attendance, setAttendance] = useState<AttendanceRecord[]>([]);
  const [leaves, setLeaves] = useState<LeaveRequest[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [selectedCalendarDate, setSelectedCalendarDate] = useState<string | null>(null);
  const [previewAttachment, setPreviewAttachment] = useState<LoadedAttachment | null>(null);

  useEffect(() => {
    let active = true;
    setLoading(true);
    Promise.all([
      api.get<{ records: AttendanceRecord[] }>('/employee/attendance', {
        params: {
          month: monthFilter || undefined,
          status: statusFilter || undefined,
        },
      }),
      api.get<{ requests: LeaveRequest[] }>('/employee/leave-requests'),
    ])
      .then(([attRes, lvRes]) => {
        if (active) {
          setAttendance(Array.isArray(attRes.data?.records) ? attRes.data.records : []);
          setLeaves(Array.isArray(lvRes.data?.requests) ? lvRes.data.requests : []);
          setError('');
        }
      })
      .catch((err) => {
        if (active) setError(extractApiError(err, 'Unable to load history.'));
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [monthFilter, statusFilter]);

  const handlePreviewFile = async (reqId: number, idx: number, name: string) => {
    try {
      const loaded = await fetchAttachmentBlob(reqId, idx, name);
      setPreviewAttachment(loaded);
    } catch (err) {
      setError(extractApiError(err, 'Failed to load attachment.'));
    }
  };

  const activeCalendarMonth = monthFilter || currentMonth;
  const calendarCells = useMemo(() => {
    const [yearStr, monthStr] = activeCalendarMonth.split('-');
    const year = Number(yearStr);
    const month = Number(monthStr);
    if (!year || !month) return [];
    const firstDay = new Date(Date.UTC(year, month - 1, 1));
    const daysInMonth = new Date(Date.UTC(year, month, 0)).getUTCDate();
    // Monday-start offset (Mon=0..Sun=6)
    const startOffset = (firstDay.getUTCDay() + 6) % 7;

    const recordMap = new Map<string, AttendanceRecord>();
    for (const rec of attendance) {
      recordMap.set(rec.attendance_date, rec);
    }

    const cells: Array<{
      key: string;
      day: number | null;
      dateStr?: string;
      record?: AttendanceRecord;
    }> = [];

    for (let i = 0; i < startOffset; i++) {
      cells.push({ key: `pad-start-${i}`, day: null });
    }
    for (let d = 1; d <= daysInMonth; d++) {
      const dateStr = `${yearStr}-${monthStr}-${String(d).padStart(2, '0')}`;
      cells.push({
        key: dateStr,
        day: d,
        dateStr,
        record: recordMap.get(dateStr),
      });
    }
    while (cells.length % 7 !== 0) {
      cells.push({ key: `pad-end-${cells.length}`, day: null });
    }
    return cells;
  }, [activeCalendarMonth, attendance]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-2xl font-bold text-white">
            My Attendance &amp; Leave History
          </h2>
          <p className="mt-1 text-sm text-slate-400">
            Daily check-in/out logs, late flags, overtime minutes, and leave approval updates
          </p>
        </div>

        <div className="w-full sm:w-auto grid grid-cols-2 sm:flex items-center gap-1 p-1 bg-[#1E293B] border border-slate-700 rounded-lg self-start">
          <button
            type="button"
            onClick={() => setTab('attendance')}
            className={`min-h-[40px] sm:min-h-0 px-3 sm:px-3.5 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
              tab === 'attendance'
                ? 'bg-[#6366F1] text-white'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            Attendance ({attendance.length})
          </button>
          <button
            type="button"
            onClick={() => setTab('leaves')}
            className={`min-h-[40px] sm:min-h-0 px-3 sm:px-3.5 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
              tab === 'leaves'
                ? 'bg-[#6366F1] text-white'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            Leaves ({leaves.length})
          </button>
        </div>
      </div>

      {error && (
        <div className="p-3.5 rounded-lg bg-rose-500/15 border border-rose-500/30 text-sm text-rose-200">
          {error}
        </div>
      )}

      {tab === 'attendance' ? (
        <div className="space-y-4">
          <div className="bg-[rgba(30,41,59,0.55)] backdrop-blur-xl border border-slate-700/60 rounded-2xl p-3.5 sm:p-4 flex flex-col sm:flex-row sm:items-end justify-between gap-3 sm:gap-4">
            <div className="grid grid-cols-1 sm:flex sm:flex-wrap items-end gap-3 sm:gap-4 w-full sm:w-auto">
              <div className="w-full sm:w-auto">
                <label htmlFor="emp-month" className="block text-xs font-medium text-slate-400 mb-1">
                  Month
                </label>
                <input
                  id="emp-month"
                  type="month"
                  value={monthFilter}
                  onChange={(e) => setMonthFilter(e.target.value)}
                  className="w-full sm:w-auto min-h-[40px] sm:min-h-0 px-3 py-1.5 text-xs font-mono bg-[#0F172A] text-white border border-slate-700 rounded-lg"
                />
              </div>

              <div className="w-full sm:w-auto">
                <label htmlFor="emp-status" className="block text-xs font-medium text-slate-400 mb-1">
                  Status
                </label>
                <select
                  id="emp-status"
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value)}
                  className="w-full sm:w-auto min-h-[40px] sm:min-h-0 px-3 py-1.5 text-xs bg-[#0F172A] text-white border border-slate-700 rounded-lg"
                >
                  <option value="">All Statuses</option>
                  <option value="Present">Present</option>
                  <option value="Late">Late</option>
                  <option value="On Leave">On Leave</option>
                  <option value="Half-Day">Half-Day</option>
                  <option value="Absent">Absent</option>
                </select>
              </div>

              {(monthFilter || statusFilter) && (
                <button
                  type="button"
                  onClick={() => {
                    setMonthFilter('');
                    setStatusFilter('');
                  }}
                  className="w-full sm:w-auto min-h-[40px] sm:min-h-0 px-3 py-1.5 text-xs font-medium text-slate-300 bg-slate-800 hover:bg-slate-700 border border-slate-700 rounded-lg"
                >
                  Show All Dates
                </button>
              )}
            </div>

            <div className="w-full sm:w-auto grid grid-cols-2 sm:flex items-center gap-1 p-1 bg-[#0F172A] border border-slate-700 rounded-lg shrink-0">
              <button
                type="button"
                onClick={() => setAttendanceView('table')}
                className={`min-h-[38px] sm:min-h-0 inline-flex items-center justify-center gap-1.5 px-3 py-1 text-xs font-medium rounded-md transition-colors ${
                  attendanceView === 'table'
                    ? 'bg-slate-700 text-white'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                <List className="w-3.5 h-3.5" />
                Table
              </button>
              <button
                type="button"
                onClick={() => {
                  if (!monthFilter) setMonthFilter(currentMonth);
                  setAttendanceView('calendar');
                }}
                className={`min-h-[38px] sm:min-h-0 inline-flex items-center justify-center gap-1.5 px-3 py-1 text-xs font-medium rounded-md transition-colors ${
                  attendanceView === 'calendar'
                    ? 'bg-slate-700 text-white'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                <CalendarDays className="w-3.5 h-3.5" />
                Calendar
              </button>
            </div>
          </div>

          <div className="bg-[rgba(30,41,59,0.55)] backdrop-blur-xl border border-slate-700/60 rounded-2xl overflow-hidden">
            {loading ? (
              <div className="p-8 text-center text-sm text-slate-400">Loading attendance logs...</div>
            ) : attendanceView === 'calendar' ? (
              <div className="p-3.5 sm:p-5">
                {/* Mobile interactive mini calendar + day detail card */}
                <div className="md:hidden space-y-4">
                  <div className="grid grid-cols-7 gap-1 text-center text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                    <span>M</span>
                    <span>T</span>
                    <span>W</span>
                    <span>T</span>
                    <span>F</span>
                    <span>S</span>
                    <span>S</span>
                  </div>
                  <div className="grid grid-cols-7 gap-1">
                    {calendarCells.map((cell) => {
                      if (!cell.day || !cell.dateStr) {
                        return (
                          <div
                            key={cell.key}
                            className="h-11 rounded-lg bg-[#0F172A]/25 border border-slate-800/40"
                          />
                        );
                      }
                      const rec = cell.record;
                      const isSelected = selectedCalendarDate === cell.dateStr;
                      const dotColor =
                        rec?.status === 'Present'
                          ? 'bg-[#10B981]'
                          : rec?.status === 'Late'
                          ? 'bg-[#F59E0B]'
                          : rec?.status === 'On Leave'
                          ? 'bg-[#6366F1]'
                          : rec?.status === 'Half-Day'
                          ? 'bg-[#06B6D4]'
                          : rec?.status === 'Absent'
                          ? 'bg-rose-500'
                          : '';
                      return (
                        <button
                          key={cell.key}
                          type="button"
                          onClick={() => setSelectedCalendarDate(cell.dateStr || null)}
                          className={`h-11 rounded-lg border flex flex-col items-center justify-center gap-1 transition-colors ${
                            isSelected
                              ? 'bg-indigo-500/20 border-cyan-400 text-white'
                              : rec
                              ? 'bg-[#0F172A]/90 border-slate-700 text-slate-100'
                              : 'bg-[#0F172A]/40 border-slate-800/80 text-slate-500'
                          }`}
                        >
                          <span className="font-mono text-xs font-semibold tabular-nums leading-none">
                            {cell.day}
                          </span>
                          <span
                            className={`w-1.5 h-1.5 rounded-full ${
                              dotColor || 'bg-transparent'
                            }`}
                          />
                        </button>
                      );
                    })}
                  </div>

                  {(() => {
                    const fallbackRecord = attendance[0];
                    const activeDate = selectedCalendarDate || fallbackRecord?.attendance_date || null;
                    const activeCell = activeDate
                      ? calendarCells.find((c) => c.dateStr === activeDate)
                      : undefined;
                    const rec = activeCell?.record || (activeDate === fallbackRecord?.attendance_date ? fallbackRecord : undefined);
                    return activeDate ? (
                      <div className="p-3.5 rounded-xl bg-[#0F172A]/85 border border-slate-700 space-y-2">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-mono text-xs font-semibold text-white tabular-nums">
                            {activeDate}
                          </span>
                          {rec ? (
                            <StatusBadge status={rec.status} />
                          ) : (
                            <span className="text-xs text-slate-500">No log recorded</span>
                          )}
                        </div>
                        {rec && (
                          <div className="grid grid-cols-2 gap-2 text-xs font-mono tabular-nums pt-1">
                            <div>
                              <span className="text-slate-500 block font-sans">Clock In / Out</span>
                              <span className="text-slate-200">
                                {rec.clock_in || '—'} – {rec.clock_out || '—'}
                              </span>
                            </div>
                            <div className="text-right">
                              <span className="text-slate-500 block font-sans">Late / Overtime</span>
                              <span className="text-slate-200">
                                {rec.late_minutes}m · +{(rec.overtime_minutes / 60).toFixed(1)}h
                              </span>
                            </div>
                            {rec.remarks && (
                              <p className="col-span-2 text-slate-400 font-sans pt-1 border-t border-slate-800">
                                {rec.remarks}
                              </p>
                            )}
                          </div>
                        )}
                      </div>
                    ) : null;
                  })()}
                </div>

                {/* Desktop 7-column full calendar */}
                <div className="hidden md:block">
                  <div className="grid grid-cols-7 gap-2 mb-2 text-center text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                    <span>Mon</span>
                    <span>Tue</span>
                    <span>Wed</span>
                    <span>Thu</span>
                    <span>Fri</span>
                    <span>Sat</span>
                    <span>Sun</span>
                  </div>
                  <div className="grid grid-cols-7 gap-2">
                    {calendarCells.map((cell) => {
                      if (!cell.day) {
                        return (
                          <div
                            key={cell.key}
                            className="min-h-[86px] rounded-lg bg-[#0F172A]/35 border border-slate-800/60"
                          />
                        );
                      }
                      const rec = cell.record;
                      return (
                        <div
                          key={cell.key}
                          className={`min-h-[86px] rounded-lg p-2 border flex flex-col justify-between transition-colors ${
                            rec
                              ? 'bg-[#0F172A]/85 border-slate-700'
                              : 'bg-[#0F172A]/45 border-slate-800/80'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-1">
                            <span className="font-mono text-xs font-semibold text-slate-200 tabular-nums">
                              {cell.day}
                            </span>
                            {rec && <StatusBadge status={rec.status} />}
                          </div>
                          {rec ? (
                            <div className="mt-1.5 space-y-0.5 text-[11px] font-mono tabular-nums">
                              <div className="text-slate-300 truncate">
                                {rec.clock_in || '—'} – {rec.clock_out || '—'}
                              </div>
                              <div className="flex items-center justify-between gap-1">
                                {rec.late_minutes > 0 ? (
                                  <span className="text-amber-300">{rec.late_minutes}m late</span>
                                ) : (
                                  <span className="text-slate-500">On time</span>
                                )}
                                {rec.overtime_minutes > 0 && (
                                  <span className="text-emerald-300">
                                    +{(rec.overtime_minutes / 60).toFixed(1)}h
                                  </span>
                                )}
                              </div>
                            </div>
                          ) : (
                            <span className="text-[11px] text-slate-600">—</span>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            ) : attendance.length === 0 ? (
              <div className="p-8 text-center text-sm text-slate-400">
                No attendance entries found for the selected filter.
              </div>
            ) : (
              <>
                <div className="md:hidden divide-y divide-slate-700/60">
                  {attendance.map((rec) => (
                    <div key={rec.id} className="p-4 space-y-2.5">
                      <div className="flex items-center justify-between gap-3">
                        <span className="font-mono text-xs font-semibold text-white tabular-nums">
                          {rec.attendance_date}
                        </span>
                        <StatusBadge status={rec.status} />
                      </div>
                      <div className="grid grid-cols-2 gap-2 text-xs tabular-nums">
                        <div>
                          <span className="text-slate-400 block">Clock In / Out</span>
                          <span className="font-mono text-slate-200">
                            {rec.clock_in || '—'} – {rec.clock_out || '—'}
                          </span>
                        </div>
                        <div className="text-right">
                          <span className="text-slate-400 block">Late / OT</span>
                          <span className="font-mono">
                            <span className={rec.late_minutes > 0 ? 'text-amber-300' : 'text-slate-400'}>
                              {rec.late_minutes}m
                            </span>
                            <span className="text-slate-600"> / </span>
                            <span className={rec.overtime_minutes > 0 ? 'text-emerald-300' : 'text-slate-400'}>
                              +{(rec.overtime_minutes / 60).toFixed(1)}h
                            </span>
                          </span>
                        </div>
                      </div>
                      {rec.remarks && <p className="text-xs text-slate-400">{rec.remarks}</p>}
                    </div>
                  ))}
                </div>
                <div className="hidden md:block overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead className="bg-[#0F172A]/60 border-b border-slate-700/70 text-xs font-medium text-slate-400">
                      <tr>
                        <th className="px-5 py-3.5">Date</th>
                        <th className="px-5 py-3.5">Clock In</th>
                        <th className="px-5 py-3.5">Clock Out</th>
                        <th className="px-5 py-3.5">Status</th>
                        <th className="px-4 py-3.5 text-right">Late</th>
                        <th className="px-4 py-3.5 text-right">Overtime</th>
                        <th className="px-5 py-3.5">Remarks</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-700/60">
                      {attendance.map((rec) => (
                        <tr key={rec.id} className="hover:bg-slate-800/40">
                          <td className="px-5 py-3 font-mono text-xs text-white tabular-nums whitespace-nowrap">
                            {rec.attendance_date}
                          </td>
                          <td className="px-5 py-3 font-mono text-xs text-slate-300 tabular-nums whitespace-nowrap">
                            {rec.clock_in || '—'}
                          </td>
                          <td className="px-5 py-3 font-mono text-xs text-slate-300 tabular-nums whitespace-nowrap">
                            {rec.clock_out || '—'}
                          </td>
                          <td className="px-5 py-3">
                            <StatusBadge status={rec.status} />
                          </td>
                          <td className="px-4 py-3 text-right font-mono text-xs tabular-nums">
                            {rec.late_minutes > 0 ? (
                              <span className="text-amber-300">{rec.late_minutes}m</span>
                            ) : (
                              <span className="text-slate-500">0m</span>
                            )}
                          </td>
                          <td className="px-4 py-3 text-right font-mono text-xs tabular-nums">
                            {rec.overtime_minutes > 0 ? (
                              <span className="text-emerald-300">
                                +{(rec.overtime_minutes / 60).toFixed(1)}h
                              </span>
                            ) : (
                              <span className="text-slate-500">0.0h</span>
                            )}
                          </td>
                          <td className="px-5 py-3 text-xs text-slate-400 max-w-xs truncate">
                            {rec.remarks || '—'}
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
      ) : (
        <div className="bg-[rgba(30,41,59,0.55)] backdrop-blur-xl border border-slate-700/60 rounded-2xl overflow-hidden">
          {loading ? (
            <div className="p-8 text-center text-sm text-slate-400">Loading leave requests...</div>
          ) : leaves.length === 0 ? (
            <div className="p-10 text-center">
              <p className="text-sm font-medium text-white">No leave requests yet</p>
              <p className="text-xs text-slate-400 mt-1">
                Submitted requests and employer feedback will appear here.
              </p>
              <Link
                to="/employee/leave/new"
                className="mt-4 inline-block px-4 py-2 text-xs font-semibold text-white bg-[#6366F1] hover:bg-indigo-500 rounded-lg"
              >
                Request Leave
              </Link>
            </div>
          ) : (
            <>
              <div className="md:hidden divide-y divide-slate-700/60">
                {leaves.map((req) => (
                  <div key={req.id} className="p-4 space-y-2.5">
                    <div className="flex items-center justify-between gap-3">
                      <span className="text-sm font-semibold text-white">{req.leave_type}</span>
                      <StatusBadge status={req.status} />
                    </div>
                    <p className="font-mono text-xs text-slate-300 tabular-nums">
                      {req.start_date}
                      {req.end_date !== req.start_date ? ` – ${req.end_date}` : ''} ({req.total_days}d)
                    </p>
                    <p className="text-xs text-slate-300 leading-relaxed">{req.reason}</p>
                    {req.attachments && req.attachments.length > 0 && (
                      <div className="flex flex-wrap gap-2 pt-1">
                        {req.attachments.map((att, idx) => (
                          <button
                            key={`${req.id}-${idx}`}
                            type="button"
                            onClick={() => handlePreviewFile(req.id, idx, att.original_name)}
                            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md bg-indigo-500/15 border border-indigo-500/30 text-xs font-medium text-indigo-300 hover:text-indigo-200 max-w-full"
                          >
                            <FileText className="w-3.5 h-3.5 shrink-0" />
                            <span className="truncate max-w-[180px]">{att.original_name}</span>
                          </button>
                        ))}
                      </div>
                    )}
                    {req.admin_comment && (
                      <p className="text-xs text-slate-400 pt-1 border-t border-slate-800">
                        HR: {req.admin_comment}
                      </p>
                    )}
                  </div>
                ))}
              </div>
              <div className="hidden md:block overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="bg-[#0F172A]/60 border-b border-slate-700/70 text-xs font-medium text-slate-400">
                    <tr>
                      <th className="px-5 py-3.5">Leave Type</th>
                      <th className="px-5 py-3.5">Date Range</th>
                      <th className="px-5 py-3.5">Reason</th>
                      <th className="px-5 py-3.5">Attachments</th>
                      <th className="px-5 py-3.5">Status</th>
                      <th className="px-5 py-3.5">HR Comment</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-700/60">
                    {leaves.map((req) => (
                      <tr key={req.id} className="hover:bg-slate-800/40 align-top">
                        <td className="px-5 py-3.5 font-medium text-white whitespace-nowrap">
                          {req.leave_type}
                        </td>
                        <td className="px-5 py-3.5 font-mono text-xs text-slate-300 tabular-nums whitespace-nowrap">
                          {req.start_date}
                          {req.end_date !== req.start_date ? ` – ${req.end_date}` : ''} ({req.total_days}d)
                        </td>
                        <td className="px-5 py-3.5 text-slate-300 max-w-sm">{req.reason}</td>
                        <td className="px-5 py-3.5">
                          {req.attachments && req.attachments.length > 0 ? (
                            <div className="flex flex-col gap-1.5">
                              {req.attachments.map((att, idx) => (
                                <button
                                  key={`${req.id}-${idx}`}
                                  type="button"
                                  onClick={() => handlePreviewFile(req.id, idx, att.original_name)}
                                  className="inline-flex items-center gap-1.5 text-xs font-medium text-indigo-400 hover:text-indigo-300 underline underline-offset-2 text-left"
                                >
                                  <FileText className="w-3.5 h-3.5 shrink-0" />
                                  <span className="truncate max-w-[140px]">{att.original_name}</span>
                                </button>
                              ))}
                            </div>
                          ) : (
                            <span className="text-xs text-slate-500">None</span>
                          )}
                        </td>
                        <td className="px-5 py-3.5">
                          <StatusBadge status={req.status} />
                        </td>
                        <td className="px-5 py-3.5 text-xs text-slate-400 max-w-xs">
                          {req.admin_comment || '—'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </div>
      )}

      <AttachmentModal attachment={previewAttachment} onClose={() => setPreviewAttachment(null)} />
    </div>
  );
}
