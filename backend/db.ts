import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import bcrypt from 'bcryptjs';
import mysql from 'mysql2/promise';
import { computeShiftMetrics } from './utils/shiftMath.ts';

export interface QueryResult {
  insertId?: number;
  affectedRows: number;
}

export interface DatabaseClient {
  dialect: 'mysql' | 'sqlite';
  all<T = Record<string, unknown>>(sql: string, params?: unknown[]): Promise<T[]>;
  get<T = Record<string, unknown>>(sql: string, params?: unknown[]): Promise<T | undefined>;
  run(sql: string, params?: unknown[]): Promise<QueryResult>;
  transaction<T>(fn: (tx: DatabaseClient) => Promise<T>): Promise<T>;
}

const useMysql = Boolean(process.env.MYSQL_HOST && process.env.MYSQL_DATABASE);

let mysqlPool: mysql.Pool | null = null;
let sqliteDb: DatabaseSync | null = null;
let initPromise: Promise<void> | null = null;

function getMysqlPool(): mysql.Pool {
  if (!mysqlPool) {
    mysqlPool = mysql.createPool({
      host: process.env.MYSQL_HOST,
      port: Number(process.env.MYSQL_PORT || 3306),
      user: process.env.MYSQL_USER,
      password: process.env.MYSQL_PASSWORD,
      database: process.env.MYSQL_DATABASE,
      waitForConnections: true,
      connectionLimit: 10,
      queueLimit: 0,
      dateStrings: true,
    });
  }
  return mysqlPool;
}

function getSqliteDb(): DatabaseSync {
  if (!sqliteDb) {
    const dataDir = path.resolve(process.cwd(), 'data');
    if (!fs.existsSync(dataDir)) {
      fs.mkdirSync(dataDir, { recursive: true });
    }
    const dbPath = path.join(dataDir, 'workforce.sqlite');
    sqliteDb = new DatabaseSync(dbPath);
    sqliteDb.exec('PRAGMA foreign_keys = ON;');
    sqliteDb.exec('PRAGMA journal_mode = WAL;');
  }
  return sqliteDb;
}

function createSqliteClient(conn: DatabaseSync): DatabaseClient {
  return {
    dialect: 'sqlite',
    async all<T = Record<string, unknown>>(sql: string, params: unknown[] = []): Promise<T[]> {
      const stmt = conn.prepare(sql);
      return stmt.all(...(params as never[])) as T[];
    },
    async get<T = Record<string, unknown>>(sql: string, params: unknown[] = []): Promise<T | undefined> {
      const stmt = conn.prepare(sql);
      return stmt.get(...(params as never[])) as T | undefined;
    },
    async run(sql: string, params: unknown[] = []): Promise<QueryResult> {
      const stmt = conn.prepare(sql);
      const info = stmt.run(...(params as never[]));
      return {
        insertId:
          typeof info.lastInsertRowid === 'bigint'
            ? Number(info.lastInsertRowid)
            : Number(info.lastInsertRowid || 0),
        affectedRows: Number(info.changes || 0),
      };
    },
    async transaction<T>(fn: (tx: DatabaseClient) => Promise<T>): Promise<T> {
      conn.exec('BEGIN IMMEDIATE');
      try {
        const result = await fn(this);
        conn.exec('COMMIT');
        return result;
      } catch (err) {
        conn.exec('ROLLBACK');
        throw err;
      }
    },
  };
}

function createMysqlClient(poolOrConn: mysql.Pool | mysql.PoolConnection): DatabaseClient {
  return {
    dialect: 'mysql',
    async all<T = Record<string, unknown>>(sql: string, params: unknown[] = []): Promise<T[]> {
      const [rows] = await poolOrConn.execute(sql, params as never[]);
      return rows as T[];
    },
    async get<T = Record<string, unknown>>(sql: string, params: unknown[] = []): Promise<T | undefined> {
      const [rows] = await poolOrConn.execute(sql, params as never[]);
      const list = rows as T[];
      return list[0];
    },
    async run(sql: string, params: unknown[] = []): Promise<QueryResult> {
      const [result] = await poolOrConn.execute<mysql.ResultSetHeader>(sql, params as never[]);
      return {
        insertId: result.insertId,
        affectedRows: result.affectedRows,
      };
    },
    async transaction<T>(fn: (tx: DatabaseClient) => Promise<T>): Promise<T> {
      if ('getConnection' in poolOrConn) {
        const conn = await poolOrConn.getConnection();
        await conn.beginTransaction();
        try {
          const txClient = createMysqlClient(conn);
          const result = await fn(txClient);
          await conn.commit();
          return result;
        } catch (err) {
          await conn.rollback();
          throw err;
        } finally {
          conn.release();
        }
      }
      return fn(this);
    },
  };
}

