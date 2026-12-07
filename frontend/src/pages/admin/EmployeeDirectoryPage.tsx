import { Pencil, Plus, Search, Trash2, X } from 'lucide-react';
import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { api, extractApiError } from '../../lib/api';
import type { User } from '../../types';

const DEPARTMENTS = ['Engineering', 'Product Design', 'Operations', 'Finance', 'People & HR'];
const SHIFT_PRESETS: Record<string, { start: string; end: string }> = {
  'Morning Shift': { start: '09:00', end: '17:00' },
  Remote: { start: '09:30', end: '18:00' },
  'Night Shift': { start: '22:00', end: '06:00' },
};

export function EmployeeDirectoryPage() {
  const [employees, setEmployees] = useState<User[]>([]);
  const [search, setSearch] = useState('');
  const [deptFilter, setDeptFilter] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [modalOpen, setModalOpen] = useState(false);
  const [editingEmp, setEditingEmp] = useState<User | null>(null);
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [employeeCode, setEmployeeCode] = useState('');
  const [department, setDepartment] = useState('Engineering');
  const [shiftName, setShiftName] = useState('Morning Shift');
  const [shiftStart, setShiftStart] = useState('09:00');
  const [shiftEnd, setShiftEnd] = useState('17:00');
  const [hourlyRate, setHourlyRate] = useState('45');
  const [leaveBalance, setLeaveBalance] = useState('18');
  const [isActive, setIsActive] = useState(true);
  const [password, setPassword] = useState('');

  const [deletingEmp, setDeletingEmp] = useState<User | null>(null);
  const [saving, setSaving] = useState(false);

  const loadEmployees = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.get<{ employees: User[] }>('/admin/employees', {
        params: {
          search: search.trim() || undefined,
          department: deptFilter || undefined,
        },
      });
      setEmployees(Array.isArray(res.data?.employees) ? res.data.employees : []);
      setError('');
    } catch (err) {
      setError(extractApiError(err, 'Unable to load directory.'));
    } finally {
      setLoading(false);
    }
  }, [search, deptFilter]);

  useEffect(() => {
    const t = setTimeout(() => loadEmployees(), 180);
    return () => clearTimeout(t);
  }, [loadEmployees]);

  const openAddModal = () => {
    setEditingEmp(null);
    setFullName('');
    setEmail('');
    setEmployeeCode('');
    setDepartment('Engineering');
    setShiftName('Morning Shift');
    setShiftStart('09:00');
    setShiftEnd('17:00');
    setHourlyRate('45');
    setLeaveBalance('18');
    setIsActive(true);
    setPassword('');
    setModalOpen(true);
  };

  const openEditModal = (emp: User) => {
    setEditingEmp(emp);
    setFullName(emp.full_name);
    setEmail(emp.email);
    setEmployeeCode(emp.employee_code || '');
    setDepartment(emp.department);
    setShiftName(emp.shift_name);
    setShiftStart(emp.shift_start);
    setShiftEnd(emp.shift_end);
    setHourlyRate(String(emp.hourly_rate));
    setLeaveBalance(String(emp.leave_balance));
    setIsActive(emp.is_active);
    setPassword('');
    setModalOpen(true);
  };

  const handleShiftPresetChange = (name: string) => {
    setShiftName(name);
    if (SHIFT_PRESETS[name]) {
      setShiftStart(SHIFT_PRESETS[name].start);
      setShiftEnd(SHIFT_PRESETS[name].end);
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError('');
    try {
      const payload = {
        full_name: fullName,
        email,
        employee_code: employeeCode || undefined,
        department,
        shift_name: shiftName,
        shift_start: shiftStart,
        shift_end: shiftEnd,
        hourly_rate: Number(hourlyRate),
        leave_balance: Number(leaveBalance),
        is_active: isActive,
        password: password || undefined,
      };
      if (editingEmp) {
        await api.put(`/admin/employees/${editingEmp.id}`, payload);
      } else {
        await api.post('/admin/employees', payload);
      }
      setModalOpen(false);
      await loadEmployees();
    } catch (err) {
      setError(extractApiError(err, 'Failed to save employee record.'));
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!deletingEmp) return;
    setSaving(true);
    try {
      await api.delete(`/admin/employees/${deletingEmp.id}`);
      setDeletingEmp(null);
      await loadEmployees();
    } catch (err) {
      setError(extractApiError(err, 'Failed to delete employee.'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-2xl font-bold text-white">
            Employee Directory &amp; Shift Management
          </h2>
          <p className="mt-1 text-sm text-slate-400">
            Manage employees, departments, standard shift windows, hourly rates, and paid leave quotas
          </p>
        </div>

        <button
          type="button"
          onClick={openAddModal}
          className="w-full sm:w-auto min-h-[42px] sm:min-h-0 inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#6366F1] hover:bg-indigo-500 rounded-lg whitespace-nowrap self-start sm:self-auto"
        >
          <Plus className="w-4 h-4" />
          <span>Add Employee</span>
        </button>
      </div>

      {error && (
        <div className="p-3.5 rounded-lg bg-rose-500/15 border border-rose-500/30 text-sm text-rose-200">
          {error}
        </div>
      )}

      <div className="bg-[rgba(30,41,59,0.55)] backdrop-blur-xl border border-slate-700/60 rounded-2xl p-3.5 sm:p-4 flex flex-col sm:flex-row sm:items-center gap-3 sm:gap-4">
        <div className="relative w-full sm:flex-1 min-w-0">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by name, email, code, or department..."
            className="w-full min-h-[42px] sm:min-h-0 pl-10 pr-3.5 py-2 text-sm bg-[#0F172A] text-white border border-slate-700 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#6366F1]"
          />
        </div>

        <select
          value={deptFilter}
          onChange={(e) => setDeptFilter(e.target.value)}
          className="w-full sm:w-auto min-h-[42px] sm:min-h-0 px-3 py-2 text-xs bg-[#0F172A] text-white border border-slate-700 rounded-lg"
        >
          <option value="">All Departments</option>
          {DEPARTMENTS.map((d) => (
            <option key={d} value={d}>
              {d}
            </option>
          ))}
        </select>
      </div>

      <div className="bg-[rgba(30,41,59,0.55)] backdrop-blur-xl border border-slate-700/60 rounded-2xl overflow-hidden">
        {loading ? (
          <div className="p-8 text-center text-sm text-slate-400">Loading directory...</div>
        ) : employees.length === 0 ? (
          <div className="p-10 text-center text-sm text-slate-400">No employees match your search.</div>
        ) : (
          <>
            <div className="md:hidden divide-y divide-slate-700/60">
              {employees.map((emp) => (
                <div key={emp.id} className="p-4 space-y-3">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="font-medium text-white truncate">{emp.full_name}</p>
                      <p className="text-xs text-slate-400 font-mono truncate">
                        {emp.employee_code || '—'} · {emp.email}
                      </p>
                    </div>
                    <span className={`text-xs shrink-0 ${emp.is_active ? 'text-emerald-400 font-medium' : 'text-slate-500'}`}>
                      {emp.is_active ? 'Active' : 'Inactive'}
                    </span>
                  </div>

                  <div className="grid grid-cols-2 gap-2 text-xs">
                    <div>
                      <span className="text-slate-400 block">Department</span>
                      <span className="text-slate-200">{emp.department}</span>
                    </div>
                    <div className="text-right">
                      <span className="text-slate-400 block">Shift</span>
                      <span className="text-indigo-300">{emp.shift_name}</span>
                      <span className="block font-mono text-slate-400 tabular-nums">
                        {emp.shift_start} – {emp.shift_end}
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center justify-between pt-2 border-t border-slate-800/80">
                    <div className="font-mono text-xs tabular-nums">
                      <span className="text-slate-200">${emp.hourly_rate.toFixed(2)}/h</span>
                      <span className="text-slate-600"> · </span>
                      <span className="text-emerald-300">{emp.leave_balance}d leave</span>
                    </div>
                    <div className="inline-flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => openEditModal(emp)}
                        className="min-h-[38px] min-w-[38px] inline-flex items-center justify-center rounded-md text-slate-300 bg-slate-800/80 hover:text-indigo-300 hover:bg-indigo-500/15"
                        aria-label="Edit employee"
                      >
                        <Pencil className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeletingEmp(emp)}
                        className="min-h-[38px] min-w-[38px] inline-flex items-center justify-center rounded-md text-slate-300 bg-slate-800/80 hover:text-rose-300 hover:bg-rose-500/15"
                        aria-label="Delete employee"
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
                    <th className="px-4 py-3.5">Department</th>
                    <th className="px-4 py-3.5">Shift Schedule</th>
                    <th className="px-4 py-3.5 text-right">Rate</th>
                    <th className="px-4 py-3.5 text-right">Leave Bal.</th>
                    <th className="px-4 py-3.5">Status</th>
                    <th className="px-5 py-3.5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-700/60">
                  {employees.map((emp) => (
                    <tr key={emp.id} className="hover:bg-slate-800/40">
                      <td className="px-5 py-3.5">
                        <p className="font-medium text-white">{emp.full_name}</p>
                        <p className="text-xs text-slate-400 font-mono">
                          {emp.employee_code || '—'} · {emp.email}
                        </p>
                      </td>
                      <td className="px-4 py-3.5 text-xs text-slate-300">{emp.department}</td>
                      <td className="px-4 py-3.5">
                        <p className="text-xs font-medium text-indigo-300">{emp.shift_name}</p>
                        <p className="text-xs font-mono text-slate-400 tabular-nums">
                          {emp.shift_start} – {emp.shift_end}
                        </p>
                      </td>
                      <td className="px-4 py-3.5 text-right font-mono text-xs text-slate-200 tabular-nums">
                        ${emp.hourly_rate.toFixed(2)}/h
                      </td>
                      <td className="px-4 py-3.5 text-right font-mono text-xs text-emerald-300 tabular-nums">
                        {emp.leave_balance}d
                      </td>
                      <td className="px-4 py-3.5 text-xs">
                        <span className={emp.is_active ? 'text-emerald-400 font-medium' : 'text-slate-500'}>
                          {emp.is_active ? 'Active' : 'Inactive'}
                        </span>
                      </td>
                      <td className="px-5 py-3.5 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => openEditModal(emp)}
                            className="p-1.5 rounded-md text-slate-400 hover:text-indigo-300 hover:bg-indigo-500/15"
                            aria-label="Edit employee"
                          >
                            <Pencil className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeletingEmp(emp)}
                            className="p-1.5 rounded-md text-slate-400 hover:text-rose-300 hover:bg-rose-500/15"
                            aria-label="Delete employee"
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

      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70" role="dialog" aria-modal="true">
          <div className="bg-[#1E293B] border border-slate-700 rounded-xl w-full max-w-lg p-6 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between mb-4">
              <h3 className="font-display font-semibold text-base text-white">
                {editingEmp ? 'Edit Employee & Shift' : 'Add Employee to Directory'}
              </h3>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="p-1 text-slate-400 hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-medium text-slate-300 mb-1">Full Name</label>
                  <input
                    type="text"
                    required
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    className="w-full px-3 py-2 text-sm bg-[#0F172A] text-white border border-slate-700 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1">Work Email</label>
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="w-full px-3 py-2 text-sm bg-[#0F172A] text-white border border-slate-700 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1">Employee Code</label>
                  <input
                    type="text"
                    value={employeeCode}
                    onChange={(e) => setEmployeeCode(e.target.value)}
                    placeholder="EMP-1200"
                    className="w-full px-3 py-2 text-sm font-mono bg-[#0F172A] text-white border border-slate-700 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1">Department</label>
                  <select
                    value={department}
                    onChange={(e) => setDepartment(e.target.value)}
                    className="w-full px-3 py-2 text-sm bg-[#0F172A] text-white border border-slate-700 rounded-lg"
                  >
                    {DEPARTMENTS.map((d) => (
                      <option key={d} value={d}>
                        {d}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1">Shift Preset</label>
                  <select
                    value={shiftName}
                    onChange={(e) => handleShiftPresetChange(e.target.value)}
                    className="w-full px-3 py-2 text-sm bg-[#0F172A] text-white border border-slate-700 rounded-lg"
                  >
                    {Object.keys(SHIFT_PRESETS).map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1">Shift Start</label>
                  <input
                    type="time"
                    value={shiftStart}
                    onChange={(e) => setShiftStart(e.target.value)}
                    className="w-full px-3 py-2 text-sm font-mono bg-[#0F172A] text-white border border-slate-700 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1">Shift End</label>
                  <input
                    type="time"
                    value={shiftEnd}
                    onChange={(e) => setShiftEnd(e.target.value)}
                    className="w-full px-3 py-2 text-sm font-mono bg-[#0F172A] text-white border border-slate-700 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1">Hourly Rate ($)</label>
                  <input
                    type="number"
                    step="0.5"
                    min="1"
                    value={hourlyRate}
                    onChange={(e) => setHourlyRate(e.target.value)}
                    className="w-full px-3 py-2 text-sm font-mono bg-[#0F172A] text-white border border-slate-700 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1">Leave Quota (Days)</label>
                  <input
                    type="number"
                    step="0.5"
                    min="0"
                    value={leaveBalance}
                    onChange={(e) => setLeaveBalance(e.target.value)}
                    className="w-full px-3 py-2 text-sm font-mono bg-[#0F172A] text-white border border-slate-700 rounded-lg"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label className="block text-xs font-medium text-slate-300 mb-1">
                    {editingEmp ? 'Reset Login Password (Optional)' : 'Login Password (Optional)'}
                  </label>
                  <input
                    type="password"
                    minLength={6}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder={
                      editingEmp
                        ? 'Leave blank to keep existing password'
                        : 'Min. 6 characters so employee can sign in immediately'
                    }
                    className="w-full px-3 py-2 text-sm bg-[#0F172A] text-white border border-slate-700 rounded-lg"
                  />
                </div>

                {editingEmp && (
                  <div className="sm:col-span-2 flex items-center gap-2 pt-1">
                    <input
                      id="emp-active"
                      type="checkbox"
                      checked={isActive}
                      onChange={(e) => setIsActive(e.target.checked)}
                      className="rounded border-slate-600 bg-[#0F172A]"
                    />
                    <label htmlFor="emp-active" className="text-xs text-slate-300">
                      Employee account active
                    </label>
                  </div>
                )}
              </div>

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
                  disabled={saving}
                  className="w-full sm:w-auto min-h-[42px] sm:min-h-0 px-4 py-2 text-xs font-semibold text-white bg-[#6366F1] hover:bg-indigo-500 rounded-lg"
                >
                  {saving ? 'Saving...' : editingEmp ? 'Save Changes' : 'Add Employee'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {deletingEmp && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70" role="dialog" aria-modal="true">
          <div className="bg-[#1E293B] border border-slate-700 rounded-xl w-full max-w-sm p-6 space-y-4">
            <h3 className="font-display font-semibold text-base text-white">Remove Employee?</h3>
            <p className="text-sm text-slate-300">
              Permanently remove <span className="font-semibold text-white">{deletingEmp.full_name}</span> and their attendance/leave history?
            </p>
            <div className="flex flex-col-reverse sm:flex-row justify-end gap-2">
              <button
                type="button"
                onClick={() => setDeletingEmp(null)}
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
                {saving ? 'Removing...' : 'Remove'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
