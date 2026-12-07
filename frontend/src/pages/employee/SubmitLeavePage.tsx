import { CheckCircle2, FileText, Upload, X } from 'lucide-react';
import { useState, type ChangeEvent, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { api, extractApiError } from '../../lib/api';
import type { LeaveType } from '../../types';

const LEAVE_TYPES: LeaveType[] = ['Annual Leave', 'Sick Leave', 'Emergency Absence'];

export function SubmitLeavePage() {
  const navigate = useNavigate();
  const todayIso = new Date().toISOString().slice(0, 10);

  const [leaveType, setLeaveType] = useState<LeaveType>('Annual Leave');
  const [startDate, setStartDate] = useState(todayIso);
  const [endDate, setEndDate] = useState(todayIso);
  const [reason, setReason] = useState('');
  const [files, setFiles] = useState<File[]>([]);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const handleFilesSelected = (e: ChangeEvent<HTMLInputElement>) => {
    const picked = Array.from(e.target.files || []);
    if (picked.length === 0) return;

    const allowed = new Set(['application/pdf', 'image/jpeg', 'image/png']);
    for (const f of picked) {
      if (!allowed.has(f.type)) {
        setError('Only PDF, JPG, and PNG supporting files are accepted.');
        return;
      }
      if (f.size > 5 * 1024 * 1024) {
        setError(`"${f.name}" exceeds the 5 MB per-file limit.`);
        return;
      }
    }

    const merged = [...files, ...picked].slice(0, 5);
    if (files.length + picked.length > 5) {
      setError('Maximum 5 supporting files allowed per leave request.');
    } else {
      setError('');
    }
    setFiles(merged);
    e.target.value = '';
  };

  const removeFile = (index: number) => {
    setFiles((prev) => prev.filter((_, idx) => idx !== index));
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);

    try {
      const formData = new FormData();
      formData.append('leave_type', leaveType);
      formData.append('start_date', startDate);
      formData.append('end_date', endDate);
      formData.append('reason', reason.trim());
      for (const f of files) {
        formData.append('attachments', f);
      }

      await api.post('/employee/leave-requests', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });

      setSuccess(true);
      setReason('');
      setFiles([]);
      setTimeout(() => navigate('/employee/history'), 900);
    } catch (err) {
      setError(extractApiError(err, 'Unable to submit leave request.'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-2xl mx-auto space-y-6">
      <div>
        <h2 className="font-display text-2xl font-bold text-white">Submit Leave &amp; Absence Request</h2>
        <p className="mt-1 text-sm text-slate-400">
          Request Sick Leave, Annual Leave, or Emergency Absence and attach supporting medical certificates or receipts (up to 5 files).
        </p>
      </div>

      <div className="bg-[rgba(30,41,59,0.55)] backdrop-blur-xl border border-slate-700/60 rounded-2xl p-4 sm:p-8">
        {error && (
          <div role="alert" className="mb-6 p-3.5 rounded-lg bg-rose-500/15 border border-rose-500/30 text-sm text-rose-200">
            {error}
          </div>
        )}

        {success && (
          <div role="status" className="mb-6 p-4 rounded-lg bg-emerald-500/15 border border-emerald-500/30 text-sm text-emerald-200 flex items-center gap-2.5">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>Leave request submitted for HR review. Redirecting to history...</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-6">
          <div>
            <span className="block text-sm font-medium text-slate-300 mb-2">Leave Category</span>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 p-1 bg-[#0F172A] border border-slate-700 rounded-lg">
              {LEAVE_TYPES.map((type) => (
                <button
                  key={type}
                  type="button"
                  onClick={() => setLeaveType(type)}
                  className={`min-h-[42px] sm:min-h-0 py-2 px-3 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
                    leaveType === type
                      ? 'bg-[#6366F1] text-white'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  {type}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="lv-start" className="block text-sm font-medium text-slate-300 mb-1.5">
                Start Date
              </label>
              <input
                id="lv-start"
                type="date"
                required
                value={startDate}
                onChange={(e) => {
                  setStartDate(e.target.value);
                  if (endDate < e.target.value) setEndDate(e.target.value);
                }}
                className="w-full px-3.5 py-2.5 text-sm font-mono bg-[#0F172A] text-white border border-slate-700 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#6366F1]"
              />
            </div>

            <div>
              <label htmlFor="lv-end" className="block text-sm font-medium text-slate-300 mb-1.5">
                End Date
              </label>
              <input
                id="lv-end"
                type="date"
                required
                min={startDate}
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                className="w-full px-3.5 py-2.5 text-sm font-mono bg-[#0F172A] text-white border border-slate-700 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#6366F1]"
              />
            </div>
          </div>

          <div>
            <label htmlFor="lv-reason" className="block text-sm font-medium text-slate-300 mb-1.5">
              Detailed Reason
            </label>
            <textarea
              id="lv-reason"
              required
              minLength={8}
              rows={4}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="Explain the reason for your absence or coverage handover notes..."
              className="w-full px-3.5 py-2.5 text-sm bg-[#0F172A] text-white border border-slate-700 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#6366F1]"
            />
          </div>

          <div className="space-y-3">
            <span className="block text-sm font-medium text-slate-300">
              Supporting Attachments (Optional · Multi-file PDF, JPG, PNG · Max 5 files)
            </span>

            <label className="flex flex-col items-center justify-center text-center px-4 sm:px-6 py-6 sm:py-7 border border-dashed border-slate-600 rounded-xl bg-[#0F172A]/60 hover:bg-[#0F172A] cursor-pointer transition-colors">
              <Upload className="w-6 h-6 text-[#6366F1] mb-2" />
              <span className="text-sm font-medium text-white">
                Select medical notes, travel receipts, or documents
              </span>
              <span className="text-xs text-slate-400 mt-1">
                PDF, JPG, PNG · Up to 5 MB each · {files.length}/5 attached
              </span>
              <input
                type="file"
                multiple
                accept=".pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png"
                onChange={handleFilesSelected}
                className="sr-only"
              />
            </label>

            {files.length > 0 && (
              <div className="space-y-2">
                {files.map((f, idx) => (
                  <div
                    key={`${f.name}-${idx}`}
                    className="flex items-center justify-between gap-3 px-3.5 sm:px-4 py-2.5 bg-[#0F172A] border border-slate-700 rounded-lg"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <FileText className="w-4 h-4 text-indigo-400 shrink-0" />
                      <div className="min-w-0">
                        <p className="text-xs font-medium text-white truncate">{f.name}</p>
                        <p className="text-[11px] text-slate-400 tabular-nums">
                          {(f.size / 1024).toFixed(1)} KB
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => removeFile(idx)}
                      className="min-h-[36px] min-w-[36px] inline-flex items-center justify-center rounded-md text-slate-400 hover:text-rose-300 hover:bg-rose-500/10 shrink-0"
                      aria-label="Remove attachment"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="flex flex-col-reverse sm:flex-row items-stretch sm:items-center justify-end gap-3 pt-3 border-t border-slate-700/70">
            <button
              type="button"
              onClick={() => navigate('/employee/dashboard')}
              className="w-full sm:w-auto min-h-[44px] px-4 py-2 text-sm font-medium text-slate-300 bg-slate-800 hover:bg-slate-700 border border-slate-700 rounded-lg"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="w-full sm:w-auto min-h-[44px] px-5 py-2 text-sm font-semibold text-white bg-[#6366F1] hover:bg-indigo-500 disabled:opacity-60 rounded-lg transition-colors"
            >
              {submitting ? 'Submitting...' : 'Submit Leave Request'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
