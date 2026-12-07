import bcrypt from 'bcryptjs';
import { Router } from 'express';
import { getDb, type DatabaseClient } from '../db.ts';
import { authenticateToken, requireRole, type AuthRequest } from '../middleware/auth.ts';
import { computeShiftMetrics, enumerateDatesInclusive, getLocalDateIso } from '../utils/shiftMath.ts';

const router = Router();

router.use(authenticateToken, requireRole('admin'));

const VALID_STATUSES = new Set(['Present', 'Late', 'Absent', 'On Leave', 'Half-Day']);
const ISO_DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;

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

async function upsertAttendanceRecord(
  client: DatabaseClient,
  params: {
    userId: number;
    date: string;
    clockIn: string | null;
    clockOut: string | null;
    status: string;
    lateMinutes: number;
    overtimeMinutes: number;
    workedMinutes: number;
    remarks: string | null;
    markedBy: number;
  }
): Promise<void> {
  if (client.dialect === 'mysql') {
    await client.run(
      `INSERT INTO attendance (
        user_id, attendance_date, clock_in, clock_out, status,
        late_minutes, overtime_minutes, worked_minutes, remarks, marked_by
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      ON DUPLICATE KEY UPDATE
        clock_in = VALUES(clock_in),
        clock_out = VALUES(clock_out),
        status = VALUES(status),
        late_minutes = VALUES(late_minutes),
        overtime_minutes = VALUES(overtime_minutes),
        worked_minutes = VALUES(worked_minutes),
        remarks = VALUES(remarks),
        marked_by = VALUES(marked_by),
        updated_at = CURRENT_TIMESTAMP`,
      [
        params.userId,
        params.date,
        params.clockIn,
        params.clockOut,
        params.status,
        params.lateMinutes,
        params.overtimeMinutes,
        params.workedMinutes,
        params.remarks,
        params.markedBy,
      ]
    );
  } else {
    await client.run(
      `INSERT INTO attendance (
        user_id, attendance_date, clock_in, clock_out, status,
        late_minutes, overtime_minutes, worked_minutes, remarks, marked_by
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT(user_id, attendance_date) DO UPDATE SET
        clock_in = excluded.clock_in,
        clock_out = excluded.clock_out,
        status = excluded.status,
        late_minutes = excluded.late_minutes,
        overtime_minutes = excluded.overtime_minutes,
        worked_minutes = excluded.worked_minutes,
        remarks = excluded.remarks,
        marked_by = excluded.marked_by,
        updated_at = datetime('now')`,
      [
        params.userId,
        params.date,
        params.clockIn,
        params.clockOut,
        params.status,
        params.lateMinutes,
        params.overtimeMinutes,
        params.workedMinutes,
        params.remarks,
        params.markedBy,
      ]
    );
  }
}

