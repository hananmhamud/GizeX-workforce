export type UserRole = 'employee' | 'admin';

export type AttendanceStatus = 'Present' | 'Late' | 'Absent' | 'On Leave' | 'Half-Day';
export type LeaveStatus = 'Pending' | 'Approved' | 'Rejected';
export type LeaveType = 'Sick Leave' | 'Annual Leave' | 'Emergency Absence';

export interface User {
  id: number;
  full_name: string;
  email: string;
  role: UserRole;
  employee_code: string | null;
  department: string;
  shift_name: string;
  shift_start: string;
  shift_end: string;
  hourly_rate: number;
  leave_balance: number;
  is_active: boolean;
  created_at: string;
}

export interface AttachmentMeta {
  path: string;
  original_name: string;
  mime_type: string;
  size: number;
}

export interface AttendanceRecord {
  id: number;
  user_id: number;
  attendance_date: string;
  clock_in: string | null;
  clock_out: string | null;
  status: AttendanceStatus;
  late_minutes: number;
  overtime_minutes: number;
  worked_minutes: number;
  remarks: string | null;
  employee_name?: string;
  employee_code?: string | null;
  department?: string;
  shift_name?: string;
}

export interface LeaveRequest {
  id: number;
  user_id: number;
  leave_type: LeaveType;
  start_date: string;
  end_date: string;
  total_days: number;
  reason: string;
  attachments: AttachmentMeta[];
  status: LeaveStatus;
  admin_comment: string | null;
  reviewed_at: string | null;
  created_at: string;
  employee_name?: string;
  employee_email?: string;
  employee_code?: string | null;
  department?: string;
  leave_balance?: number;
}

export interface Announcement {
  id: number;
  title: string;
  message: string;
  priority: 'Normal' | 'Important';
  author_name?: string;
  created_at: string;
}
