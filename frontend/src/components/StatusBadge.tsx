import { CalendarOff, CheckCircle2, Clock, Hourglass, XCircle } from 'lucide-react';
import type { AttendanceStatus, LeaveStatus } from '../types';

type StatusValue = AttendanceStatus | LeaveStatus;

const STATUS_STYLES: Record<
  StatusValue,
  { text: string; bg: string; border: string; icon: typeof CheckCircle2 }
> = {
  Present: {
    text: 'text-emerald-300',
    bg: 'bg-emerald-500/15',
    border: 'border-emerald-500/30',
    icon: CheckCircle2,
  },
  Approved: {
    text: 'text-emerald-300',
    bg: 'bg-emerald-500/15',
    border: 'border-emerald-500/30',
    icon: CheckCircle2,
  },
  Late: {
    text: 'text-amber-300',
    bg: 'bg-amber-500/15',
    border: 'border-amber-500/30',
    icon: Clock,
  },
  Pending: {
    text: 'text-amber-300',
    bg: 'bg-amber-500/15',
    border: 'border-amber-500/30',
    icon: Hourglass,
  },
  'On Leave': {
    text: 'text-indigo-300',
    bg: 'bg-indigo-500/15',
    border: 'border-indigo-500/30',
    icon: CalendarOff,
  },
  'Half-Day': {
    text: 'text-sky-300',
    bg: 'bg-sky-500/15',
    border: 'border-sky-500/30',
    icon: Clock,
  },
  Absent: {
    text: 'text-rose-300',
    bg: 'bg-rose-500/15',
    border: 'border-rose-500/30',
    icon: XCircle,
  },
  Rejected: {
    text: 'text-rose-300',
    bg: 'bg-rose-500/15',
    border: 'border-rose-500/30',
    icon: XCircle,
  },
};

export function StatusBadge({ status }: { status: StatusValue }) {
  const cfg = STATUS_STYLES[status] || STATUS_STYLES.Pending;
  const Icon = cfg.icon;

  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium rounded-md border whitespace-nowrap shrink-0 ${cfg.bg} ${cfg.text} ${cfg.border}`}
    >
      <Icon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
      <span>{status}</span>
    </span>
  );
}