router.get('/dashboard', async (_req: AuthRequest, res) => {
  try {
    const db = await getDb();
    const todayIso = getLocalDateIso();

    const activeEmployees = await db.all<{
      id: number;
      full_name: string;
      department: string;
      shift_name: string;
      employee_code: string | null;
    }>(
      `SELECT id, full_name, department, shift_name, employee_code
       FROM users WHERE role = 'employee' AND is_active = 1
       ORDER BY full_name ASC`
    );

    const todayRecords = await db.all<{
      user_id: number;
      clock_in: string | null;
      clock_out: string | null;
      status: string;
      late_minutes: number;
      full_name: string;
      department: string;
      shift_name: string;
    }>(
      `SELECT a.user_id, a.clock_in, a.clock_out, a.status, a.late_minutes,
              u.full_name, u.department, u.shift_name
       FROM attendance a
       INNER JOIN users u ON a.user_id = u.id
       WHERE a.attendance_date = ?
       ORDER BY a.clock_in ASC`,
      [todayIso]
    );

    const pendingLeavesCount = await db.get<{ count: number }>(
      "SELECT COUNT(*) as count FROM leave_requests WHERE status = 'Pending'"
    );

    const allAttendance = await db.all<{
      attendance_date: string;
      status: string;
      late_minutes: number;
      overtime_minutes: number;
      department: string;
    }>(
      `SELECT a.attendance_date, a.status, a.late_minutes, a.overtime_minutes, u.department
       FROM attendance a
       INNER JOIN users u ON a.user_id = u.id
       ORDER BY a.attendance_date ASC`
    );

    // Trend by date (last 10 days)
    const dateMap = new Map<
      string,
      { date: string; Present: number; Late: number; Absent: number; OnLeave: number }
    >();
    for (const r of allAttendance) {
      if (!dateMap.has(r.attendance_date)) {
        dateMap.set(r.attendance_date, {
          date: r.attendance_date,
          Present: 0,
          Late: 0,
          Absent: 0,
          OnLeave: 0,
        });
      }
      const d = dateMap.get(r.attendance_date)!;
      if (r.status === 'Present') d.Present++;
      else if (r.status === 'Late') d.Late++;
      else if (r.status === 'Absent') d.Absent++;
      else if (r.status === 'On Leave') d.OnLeave++;
    }

    // Department punctuality
    const deptMap = new Map<string, { department: string; total: number; onTime: number }>();
    for (const r of allAttendance) {
      if (!deptMap.has(r.department)) {
        deptMap.set(r.department, { department: r.department, total: 0, onTime: 0 });
      }
      const dept = deptMap.get(r.department)!;
      dept.total++;
      if (r.status === 'Present' || r.status === 'On Leave') dept.onTime++;
    }
    const departmentPunctuality = Array.from(deptMap.values()).map((d) => ({
      department: d.department,
      punctuality: d.total > 0 ? Math.round((d.onTime / d.total) * 1000) / 10 : 100,
    }));

    const pendingAlerts = await db.all(
      `SELECT lr.id, lr.leave_type, lr.start_date, lr.end_date, lr.total_days, lr.reason, lr.created_at,
              u.full_name as employee_name, u.department, u.employee_code
       FROM leave_requests lr
       INNER JOIN users u ON lr.user_id = u.id
       WHERE lr.status = 'Pending'
       ORDER BY lr.created_at DESC LIMIT 5`
    );

    const announcements = await db.all(
      `SELECT a.id, a.title, a.message, a.priority, a.created_at, u.full_name as author_name
       FROM announcements a
       LEFT JOIN users u ON a.author_id = u.id
       ORDER BY a.created_at DESC LIMIT 6`
    );

    res.json({
      summary: {
        totalActiveEmployees: activeEmployees.length,
        clockedInToday: todayRecords.filter((r) => r.status === 'Present' || r.status === 'Late' || r.status === 'Half-Day').length,
        lateToday: todayRecords.filter((r) => r.status === 'Late').length,
        onLeaveToday: todayRecords.filter((r) => r.status === 'On Leave').length,
        absentToday: todayRecords.filter((r) => r.status === 'Absent').length,
        pendingLeavesCount: Number(pendingLeavesCount?.count || 0),
      },
      whoIsInToday: todayRecords,
      dailyTrend: Array.from(dateMap.values()).slice(-10),
      departmentPunctuality,
      pendingAlerts,
      announcements,
    });
  } catch (err) {
    console.error('Admin dashboard error:', err);
    res.status(500).json({ error: 'Unable to load executive dashboard.' });
  }
});

// --- Announcements ---
router.post('/announcements', async (req: AuthRequest, res) => {
  try {
    const { title, message, priority } = req.body as {
      title?: string;
      message?: string;
      priority?: string;
    };
    const trimmedTitle = (title || '').trim();
    const trimmedMsg = (message || '').trim();
    const effectivePriority = priority === 'Important' ? 'Important' : 'Normal';

    if (!trimmedTitle || !trimmedMsg) {
      res.status(400).json({ error: 'Title and message are required.' });
      return;
    }

    const db = await getDb();
    const insertRes = await db.run(
      'INSERT INTO announcements (title, message, priority, author_id) VALUES (?, ?, ?, ?)',
      [trimmedTitle, trimmedMsg, effectivePriority, req.user!.id]
    );
    const created = await db.get('SELECT * FROM announcements WHERE id = ?', [insertRes.insertId]);
    res.status(201).json({ announcement: created });
  } catch (err) {
    console.error('Create announcement error:', err);
    res.status(500).json({ error: 'Failed to publish announcement.' });
  }
});

router.delete('/announcements/:id', async (req: AuthRequest, res) => {
  try {
    const id = Number(req.params.id);
    const db = await getDb();
    await db.run('DELETE FROM announcements WHERE id = ?', [id]);
    res.json({ deleted: true });
  } catch (err) {
    console.error('Delete announcement error:', err);
    res.status(500).json({ error: 'Failed to remove announcement.' });
  }
});

