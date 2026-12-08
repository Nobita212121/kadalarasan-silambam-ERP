import {
  CalendarCheck,
  CreditCard,
  KeyRound,
  LogOut,
  Menu,
  Phone,
  Printer,
  User,
  X,
} from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import {
  apiRequest,
  formatDateReadable,
  formatINR,
  formatMonthName,
  getCurrentYM,
} from '../../lib/api';
import type {
  AttendanceStatus,
  AuthUser,
  FeeStatus,
  PaymentRecord,
  ReceiptDetail,
  StudentRecord,
} from '../../types';
import { AcademyLogo } from '../AcademyLogo';
import { ReceiptModal } from '../ReceiptModal';

interface StudentPortalProps {
  user: AuthUser;
  onLogout: () => void;
}

interface StudentDashboardResponse {
  profile: StudentRecord;
  selectedMonth: string;
  attendanceSummary: {
    presentDays: number;
    absentDays: number;
    leaveDays: number;
    totalMarked: number;
    attendancePercentage: number;
    recentRecords: Array<{ date: string; status: AttendanceStatus; remarks: string }>;
  };
  feeSummary: {
    expected_fee: number;
    amount_paid: number;
    pending_balance: number;
    fee_status: FeeStatus;
    totalPendingAllMonths: number;
  };
}

interface StudentAttendanceResponse {
  month: string;
  summary: {
    presentDays: number;
    absentDays: number;
    leaveDays: number;
    totalDays: number;
    attendancePercentage: number;
  };
  records: Array<{ date: string; status: AttendanceStatus; remarks: string; marked_by: string }>;
}

interface StudentFeesResponse {
  summary: { totalPaid: number; totalPending: number };
  monthlyLedger: Array<{
    billing_month: string;
    expected_fee: number;
    amount_paid: number;
    pending_balance: number;
    fee_status: FeeStatus;
  }>;
  payments: PaymentRecord[];
}

