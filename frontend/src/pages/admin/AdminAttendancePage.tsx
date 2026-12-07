import { Pencil, Plus, Trash2, X } from 'lucide-react';
import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { StatusBadge } from '../../components/StatusBadge';
import { api, extractApiError } from '../../lib/api';
import type { AttendanceRecord, AttendanceStatus, User } from '../../types';

const STATUS_OPTIONS: AttendanceStatus[] = ['Present', 'Late', 'Absent', 'On Leave', 'Half-Day'];
const DEPARTMENTS = ['Engineering', 'Product Design', 'Operations', 'Finance', 'People & HR'];

export function AdminAttendancePage() {
  const todayIso = new Date().toISOString().slice(0, 10);

  const [records, setRecords] = useState<AttendanceRecord[]>([]);
  const [employees, setEmployees] = useState<User[]>([]);

  const [filterDate, setFilterDate] = useState('');
  const [filterDepartment, setFilterDepartment] = useState('');
  const [filterStatus, setFilterStatus] = useState('');

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [feedback, setFeedback] = useState('');

  const [modalOpen, setModalOpen] = useState(false);
  const [editingRecord, setEditingRecord] = useState<AttendanceRecord | null>(null);
  const [formUserId, setFormUserId] = useState('');
  const [formDate, setFormDate] = useState(todayIso);
  const [formClockIn, setFormClockIn] = useState('09:00');
  const [formClockOut, setFormClockOut] = useState('17:00');
  const [formStatus, setFormStatus] = useState<AttendanceStatus>('Present');
  const [formRemarks, setFormRemarks] = useState('');

  const [deletingRecord, setDeletingRecord] = useState<AttendanceRecord | null>(null);

  const loadAttendance = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.get<{ records: AttendanceRecord[]; employees: User[] }>('/admin/attendance', {
        params: {
          date: filterDate || undefined,
          department: filterDepartment || undefined,
          status: filterStatus || undefined,
        },
      });
      setRecords(Array.isArray(res.data?.records) ? res.data.records : []);
      setEmployees(Array.isArray(res.data?.employees) ? res.data.employees : []);
      setError('');
    } catch (err) {
      setError(extractApiError(err, 'Unable to load attendance records.'));
    } finally {
      setLoading(false);
    }
  }, [filterDate, filterDepartment, filterStatus]);

  useEffect(() => {
    loadAttendance();
  }, [loadAttendance]);

  const openAddModal = () => {
    setEditingRecord(null);
    setFormUserId(employees[0] ? String(employees[0].id) : '');
    setFormDate(todayIso);
    setFormClockIn('09:00');
    setFormClockOut('17:00');
    setFormStatus('Present');
    setFormRemarks('');
    setModalOpen(true);
  };

  const openEditModal = (rec: AttendanceRecord) => {
    setEditingRecord(rec);
    setFormUserId(String(rec.user_id));
    setFormDate(rec.attendance_date);
    setFormClockIn(rec.clock_in ? rec.clock_in.slice(0, 5) : '');
    setFormClockOut(rec.clock_out ? rec.clock_out.slice(0, 5) : '');
    setFormStatus(rec.status);
    setFormRemarks(rec.remarks || '');
    setModalOpen(true);
  };

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError('');
    setFeedback('');
    try {
      const payload = {
        user_id: Number(formUserId),
        attendance_date: formDate,
        clock_in: formClockIn ? `${formClockIn}:00`.slice(0, 8) : null,
        clock_out: formClockOut ? `${formClockOut}:00`.slice(0, 8) : null,
        status: formStatus,
        remarks: formRemarks,
      };
      if (editingRecord) {
        await api.put(`/admin/attendance/${editingRecord.id}`, payload);
        setFeedback('Attendance record updated and shift metrics recalculated.');
      } else {
        await api.post('/admin/attendance', payload);
        setFeedback('Attendance record saved with shift late/overtime calculation.');
      }
      setModalOpen(false);
      await loadAttendance();
    } catch (err) {
      setError(extractApiError(err, 'Failed to save attendance record.'));
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!deletingRecord) return;
    setSaving(true);
    try {
      await api.delete(`/admin/attendance/${deletingRecord.id}`);
      setDeletingRecord(null);
      setFeedback('Attendance entry deleted.');
      await loadAttendance();
    } catch (err) {
      setError(extractApiError(err, 'Failed to delete entry.'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-2xl font-bold text-white">Attendance Management</h2>
          <p className="mt-1 text-sm text-slate-400">
            Add, edit, or delete employee attendance entries with automatic shift-based late and overtime math
          </p>
        </div>

        <button
          type="button"
          onClick={openAddModal}
          className="w-full sm:w-auto min-h-[42px] sm:min-h-0 inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#6366F1] hover:bg-indigo-500 rounded-lg whitespace-nowrap self-start sm:self-auto"
        >
          <Plus className="w-4 h-4" />
          <span>Add Attendance Entry</span>
        </button>
      </div>

      {error && (
        <div className="p-3.5 rounded-lg bg-rose-500/15 border border-rose-500/30 text-sm text-rose-200">
          {error}
        </div>
      )}
      {feedback && (
        <div className="p-3.5 rounded-lg bg-emerald-500/15 border border-emerald-500/30 text-sm text-emerald-200">
          {feedback}
        </div>
      )}

      {/* Filter Bar */}
      <div className="bg-[rgba(30,41,59,0.55)] backdrop-blur-xl border border-slate-700/60 rounded-2xl p-3.5 sm:p-4 grid grid-cols-1 sm:flex sm:flex-wrap items-end gap-3 sm:gap-4">
        <div className="w-full sm:w-auto">
          <label htmlFor="adm-date" className="block text-xs font-medium text-slate-400 mb-1">
            Date
          </label>
          <input
            id="adm-date"
            type="date"
            value={filterDate}
            onChange={(e) => setFilterDate(e.target.value)}
            className="w-full sm:w-auto min-h-[40px] sm:min-h-0 px-3 py-1.5 text-xs font-mono bg-[#0F172A] text-white border border-slate-700 rounded-lg"
          />
        </div>

        <div className="w-full sm:w-auto">
          <label htmlFor="adm-dept" className="block text-xs font-medium text-slate-400 mb-1">
            Department
          </label>
          <select
            id="adm-dept"
            value={filterDepartment}
            onChange={(e) => setFilterDepartment(e.target.value)}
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

        <div className="w-full sm:w-auto">
          <label htmlFor="adm-status" className="block text-xs font-medium text-slate-400 mb-1">
            Status
          </label>
          <select
            id="adm-status"
            value={filterStatus}
            onChange={(e) => setFilterStatus(e.target.value)}
            className="w-full sm:w-auto min-h-[40px] sm:min-h-0 px-3 py-1.5 text-xs bg-[#0F172A] text-white border border-slate-700 rounded-lg"
          >
            <option value="">All Statuses</option>
            {STATUS_OPTIONS.map((st) => (
              <option key={st} value={st}>
                {st}
              </option>
            ))}
          </select>
        </div>

        {(filterDate || filterDepartment || filterStatus) && (
          <button
            type="button"
            onClick={() => {
              setFilterDate('');
              setFilterDepartment('');
              setFilterStatus('');
            }}
            className="w-full sm:w-auto min-h-[40px] sm:min-h-0 px-3 py-1.5 text-xs font-medium text-slate-300 bg-slate-800 hover:bg-slate-700 border border-slate-700 rounded-lg"
          >
            Reset Filters
          </button>
        )}
      </div>

      {/* Table */}
      <div className="bg-[rgba(30,41,59,0.55)] backdrop-blur-xl border border-slate-700/60 rounded-2xl overflow-hidden">
        {loading ? (
          <div className="p-8 text-center text-sm text-slate-400">Loading records...</div>
        ) : records.length === 0 ? (
          <div className="p-8 text-center text-sm text-slate-400">
            No attendance entries match your current filter.
          </div>
        ) : (
          <>
            <div className="md:hidden divide-y divide-slate-700/60">
              {records.map((rec) => (
                <div key={rec.id} className="p-4 space-y-3">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="font-medium text-white truncate">{rec.employee_name}</p>
                      <p className="text-xs text-slate-400 truncate">
                        {rec.department} · {rec.shift_name}
                      </p>
                    </div>
                    <StatusBadge status={rec.status} />
                  </div>
                  <div className="grid grid-cols-2 gap-2 text-xs tabular-nums">
                    <div>
                      <span className="text-slate-400 block">Date</span>
                      <span className="font-mono text-slate-200">{rec.attendance_date}</span>
                    </div>
                    <div className="text-right">
                      <span className="text-slate-400 block">Clock In / Out</span>
                      <span className="font-mono text-slate-200">
                        {rec.clock_in || '—'} → {rec.clock_out || '—'}
                      </span>
                    </div>
                  </div>
                  <div className="flex items-center justify-between pt-1 border-t border-slate-800/80">
                    <div className="font-mono text-xs tabular-nums">
                      <span className={rec.late_minutes > 0 ? 'text-amber-300' : 'text-slate-500'}>
                        {rec.late_minutes}m late
                      </span>
                      <span className="text-slate-600"> · </span>
                      <span className={rec.overtime_minutes > 0 ? 'text-emerald-300' : 'text-slate-500'}>
                        +{(rec.overtime_minutes / 60).toFixed(1)}h OT
                      </span>
                    </div>
                    <div className="inline-flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => openEditModal(rec)}
                        className="min-h-[38px] min-w-[38px] inline-flex items-center justify-center rounded-md text-slate-300 bg-slate-800/80 hover:text-indigo-300 hover:bg-indigo-500/15"
                        aria-label="Edit entry"
                      >
                        <Pencil className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeletingRecord(rec)}
                        className="min-h-[38px] min-w-[38px] inline-flex items-center justify-center rounded-md text-slate-300 bg-slate-800/80 hover:text-rose-300 hover:bg-rose-500/15"
                        aria-label="Delete entry"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-[#0F172A]/60 border-b border-slate-700/70 text-xs font-medium text-slate-400">
                  <tr>
                    <th className="px-5 py-3.5">Employee</th>
                    <th className="px-4 py-3.5">Date</th>
                    <th className="px-4 py-3.5">Clock In / Out</th>
                    <th className="px-4 py-3.5">Status</th>
                    <th className="px-4 py-3.5 text-right">Late</th>
                    <th className="px-4 py-3.5 text-right">Overtime</th>
                    <th className="px-5 py-3.5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-700/60">
                  {records.map((rec) => (
                    <tr key={rec.id} className="hover:bg-slate-800/40">
                      <td className="px-5 py-3">
                        <p className="font-medium text-white">{rec.employee_name}</p>
                        <p className="text-xs text-slate-400">
                          {rec.department} · {rec.shift_name}
                        </p>
                      </td>
                      <td className="px-4 py-3 font-mono text-xs text-slate-200 tabular-nums whitespace-nowrap">
                        {rec.attendance_date}
                      </td>
                      <td className="px-4 py-3 font-mono text-xs text-slate-300 tabular-nums whitespace-nowrap">
                        {rec.clock_in || '—'} → {rec.clock_out || '—'}
                      </td>
                      <td className="px-4 py-3">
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
                          <span className="text-emerald-300">+{(rec.overtime_minutes / 60).toFixed(1)}h</span>
                        ) : (
                          <span className="text-slate-500">0.0h</span>
                        )}
                      </td>
                      <td className="px-5 py-3 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => openEditModal(rec)}
                            className="p-1.5 rounded-md text-slate-400 hover:text-indigo-300 hover:bg-indigo-500/15"
                            aria-label="Edit entry"
                          >
                            <Pencil className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeletingRecord(rec)}
                            className="p-1.5 rounded-md text-slate-400 hover:text-rose-300 hover:bg-rose-500/15"
                            aria-label="Delete entry"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
      </div>

      {/* Add / Edit Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70" role="dialog" aria-modal="true">
          <div className="bg-[#1E293B] border border-slate-700 rounded-xl w-full max-w-md p-5 sm:p-6 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between mb-4">
              <h3 className="font-display font-semibold text-base text-white">
                {editingRecord ? 'Edit Attendance Record' : 'Log Attendance Entry'}
              </h3>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="p-1.5 text-slate-400 hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSave} className="space-y-4">
              {!editingRecord && (
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1">Employee</label>
                  <select
                    required
                    value={formUserId}
                    onChange={(e) => setFormUserId(e.target.value)}
                    className="w-full px-3 py-2 text-sm bg-[#0F172A] text-white border border-slate-700 rounded-lg"
                  >
                    {employees.map((emp) => (
                      <option key={emp.id} value={emp.id}>
                        {emp.full_name} ({emp.department} · {emp.shift_start}–{emp.shift_end})
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1">Date</label>
                  <input
                    type="date"
                    required
                    value={formDate}
                    onChange={(e) => setFormDate(e.target.value)}
                    className="w-full px-3 py-2 text-sm font-mono bg-[#0F172A] text-white border border-slate-700 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1">Status</label>
                  <select
                    value={formStatus}
                    onChange={(e) => setFormStatus(e.target.value as AttendanceStatus)}
                    className="w-full px-3 py-2 text-sm bg-[#0F172A] text-white border border-slate-700 rounded-lg"
                  >
                    {STATUS_OPTIONS.map((st) => (
                      <option key={st} value={st}>
                        {st}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1">Clock In</label>
                  <input
                    type="time"
                    value={formClockIn}
                    onChange={(e) => setFormClockIn(e.target.value)}
                    className="w-full px-3 py-2 text-sm font-mono bg-[#0F172A] text-white border border-slate-700 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1">Clock Out</label>
                  <input
                    type="time"
                    value={formClockOut}
                    onChange={(e) => setFormClockOut(e.target.value)}
                    className="w-full px-3 py-2 text-sm font-mono bg-[#0F172A] text-white border border-slate-700 rounded-lg"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1">Remarks</label>
                <input
                  type="text"
                  value={formRemarks}
                  onChange={(e) => setFormRemarks(e.target.value)}
                  placeholder="Optional supervisor note..."
                  className="w-full px-3 py-2 text-sm bg-[#0F172A] text-white border border-slate-700 rounded-lg"
                />
              </div>

              <p className="text-[11px] text-slate-400">
                Late minutes and overtime hours are computed automatically from the employee&apos;s shift window.
              </p>

              <div className="flex flex-col-reverse sm:flex-row justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="w-full sm:w-auto min-h-[42px] sm:min-h-0 px-4 py-2 text-xs font-medium text-slate-300 border border-slate-700 rounded-lg"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving || (!editingRecord && !formUserId)}
                  className="w-full sm:w-auto min-h-[42px] sm:min-h-0 px-4 py-2 text-xs font-semibold text-white bg-[#6366F1] hover:bg-indigo-500 disabled:opacity-50 rounded-lg"
                >
                  {saving ? 'Saving...' : 'Save Entry'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {deletingRecord && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70" role="dialog" aria-modal="true">
          <div className="bg-[#1E293B] border border-slate-700 rounded-xl w-full max-w-sm p-6 space-y-4">
            <h3 className="font-display font-semibold text-base text-white">Delete Attendance Entry?</h3>
            <p className="text-sm text-slate-300">
              Remove the <span className="font-semibold text-white">{deletingRecord.status}</span> entry for{' '}
              <span className="font-semibold text-white">{deletingRecord.employee_name}</span> on{' '}
              <span className="font-mono text-xs">{deletingRecord.attendance_date}</span>?
            </p>
            <div className="flex flex-col-reverse sm:flex-row justify-end gap-2">
              <button
                type="button"
                onClick={() => setDeletingRecord(null)}
                className="w-full sm:w-auto min-h-[42px] sm:min-h-0 px-4 py-2 text-xs font-medium text-slate-300 border border-slate-700 rounded-lg"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={saving}
                onClick={handleDelete}
                className="w-full sm:w-auto min-h-[42px] sm:min-h-0 px-4 py-2 text-xs font-semibold text-white bg-rose-600 hover:bg-rose-500 rounded-lg"
              >
                {saving ? 'Deleting...' : 'Delete'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
