import { CheckCircle2, FileText, X, XCircle } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { AttachmentModal } from '../../components/AttachmentModal';
import { StatusBadge } from '../../components/StatusBadge';
import { api, extractApiError } from '../../lib/api';
import { fetchAttachmentBlob, type LoadedAttachment } from '../../lib/files';
import type { LeaveRequest } from '../../types';

export function LeaveApprovalsPage() {
  const [statusFilter, setStatusFilter] = useState<'All' | 'Pending' | 'Approved' | 'Rejected'>('All');
  const [requests, setRequests] = useState<LeaveRequest[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  const [previewAttachment, setPreviewAttachment] = useState<LoadedAttachment | null>(null);
  const [reviewModal, setReviewModal] = useState<{
    request: LeaveRequest;
    decision: 'Approved' | 'Rejected';
  } | null>(null);
  const [adminComment, setAdminComment] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const loadRequests = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.get<{ requests: LeaveRequest[] }>('/admin/leave-requests', {
        params: { status: statusFilter === 'All' ? undefined : statusFilter },
      });
      setRequests(Array.isArray(res.data?.requests) ? res.data.requests : []);
      setError('');
    } catch (err) {
      setError(extractApiError(err, 'Unable to load leave requests.'));
    } finally {
      setLoading(false);
    }
  }, [statusFilter]);

  useEffect(() => {
    loadRequests();
  }, [loadRequests]);

  const handleOpenAttachment = async (reqId: number, idx: number, name: string) => {
    try {
      const loaded = await fetchAttachmentBlob(reqId, idx, name);
      setPreviewAttachment(loaded);
    } catch (err) {
      setError(extractApiError(err, 'Unable to preview document.'));
    }
  };

  const handleConfirmReview = async () => {
    if (!reviewModal) return;
    setSubmitting(true);
    setError('');
    setSuccessMsg('');
    try {
      await api.patch(`/admin/leave-requests/${reviewModal.request.id}/review`, {
        status: reviewModal.decision,
        admin_comment: adminComment,
      });
      setSuccessMsg(
        reviewModal.decision === 'Approved'
          ? `Approved ${reviewModal.request.leave_type} for ${reviewModal.request.employee_name}. Calendar updated to On Leave and ${reviewModal.request.total_days} day(s) deducted from balance.`
          : `Rejected leave request for ${reviewModal.request.employee_name}.`
      );
      setReviewModal(null);
      setAdminComment('');
      await loadRequests();
    } catch (err) {
      setError(extractApiError(err, 'Failed to process review decision.'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-2xl font-bold text-white">Leave Approval Center</h2>
          <p className="mt-1 text-sm text-slate-400">
            Inspect supporting certificates, approve or reject leave requests, and automatically sync employee balances
          </p>
        </div>

        <div className="w-full sm:w-auto grid grid-cols-4 sm:flex items-center gap-1 p-1 bg-[#1E293B] border border-slate-700 rounded-lg self-start">
          {(['All', 'Pending', 'Approved', 'Rejected'] as const).map((tab) => (
            <button
              key={tab}
              type="button"
              onClick={() => setStatusFilter(tab)}
              className={`min-h-[38px] sm:min-h-0 px-2.5 sm:px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
                statusFilter === tab
                  ? 'bg-[#6366F1] text-white'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              {tab}
            </button>
          ))}
        </div>
      </div>

      {error && (
        <div className="p-3.5 rounded-lg bg-rose-500/15 border border-rose-500/30 text-sm text-rose-200">
          {error}
        </div>
      )}
      {successMsg && (
        <div className="p-3.5 rounded-lg bg-emerald-500/15 border border-emerald-500/30 text-sm text-emerald-200">
          {successMsg}
        </div>
      )}

      <div className="bg-[rgba(30,41,59,0.55)] backdrop-blur-xl border border-slate-700/60 rounded-2xl overflow-hidden">
        {loading ? (
          <div className="p-8 text-center text-sm text-slate-400">Loading leave requests...</div>
        ) : requests.length === 0 ? (
          <div className="p-10 text-center text-sm text-slate-400">
            No leave requests found under &ldquo;{statusFilter}&rdquo;.
          </div>
        ) : (
          <>
            <div className="lg:hidden divide-y divide-slate-700/60">
              {requests.map((req) => (
                <div key={req.id} className="p-4 space-y-3">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="font-medium text-white truncate">{req.employee_name}</p>
                      <p className="text-xs text-slate-400 truncate">
                        {req.department} · Bal: {req.leave_balance}d
                      </p>
                    </div>
                    <StatusBadge status={req.status} />
                  </div>

                  <div>
                    <p className="text-xs font-semibold text-indigo-300">{req.leave_type}</p>
                    <p className="font-mono text-xs text-slate-300 tabular-nums mt-0.5">
                      {req.start_date}
                      {req.end_date !== req.start_date ? ` – ${req.end_date}` : ''} ({req.total_days}d)
                    </p>
                  </div>

                  <p className="text-xs text-slate-300 leading-relaxed">{req.reason}</p>
                  {req.admin_comment && (
                    <p className="text-[11px] text-slate-400">Note: {req.admin_comment}</p>
                  )}

                  {req.attachments && req.attachments.length > 0 && (
                    <div className="flex flex-wrap gap-2">
                      {req.attachments.map((att, idx) => (
                        <button
                          key={`${req.id}-${idx}`}
                          type="button"
                          onClick={() => handleOpenAttachment(req.id, idx, att.original_name)}
                          className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md bg-indigo-500/15 border border-indigo-500/30 text-xs font-medium text-indigo-300 hover:text-indigo-200 max-w-full"
                        >
                          <FileText className="w-3.5 h-3.5 shrink-0" />
                          <span className="truncate max-w-[180px]">{att.original_name}</span>
                        </button>
                      ))}
                    </div>
                  )}

                  <div className="grid grid-cols-2 gap-2.5 pt-2 border-t border-slate-800/80">
                    <button
                      type="button"
                      onClick={() => {
                        setAdminComment(req.admin_comment || '');
                        setReviewModal({ request: req, decision: 'Approved' });
                      }}
                      className="min-h-[40px] inline-flex items-center justify-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-emerald-300 bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/30 rounded-lg"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      <span>Approve</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setAdminComment(req.admin_comment || '');
                        setReviewModal({ request: req, decision: 'Rejected' });
                      }}
                      className="min-h-[40px] inline-flex items-center justify-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-rose-300 bg-rose-500/15 hover:bg-rose-500/25 border border-rose-500/30 rounded-lg"
                    >
                      <XCircle className="w-3.5 h-3.5" />
                      <span>Reject</span>
                    </button>
                  </div>
                </div>
              ))}
            </div>

            <div className="hidden lg:block overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-[#0F172A]/60 border-b border-slate-700/70 text-xs font-medium text-slate-400">
                  <tr>
                    <th className="px-5 py-3.5">Employee</th>
                    <th className="px-4 py-3.5">Leave Type &amp; Dates</th>
                    <th className="px-4 py-3.5">Reason</th>
                    <th className="px-4 py-3.5">Documents</th>
                    <th className="px-4 py-3.5">Status</th>
                    <th className="px-5 py-3.5 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-700/60">
                  {requests.map((req) => (
                    <tr key={req.id} className="hover:bg-slate-800/40 align-top">
                      <td className="px-5 py-3.5">
                        <p className="font-medium text-white">{req.employee_name}</p>
                        <p className="text-xs text-slate-400">
                          {req.department} · Bal: {req.leave_balance}d
                        </p>
                      </td>
                      <td className="px-4 py-3.5 whitespace-nowrap">
                        <p className="text-xs font-semibold text-indigo-300">{req.leave_type}</p>
                        <p className="font-mono text-xs text-slate-300 tabular-nums mt-0.5">
                          {req.start_date}
                          {req.end_date !== req.start_date ? ` – ${req.end_date}` : ''} ({req.total_days}d)
                        </p>
                      </td>
                      <td className="px-4 py-3.5 max-w-sm">
                        <p className="text-slate-300 text-xs leading-relaxed">{req.reason}</p>
                        {req.admin_comment && (
                          <p className="mt-1 text-[11px] text-slate-400">Note: {req.admin_comment}</p>
                        )}
                      </td>
                      <td className="px-4 py-3.5">
                        {req.attachments && req.attachments.length > 0 ? (
                          <div className="flex flex-col gap-1">
                            {req.attachments.map((att, idx) => (
                              <button
                                key={`${req.id}-${idx}`}
                                type="button"
                                onClick={() => handleOpenAttachment(req.id, idx, att.original_name)}
                                className="inline-flex items-center gap-1 text-xs font-medium text-indigo-400 hover:text-indigo-300 underline underline-offset-2 text-left"
                              >
                                <FileText className="w-3.5 h-3.5 shrink-0" />
                                <span className="truncate max-w-[130px]">{att.original_name}</span>
                              </button>
                            ))}
                          </div>
                        ) : (
                          <span className="text-xs text-slate-500">None</span>
                        )}
                      </td>
                      <td className="px-4 py-3.5">
                        <StatusBadge status={req.status} />
                      </td>
                      <td className="px-5 py-3.5 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => {
                              setAdminComment(req.admin_comment || '');
                              setReviewModal({ request: req, decision: 'Approved' });
                            }}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold text-emerald-300 bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/30 rounded-md"
                          >
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            <span>Approve</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setAdminComment(req.admin_comment || '');
                              setReviewModal({ request: req, decision: 'Rejected' });
                            }}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold text-rose-300 bg-rose-500/15 hover:bg-rose-500/25 border border-rose-500/30 rounded-md"
                          >
                            <XCircle className="w-3.5 h-3.5" />
                            <span>Reject</span>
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

      {reviewModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70" role="dialog" aria-modal="true">
          <div className="bg-[#1E293B] border border-slate-700 rounded-xl w-full max-w-md p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-display font-semibold text-base text-white">
                {reviewModal.decision === 'Approved' ? 'Approve Leave Request' : 'Reject Leave Request'}
              </h3>
              <button
                type="button"
                onClick={() => setReviewModal(null)}
                className="p-1 text-slate-400 hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-3.5 rounded-lg bg-[#0F172A] border border-slate-700 text-xs space-y-1">
              <p className="font-semibold text-white">
                {reviewModal.request.employee_name} · {reviewModal.request.leave_type}
              </p>
              <p className="font-mono text-slate-400 tabular-nums">
                {reviewModal.request.start_date} to {reviewModal.request.end_date} ({reviewModal.request.total_days} days)
              </p>
              {reviewModal.decision === 'Approved' && (
                <p className="text-emerald-300 pt-1">
                  Approving automatically marks attendance On Leave and deducts {reviewModal.request.total_days} day(s) from leave balance.
                </p>
              )}
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1">
                Manager Comment (Optional)
              </label>
              <textarea
                rows={3}
                value={adminComment}
                onChange={(e) => setAdminComment(e.target.value)}
                placeholder="Add manager note for employee..."
                className="w-full px-3 py-2 text-sm bg-[#0F172A] text-white border border-slate-700 rounded-lg"
              />
            </div>

            <div className="flex flex-col-reverse sm:flex-row justify-end gap-2">
              <button
                type="button"
                onClick={() => setReviewModal(null)}
                className="w-full sm:w-auto min-h-[42px] sm:min-h-0 px-4 py-2 text-xs font-medium text-slate-300 border border-slate-700 rounded-lg"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={submitting}
                onClick={handleConfirmReview}
                className={`w-full sm:w-auto min-h-[42px] sm:min-h-0 px-4 py-2 text-xs font-semibold text-white rounded-lg ${
                  reviewModal.decision === 'Approved'
                    ? 'bg-emerald-600 hover:bg-emerald-500'
                    : 'bg-rose-600 hover:bg-rose-500'
                }`}
              >
                {submitting
                  ? 'Saving...'
                  : reviewModal.decision === 'Approved'
                  ? 'Confirm Approval'
                  : 'Confirm Rejection'}
              </button>
            </div>
          </div>
        </div>
      )}

      <AttachmentModal attachment={previewAttachment} onClose={() => setPreviewAttachment(null)} />
    </div>
  );
}
