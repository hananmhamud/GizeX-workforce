import fs from 'node:fs';
import { Router } from 'express';
import { getDb } from '../db.ts';
import { authenticateToken, requireRole, type AuthRequest } from '../middleware/auth.ts';
import { handleMultiUploadMiddleware } from '../middleware/upload.ts';
import { computeShiftMetrics, enumerateDatesInclusive, getLocalDateIso } from '../utils/shiftMath.ts';

const router = Router();

router.use(authenticateToken, requireRole('employee'));

interface EmployeeUserRow {
  id: number;
  full_name: string;
  email: string;
  role: 'employee' | 'admin';
  employee_code: string | null;
  department: string;
  shift_name: string;
  shift_start: string;
  shift_end: string;
  hourly_rate: number;
  leave_balance: number;
}

interface AttendanceRow {
  id: number;
  user_id: number;
  attendance_date: string;
  clock_in: string | null;
  clock_out: string | null;
  status: 'Present' | 'Late' | 'Absent' | 'On Leave' | 'Half-Day';
  late_minutes: number;
  overtime_minutes: number;
  worked_minutes: number;
  remarks: string | null;
}

interface LeaveRow {
  id: number;
  user_id: number;
  leave_type: 'Sick Leave' | 'Annual Leave' | 'Emergency Absence';
  start_date: string;
  end_date: string;
  total_days: number;
  reason: string;
  attachments_json: unknown;
  status: 'Pending' | 'Approved' | 'Rejected';
  admin_comment: string | null;
  reviewed_at: string | null;
  created_at: string;
}