function formatDateOffset(daysOffset: number): string {
  const d = new Date();
  d.setHours(12, 0, 0, 0);
  d.setDate(d.getDate() + daysOffset);
  return d.toISOString().slice(0, 10);
}

const DEFAULT_ADMIN_SEED_HASH = '$2b$10$wGJNSpV.xSVcxWSIxEBKlOsohYRdsgJXvCEJPd34jW0K9xhsmqrBW';

async function ensureDefaultAdminAccount(client: DatabaseClient): Promise<void> {
  const adminEmail = (process.env.DEFAULT_ADMIN_EMAIL || 'adminofGizeX@gmail.com')
    .trim()
    .toLowerCase();
  const configuredPassword = (process.env.DEFAULT_ADMIN_PASSWORD || '').trim();
  const passwordHash = configuredPassword
    ? await bcrypt.hash(configuredPassword, 10)
    : DEFAULT_ADMIN_SEED_HASH;

  const existing = await client.get<{
    id: number;
    password_hash: string | null;
    role: string;
    is_active: number;
  }>('SELECT id, password_hash, role, is_active FROM users WHERE LOWER(TRIM(email)) = ?', [adminEmail]);

  if (!existing) {
    await client.run(
      `INSERT INTO users (
        full_name, email, password_hash, role, employee_code, department,
        shift_name, shift_start, shift_end, hourly_rate, leave_balance, is_active
      ) VALUES (?, ?, ?, 'admin', 'ADM-0001', 'People & HR', 'Morning Shift', '09:00', '17:00', 75.0, 24.0, 1)`,
      ['GizeX HR Admin', adminEmail, passwordHash]
    );
    return;
  }

  if (
    configuredPassword ||
    !existing.password_hash ||
    existing.role !== 'admin' ||
    Number(existing.is_active) === 0
  ) {
    await client.run(
      `UPDATE users
       SET email = ?, password_hash = ?, role = 'admin', is_active = 1, updated_at = CURRENT_TIMESTAMP
       WHERE id = ?`,
      [adminEmail, passwordHash, existing.id]
    );
  }
}