// --- Employee Directory & Shift Management ---
router.get('/employees', async (req: AuthRequest, res) => {
  try {
    const search = ((req.query.search as string) || '').trim().toLowerCase();
    const department = ((req.query.department as string) || '').trim();
    const db = await getDb();

    let sql = `SELECT id, full_name, email, role, employee_code, department,
                      shift_name, shift_start, shift_end, hourly_rate, leave_balance, is_active, created_at
               FROM users WHERE role = 'employee'`;
    const params: unknown[] = [];
    if (department) {
      sql += ' AND department = ?';
      params.push(department);
    }
    sql += ' ORDER BY full_name ASC';

    const employees = await db.all<{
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
      is_active: number;
      created_at: string;
    }>(sql, params);

    const filtered = employees
      .map((e) => ({
        ...e,
        hourly_rate: Number(e.hourly_rate),
        leave_balance: Number(e.leave_balance),
        is_active: Boolean(e.is_active),
      }))
      .filter((e) => {
        if (!search) return true;
        return (
          e.full_name.toLowerCase().includes(search) ||
          e.email.toLowerCase().includes(search) ||
          (e.employee_code || '').toLowerCase().includes(search) ||
          e.department.toLowerCase().includes(search)
        );
      });

    res.json({ employees: filtered });
  } catch (err) {
    console.error('Get employees error:', err);
    res.status(500).json({ error: 'Unable to load employee directory.' });
  }
});

router.post('/employees', async (req: AuthRequest, res) => {
  try {
    const {
      full_name,
      email,
      employee_code,
      department,
      shift_name,
      shift_start,
      shift_end,
      hourly_rate,
      leave_balance,
      password,
    } = req.body as {
      full_name?: string;
      email?: string;
      employee_code?: string;
      department?: string;
      shift_name?: string;
      shift_start?: string;
      shift_end?: string;
      hourly_rate?: number;
      leave_balance?: number;
      password?: string;
    };

    const trimmedName = (full_name || '').trim();
    const normalizedEmail = (email || '').trim().toLowerCase();
    if (!trimmedName || !normalizedEmail) {
      res.status(400).json({ error: 'Full name and email are required.' });
      return;
    }

    const db = await getDb();
    const dupEmail = await db.get('SELECT id FROM users WHERE LOWER(TRIM(email)) = ?', [normalizedEmail]);
    if (dupEmail) {
      res.status(409).json({ error: 'An employee with this email already exists.' });
      return;
    }

    const trimmedCode = (employee_code || '').trim() || `EMP-${Math.floor(1000 + Math.random() * 8999)}`;
    const dupCode = await db.get('SELECT id FROM users WHERE employee_code = ?', [trimmedCode]);
    if (dupCode) {
      res.status(409).json({ error: 'Employee code is already assigned.' });
      return;
    }

    const trimmedPwd = typeof password === 'string' ? password : '';
    if (trimmedPwd && trimmedPwd.length < 6) {
      res.status(400).json({ error: 'Password must be at least 6 characters.' });
      return;
    }
    const passwordHash = trimmedPwd ? await bcrypt.hash(trimmedPwd, 10) : null;

    const resInsert = await db.run(
      `INSERT INTO users (
        full_name, email, password_hash, role, employee_code, department,
        shift_name, shift_start, shift_end, hourly_rate, leave_balance, is_active
      ) VALUES (?, ?, ?, 'employee', ?, ?, ?, ?, ?, ?, ?, 1)`,
      [
        trimmedName,
        normalizedEmail,
        passwordHash,
        trimmedCode,
        (department || 'Engineering').trim(),
        (shift_name || 'Morning Shift').trim(),
        (shift_start || '09:00').trim(),
        (shift_end || '17:00').trim(),
        Number(hourly_rate || 40),
        Number(leave_balance ?? 18),
      ]
    );

    const created = await db.get(
      `SELECT id, full_name, email, role, employee_code, department, shift_name, shift_start, shift_end, hourly_rate, leave_balance, is_active, created_at
       FROM users WHERE id = ?`,
      [resInsert.insertId]
    );

    res.status(201).json({ employee: created });
  } catch (err) {
    console.error('Create employee error:', err);
    res.status(500).json({ error: 'Failed to create employee.' });
  }
});