function parseAttachments(raw: unknown) {
  if (!raw) return [];
  if (Array.isArray(raw)) return raw;
  if (typeof raw === 'string') {
    try {
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }
  return [];
}

function formatCurrentTimeHHMMSS(): string {
  const now = new Date();
  return now.toTimeString().slice(0, 8);
}

router.get('/dashboard', async (req: AuthRequest, res) => {
  try {
    const userId = req.user!.id;
    const db = await getDb();
    const todayIso = getLocalDateIso();
    const currentMonth = todayIso.slice(0, 7);

    const profile = await db.get<EmployeeUserRow>(
      `SELECT id, full_name, email, role, employee_code, department, shift_name, shift_start, shift_end, hourly_rate, leave_balance
       FROM users WHERE id = ?`,
      [userId]
    );

    const todayAttendance = await db.get<AttendanceRow>(
      'SELECT * FROM attendance WHERE user_id = ? AND attendance_date = ?',
      [userId, todayIso]
    );

    const monthRecords = await db.all<AttendanceRow>(
      `SELECT * FROM attendance
       WHERE user_id = ? AND attendance_date >= ? AND attendance_date <= ?
       ORDER BY attendance_date DESC`,
      [userId, `${currentMonth}-01`, `${currentMonth}-31`]
    );

    const leaves = await db.all<LeaveRow>(
      `SELECT * FROM leave_requests
       WHERE user_id = ?
       ORDER BY created_at DESC LIMIT 5`,
      [userId]
    );

    const announcements = await db.all(
      `SELECT a.id, a.title, a.message, a.priority, a.created_at, u.full_name as author_name
       FROM announcements a
       LEFT JOIN users u ON a.author_id = u.id
       ORDER BY a.created_at DESC LIMIT 5`
    );

    const totalSessions = monthRecords.length;
    const onTimeCount = monthRecords.filter((r) => r.status === 'Present' || r.status === 'On Leave').length;
    const punctualityScore = totalSessions > 0 ? Math.round((onTimeCount / totalSessions) * 1000) / 10 : 100;
    const totalWorkedMinutes = monthRecords.reduce((acc, r) => acc + Number(r.worked_minutes || 0), 0);
    const totalOvertimeMinutes = monthRecords.reduce((acc, r) => acc + Number(r.overtime_minutes || 0), 0);

    res.json({
      profile,
      todayAttendance: todayAttendance || null,
      metrics: {
        punctualityScore,
        leaveBalance: Number(profile?.leave_balance ?? 0),
        monthWorkedHours: Math.round((totalWorkedMinutes / 60) * 10) / 10,
        monthOvertimeHours: Math.round((totalOvertimeMinutes / 60) * 10) / 10,
        pendingRequests: leaves.filter((l) => l.status === 'Pending').length,
      },
      recentLeaves: leaves.map((l) => ({
        ...l,
        attachments: parseAttachments(l.attachments_json),
      })),
      announcements,
    });
  } catch (err) {
    console.error('Employee dashboard error:', err);
    res.status(500).json({ error: 'Unable to load employee dashboard.' });
  }
});

router.post('/clock-in', async (req: AuthRequest, res) => {
  try {
    const userId = req.user!.id;
    const db = await getDb();
    const todayIso = getLocalDateIso();

    const existing = await db.get<AttendanceRow>(
      'SELECT * FROM attendance WHERE user_id = ? AND attendance_date = ?',
      [userId, todayIso]
    );

    if (existing && existing.clock_in) {
      res.status(409).json({ error: 'You have already clocked in today.' });
      return;
    }

    const user = await db.get<EmployeeUserRow>(
      'SELECT shift_start, shift_end FROM users WHERE id = ?',
      [userId]
    );
    if (!user) {
      res.status(404).json({ error: 'Employee profile not found.' });
      return;
    }

    const clockInTime = formatCurrentTimeHHMMSS();
    const metrics = computeShiftMetrics({
      shiftStart: user.shift_start,
      shiftEnd: user.shift_end,
      clockIn: clockInTime,
      clockOut: null,
    });

    if (existing) {
      await db.run(
        `UPDATE attendance
         SET clock_in = ?, status = ?, late_minutes = ?, updated_at = CURRENT_TIMESTAMP
         WHERE id = ?`,
        [clockInTime, metrics.status, metrics.lateMinutes, existing.id]
      );
    } else {
      await db.run(
        `INSERT INTO attendance (user_id, attendance_date, clock_in, status, late_minutes, overtime_minutes, worked_minutes)
         VALUES (?, ?, ?, ?, ?, 0, 0)`,
        [userId, todayIso, clockInTime, metrics.status, metrics.lateMinutes]
      );
    }

    const updated = await db.get<AttendanceRow>(
      'SELECT * FROM attendance WHERE user_id = ? AND attendance_date = ?',
      [userId, todayIso]
    );

    res.status(201).json({ attendance: updated });
  } catch (err) {
    console.error('Clock-in error:', err);
    res.status(500).json({ error: 'Failed to record clock-in.' });
  }
});

router.post('/clock-out', async (req: AuthRequest, res) => {
  try {
    const userId = req.user!.id;
    const db = await getDb();
    const todayIso = getLocalDateIso();

    const existing = await db.get<AttendanceRow>(
      'SELECT * FROM attendance WHERE user_id = ? AND attendance_date = ?',
      [userId, todayIso]
    );

    if (!existing || !existing.clock_in) {
      res.status(400).json({ error: 'Please clock in before clocking out.' });
      return;
    }

    if (existing.clock_out) {
      res.status(409).json({ error: 'You have already clocked out for today.' });
      return;
    }

    const user = await db.get<EmployeeUserRow>(
      'SELECT shift_start, shift_end FROM users WHERE id = ?',
      [userId]
    );

    const clockOutTime = formatCurrentTimeHHMMSS();
    const metrics = computeShiftMetrics({
      shiftStart: user?.shift_start || '09:00',
      shiftEnd: user?.shift_end || '17:00',
      clockIn: existing.clock_in,
      clockOut: clockOutTime,
      explicitStatus: existing.status,
    });

    await db.run(
      `UPDATE attendance
       SET clock_out = ?, worked_minutes = ?, overtime_minutes = ?, updated_at = CURRENT_TIMESTAMP
       WHERE id = ?`,
      [clockOutTime, metrics.workedMinutes, metrics.overtimeMinutes, existing.id]
    );

    const updated = await db.get<AttendanceRow>(
      'SELECT * FROM attendance WHERE id = ?',
      [existing.id]
    );

    res.json({ attendance: updated });
  } catch (err) {
    console.error('Clock-out error:', err);
    res.status(500).json({ error: 'Failed to record clock-out.' });
  }
});

router.get('/attendance', async (req: AuthRequest, res) => {
  try {
    const userId = req.user!.id;
    const { month, status } = req.query as { month?: string; status?: string };
    const db = await getDb();

    let sql = 'SELECT * FROM attendance WHERE user_id = ?';
    const params: unknown[] = [userId];

    if (month && /^\d{4}-\d{2}$/.test(month)) {
      sql += ' AND attendance_date >= ? AND attendance_date <= ?';
      params.push(`${month}-01`, `${month}-31`);
    }

    if (status && ['Present', 'Late', 'Absent', 'On Leave', 'Half-Day'].includes(status)) {
      sql += ' AND status = ?';
      params.push(status);
    }

    sql += ' ORDER BY attendance_date DESC';
    const records = await db.all<AttendanceRow>(sql, params);
    res.json({ records });
  } catch (err) {
    console.error('Employee attendance error:', err);
    res.status(500).json({ error: 'Unable to fetch attendance history.' });
  }
});

router.get('/leave-requests', async (req: AuthRequest, res) => {
  try {
    const userId = req.user!.id;
    const db = await getDb();
    const rows = await db.all<LeaveRow>(
      'SELECT * FROM leave_requests WHERE user_id = ? ORDER BY created_at DESC',
      [userId]
    );
    res.json({
      requests: rows.map((r) => ({
        ...r,
        attachments: parseAttachments(r.attachments_json),
      })),
    });
  } catch (err) {
    console.error('Employee leave list error:', err);
    res.status(500).json({ error: 'Unable to fetch leave requests.' });
  }
});

router.post('/leave-requests', handleMultiUploadMiddleware, async (req: AuthRequest, res) => {
  const uploadedFiles = (req.files as Express.Multer.File[] | undefined) || [];
  const cleanupFiles = () => {
    for (const f of uploadedFiles) {
      if (f.path && fs.existsSync(f.path)) {
        fs.unlinkSync(f.path);
      }
    }
  };

  try {
    const userId = req.user!.id;
    const { leave_type, start_date, end_date, reason } = req.body as {
      leave_type?: string;
      start_date?: string;
      end_date?: string;
      reason?: string;
    };

    const validTypes = new Set(['Sick Leave', 'Annual Leave', 'Emergency Absence']);
    const effectiveType = leave_type && validTypes.has(leave_type) ? leave_type : 'Annual Leave';

    const isoRegex = /^\d{4}-\d{2}-\d{2}$/;
    if (!start_date || !isoRegex.test(start_date)) {
      cleanupFiles();
      res.status(400).json({ error: 'Valid start date (YYYY-MM-DD) is required.' });
      return;
    }
    const effectiveEnd = end_date && isoRegex.test(end_date) ? end_date : start_date;
    if (effectiveEnd < start_date) {
      cleanupFiles();
      res.status(400).json({ error: 'End date cannot precede start date.' });
      return;
    }

    const trimmedReason = (reason || '').trim();
    if (!trimmedReason || trimmedReason.length < 8) {
      cleanupFiles();
      res.status(400).json({ error: 'Please provide a detailed reason (at least 8 characters).' });
      return;
    }

    const totalDays = enumerateDatesInclusive(start_date, effectiveEnd).length;
    const attachmentsMeta = uploadedFiles.map((f) => ({
      path: f.filename,
      original_name: f.originalname,
      mime_type: f.mimetype,
      size: f.size,
    }));

    const db = await getDb();
    const insertRes = await db.run(
      `INSERT INTO leave_requests (
        user_id, leave_type, start_date, end_date, total_days, reason, attachments_json, status
      ) VALUES (?, ?, ?, ?, ?, ?, ?, 'Pending')`,
      [
        userId,
        effectiveType,
        start_date,
        effectiveEnd,
        totalDays,
        trimmedReason,
        JSON.stringify(attachmentsMeta),
      ]
    );

    const created = await db.get<LeaveRow>('SELECT * FROM leave_requests WHERE id = ?', [insertRes.insertId]);
    res.status(201).json({
      request: created
        ? { ...created, attachments: parseAttachments(created.attachments_json) }
        : null,
    });
  } catch (err) {
    cleanupFiles();
    console.error('Submit leave error:', err);
    res.status(500).json({ error: 'Failed to submit leave request.' });
  }
});

router.get('/payslip-estimate', async (req: AuthRequest, res) => {
  try {
    const userId = req.user!.id;
    const monthParam = (req.query.month as string) || new Date().toISOString().slice(0, 7);
    const validMonth = /^\d{4}-\d{2}$/.test(monthParam)
      ? monthParam
      : new Date().toISOString().slice(0, 7);

    const db = await getDb();
    const profile = await db.get<EmployeeUserRow>(
      `SELECT id, full_name, email, employee_code, department, shift_name, shift_start, shift_end, hourly_rate, leave_balance
       FROM users WHERE id = ?`,
      [userId]
    );
    if (!profile) {
      res.status(404).json({ error: 'Employee profile not found.' });
      return;
    }

    const records = await db.all<AttendanceRow>(
      `SELECT * FROM attendance
       WHERE user_id = ? AND attendance_date >= ? AND attendance_date <= ?`,
      [userId, `${validMonth}-01`, `${validMonth}-31`]
    );

    const hourlyRate = Number(profile.hourly_rate || 35);
    const totalWorkedMinutes = records.reduce((sum, r) => sum + Number(r.worked_minutes || 0), 0);
    const totalOvertimeMinutes = records.reduce((sum, r) => sum + Number(r.overtime_minutes || 0), 0);
    const totalLateMinutes = records.reduce((sum, r) => sum + Number(r.late_minutes || 0), 0);
    const regularMinutes = Math.max(0, totalWorkedMinutes - totalOvertimeMinutes);

    const onLeaveDays = records.filter((r) => r.status === 'On Leave').length;
    const absentDays = records.filter((r) => r.status === 'Absent').length;
    const lateCount = records.filter((r) => r.status === 'Late').length;

    const regularHours = Math.round((regularMinutes / 60) * 100) / 100;
    const paidLeaveHours = onLeaveDays * 8;
    const overtimeHours = Math.round((totalOvertimeMinutes / 60) * 100) / 100;

    const basePay = Math.round((regularHours + paidLeaveHours) * hourlyRate * 100) / 100;
    const overtimePay = Math.round(overtimeHours * hourlyRate * 1.5 * 100) / 100;
    const punctualityBonus =
      records.length > 0 && lateCount === 0 && absentDays === 0 ? 150.0 : 0.0;
    const latePenalty = Math.round((totalLateMinutes / 60) * hourlyRate * 100) / 100;
    const absenceDeduction = Math.round(absentDays * 8 * hourlyRate * 100) / 100;

    const estimatedNetPay = Math.max(
      0,
      Math.round((basePay + overtimePay + punctualityBonus - latePenalty) * 100) / 100
    );

    res.json({
      month: validMonth,
      profile,
      breakdown: {
        sessionsLogged: records.length,
        regularHours,
        paidLeaveHours,
        overtimeHours,
        totalLateMinutes,
        absentDays,
        hourlyRate,
        basePay,
        overtimePay,
        punctualityBonus,
        latePenalty,
        absenceDeduction,
        estimatedNetPay,
      },
    });
  } catch (err) {
    console.error('Payslip estimator error:', err);
    res.status(500).json({ error: 'Unable to calculate payslip estimate.' });
  }
});

export default router;
