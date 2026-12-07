-- GizeX: Modern Workforce & Shift Intelligence
-- MySQL 8.0+ Seed Data (Includes default HR Admin account; employees claim profiles or self-register)

USE gizex_db;

INSERT IGNORE INTO users (
  full_name, email, password_hash, role, employee_code, department,
  shift_name, shift_start, shift_end, hourly_rate, leave_balance, is_active
) VALUES
  ('GizeX HR Admin', 'adminofgizex@gmail.com', '$2b$10$wGJNSpV.xSVcxWSIxEBKlOsohYRdsgJXvCEJPd34jW0K9xhsmqrBW', 'admin', 'ADM-0001', 'People & HR', 'Morning Shift', '09:00', '17:00', 75.00, 24.0, 1),
  ('Amina Patel', 'amina.patel@gizex.io', NULL, 'employee', 'EMP-1042', 'Engineering', 'Morning Shift', '09:00', '17:30', 58.00, 16.0, 1),
  ('Marcus Chen', 'marcus.chen@gizex.io', NULL, 'employee', 'EMP-1089', 'Engineering', 'Remote', '09:30', '18:00', 54.00, 14.0, 1),
  ('Elena Rostova', 'elena.rostova@gizex.io', NULL, 'employee', 'EMP-1104', 'Product Design', 'Morning Shift', '09:00', '17:30', 50.00, 12.0, 1),
  ('David Okafor', 'david.okafor@gizex.io', NULL, 'employee', 'EMP-1127', 'Operations', 'Night Shift', '22:00', '06:00', 44.00, 18.0, 1),
  ('Sofia Lindqvist', 'sofia.lindqvist@gizex.io', NULL, 'employee', 'EMP-1152', 'Finance', 'Morning Shift', '08:30', '17:00', 48.00, 17.0, 1),
  ('Liam Gallagher', 'liam.gallagher@gizex.io', NULL, 'employee', 'EMP-1190', 'Operations', 'Remote', '09:00', '17:30', 42.00, 15.0, 1);

INSERT INTO announcements (title, message, priority)
SELECT 'Q4 Shift & Overtime Cutoff Schedule',
       'Please verify all daily clock-in and clock-out entries before the 25th of the month so payroll overtime calculations finalize cleanly.',
       'Important'
WHERE NOT EXISTS (
  SELECT 1 FROM announcements WHERE title = 'Q4 Shift & Overtime Cutoff Schedule'
);

INSERT INTO announcements (title, message, priority)
SELECT 'Hybrid & Remote Check-In Policy Update',
       'Remote team members should clock in within 5 minutes of their assigned shift start time and submit planned PTO at least 3 days in advance.',
       'Normal'
WHERE NOT EXISTS (
  SELECT 1 FROM announcements WHERE title = 'Hybrid & Remote Check-In Policy Update'
);