router.put('/employees/:id', async (req: AuthRequest, res) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      res.status(400).json({ error: 'Invalid employee ID.' });
      return;
    }

    const {
      full_name,
      email,
      employee_code,
      department,
      shift_name,
      shift_start,
      shift_end,
      hourly_rate,
      leave_balance,
      is_active,
      password,
    } = req.body as {
      full_name?: string;
      email?: string;
      employee_code?: string;
      department?: string;
      shift_name?: string;
      shift_start?: string;
      shift_end?: string;
      hourly_rate?: number;
      leave_balance?: number;
      is_active?: boolean;
      password?: string;
    };

    const db = await getDb();
    const existing = await db.get<{ id: number; role: string }>('SELECT id, role FROM users WHERE id = ?', [id]);
    if (!existing || existing.role !== 'employee') {
      res.status(404).json({ error: 'Employee not found.' });
      return;
    }

    const trimmedName = (full_name || '').trim();
    const normalizedEmail = (email || '').trim().toLowerCase();
    if (!trimmedName || !normalizedEmail) {
      res.status(400).json({ error: 'Name and email are required.' });
      return;
    }

    const dupEmail = await db.get('SELECT id FROM users WHERE LOWER(TRIM(email)) = ? AND id != ?', [
      normalizedEmail,
      id,
    ]);
    if (dupEmail) {
      res.status(409).json({ error: 'Email belongs to another user.' });
      return;
    }

    const trimmedPwd = typeof password === 'string' ? password : '';
    if (trimmedPwd && trimmedPwd.length < 6) {
      res.status(400).json({ error: 'Password must be at least 6 characters.' });
      return;
    }

    if (trimmedPwd) {
      const nextHash = await bcrypt.hash(trimmedPwd, 10);
      await db.run(
        `UPDATE users SET
          full_name = ?, email = ?, employee_code = ?, department = ?,
          shift_name = ?, shift_start = ?, shift_end = ?,
          hourly_rate = ?, leave_balance = ?, is_active = ?, password_hash = ?, updated_at = CURRENT_TIMESTAMP
         WHERE id = ?`,
        [
          trimmedName,
          normalizedEmail,
          (employee_code || '').trim() || null,
          (department || 'Engineering').trim(),
          (shift_name || 'Morning Shift').trim(),
          (shift_start || '09:00').trim(),
          (shift_end || '17:00').trim(),
          Number(hourly_rate ?? 40),
          Number(leave_balance ?? 18),
          is_active === false ? 0 : 1,
          nextHash,
          id,
        ]
      );
    } else {
      await db.run(
        `UPDATE users SET
          full_name = ?, email = ?, employee_code = ?, department = ?,
          shift_name = ?, shift_start = ?, shift_end = ?,
          hourly_rate = ?, leave_balance = ?, is_active = ?, updated_at = CURRENT_TIMESTAMP
         WHERE id = ?`,
        [
          trimmedName,
          normalizedEmail,
          (employee_code || '').trim() || null,
          (department || 'Engineering').trim(),
          (shift_name || 'Morning Shift').trim(),
          (shift_start || '09:00').trim(),
          (shift_end || '17:00').trim(),
          Number(hourly_rate ?? 40),
          Number(leave_balance ?? 18),
          is_active === false ? 0 : 1,
          id,
        ]
      );
    }

    const updated = await db.get(
      `SELECT id, full_name, email, role, employee_code, department, shift_name, shift_start, shift_end, hourly_rate, leave_balance, is_active, created_at
       FROM users WHERE id = ?`,
      [id]
    );

    res.json({ employee: updated });
  } catch (err) {
    console.error('Update employee error:', err);
    res.status(500).json({ error: 'Failed to update employee.' });
  }
});

router.delete('/employees/:id', async (req: AuthRequest, res) => {
  try {
    const id = Number(req.params.id);
    const db = await getDb();
    const result = await db.run("DELETE FROM users WHERE id = ? AND role = 'employee'", [id]);
    if (result.affectedRows === 0) {
      res.status(404).json({ error: 'Employee not found.' });
      return;
    }
    res.json({ deleted: true });
  } catch (err) {
    console.error('Delete employee error:', err);
    res.status(500).json({ error: 'Failed to delete employee.' });
  }
});

