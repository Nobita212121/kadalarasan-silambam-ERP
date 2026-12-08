export type UserRole = 'admin' | 'student';

export interface AuthUser {
  id: number;
  role: UserRole;
  username: string;
  fullName: string;
  studentId?: string;
}

export interface AcademyInfo {
  academyName: string;
  masterName: string;
  contactNumber: string;
  defaultMonthlyFee: number;
}

export interface StudentRecord {
  id: number;
  student_id: string;
  name: string;
  mobile: string;
  parent_contact: string;
  joining_date: string;
  address: string;
  batch: 'Morning' | 'Evening' | 'Weekend';
  monthly_fee: number | null;
  status: 'active' | 'inactive';
  created_at: string;
  updated_at: string;
}

export type AttendanceStatus = 'Present' | 'Absent' | 'Leave';

export interface DailyAttendanceRow {
  student_id: string;
  name: string;
  batch: string;
  mobile: string;
  joining_date: string;
  attendance_status: AttendanceStatus | null;
  remarks: string | null;
  marked_at: string | null;
}

export interface MonthlyAttendanceSummaryRow {
  student_id: string;
  name: string;
  batch: string;
  present_days: number;
  absent_days: number;
  leave_days: number;
  total_days: number;
  attendance_percentage: number;
  records?: Array<{
    student_id: string;
    date: string;
    status: AttendanceStatus;
    remarks: string;
  }>;
}

export type FeeStatus = 'Paid' | 'Unpaid';

export interface MonthlyFeeRow {
  student_id: string;
  name: string;
  mobile: string;
  batch: string;
  status: 'active' | 'inactive';
  joining_date: string;
  billing_month: string;
  expected_fee: number;
  amount_paid: number;
  pending_balance: number;
  fee_status: FeeStatus;
  last_payment_date: string | null;
  last_receipt_no: string | null;
}

export interface PaymentRecord {
  id: number;
  receipt_no: string;
  student_id: string;
  student_name?: string;
  batch?: string;
  billing_month: string;
  amount_paid: number;
  payment_date: string;
  payment_method: 'Cash' | 'UPI' | 'Bank Transfer' | 'Card';
  notes: string;
  recorded_by: string;
}

export interface ReceiptDetail {
  id: number;
  receipt_no: string;
  student_id: string;
  billing_month: string;
  amount_paid: number;
  payment_date: string;
  payment_method: string;
  notes: string;
  recorded_by: string;
  student_name: string;
  mobile: string;
  parent_contact: string;
  batch: string;
  address: string;
  month_expected_fee: number;
  month_total_paid: number;
  month_pending_balance: number;
  month_fee_status: FeeStatus;
  academy: {
    academy_name: string;
    master_name: string;
    contact_number: string;
  };
}

export interface AdminDashboardData {
  selectedMonth: string;
  selectedDate: string;
  stats: {
    totalStudents: number;
    activeStudents: number;
    inactiveStudents: number;
    presentToday: number;
    absentToday: number;
    leaveToday: number;
    unmarkedToday: number;
    monthlyExpected: number;
    monthlyCollected: number;
    monthlyPending: number;
    monthAttendanceRate: number;
  };
  monthlyCollectionSeries: Array<{
    month: string;
    label: string;
    expected: number;
    collected: number;
    pending: number;
  }>;
  attendanceBreakdown: {
    present: number;
    absent: number;
    leave: number;
    totalMarked: number;
    attendanceRate: number;
  };
  recentPayments: PaymentRecord[];
}

export interface BackupEntry {
  id: number;
  filename: string;
  backup_type: string;
  record_count: number;
  created_by: string;
  created_at: string;
}

export interface AdminAccount {
  id: number;
  username: string;
  full_name: string;
  created_at: string;
  envManaged?: boolean;
}