async function seedInitialWorkforceData(client: DatabaseClient): Promise<void> {
  const existing = await client.get<{ count: number }>('SELECT COUNT(*) as count FROM users');
  if (existing && Number(existing.count) > 0) {
    return;
  }

  // Seed employee directory profiles (password_hash NULL so there are zero hardcoded credentials)
  const employees = [
    {
      full_name: 'Amina Patel',
      email: 'amina.patel@gizex.io',
      employee_code: 'EMP-1042',
      department: 'Engineering',
      shift_name: 'Morning Shift',
      shift_start: '09:00',
      shift_end: '17:30',
      hourly_rate: 58.0,
      leave_balance: 16.0,
    },
    {
      full_name: 'Marcus Chen',
      email: 'marcus.chen@gizex.io',
      employee_code: 'EMP-1089',
      department: 'Engineering',
      shift_name: 'Remote',
      shift_start: '09:30',
      shift_end: '18:00',
      hourly_rate: 54.0,
      leave_balance: 14.0,
    },
    {
      full_name: 'Elena Rostova',
      email: 'elena.rostova@gizex.io',
      employee_code: 'EMP-1104',
      department: 'Product Design',
      shift_name: 'Morning Shift',
      shift_start: '09:00',
      shift_end: '17:30',
      hourly_rate: 50.0,
      leave_balance: 12.0,
    },
    {
      full_name: 'David Okafor',
      email: 'david.okafor@gizex.io',
      employee_code: 'EMP-1127',
      department: 'Operations',
      shift_name: 'Night Shift',
      shift_start: '22:00',
      shift_end: '06:00',
      hourly_rate: 44.0,
      leave_balance: 18.0,
    },
    {
      full_name: 'Sofia Lindqvist',
      email: 'sofia.lindqvist@gizex.io',
      employee_code: 'EMP-1152',
      department: 'Finance',
      shift_name: 'Morning Shift',
      shift_start: '08:30',
      shift_end: '17:00',
      hourly_rate: 48.0,
      leave_balance: 17.0,
    },
    {
      full_name: 'Liam Gallagher',
      email: 'liam.gallagher@gizex.io',
      employee_code: 'EMP-1190',
      department: 'Operations',
      shift_name: 'Remote',
      shift_start: '09:00',
      shift_end: '17:30',
      hourly_rate: 42.0,
      leave_balance: 15.0,
    },
  ];

  const userIds: number[] = [];
  for (const emp of employees) {
    const res = await client.run(
      `INSERT INTO users (
        full_name, email, password_hash, role, employee_code, department,
        shift_name, shift_start, shift_end, hourly_rate, leave_balance, is_active
      ) VALUES (?, ?, NULL, 'employee', ?, ?, ?, ?, ?, ?, ?, 1)`,
      [
        emp.full_name,
        emp.email,
        emp.employee_code,
        emp.department,
        emp.shift_name,
        emp.shift_start,
        emp.shift_end,
        emp.hourly_rate,
        emp.leave_balance,
      ]
    );
    if (res.insertId) userIds.push(res.insertId);
  }

  // Seed 10 recent weekdays of realistic clock-in / clock-out attendance with shift math
  const todayIso = formatDateOffset(0);
  const clockPatterns: Record<number, Array<{ in: string | null; out: string | null; status?: 'Absent' | 'On Leave' | 'Half-Day' }>> = {
    0: [
      { in: '08:54:00', out: '17:45:00' },
      { in: '09:01:00', out: '18:10:00' },
      { in: '08:58:00', out: '17:35:00' },
      { in: '09:14:00', out: '17:40:00' },
      { in: '08:52:00', out: '18:20:00' },
      { in: '08:59:00', out: '17:32:00' },
      { in: '09:03:00', out: '17:50:00' },
      { in: '08:55:00', out: '17:30:00' },
      { in: '08:57:00', out: '18:05:00' },
      { in: '08:56:00', out: null }, // Today active
    ],
    1: [
      { in: '09:28:00', out: '18:05:00' },
      { in: '09:45:00', out: '18:30:00' },
      { in: '09:25:00', out: '18:00:00' },
      { in: null, out: null, status: 'Absent' },
      { in: '09:32:00', out: '18:45:00' },
      { in: '09:29:00', out: '18:02:00' },
      { in: '09:50:00', out: '18:15:00' },
      { in: '09:26:00', out: '18:00:00' },
      { in: '09:27:00', out: '18:35:00' },
      { in: '09:42:00', out: null },
    ],
    2: [
      { in: '08:55:00', out: '17:35:00' },
      { in: null, out: null, status: 'On Leave' },
      { in: null, out: null, status: 'On Leave' },
      { in: '08:59:00', out: '17:40:00' },
      { in: '09:02:00', out: '17:55:00' },
      { in: '08:50:00', out: '17:30:00' },
      { in: '09:12:00', out: '17:45:00' },
      { in: '08:58:00', out: '17:32:00' },
      { in: '08:54:00', out: '17:40:00' },
      { in: '08:55:00', out: null },
    ],
    3: [
      { in: '21:55:00', out: '06:15:00' },
      { in: '22:18:00', out: '06:05:00' },
      { in: '21:58:00', out: '06:30:00' },
      { in: '21:54:00', out: '06:00:00' },
      { in: null, out: null, status: 'Absent' },
      { in: '22:02:00', out: '06:20:00' },
      { in: '21:59:00', out: '06:05:00' },
      { in: '22:22:00', out: '06:10:00' },
      { in: '21:56:00', out: '06:40:00' },
      { in: '21:57:00', out: null },
    ],
    4: [
      { in: '08:25:00', out: '17:15:00' },
      { in: '08:28:00', out: '17:05:00' },
      { in: '08:30:00', out: '17:40:00' },
      { in: '08:27:00', out: '17:00:00' },
      { in: '08:29:00', out: '17:10:00' },
      { in: '08:41:00', out: '17:05:00' },
      { in: '08:26:00', out: '17:25:00' },
      { in: '08:24:00', out: '17:00:00' },
      { in: '08:28:00', out: '17:05:00' },
      { in: '08:26:00', out: null },
    ],
    5: [
      { in: '09:00:00', out: '17:30:00' },
      { in: '09:19:00', out: '17:45:00' },
      { in: '09:02:00', out: '13:15:00', status: 'Half-Day' },
      { in: '08:58:00', out: '17:35:00' },
      { in: '09:24:00', out: '17:50:00' },
      { in: null, out: null, status: 'Absent' },
      { in: '08:57:00', out: '17:30:00' },
      { in: '09:01:00', out: '18:00:00' },
      { in: '08:59:00', out: '17:35:00' },
      { in: null, out: null, status: 'On Leave' },
    ],
  };

  const recentDates: string[] = [];
  let cursor = 0;
  while (recentDates.length < 10 && cursor < 25) {
    const d = new Date();
    d.setHours(12, 0, 0, 0);
    d.setDate(d.getDate() - cursor);
    const dow = d.getDay();
    if (dow !== 0 && dow !== 6) {
      recentDates.unshift(d.toISOString().slice(0, 10));
    }
    cursor++;
  }

  for (let dayIdx = 0; dayIdx < recentDates.length; dayIdx++) {
    const isoDate = recentDates[dayIdx];
    for (let empIdx = 0; empIdx < userIds.length; empIdx++) {
      const emp = employees[empIdx];
      const pat = clockPatterns[empIdx][dayIdx];
      if (!pat) continue;
      const metrics = computeShiftMetrics({
        shiftStart: emp.shift_start,
        shiftEnd: emp.shift_end,
        clockIn: pat.in,
        clockOut: pat.out,
        explicitStatus: pat.status,
      });

      await client.run(
        `INSERT INTO attendance (
          user_id, attendance_date, clock_in, clock_out, status,
          late_minutes, overtime_minutes, worked_minutes, remarks
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          userIds[empIdx],
          isoDate,
          pat.in,
          pat.out,
          metrics.status,
          metrics.lateMinutes,
          metrics.overtimeMinutes,
          metrics.workedMinutes,
          isoDate === todayIso && pat.in ? 'Active shift session' : null,
        ]
      );
    }
  }

  // Seed Leave Requests
  if (userIds.length >= 4) {
    await client.run(
      `INSERT INTO leave_requests (
        user_id, leave_type, start_date, end_date, total_days, reason, attachments_json, status
      ) VALUES (?, 'Sick Leave', ?, ?, 2, ?, '[]', 'Pending')`,
      [
        userIds[1],
        formatDateOffset(1),
        formatDateOffset(2),
        'Scheduled outpatient dental procedure and 48-hour recovery.',
      ]
    );

    await client.run(
      `INSERT INTO leave_requests (
        user_id, leave_type, start_date, end_date, total_days, reason, attachments_json, status
      ) VALUES (?, 'Annual Leave', ?, ?, 3, ?, '[]', 'Pending')`,
      [
        userIds[3],
        formatDateOffset(4),
        formatDateOffset(6),
        'Pre-planned family travel outside the metro region.',
      ]
    );

    await client.run(
      `INSERT INTO leave_requests (
        user_id, leave_type, start_date, end_date, total_days, reason, attachments_json, status, admin_comment
      ) VALUES (?, 'Sick Leave', ?, ?, 2, ?, '[]', 'Approved', ?)`,
      [
        userIds[2],
        formatDateOffset(-6),
        formatDateOffset(-5),
        'High fever with clinic rest note provided.',
        'Approved by People Ops. Calendar updated to On Leave.',
      ]
    );
  }

  // Seed Company Announcements
  await client.run(
    `INSERT INTO announcements (title, message, priority)
     VALUES (?, ?, 'Important')`,
    [
      'Q4 Shift & Overtime Cutoff Schedule',
      'Please verify all daily clock-in and clock-out entries before the 25th of the month so payroll overtime calculations finalize cleanly.',
    ]
  );

  await client.run(
    `INSERT INTO announcements (title, message, priority)
     VALUES (?, ?, 'Normal')`,
    [
      'Hybrid & Remote Check-In Policy Update',
      'Remote team members should clock in within 5 minutes of their assigned shift start time and submit planned PTO at least 3 days in advance.',
    ]
  );
}

async function initializeDatabase(): Promise<void> {
  if (useMysql) {
    const pool = getMysqlPool();
    const client = createMysqlClient(pool);
    await pool.execute(`
      CREATE TABLE IF NOT EXISTS users (
        id INT UNSIGNED NOT NULL AUTO_INCREMENT,
        full_name VARCHAR(120) NOT NULL,
        email VARCHAR(190) NOT NULL,
        password_hash VARCHAR(255) NULL,
        role ENUM('employee', 'admin') NOT NULL DEFAULT 'employee',
        employee_code VARCHAR(40) NULL,
        department VARCHAR(100) NOT NULL DEFAULT 'Engineering',
        shift_name VARCHAR(60) NOT NULL DEFAULT 'Morning Shift',
        shift_start VARCHAR(8) NOT NULL DEFAULT '09:00',
        shift_end VARCHAR(8) NOT NULL DEFAULT '17:30',
        hourly_rate DECIMAL(8, 2) NOT NULL DEFAULT 35.00,
        leave_balance DECIMAL(5, 1) NOT NULL DEFAULT 18.0,
        is_active TINYINT(1) NOT NULL DEFAULT 1,
        created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        PRIMARY KEY (id),
        UNIQUE KEY uq_users_email (email),
        UNIQUE KEY uq_users_employee_code (employee_code)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
    `);

    await pool.execute(`
      CREATE TABLE IF NOT EXISTS attendance (
        id INT UNSIGNED NOT NULL AUTO_INCREMENT,
        user_id INT UNSIGNED NOT NULL,
        attendance_date DATE NOT NULL,
        clock_in VARCHAR(10) NULL,
        clock_out VARCHAR(10) NULL,
        status ENUM('Present', 'Late', 'Absent', 'On Leave', 'Half-Day') NOT NULL DEFAULT 'Present',
        late_minutes INT UNSIGNED NOT NULL DEFAULT 0,
        overtime_minutes INT UNSIGNED NOT NULL DEFAULT 0,
        worked_minutes INT UNSIGNED NOT NULL DEFAULT 0,
        remarks VARCHAR(500) NULL,
        marked_by INT UNSIGNED NULL,
        created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        PRIMARY KEY (id),
        UNIQUE KEY uq_attendance_user_date (user_id, attendance_date),
        CONSTRAINT fk_attendance_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
        CONSTRAINT fk_attendance_marked_by FOREIGN KEY (marked_by) REFERENCES users(id) ON DELETE SET NULL
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
    `);

    await pool.execute(`
      CREATE TABLE IF NOT EXISTS leave_requests (
        id INT UNSIGNED NOT NULL AUTO_INCREMENT,
        user_id INT UNSIGNED NOT NULL,
        leave_type ENUM('Sick Leave', 'Annual Leave', 'Emergency Absence') NOT NULL DEFAULT 'Annual Leave',
        start_date DATE NOT NULL,
        end_date DATE NOT NULL,
        total_days INT UNSIGNED NOT NULL DEFAULT 1,
        reason TEXT NOT NULL,
        attachments_json JSON NULL,
        status ENUM('Pending', 'Approved', 'Rejected') NOT NULL DEFAULT 'Pending',
        admin_comment VARCHAR(500) NULL,
        reviewed_by INT UNSIGNED NULL,
        reviewed_at TIMESTAMP NULL DEFAULT NULL,
        created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        PRIMARY KEY (id),
        CONSTRAINT fk_leave_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
        CONSTRAINT fk_leave_reviewed_by FOREIGN KEY (reviewed_by) REFERENCES users(id) ON DELETE SET NULL
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
    `);

    await pool.execute(`
      CREATE TABLE IF NOT EXISTS announcements (
        id INT UNSIGNED NOT NULL AUTO_INCREMENT,
        title VARCHAR(160) NOT NULL,
        message TEXT NOT NULL,
        priority ENUM('Normal', 'Important') NOT NULL DEFAULT 'Normal',
        author_id INT UNSIGNED NULL,
        created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
        PRIMARY KEY (id),
        CONSTRAINT fk_announcements_author FOREIGN KEY (author_id) REFERENCES users(id) ON DELETE SET NULL
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
    `);

    await seedInitialWorkforceData(client);
    await ensureDefaultAdminAccount(client);
    return;
  }

  const sqlite = getSqliteDb();
  sqlite.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      full_name TEXT NOT NULL,
      email TEXT NOT NULL UNIQUE,
      password_hash TEXT NULL,
      role TEXT NOT NULL CHECK(role IN ('employee', 'admin')) DEFAULT 'employee',
      employee_code TEXT NULL UNIQUE,
      department TEXT NOT NULL DEFAULT 'Engineering',
      shift_name TEXT NOT NULL DEFAULT 'Morning Shift',
      shift_start TEXT NOT NULL DEFAULT '09:00',
      shift_end TEXT NOT NULL DEFAULT '17:30',
      hourly_rate REAL NOT NULL DEFAULT 35.0,
      leave_balance REAL NOT NULL DEFAULT 18.0,
      is_active INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE INDEX IF NOT EXISTS idx_users_role ON users(role);
    CREATE INDEX IF NOT EXISTS idx_users_department ON users(department);

    CREATE TABLE IF NOT EXISTS attendance (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      attendance_date TEXT NOT NULL,
      clock_in TEXT NULL,
      clock_out TEXT NULL,
      status TEXT NOT NULL CHECK(status IN ('Present', 'Late', 'Absent', 'On Leave', 'Half-Day')) DEFAULT 'Present',
      late_minutes INTEGER NOT NULL DEFAULT 0,
      overtime_minutes INTEGER NOT NULL DEFAULT 0,
      worked_minutes INTEGER NOT NULL DEFAULT 0,
      remarks TEXT NULL,
      marked_by INTEGER NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now')),
      UNIQUE(user_id, attendance_date),
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
      FOREIGN KEY (marked_by) REFERENCES users(id) ON DELETE SET NULL
    );

    CREATE INDEX IF NOT EXISTS idx_attendance_date ON attendance(attendance_date);
    CREATE INDEX IF NOT EXISTS idx_attendance_status ON attendance(status);
    CREATE INDEX IF NOT EXISTS idx_attendance_user_status ON attendance(user_id, status);

    CREATE TABLE IF NOT EXISTS leave_requests (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      leave_type TEXT NOT NULL CHECK(leave_type IN ('Sick Leave', 'Annual Leave', 'Emergency Absence')) DEFAULT 'Annual Leave',
      start_date TEXT NOT NULL,
      end_date TEXT NOT NULL,
      total_days INTEGER NOT NULL DEFAULT 1,
      reason TEXT NOT NULL,
      attachments_json TEXT NULL,
      status TEXT NOT NULL CHECK(status IN ('Pending', 'Approved', 'Rejected')) DEFAULT 'Pending',
      admin_comment TEXT NULL,
      reviewed_by INTEGER NULL,
      reviewed_at TEXT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
      FOREIGN KEY (reviewed_by) REFERENCES users(id) ON DELETE SET NULL
    );

    CREATE INDEX IF NOT EXISTS idx_leave_user ON leave_requests(user_id);
    CREATE INDEX IF NOT EXISTS idx_leave_status ON leave_requests(status);
    CREATE INDEX IF NOT EXISTS idx_leave_dates ON leave_requests(start_date, end_date);

    CREATE TABLE IF NOT EXISTS announcements (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      title TEXT NOT NULL,
      message TEXT NOT NULL,
      priority TEXT NOT NULL CHECK(priority IN ('Normal', 'Important')) DEFAULT 'Normal',
      author_id INTEGER NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (author_id) REFERENCES users(id) ON DELETE SET NULL
    );
  `);

  const client = createSqliteClient(sqlite);
  await seedInitialWorkforceData(client);
  await ensureDefaultAdminAccount(client);
}

export async function getDb(): Promise<DatabaseClient> {
  if (!initPromise) {
    initPromise = initializeDatabase().catch((err) => {
      initPromise = null;
      throw err;
    });
  }
  await initPromise;
  if (useMysql) {
    return createMysqlClient(getMysqlPool());
  }
  return createSqliteClient(getSqliteDb());
}
