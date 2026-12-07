import bcrypt from 'bcryptjs';
import { Router } from 'express';
import { getDb } from '../db.ts';
import { authenticateToken, signToken, type AuthRequest } from '../middleware/auth.ts';

const router = Router();

const SHIFT_PRESETS: Record<string, { start: string; end: string }> = {
  'Morning Shift': { start: '09:00', end: '17:00' },
  Remote: { start: '09:30', end: '18:00' },
  'Night Shift': { start: '22:00', end: '06:00' },
};

interface UserRow {
  id: number;
  full_name: string;
  email: string;
  password_hash: string | null;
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
}

router.get('/bootstrap-status', async (_req, res) => {
  try {
    const db = await getDb();
    const row = await db.get<{ count: number }>(
      'SELECT COUNT(*) as count FROM users WHERE password_hash IS NOT NULL'
    );
    res.json({ hasRegisteredAccounts: Number(row?.count || 0) > 0 });
  } catch (err) {
    console.error('Bootstrap status error:', err);
    res.status(500).json({ error: 'Unable to check onboarding status.' });
  }
});

router.post('/register', async (req, res) => {
  try {
    const { full_name, email, password, employee_code, department, shift_name } = req.body as {
      full_name?: string;
      email?: string;
      password?: string;
      employee_code?: string;
      department?: string;
      shift_name?: string;
    };

    const trimmedName = (full_name || '').trim();
    const normalizedEmail = (email || '').trim().toLowerCase();
    // Public self-registration always assigns the employee role
    const assignedRole = 'employee' as const;
    const trimmedCode = (employee_code || '').trim() || null;
    const trimmedDept = (department || '').trim() || 'Engineering';
    const selectedShift = shift_name && SHIFT_PRESETS[shift_name] ? shift_name : 'Morning Shift';
    const preset = SHIFT_PRESETS[selectedShift];

    if (!trimmedName || trimmedName.length < 2) {
      res.status(400).json({ error: 'Full name must be at least 2 characters.' });
      return;
    }
    if (!normalizedEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) {
      res.status(400).json({ error: 'Please provide a valid email address.' });
      return;
    }
    if (!password || password.length < 6) {
      res.status(400).json({ error: 'Password must be at least 6 characters.' });
      return;
    }

    const db = await getDb();
    const existing = await db.get<UserRow>(
      'SELECT * FROM users WHERE LOWER(TRIM(email)) = ?',
      [normalizedEmail]
    );
    const passwordHash = await bcrypt.hash(password, 10);

    if (existing) {
      if (existing.password_hash !== null || existing.role !== assignedRole) {
        res.status(409).json({ error: 'An account with this email already exists.' });
        return;
      }

      await db.run(
        `UPDATE users
         SET full_name = ?, email = ?, password_hash = ?, department = ?, shift_name = ?, shift_start = ?, shift_end = ?, updated_at = CURRENT_TIMESTAMP
         WHERE id = ?`,
        [trimmedName, normalizedEmail, passwordHash, trimmedDept, selectedShift, preset.start, preset.end, existing.id]
      );

      const updatedUser = await db.get<Omit<UserRow, 'password_hash'>>(
        `SELECT id, full_name, email, role, employee_code, department, shift_name, shift_start, shift_end, hourly_rate, leave_balance, is_active, created_at
         FROM users WHERE id = ?`,
        [existing.id]
      );

      if (!updatedUser) {
        res.status(500).json({ error: 'Failed to retrieve account profile.' });
        return;
      }

      const token = signToken({
        id: updatedUser.id,
        email: updatedUser.email,
        role: updatedUser.role,
        full_name: updatedUser.full_name,
      });

      res.status(201).json({ token, user: updatedUser });
      return;
    }

    if (trimmedCode) {
      const codeOwner = await db.get<{ id: number }>('SELECT id FROM users WHERE employee_code = ?', [trimmedCode]);
      if (codeOwner) {
        res.status(409).json({ error: 'That Employee Code is already assigned.' });
        return;
      }
    }

    const generatedCode = trimmedCode || `EMP-${Math.floor(1000 + Math.random() * 8999)}`;

    const result = await db.run(
      `INSERT INTO users (
        full_name, email, password_hash, role, employee_code, department,
        shift_name, shift_start, shift_end, hourly_rate, leave_balance, is_active
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 18.0, 1)`,
      [
        trimmedName,
        normalizedEmail,
        passwordHash,
        assignedRole,
        generatedCode,
        trimmedDept,
        selectedShift,
        preset.start,
        preset.end,
        42.0,
      ]
    );

    const newUser = await db.get<Omit<UserRow, 'password_hash'>>(
      `SELECT id, full_name, email, role, employee_code, department, shift_name, shift_start, shift_end, hourly_rate, leave_balance, is_active, created_at
       FROM users WHERE id = ?`,
      [result.insertId]
    );

    if (!newUser) {
      res.status(500).json({ error: 'Failed to create account.' });
      return;
    }

    const token = signToken({
      id: newUser.id,
      email: newUser.email,
      role: newUser.role,
      full_name: newUser.full_name,
    });

    res.status(201).json({ token, user: newUser });
  } catch (err) {
    console.error('Register error:', err);
    res.status(500).json({ error: 'Registration failed. Please try again.' });
  }
});

router.post('/login', async (req, res) => {
  try {
    const { email, password } = req.body as { email?: string; password?: string };
    const normalizedEmail = typeof email === 'string' ? email.trim().toLowerCase() : '';
    const rawPassword = typeof password === 'string' ? password : '';

    if (!normalizedEmail || !rawPassword) {
      res.status(400).json({ error: 'Email and password are required.' });
      return;
    }

    const db = await getDb();
    const user = await db.get<UserRow>(
      'SELECT * FROM users WHERE LOWER(TRIM(email)) = ?',
      [normalizedEmail]
    );

    if (!user || !user.password_hash) {
      res.status(401).json({ error: 'Invalid email or password.' });
      return;
    }

    if (Number(user.is_active) === 0) {
      res.status(403).json({ error: 'This account has been deactivated by HR.' });
      return;
    }

    const valid = await bcrypt.compare(rawPassword, user.password_hash);
    if (!valid) {
      res.status(401).json({ error: 'Invalid email or password.' });
      return;
    }

    const token = signToken({
      id: user.id,
      email: user.email,
      role: user.role,
      full_name: user.full_name,
    });

    res.json({
      token,
      user: {
        id: user.id,
        full_name: user.full_name,
        email: user.email,
        role: user.role,
        employee_code: user.employee_code,
        department: user.department,
        shift_name: user.shift_name,
        shift_start: user.shift_start,
        shift_end: user.shift_end,
        hourly_rate: Number(user.hourly_rate),
        leave_balance: Number(user.leave_balance),
        is_active: Boolean(user.is_active),
        created_at: user.created_at,
      },
    });
  } catch (err) {
    console.error('Login error:', err);
    res.status(500).json({ error: 'Sign-in failed. Please try again.' });
  }
});

router.get('/me', authenticateToken, async (req: AuthRequest, res) => {
  try {
    const db = await getDb();
    const user = await db.get<Omit<UserRow, 'password_hash'>>(
      `SELECT id, full_name, email, role, employee_code, department, shift_name, shift_start, shift_end, hourly_rate, leave_balance, is_active, created_at
       FROM users WHERE id = ?`,
      [req.user!.id]
    );
    if (!user) {
      res.status(404).json({ error: 'Account not found.' });
      return;
    }
    res.json({ user });
  } catch (err) {
    console.error('Auth me error:', err);
    res.status(500).json({ error: 'Failed to load profile.' });
  }
});

export default router;
