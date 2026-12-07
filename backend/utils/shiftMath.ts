export function parseTimeToMinutes(timeStr: string | null | undefined): number | null {
  if (!timeStr) return null;
  const parts = timeStr.trim().split(':').map(Number);
  if (parts.length < 2 || Number.isNaN(parts[0]) || Number.isNaN(parts[1])) {
    return null;
  }
  return parts[0] * 60 + parts[1];
}

export function computeShiftMetrics(params: {
  shiftStart: string;
  shiftEnd: string;
  clockIn?: string | null;
  clockOut?: string | null;
  explicitStatus?: 'Present' | 'Late' | 'Absent' | 'On Leave' | 'Half-Day';
}): {
  status: 'Present' | 'Late' | 'Absent' | 'On Leave' | 'Half-Day';
  lateMinutes: number;
  workedMinutes: number;
  overtimeMinutes: number;
} {
  const shiftStartMin = parseTimeToMinutes(params.shiftStart) ?? 9 * 60;
  let shiftEndMin = parseTimeToMinutes(params.shiftEnd) ?? 17 * 60;
  if (shiftEndMin <= shiftStartMin) {
    shiftEndMin += 24 * 60; // Night shift crossing midnight
  }
  const scheduledDuration = shiftEndMin - shiftStartMin;

  if (params.explicitStatus === 'Absent' || params.explicitStatus === 'On Leave') {
    return {
      status: params.explicitStatus,
      lateMinutes: 0,
      workedMinutes: 0,
      overtimeMinutes: 0,
    };
  }

  let clockInMin = parseTimeToMinutes(params.clockIn);
  let clockOutMin = parseTimeToMinutes(params.clockOut);

  let lateMinutes = 0;
  if (clockInMin !== null) {
    // Handle night shift early/late check-in around midnight
    if (shiftStartMin >= 18 * 60 && clockInMin < 6 * 60) {
      clockInMin += 24 * 60;
    }
    lateMinutes = Math.max(0, clockInMin - shiftStartMin);
  }

  let workedMinutes = 0;
  let overtimeMinutes = 0;
  if (clockInMin !== null && clockOutMin !== null) {
    if (clockOutMin < clockInMin) {
      clockOutMin += 24 * 60;
    }
    workedMinutes = Math.max(0, clockOutMin - clockInMin);
    overtimeMinutes = Math.max(0, workedMinutes - scheduledDuration);
  }

  let status = params.explicitStatus;
  if (!status) {
    status = lateMinutes > 5 ? 'Late' : 'Present';
  }

  return {
    status,
    lateMinutes,
    workedMinutes,
    overtimeMinutes,
  };
}

export function enumerateDatesInclusive(startDate: string, endDate: string): string[] {
  const dates: string[] = [];
  const current = new Date(`${startDate}T12:00:00Z`);
  const end = new Date(`${endDate}T12:00:00Z`);
  let guard = 0;
  while (current <= end && guard < 90) {
    dates.push(current.toISOString().slice(0, 10));
    current.setUTCDate(current.getUTCDate() + 1);
    guard++;
  }
  return dates;
}

export function getLocalDateIso(date: Date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}
