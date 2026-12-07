import { Building2, Clock3, DollarSign, ShieldCheck, Wallet } from 'lucide-react';
import { useEffect, useState } from 'react';
import { api, extractApiError } from '../../lib/api';
import type { User } from '../../types';

interface PayslipResponse {
  month: string;
  profile: User;
  breakdown: {
    sessionsLogged: number;
    regularHours: number;
    paidLeaveHours: number;
    overtimeHours: number;
    totalLateMinutes: number;
    absentDays: number;
    hourlyRate: number;
    basePay: number;
    overtimePay: number;
    punctualityBonus: number;
    latePenalty: number;
    absenceDeduction: number;
    estimatedNetPay: number;
  };
}

export function ProfilePayslipPage() {
  const [month, setMonth] = useState(() => new Date().toISOString().slice(0, 7));
  const [data, setData] = useState<PayslipResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    setLoading(true);
    api
      .get<PayslipResponse>('/employee/payslip-estimate', { params: { month } })
      .then((res) => {
        if (active) {
          setData(res.data);
          setError('');
        }
      })
      .catch((err) => {
        if (active) setError(extractApiError(err, 'Unable to load payslip estimator.'));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [month]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-2xl font-bold text-white">
            Profile &amp; Payslip Estimator
          </h2>
          <p className="mt-1 text-sm text-slate-400">
            Assigned shift schedule, worked hours, overtime multiplier, and attendance-based adjustments
          </p>
        </div>

        <div className="w-full sm:w-auto">
          <label htmlFor="pay-month" className="block text-xs font-medium text-slate-400 mb-1">
            Pay Period
          </label>
          <input
            id="pay-month"
            type="month"
            value={month}
            onChange={(e) => setMonth(e.target.value)}
            className="w-full sm:w-auto min-h-[42px] sm:min-h-0 px-3 py-1.5 text-xs font-mono bg-[#1E293B] text-white border border-slate-700 rounded-lg"
          />
        </div>
      </div>

      {error && (
        <div className="p-3.5 rounded-lg bg-rose-500/15 border border-rose-500/30 text-sm text-rose-200">
          {error}
        </div>
      )}

      {loading ? (
        <div className="h-72 bg-[rgba(30,41,59,0.55)] backdrop-blur-xl border border-slate-700/60 rounded-2xl animate-pulse" />
      ) : data ? (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Shift & Profile Card */}
          <div className="bg-[rgba(30,41,59,0.55)] backdrop-blur-xl border border-slate-700/60 rounded-2xl p-4 sm:p-6 space-y-5">
            <div className="min-w-0">
              <h3 className="font-display text-lg font-bold text-white truncate">{data.profile.full_name}</h3>
              <p className="text-xs text-slate-400 mt-0.5 truncate">{data.profile.email}</p>
            </div>

            <div className="space-y-3 pt-3 border-t border-slate-700/70 text-sm">
              <div className="flex items-center justify-between gap-3">
                <span className="text-slate-400 flex items-center gap-2 shrink-0">
                  <ShieldCheck className="w-4 h-4 text-indigo-400" />
                  <span>Employee Code</span>
                </span>
                <span className="font-mono text-white truncate">{data.profile.employee_code || '—'}</span>
              </div>
              <div className="flex items-center justify-between gap-3">
                <span className="text-slate-400 flex items-center gap-2 shrink-0">
                  <Building2 className="w-4 h-4 text-indigo-400" />
                  <span>Department</span>
                </span>
                <span className="text-white text-right truncate">{data.profile.department}</span>
              </div>
              <div className="flex items-center justify-between gap-3">
                <span className="text-slate-400 flex items-center gap-2 shrink-0">
                  <Clock3 className="w-4 h-4 text-emerald-400" />
                  <span>Assigned Shift</span>
                </span>
                <span className="text-white text-right truncate">{data.profile.shift_name}</span>
              </div>
              <div className="flex items-center justify-between gap-3">
                <span className="text-slate-400 shrink-0">Shift Hours</span>
                <span className="font-mono text-slate-200 tabular-nums">
                  {data.profile.shift_start} – {data.profile.shift_end}
                </span>
              </div>
              <div className="flex items-center justify-between gap-3">
                <span className="text-slate-400 flex items-center gap-2 shrink-0">
                  <DollarSign className="w-4 h-4 text-amber-400" />
                  <span>Base Hourly Rate</span>
                </span>
                <span className="font-mono font-semibold text-white tabular-nums">
                  ${data.breakdown.hourlyRate.toFixed(2)}/hr
                </span>
              </div>
              <div className="flex items-center justify-between gap-3">
                <span className="text-slate-400 shrink-0">Leave Balance</span>
                <span className="font-mono font-semibold text-emerald-300 tabular-nums">
                  {Number(data.profile.leave_balance)} days
                </span>
              </div>
            </div>
          </div>

          {/* Payslip Estimator Breakdown */}
          <div className="lg:col-span-2 bg-[rgba(30,41,59,0.55)] backdrop-blur-xl border border-slate-700/60 rounded-2xl p-4 sm:p-6 space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-700/70">
              <div className="flex items-center gap-2.5 min-w-0">
                <Wallet className="w-5 h-5 text-[#6366F1] shrink-0" />
                <div className="min-w-0">
                  <h3 className="font-display font-semibold text-base text-white">
                    Estimated Earnings Statement ({data.month})
                  </h3>
                  <p className="text-xs text-slate-400 tabular-nums">
                    Based on {data.breakdown.sessionsLogged} logged attendance sessions
                  </p>
                </div>
              </div>
              <div className="text-left sm:text-right shrink-0">
                <span className="text-xs text-slate-400">Estimated Total</span>
                <p className="text-2xl sm:text-3xl font-display font-bold text-emerald-400 font-mono tabular-nums">
                  ${data.breakdown.estimatedNetPay.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                </p>
              </div>
            </div>

            <div className="space-y-3 text-sm tabular-nums">
              <div className="flex items-center justify-between gap-4 py-2 border-b border-slate-700/50">
                <div className="min-w-0">
                  <p className="text-white font-medium">Regular &amp; Paid Leave Hours</p>
                  <p className="text-xs text-slate-400 font-mono">
                    {data.breakdown.regularHours}h worked + {data.breakdown.paidLeaveHours}h paid leave @ ${data.breakdown.hourlyRate.toFixed(2)}/hr
                  </p>
                </div>
                <span className="font-mono font-semibold text-white shrink-0">
                  +${data.breakdown.basePay.toFixed(2)}
                </span>
              </div>

              <div className="flex items-center justify-between gap-4 py-2 border-b border-slate-700/50">
                <div className="min-w-0">
                  <p className="text-white font-medium">Overtime Pay (1.5x Multiplier)</p>
                  <p className="text-xs text-slate-400 font-mono">
                    {data.breakdown.overtimeHours}h overtime @ ${(data.breakdown.hourlyRate * 1.5).toFixed(2)}/hr
                  </p>
                </div>
                <span className="font-mono font-semibold text-emerald-400 shrink-0">
                  +${data.breakdown.overtimePay.toFixed(2)}
                </span>
              </div>

              <div className="flex items-center justify-between gap-4 py-2 border-b border-slate-700/50">
                <div className="min-w-0">
                  <p className="text-white font-medium">Monthly Punctuality Bonus</p>
                  <p className="text-xs text-slate-400">
                    Awarded for zero late arrivals and zero unexcused absences
                  </p>
                </div>
                <span
                  className={`font-mono font-semibold shrink-0 ${
                    data.breakdown.punctualityBonus > 0 ? 'text-emerald-400' : 'text-slate-500'
                  }`}
                >
                  +${data.breakdown.punctualityBonus.toFixed(2)}
                </span>
              </div>

              <div className="flex items-center justify-between gap-4 py-2">
                <div className="min-w-0">
                  <p className="text-white font-medium">Late Arrival Deduction</p>
                  <p className="text-xs text-slate-400 font-mono">
                    {data.breakdown.totalLateMinutes} late minutes · {data.breakdown.absentDays} unexcused absences
                  </p>
                </div>
                <span
                  className={`font-mono font-semibold shrink-0 ${
                    data.breakdown.latePenalty > 0 ? 'text-amber-400' : 'text-slate-400'
                  }`}
                >
                  -${data.breakdown.latePenalty.toFixed(2)}
                </span>
              </div>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