export function StudentPortal({ user, onLogout }: StudentPortalProps) {
  const [activeTab, setActiveTab] = useState<'overview' | 'attendance' | 'fees' | 'security'>('overview');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [dashboard, setDashboard] = useState<StudentDashboardResponse | null>(null);
  const [attendanceMonth, setAttendanceMonth] = useState(getCurrentYM());
  const [attendanceData, setAttendanceData] = useState<StudentAttendanceResponse | null>(null);
  const [feesData, setFeesData] = useState<StudentFeesResponse | null>(null);
  const [receipt, setReceipt] = useState<ReceiptDetail | null>(null);

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [pwLoading, setPwLoading] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const handleTabSwitch = (tab: 'overview' | 'attendance' | 'fees' | 'security') => {
    setActiveTab(tab);
    setError(null);
    setFeedback(null);
  };

  useEffect(() => {
    apiRequest<StudentDashboardResponse>('/student/dashboard')
      .then(setDashboard)
      .catch((err) => setError(err instanceof Error ? err.message : 'Unable to load profile.'));
  }, []);

  useEffect(() => {
    if (activeTab === 'attendance') {
      apiRequest<StudentAttendanceResponse>(
        `/student/attendance?month=${encodeURIComponent(attendanceMonth)}`
      )
        .then(setAttendanceData)
        .catch((err) => setError(err instanceof Error ? err.message : 'Unable to load attendance.'));
    }
  }, [activeTab, attendanceMonth]);

  useEffect(() => {
    if (activeTab === 'fees') {
      apiRequest<StudentFeesResponse>('/student/fees')
        .then(setFeesData)
        .catch((err) => setError(err instanceof Error ? err.message : 'Unable to load fee records.'));
    }
  }, [activeTab]);

  const handleOpenReceipt = async (receiptNo: string) => {
    setError(null);
    try {
      const res = await apiRequest<{ receipt: ReceiptDetail }>(
        `/student/receipt/${encodeURIComponent(receiptNo)}`
      );
      setReceipt(res.receipt);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load receipt.');
    }
  };

  const handleChangePassword = async (e: FormEvent) => {
    e.preventDefault();
    setPwLoading(true);
    setError(null);
    setFeedback(null);
    try {
      const res = await apiRequest<{ message: string }>('/student/change-password', {
        method: 'POST',
        body: JSON.stringify({ currentPassword, newPassword }),
      });
      setFeedback(res.message);
      setCurrentPassword('');
      setNewPassword('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update password.');
    } finally {
      setPwLoading(false);
    }
  };

  const navItems = [
    { id: 'overview', label: 'My Profile & Summary', icon: User },
    { id: 'attendance', label: 'My Attendance', icon: CalendarCheck },
    { id: 'fees', label: 'Fees & Receipts', icon: CreditCard },
    { id: 'security', label: 'Account Security', icon: KeyRound },
  ] as const;

  return (
    <div className="min-h-screen bg-slate-50 flex">
      {/* Sidebar Desktop */}
      <aside className="hidden md:flex md:w-64 bg-navy-900 text-white flex-col justify-between shrink-0 no-print">
        <div className="p-5 space-y-6">
          <div className="flex items-center gap-3 pb-4 border-b border-white/15">
            <AcademyLogo size="md" className="border-white/20" />
            <div className="min-w-0">
              <div className="text-sm font-bold leading-tight text-white truncate">
                Kadalarasan Silambam
              </div>
              <div className="text-[11px] text-slate-300 mt-0.5">Student Portal</div>
            </div>
          </div>

          <nav className="space-y-1">
            {navItems.map((item) => {
              const Icon = item.icon;
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleTabSwitch(item.id)}
                  className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-lg text-sm font-medium transition-colors ${
                    isActive
                      ? 'bg-white text-navy-900 font-semibold'
                      : 'text-slate-200 hover:bg-white/10 hover:text-white'
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" />
                  <span className="truncate">{item.label}</span>
                </button>
              );
            })}
          </nav>
        </div>

        <div className="p-5 border-t border-white/15 space-y-4">
          <div className="text-xs text-slate-300 space-y-1">
            <div className="font-semibold text-white">Master Moorthi</div>
            <div className="flex items-center gap-1.5 tabular-nums">
              <Phone className="w-3.5 h-3.5 text-amber-300" />
              9840161381
            </div>
          </div>
          <button
            type="button"
            onClick={onLogout}
            className="w-full flex items-center justify-center gap-2 py-2.5 px-3 rounded-lg bg-white/10 hover:bg-white/20 text-xs font-semibold text-white transition-colors"
          >
            <LogOut className="w-4 h-4" />
            Sign Out
          </button>
        </div>
      </aside>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-40 md:hidden flex no-print">
          <div className="fixed inset-0 bg-slate-900/60" onClick={() => setMobileMenuOpen(false)} />
          <div className="relative w-72 max-w-full bg-navy-900 text-white flex flex-col justify-between p-5 z-10">
            <div className="space-y-6">
              <div className="flex items-center justify-between pb-4 border-b border-white/15">
                <div className="flex items-center gap-3">
                  <AcademyLogo size="sm" />
                  <span className="text-sm font-bold">Student Portal</span>
                </div>
                <button type="button" onClick={() => setMobileMenuOpen(false)} className="p-1.5">
                  <X className="w-5 h-5" />
                </button>
              </div>
              <nav className="space-y-1">
                {navItems.map((item) => {
                  const Icon = item.icon;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => {
                        handleTabSwitch(item.id);
                        setMobileMenuOpen(false);
                      }}
                      className={`w-full flex items-center gap-3 px-3.5 py-3 rounded-lg text-sm font-medium ${
                        activeTab === item.id
                          ? 'bg-white text-navy-900 font-semibold'
                          : 'text-slate-200 hover:bg-white/10'
                      }`}
                    >
                      <Icon className="w-4 h-4" />
                      {item.label}
                    </button>
                  );
                })}
              </nav>
            </div>
            <button
              type="button"
              onClick={onLogout}
              className="flex items-center justify-center gap-2 py-2.5 px-3 rounded-lg bg-white/10 text-xs font-semibold text-white"
            >
              <LogOut className="w-4 h-4" />
              Sign Out
            </button>
          </div>
        </div>
      )}

      {/* Main Content */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="h-16 bg-white border-b border-slate-200 px-4 sm:px-6 flex items-center justify-between gap-4 no-print">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="md:hidden p-2 text-slate-600 hover:text-navy-900 rounded-lg"
              aria-label="Open menu"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="min-w-0">
              <h1 className="text-base sm:text-lg font-bold text-navy-900 truncate">
                {navItems.find((i) => i.id === activeTab)?.label}
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0 text-right">
            <div>
              <div className="text-xs font-semibold text-slate-900">{user.fullName}</div>
              <div className="text-[11px] font-mono text-slate-500 tabular-nums">
                {user.studentId}
              </div>
            </div>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-6xl w-full mx-auto space-y-6">
          {feedback && (
            <div className="p-3.5 rounded-lg bg-emerald-50 border border-emerald-200 text-sm text-emerald-800">
              {feedback}
            </div>
          )}
          {error && (
            <div className="p-3.5 rounded-lg bg-red-50 border border-red-200 text-sm text-red-800">
              {error}
            </div>
          )}

          {activeTab === 'overview' && !dashboard && !error && (
            <div className="bg-white border border-slate-200 rounded-xl p-10 text-center text-sm text-slate-500">
              Loading your student profile...
            </div>
          )}

          {activeTab === 'overview' && dashboard && (
            <div className="space-y-6">
              {/* Summary KPIs */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="bg-white border border-slate-200 rounded-xl p-5">
                  <div className="text-xs font-medium text-slate-500">
                    Attendance ({formatMonthName(dashboard.selectedMonth)})
                  </div>
                  <div className="text-2xl font-bold font-display text-navy-900 tabular-nums mt-1.5">
                    {dashboard.attendanceSummary.attendancePercentage}%
                  </div>
                  <div className="text-xs text-slate-500 mt-1 tabular-nums">
                    {dashboard.attendanceSummary.presentDays} present ·{' '}
                    {dashboard.attendanceSummary.absentDays} absent ·{' '}
                    {dashboard.attendanceSummary.leaveDays} leave
                  </div>
                </div>

                <div className="bg-white border border-slate-200 rounded-xl p-5">
                  <div className="text-xs font-medium text-slate-500">
                    Current Month Fee Status
                  </div>
                  <div
                    className={`text-2xl font-bold font-display mt-1.5 ${
                      dashboard.feeSummary.fee_status === 'Paid'
                        ? 'text-emerald-700'
                        : 'text-red-700'
                    }`}
                  >
                    {dashboard.feeSummary.fee_status}
                  </div>
                  <div className="text-xs text-slate-500 mt-1 tabular-nums">
                    Paid {formatINR(dashboard.feeSummary.amount_paid)} of{' '}
                    {formatINR(dashboard.feeSummary.expected_fee)}
                  </div>
                </div>

                <div className="bg-white border border-slate-200 rounded-xl p-5">
                  <div className="text-xs font-medium text-slate-500">
                    Total Pending Fee Balance
                  </div>
                  <div className="text-2xl font-bold font-display text-navy-900 tabular-nums mt-1.5">
                    {formatINR(dashboard.feeSummary.totalPendingAllMonths)}
                  </div>
                  <div className="text-xs text-slate-500 mt-1">
                    Across all training months
                  </div>
                </div>
              </div>

              {/* Personal Profile Card */}
              <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
                <h2 className="text-base font-semibold text-navy-900">Personal Student Profile</h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5 text-sm">
                  <div>
                    <div className="text-xs text-slate-500">Full Name</div>
                    <div className="font-semibold text-slate-900 mt-0.5">{dashboard.profile.name}</div>
                  </div>
                  <div>
                    <div className="text-xs text-slate-500">Student ID</div>
                    <div className="font-mono font-semibold text-navy-900 tabular-nums mt-0.5">
                      {dashboard.profile.student_id}
                    </div>
                  </div>
                  <div>
                    <div className="text-xs text-slate-500">Training Batch</div>
                    <div className="font-semibold text-slate-900 mt-0.5">{dashboard.profile.batch}</div>
                  </div>
                  <div>
                    <div className="text-xs text-slate-500">Mobile Number</div>
                    <div className="font-mono text-slate-900 tabular-nums mt-0.5">
                      {dashboard.profile.mobile}
                    </div>
                  </div>
                  <div>
                    <div className="text-xs text-slate-500">Parent Contact</div>
                    <div className="font-mono text-slate-900 tabular-nums mt-0.5">
                      {dashboard.profile.parent_contact}
                    </div>
                  </div>
                  <div>
                    <div className="text-xs text-slate-500">Joining Date</div>
                    <div className="text-slate-900 tabular-nums mt-0.5">
                      {formatDateReadable(dashboard.profile.joining_date)}
                    </div>
                  </div>
                  <div className="sm:col-span-2 lg:col-span-3">
                    <div className="text-xs text-slate-500">Address</div>
                    <div className="text-slate-900 mt-0.5">{dashboard.profile.address}</div>
                  </div>
                </div>
              </div>
            </div>
          )}

          {activeTab === 'attendance' && (
            <div className="space-y-4">
              <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-wrap items-center justify-between gap-4">
                <label className="flex items-center gap-2 text-xs font-semibold text-slate-700">
                  <span>Select Month</span>
                  <input
                    type="month"
                    value={attendanceMonth}
                    onChange={(e) => setAttendanceMonth(e.target.value || getCurrentYM())}
                    className="px-3 py-2 rounded-lg border border-slate-300 text-sm font-mono focus:outline-none focus:ring-2 focus:ring-navy-900"
                  />
                </label>
                {attendanceData && (
                  <div className="text-xs text-slate-600 tabular-nums flex flex-wrap items-center gap-4">
                    <span>
                      Monthly Rate:{' '}
                      <strong className="text-navy-900">
                        {attendanceData.summary.attendancePercentage}%
                      </strong>
                    </span>
                    <span>Present: {attendanceData.summary.presentDays}</span>
                    <span>Absent: {attendanceData.summary.absentDays}</span>
                    <span>Leave: {attendanceData.summary.leaveDays}</span>
                  </div>
                )}
              </div>

              <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full text-sm text-left">
                  <thead className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                    <tr>
                      <th className="py-3 px-4">Training Date</th>
                      <th className="py-3 px-4">Status</th>
                      <th className="py-3 px-4">Remarks</th>
                      <th className="py-3 px-4">Marked By</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {!attendanceData ? (
                      <tr>
                        <td colSpan={4} className="py-10 text-center text-slate-500">
                          Loading attendance records...
                        </td>
                      </tr>
                    ) : attendanceData.records.length === 0 ? (
                      <tr>
                        <td colSpan={4} className="py-10 text-center text-slate-500">
                          No attendance recorded for {formatMonthName(attendanceMonth)}.
                        </td>
                      </tr>
                    ) : (
                      attendanceData.records.map((rec) => (
                        <tr key={rec.date} className="hover:bg-slate-50/75">
                          <td className="py-3 px-4 font-mono text-xs font-medium text-slate-900 tabular-nums">
                            {formatDateReadable(rec.date)}
                          </td>
                          <td className="py-3 px-4 text-xs font-semibold">
                            <span
                              className={
                                rec.status === 'Present'
                                  ? 'text-emerald-700'
                                  : rec.status === 'Absent'
                                  ? 'text-red-700'
                                  : 'text-amber-700'
                              }
                            >
                              {rec.status}
                            </span>
                          </td>
                          <td className="py-3 px-4 text-xs text-slate-600">{rec.remarks || '—'}</td>
                          <td className="py-3 px-4 text-xs text-slate-500">{rec.marked_by}</td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
                </div>
              </div>
            </div>
          )}

          {activeTab === 'fees' && !feesData && !error && (
            <div className="bg-white border border-slate-200 rounded-xl p-10 text-center text-sm text-slate-500">
              Loading your fee records...
            </div>
          )}

          {activeTab === 'fees' && feesData && (
            <div className="space-y-6">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="bg-white border border-slate-200 rounded-xl p-5">
                  <div className="text-xs font-medium text-slate-500">Total Paid to Date</div>
                  <div className="text-2xl font-bold font-display text-emerald-700 tabular-nums mt-1">
                    {formatINR(feesData.summary.totalPaid)}
                  </div>
                </div>
                <div className="bg-white border border-slate-200 rounded-xl p-5">
                  <div className="text-xs font-medium text-slate-500">Total Pending Balance</div>
                  <div className="text-2xl font-bold font-display text-amber-700 tabular-nums mt-1">
                    {formatINR(feesData.summary.totalPending)}
                  </div>
                </div>
              </div>

              {/* Monthly Status Table */}
              <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
                <div className="px-6 py-4 border-b border-slate-200">
                  <h3 className="text-base font-semibold text-navy-900">Monthly Fee Status</h3>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-sm text-left">
                    <thead className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                      <tr>
                        <th className="py-3 px-4">Month</th>
                        <th className="py-3 px-4 text-right">Monthly Fee</th>
                        <th className="py-3 px-4 text-right">Paid</th>
                        <th className="py-3 px-4 text-right">Pending</th>
                        <th className="py-3 px-4">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {feesData.monthlyLedger.map((m) => (
                        <tr key={m.billing_month} className="hover:bg-slate-50/75">
                          <td className="py-3 px-4 font-medium text-slate-900">
                            {formatMonthName(m.billing_month)}
                          </td>
                          <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-700">
                            {formatINR(m.expected_fee)}
                          </td>
                          <td className="py-3 px-4 text-right font-mono tabular-nums text-emerald-700 font-semibold">
                            {formatINR(m.amount_paid)}
                          </td>
                          <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-900 font-semibold">
                            {formatINR(m.pending_balance)}
                          </td>
                          <td className="py-3 px-4 text-xs font-semibold">
                            <span
                              className={
                                m.fee_status === 'Paid' ? 'text-emerald-700' : 'text-red-700'
                              }
                            >
                              {m.fee_status}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Payment History */}
              <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
                <div className="px-6 py-4 border-b border-slate-200">
                  <h3 className="text-base font-semibold text-navy-900">My Payment History</h3>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-sm text-left">
                    <thead className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                      <tr>
                        <th className="py-3 px-4">Receipt No</th>
                        <th className="py-3 px-4">Billing Month</th>
                        <th className="py-3 px-4">Payment Date</th>
                        <th className="py-3 px-4">Method</th>
                        <th className="py-3 px-4 text-right">Amount</th>
                        <th className="py-3 px-4 text-right">Receipt</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {feesData.payments.length === 0 ? (
                        <tr>
                          <td colSpan={6} className="py-8 text-center text-slate-500">
                            No payment receipts found yet.
                          </td>
                        </tr>
                      ) : (
                        feesData.payments.map((p) => (
                          <tr key={p.id} className="hover:bg-slate-50/75">
                            <td className="py-3 px-4 font-mono text-xs font-semibold text-navy-900 tabular-nums">
                              {p.receipt_no}
                            </td>
                            <td className="py-3 px-4 text-slate-700">
                              {formatMonthName(p.billing_month)}
                            </td>
                            <td className="py-3 px-4 text-slate-600 tabular-nums">
                              {formatDateReadable(p.payment_date)}
                            </td>
                            <td className="py-3 px-4 text-slate-600">{p.payment_method}</td>
                            <td className="py-3 px-4 text-right font-mono font-semibold text-emerald-700 tabular-nums">
                              {formatINR(p.amount_paid)}
                            </td>
                            <td className="py-3 px-4 text-right">
                              <button
                                type="button"
                                onClick={() => handleOpenReceipt(p.receipt_no)}
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold text-navy-900 hover:bg-slate-100 rounded-md"
                              >
                                <Printer className="w-3.5 h-3.5" />
                                Print
                              </button>
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {activeTab === 'security' && (
            <div className="bg-white border border-slate-200 rounded-xl p-6 max-w-md space-y-4">
              <h2 className="text-base font-semibold text-navy-900">Change Portal Password</h2>
              <form onSubmit={handleChangePassword} className="space-y-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Current Password
                  </label>
                  <input
                    type="password"
                    required
                    value={currentPassword}
                    onChange={(e) => setCurrentPassword(e.target.value)}
                    className="w-full px-3 py-2.5 rounded-lg border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-navy-900"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    New Password (minimum 6 characters)
                  </label>
                  <input
                    type="password"
                    required
                    minLength={6}
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    className="w-full px-3 py-2.5 rounded-lg border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-navy-900"
                  />
                </div>
                <button
                  type="submit"
                  disabled={pwLoading}
                  className="w-full py-2.5 px-4 text-sm font-semibold bg-navy-900 hover:bg-navy-800 disabled:opacity-60 text-white rounded-lg transition-colors"
                >
                  {pwLoading ? 'Updating...' : 'Update Password'}
                </button>
              </form>
            </div>
          )}
        </main>
      </div>

      <ReceiptModal receipt={receipt} onClose={() => setReceipt(null)} />
    </div>
  );
}