// --- Full Attendance CRUD ---
router.get('/attendance', async (req: AuthRequest, res) => {
  try {
    const { date, department, status, userId } = req.query as {
      date?: string;
      department?: string;
      status?: string;
      userId?: string;
    };

    const db = await getDb();
    let sql = `SELECT a.*, u.full_name as employee_name, u.employee_code, u.department,
                      u.shift_name, u.shift_start, u.shift_end
               FROM attendance a
               INNER JOIN users u ON a.user_id = u.id
               WHERE 1=1`;
    const params: unknown[] = [];

    if (date && ISO_DATE_REGEX.test(date)) {
      sql += ' AND a.attendance_date = ?';
      params.push(date);
    }
    if (department) {
      sql += ' AND u.department = ?';
      params.push(department);
    }
    if (status && VALID_STATUSES.has(status)) {
      sql += ' AND a.status = ?';
      params.push(status);
    }
    if (userId && Number.isInteger(Number(userId))) {
      sql += ' AND a.user_id = ?';
      params.push(Number(userId));
    }

    sql += ' ORDER BY a.attendance_date DESC, u.full_name ASC';
    const records = await db.all(sql, params);
    const employees = await db.all(
      `SELECT id, full_name, employee_code, department, shift_name, shift_start, shift_end
       FROM users WHERE role = 'employee' AND is_active = 1 ORDER BY full_name ASC`
    );

    res.json({ records, employees });
  } catch (err) {
    console.error('Admin attendance list error:', err);
    res.status(500).json({ error: 'Unable to fetch attendance records.' });
  }
});

router.post('/attendance', async (req: AuthRequest, res) => {
  try {
    const { user_id, attendance_date, clock_in, clock_out, status, remarks } = req.body as {
      user_id?: number;
      attendance_date?: string;
      clock_in?: string;
      clock_out?: string;
      status?: 'Present' | 'Late' | 'Absent' | 'On Leave' | 'Half-Day';
      remarks?: string;
    };

    if (!user_id || !Number.isInteger(Number(user_id))) {
      res.status(400).json({ error: 'Valid employee is required.' });
      return;
    }
    if (!attendance_date || !ISO_DATE_REGEX.test(attendance_date)) {
      res.status(400).json({ error: 'Valid date (YYYY-MM-DD) is required.' });
      return;
    }

    const db = await getDb();
    const emp = await db.get<{ shift_start: string; shift_end: string }>(
      'SELECT shift_start, shift_end FROM users WHERE id = ?',
      [Number(user_id)]
    );
    if (!emp) {
      res.status(404).json({ error: 'Employee not found.' });
      return;
    }

    const normalizedIn = (clock_in || '').trim() || null;
    const normalizedOut = (clock_out || '').trim() || null;
    const explicitStatus = status && VALID_STATUSES.has(status) ? status : undefined;

    const metrics = computeShiftMetrics({
      shiftStart: emp.shift_start,
      shiftEnd: emp.shift_end,
      clockIn: normalizedIn,
      clockOut: normalizedOut,
      explicitStatus,
    });

    await upsertAttendanceRecord(db, {
      userId: Number(user_id),
      date: attendance_date,
      clockIn: normalizedIn,
      clockOut: normalizedOut,
      status: metrics.status,
      lateMinutes: metrics.lateMinutes,
      overtimeMinutes: metrics.overtimeMinutes,
      workedMinutes: metrics.workedMinutes,
      remarks: (remarks || '').trim() || null,
      markedBy: req.user!.id,
    });

    res.status(201).json({ saved: true });
  } catch (err) {
    console.error('Admin add attendance error:', err);
    res.status(500).json({ error: 'Failed to save attendance record.' });
  }
});

router.put('/attendance/:id', async (req: AuthRequest, res) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      res.status(400).json({ error: 'Invalid attendance ID.' });
      return;
    }

    const { attendance_date, clock_in, clock_out, status, remarks } = req.body as {
      attendance_date?: string;
      clock_in?: string;
      clock_out?: string;
      status?: 'Present' | 'Late' | 'Absent' | 'On Leave' | 'Half-Day';
      remarks?: string;
    };

    const db = await getDb();
    const existing = await db.get<{
      id: number;
      user_id: number;
      attendance_date: string;
      shift_start: string;
      shift_end: string;
    }>(
      `SELECT a.id, a.user_id, a.attendance_date, u.shift_start, u.shift_end
       FROM attendance a
       INNER JOIN users u ON a.user_id = u.id
       WHERE a.id = ?`,
      [id]
    );

    if (!existing) {
      res.status(404).json({ error: 'Attendance record not found.' });
      return;
    }

    const normalizedIn = (clock_in || '').trim() || null;
    const normalizedOut = (clock_out || '').trim() || null;
    const explicitStatus = status && VALID_STATUSES.has(status) ? status : undefined;

    const metrics = computeShiftMetrics({
      shiftStart: existing.shift_start,
      shiftEnd: existing.shift_end,
      clockIn: normalizedIn,
      clockOut: normalizedOut,
      explicitStatus,
    });

    await db.run(
      `UPDATE attendance SET
        attendance_date = ?, clock_in = ?, clock_out = ?, status = ?,
        late_minutes = ?, overtime_minutes = ?, worked_minutes = ?,
        remarks = ?, marked_by = ?, updated_at = CURRENT_TIMESTAMP
       WHERE id = ?`,
      [
        attendance_date && ISO_DATE_REGEX.test(attendance_date) ? attendance_date : existing.attendance_date,
        normalizedIn,
        normalizedOut,
        metrics.status,
        metrics.lateMinutes,
        metrics.overtimeMinutes,
        metrics.workedMinutes,
        (remarks || '').trim() || null,
        req.user!.id,
        id,
      ]
    );

    const updated = await db.get(
      `SELECT a.*, u.full_name as employee_name, u.employee_code, u.department
       FROM attendance a INNER JOIN users u ON a.user_id = u.id WHERE a.id = ?`,
      [id]
    );

    res.json({ record: updated });
  } catch (err) {
    console.error('Update attendance error:', err);
    res.status(500).json({ error: 'Failed to update attendance record.' });
  }
});

