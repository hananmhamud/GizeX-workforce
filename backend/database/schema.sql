-- GizeX: Modern Workforce & Shift Intelligence
-- Complete MySQL 8.0+ Relational Database Schema

CREATE DATABASE IF NOT EXISTS gizex_db
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE gizex_db;

-- 1. Users Table (Employees & HR/Admin Employers with Department, Shift & Leave Balance)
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
  UNIQUE KEY uq_users_employee_code (employee_code),
  INDEX idx_users_role (role),
  INDEX idx_users_department (department),
  INDEX idx_users_active (is_active)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 2. Attendance Table (Clock-in/out, Shift-computed Late & Overtime Minutes)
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
  INDEX idx_attendance_date (attendance_date),
  INDEX idx_attendance_status (status),
  INDEX idx_attendance_user_status (user_id, status),
  CONSTRAINT fk_attendance_user
    FOREIGN KEY (user_id) REFERENCES users(id)
    ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT fk_attendance_marked_by
    FOREIGN KEY (marked_by) REFERENCES users(id)
    ON DELETE SET NULL ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 3. Leave Requests Table (Supports Sick/Annual/Emergency & Multi-file Attachments)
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
  INDEX idx_leave_user (user_id),
  INDEX idx_leave_status (status),
  INDEX idx_leave_dates (start_date, end_date),
  CONSTRAINT fk_leave_user
    FOREIGN KEY (user_id) REFERENCES users(id)
    ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT fk_leave_reviewed_by
    FOREIGN KEY (reviewed_by) REFERENCES users(id)
    ON DELETE SET NULL ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 4. Company Announcements Table
CREATE TABLE IF NOT EXISTS announcements (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT,
  title VARCHAR(160) NOT NULL,
  message TEXT NOT NULL,
  priority ENUM('Normal', 'Important') NOT NULL DEFAULT 'Normal',
  author_id INT UNSIGNED NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  INDEX idx_announcements_created (created_at),
  CONSTRAINT fk_announcements_author
    FOREIGN KEY (author_id) REFERENCES users(id)
    ON DELETE SET NULL ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