router.delete('/attendance/:id', async (req: AuthRequest, res) => {
  try {
    const id = Number(req.params.id);
    const db = await getDb();
    const result = await db.run('DELETE FROM attendance WHERE id = ?', [id]);
    if (result.affectedRows === 0) {
      res.status(404).json({ error: 'Attendance record not found.' });
      return;
    }
    res.json({ deleted: true });
  } catch (err) {
    console.error('Delete attendance error:', err);
    res.status(500).json({ error: 'Failed to delete attendance entry.' });
  }
});

// --- Leave Approval Center ---
router.get('/leave-requests', async (req: AuthRequest, res) => {
  try {
    const status = (req.query.status as string) || '';
    const db = await getDb();

    let sql = `SELECT lr.*, u.full_name as employee_name, u.email as employee_email,
                      u.employee_code, u.department, u.leave_balance
               FROM leave_requests lr
               INNER JOIN users u ON lr.user_id = u.id`;
    const params: unknown[] = [];

    if (status && ['Pending', 'Approved', 'Rejected'].includes(status)) {
      sql += ' WHERE lr.status = ?';
      params.push(status);
    }

    sql += " ORDER BY CASE WHEN lr.status = 'Pending' THEN 0 ELSE 1 END, lr.created_at DESC";
    const rows = await db.all<Record<string, unknown>>(sql, params);

    res.json({
      requests: rows.map((r) => ({
        ...r,
        attachments: parseAttachments(r.attachments_json),
      })),
    });
  } catch (err) {
    console.error('Admin leave list error:', err);
    res.status(500).json({ error: 'Unable to fetch leave requests.' });
  }
});

router.patch('/leave-requests/:id/review', async (req: AuthRequest, res) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      res.status(400).json({ error: 'Invalid leave request ID.' });
      return;
    }

    const { status, admin_comment } = req.body as {
      status?: string;
      admin_comment?: string;
    };

    if (status !== 'Approved' && status !== 'Rejected') {
      res.status(400).json({ error: 'Decision must be Approved or Rejected.' });
      return;
    }

    const db = await getDb();
    const reqRecord = await db.get<{
      id: number;
      user_id: number;
      leave_type: string;
      start_date: string;
      end_date: string;
      total_days: number;
      status: string;
    }>('SELECT id, user_id, leave_type, start_date, end_date, total_days, status FROM leave_requests WHERE id = ?', [
      id,
    ]);

    if (!reqRecord) {
      res.status(404).json({ error: 'Leave request not found.' });
      return;
    }

    const trimmedComment = (admin_comment || '').trim() || null;
    const adminId = req.user!.id;

    await db.transaction(async (tx) => {
      await tx.run(
        `UPDATE leave_requests
         SET status = ?, admin_comment = ?, reviewed_by = ?, reviewed_at = CURRENT_TIMESTAMP, updated_at = CURRENT_TIMESTAMP
         WHERE id = ?`,
        [status, trimmedComment, adminId, id]
      );

      // If newly approved, mark attendance On Leave across requested date range AND deduct leave balance
      if (status === 'Approved' && reqRecord.status !== 'Approved') {
        const dates = enumerateDatesInclusive(reqRecord.start_date, reqRecord.end_date);
        const remark = trimmedComment
          ? `${reqRecord.leave_type}: ${trimmedComment}`
          : `Approved ${reqRecord.leave_type}`;

        for (const d of dates) {
          await upsertAttendanceRecord(tx, {
            userId: reqRecord.user_id,
            date: d,
            clockIn: null,
            clockOut: null,
            status: 'On Leave',
            lateMinutes: 0,
            overtimeMinutes: 0,
            workedMinutes: 0,
            remarks: remark,
            markedBy: adminId,
          });
        }

        const emp = await tx.get<{ leave_balance: number }>('SELECT leave_balance FROM users WHERE id = ?', [
          reqRecord.user_id,
        ]);
        const currentBal = Number(emp?.leave_balance ?? 0);
        const nextBal = Math.max(0, Math.round((currentBal - Number(reqRecord.total_days || dates.length)) * 10) / 10);
        await tx.run('UPDATE users SET leave_balance = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?', [
          nextBal,
          reqRecord.user_id,
        ]);
      }
    });

    res.json({ reviewed: true, status });
  } catch (err) {
    console.error('Review leave error:', err);
    res.status(500).json({ error: 'Failed to process leave decision.' });
  }
});

// --- Weekly / Monthly / Yearly Reports ---
router.get('/reports', async (req: AuthRequest, res) => {
  try {
    const period = (req.query.period as string) || 'monthly';
    const refDate = (req.query.date as string) || getLocalDateIso();
    const monthParam = (req.query.month as string) || new Date().toISOString().slice(0, 7);
    const yearParam = (req.query.year as string) || String(new Date().getFullYear());
    const departmentFilter = ((req.query.department as string) || '').trim();

    let startDate: string;
    let endDate: string;
    let rangeLabel: string;

    if (period === 'weekly') {
      const base = ISO_DATE_REGEX.test(refDate) ? new Date(`${refDate}T12:00:00Z`) : new Date();
      const day = base.getUTCDay();
      const diffToMonday = day === 0 ? -6 : 1 - day;
      const monday = new Date(base);
      monday.setUTCDate(base.getUTCDate() + diffToMonday);
      const sunday = new Date(monday);
      sunday.setUTCDate(monday.getUTCDate() + 6);
      startDate = monday.toISOString().slice(0, 10);
      endDate = sunday.toISOString().slice(0, 10);
      rangeLabel = `Week of ${startDate} to ${endDate}`;
    } else if (period === 'yearly') {
      const yr = /^\d{4}$/.test(yearParam) ? yearParam : String(new Date().getFullYear());
      startDate = `${yr}-01-01`;
      endDate = `${yr}-12-31`;
      rangeLabel = `Fiscal Year ${yr}`;
    } else {
      const m = /^\d{4}-\d{2}$/.test(monthParam) ? monthParam : new Date().toISOString().slice(0, 7);
      const [y, mo] = m.split('-').map(Number);
      const lastDay = new Date(Date.UTC(y, mo, 0)).getUTCDate();
      startDate = `${m}-01`;
      endDate = `${m}-${String(lastDay).padStart(2, '0')}`;
      rangeLabel = new Date(`${m}-01T12:00:00Z`).toLocaleDateString('en-US', {
        month: 'long',
        year: 'numeric',
        timeZone: 'UTC',
      });
    }

    const db = await getDb();
    let empSql = `SELECT id, full_name, email, employee_code, department, shift_name, hourly_rate
                  FROM users WHERE role = 'employee'`;
    const empParams: unknown[] = [];
    if (departmentFilter) {
      empSql += ' AND department = ?';
      empParams.push(departmentFilter);
    }
    empSql += ' ORDER BY full_name ASC';

    const employees = await db.all<{
      id: number;
      full_name: string;
      email: string;
      employee_code: string | null;
      department: string;
      shift_name: string;
      hourly_rate: number;
    }>(empSql, empParams);

    const records = await db.all<{
      user_id: number;
      status: string;
      late_minutes: number;
      overtime_minutes: number;
      worked_minutes: number;
    }>(
      `SELECT user_id, status, late_minutes, overtime_minutes, worked_minutes
       FROM attendance
       WHERE attendance_date >= ? AND attendance_date <= ?`,
      [startDate, endDate]
    );

    const map = new Map<
      number,
      {
        present: number;
        late: number;
        onLeave: number;
        halfDay: number;
        absent: number;
        total: number;
        lateMinutes: number;
        overtimeMinutes: number;
        workedMinutes: number;
      }
    >();

    for (const r of records) {
      if (!map.has(r.user_id)) {
        map.set(r.user_id, {
          present: 0,
          late: 0,
          onLeave: 0,
          halfDay: 0,
          absent: 0,
          total: 0,
          lateMinutes: 0,
          overtimeMinutes: 0,
          workedMinutes: 0,
        });
      }
      const c = map.get(r.user_id)!;
      c.total++;
      c.lateMinutes += Number(r.late_minutes || 0);
      c.overtimeMinutes += Number(r.overtime_minutes || 0);
      c.workedMinutes += Number(r.worked_minutes || 0);
      if (r.status === 'Present') c.present++;
      else if (r.status === 'Late') c.late++;
      else if (r.status === 'On Leave') c.onLeave++;
      else if (r.status === 'Half-Day') c.halfDay++;
      else if (r.status === 'Absent') c.absent++;
    }

    const employeeRows = employees.map((e) => {
      const c = map.get(e.id) || {
        present: 0,
        late: 0,
        onLeave: 0,
        halfDay: 0,
        absent: 0,
        total: 0,
        lateMinutes: 0,
        overtimeMinutes: 0,
        workedMinutes: 0,
      };
      const attended = c.present + c.late + c.onLeave + c.halfDay * 0.5;
      const percentage = c.total > 0 ? Math.round((attended / c.total) * 1000) / 10 : 0;
      const workedHours = Math.round((c.workedMinutes / 60) * 10) / 10;
      const overtimeHours = Math.round((c.overtimeMinutes / 60) * 10) / 10;
      const estimatedGross =
        Math.round(
          ((workedHours - overtimeHours) * Number(e.hourly_rate) +
            overtimeHours * Number(e.hourly_rate) * 1.5) *
            100
        ) / 100;

      return {
        user_id: e.id,
        full_name: e.full_name,
        email: e.email,
        employee_code: e.employee_code,
        department: e.department,
        shift_name: e.shift_name,
        present: c.present,
        late: c.late,
        onLeave: c.onLeave,
        halfDay: c.halfDay,
        absent: c.absent,
        total: c.total,
        lateMinutes: c.lateMinutes,
        workedHours,
        overtimeHours,
        estimatedGross,
        percentage,
      };
    });

    // Department aggregation
    const deptAgg = new Map<
      string,
      { department: string; employees: number; totalSessions: number; attendedSum: number; overtimeHours: number }
    >();
    for (const row of employeeRows) {
      if (!deptAgg.has(row.department)) {
        deptAgg.set(row.department, {
          department: row.department,
          employees: 0,
          totalSessions: 0,
          attendedSum: 0,
          overtimeHours: 0,
        });
      }
      const d = deptAgg.get(row.department)!;
      d.employees++;
      d.totalSessions += row.total;
      d.attendedSum += row.present + row.late + row.onLeave + row.halfDay * 0.5;
      d.overtimeHours = Math.round((d.overtimeHours + row.overtimeHours) * 10) / 10;
    }

    const departmentRows = Array.from(deptAgg.values()).map((d) => ({
      department: d.department,
      employees: d.employees,
      totalSessions: d.totalSessions,
      overtimeHours: d.overtimeHours,
      attendanceRate:
        d.totalSessions > 0 ? Math.round((d.attendedSum / d.totalSessions) * 1000) / 10 : 0,
    }));

    const totalSessions = employeeRows.reduce((s, r) => s + r.total, 0);
    const totalAttended = employeeRows.reduce(
      (s, r) => s + r.present + r.late + r.onLeave + r.halfDay * 0.5,
      0
    );
    const totalOvertimeHours =
      Math.round(employeeRows.reduce((s, r) => s + r.overtimeHours, 0) * 10) / 10;
    const totalWorkedHours =
      Math.round(employeeRows.reduce((s, r) => s + r.workedHours, 0) * 10) / 10;

    res.json({
      period,
      startDate,
      endDate,
      rangeLabel,
      summary: {
        totalEmployees: employees.length,
        totalSessions,
        averageAttendanceRate:
          totalSessions > 0 ? Math.round((totalAttended / totalSessions) * 1000) / 10 : 0,
        totalWorkedHours,
        totalOvertimeHours,
      },
      employeeRows,
      departmentRows,
    });
  } catch (err) {
    console.error('Admin reports error:', err);
    res.status(500).json({ error: 'Unable to generate workforce report.' });
  }
});

export default router;
