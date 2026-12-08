import {
  CalendarCheck,
  CreditCard,
  IndianRupee,
  Printer,
  UserCheck,
  UserX,
  Users,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import {
  apiRequest,
  formatDateReadable,
  formatINR,
  formatMonthName,
  getCurrentYM,
  getTodayYMD,
} from '../../lib/api';
import type { AdminDashboardData, ReceiptDetail } from '../../types';
import { AttendanceDonutChart, MonthlyFeeChart } from '../Charts';
import { ReceiptModal } from '../ReceiptModal';

interface AdminDashboardProps {
  onNavigate: (tab: 'students' | 'attendance' | 'fees') => void;
}

export function AdminDashboard({ onNavigate }: AdminDashboardProps) {
  const [selectedMonth, setSelectedMonth] = useState(getCurrentYM());
  const [selectedDate, setSelectedDate] = useState(getTodayYMD());
  const [data, setData] = useState<AdminDashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [receipt, setReceipt] = useState<ReceiptDetail | null>(null);

  const loadDashboard = async (month: string, date: string) => {
    setLoading(true);
    setError(null);
    try {
      const res = await apiRequest<AdminDashboardData>(
        `/admin/dashboard?month=${encodeURIComponent(month)}&date=${encodeURIComponent(date)}`
      );
      setData(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load dashboard data.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadDashboard(selectedMonth, selectedDate);
  }, [selectedMonth, selectedDate]);

  const handleOpenReceipt = async (receiptNo: string) => {
    try {
      const res = await apiRequest<{ receipt: ReceiptDetail }>(
        `/admin/fees/receipt/${encodeURIComponent(receiptNo)}`
      );
      setReceipt(res.receipt);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to open receipt.');
    }
  };

  if (loading && !data) {
    return (
      <div className="space-y-6">
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-5 gap-4">
          {Array.from({ length: 5 }).map((_, i) => (
            <div key={i} className="h-28 rounded-xl bg-white border border-slate-200 animate-pulse p-5" />
          ))}
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-7 h-80 rounded-xl bg-white border border-slate-200 animate-pulse" />
          <div className="lg:col-span-5 h-80 rounded-xl bg-white border border-slate-200 animate-pulse" />
        </div>
      </div>
    );
  }

  if (error && !data) {
    return (
      <div className="p-6 bg-red-50 border border-red-200 rounded-xl text-sm text-red-800">
        {error}
      </div>
    );
  }

  if (!data) return null;

  const { stats } = data;

  return (
    <div className="space-y-6">
      {error && (
        <div className="p-3.5 rounded-lg bg-red-50 border border-red-200 text-sm text-red-800 flex items-center justify-between">
          <span>{error}</span>
          <button type="button" onClick={() => setError(null)} className="text-xs font-semibold">
            Dismiss
          </button>
        </div>
      )}

      {/* Filter Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white border border-slate-200 rounded-xl p-4">
        <div>
          <h2 className="text-base font-semibold text-navy-900">Academy Performance Overview</h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Viewing attendance for {formatDateReadable(selectedDate)} · Fees for {formatMonthName(selectedMonth)}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <label className="flex items-center gap-2 text-xs font-medium text-slate-600">
            <span>Attendance Date</span>
            <input
              type="date"
              value={selectedDate}
              onChange={(e) => setSelectedDate(e.target.value || getTodayYMD())}
              className="px-3 py-1.5 rounded-lg border border-slate-300 text-xs font-mono text-slate-900 bg-white focus:outline-none focus:ring-2 focus:ring-navy-900"
            />
          </label>
          <label className="flex items-center gap-2 text-xs font-medium text-slate-600">
            <span>Fee Month</span>
            <input
              type="month"
              value={selectedMonth}
              onChange={(e) => setSelectedMonth(e.target.value || getCurrentYM())}
              className="px-3 py-1.5 rounded-lg border border-slate-300 text-xs font-mono text-slate-900 bg-white focus:outline-none focus:ring-2 focus:ring-navy-900"
            />
          </label>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-5 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col justify-between">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Active Students</span>
            <Users className="w-4 h-4 text-navy-900" />
          </div>
          <div className="text-2xl font-bold font-display text-navy-900 tabular-nums mt-2">
            {stats.activeStudents}
          </div>
          <div className="text-xs text-slate-500 mt-1 tabular-nums">
            {stats.totalStudents} total · {stats.inactiveStudents} inactive
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col justify-between">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Present Today</span>
            <UserCheck className="w-4 h-4 text-emerald-600" />
          </div>
          <div className="text-2xl font-bold font-display text-emerald-700 tabular-nums mt-2">
            {stats.presentToday}
          </div>
          <div className="text-xs text-slate-500 mt-1 tabular-nums">
            {stats.unmarkedToday > 0 ? `${stats.unmarkedToday} unmarked today` : 'All active marked'}
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col justify-between">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Absent &amp; Leave</span>
            <UserX className="w-4 h-4 text-red-600" />
          </div>
          <div className="text-2xl font-bold font-display text-red-700 tabular-nums mt-2">
            {stats.absentToday + stats.leaveToday}
          </div>
          <div className="text-xs text-slate-500 mt-1 tabular-nums">
            {stats.absentToday} absent · {stats.leaveToday} on leave
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col justify-between">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Monthly Collection</span>
            <IndianRupee className="w-4 h-4 text-navy-900" />
          </div>
          <div className="text-2xl font-bold font-display text-navy-900 tabular-nums mt-2">
            {formatINR(stats.monthlyCollected)}
          </div>
          <div className="text-xs text-slate-500 mt-1 tabular-nums">
            of {formatINR(stats.monthlyExpected)} expected
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col justify-between">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Pending Fees</span>
            <CreditCard className="w-4 h-4 text-amber-600" />
          </div>
          <div className="text-2xl font-bold font-display text-amber-700 tabular-nums mt-2">
            {formatINR(stats.monthlyPending)}
          </div>
          <div className="text-xs text-slate-500 mt-1">
            {formatMonthName(selectedMonth)} balance
          </div>
        </div>
      </div>

      {/* Charts Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-6">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="text-base font-semibold text-navy-900">Monthly Fee Collection Trend</h3>
              <p className="text-xs text-slate-500">Collected fees vs outstanding balance</p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('fees')}
              className="text-xs font-semibold text-navy-900 hover:underline whitespace-nowrap"
            >
              Manage Fees
            </button>
          </div>
          <MonthlyFeeChart data={data.monthlyCollectionSeries} />
        </div>

        <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-6 flex flex-col justify-between">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="text-base font-semibold text-navy-900">Monthly Attendance Rate</h3>
              <p className="text-xs text-slate-500">{formatMonthName(selectedMonth)} training marks</p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('attendance')}
              className="text-xs font-semibold text-navy-900 hover:underline whitespace-nowrap"
            >
              Mark Attendance
            </button>
          </div>
          <AttendanceDonutChart
            present={data.attendanceBreakdown.present}
            absent={data.attendanceBreakdown.absent}
            leave={data.attendanceBreakdown.leave}
            attendanceRate={data.attendanceBreakdown.attendanceRate}
          />
          <div className="mt-6 pt-4 border-t border-slate-100 flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => onNavigate('attendance')}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold bg-navy-900 text-white rounded-lg hover:bg-navy-800 transition-colors"
            >
              <CalendarCheck className="w-3.5 h-3.5" />
              Mark Today&apos;s Attendance
            </button>
            <button
              type="button"
              onClick={() => onNavigate('students')}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold bg-slate-100 text-slate-800 rounded-lg hover:bg-slate-200 transition-colors"
            >
              <Users className="w-3.5 h-3.5" />
              Register Student
            </button>
          </div>
        </div>
      </div>

      {/* Recent Payments */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200">
          <div>
            <h3 className="text-base font-semibold text-navy-900">Recent Fee Payments</h3>
            <p className="text-xs text-slate-500">Latest official receipts recorded by academy</p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('fees')}
            className="text-xs font-semibold text-navy-900 hover:underline whitespace-nowrap"
          >
            View All Fees
          </button>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
              <tr>
                <th className="py-3 px-4">Receipt No</th>
                <th className="py-3 px-4">Student</th>
                <th className="py-3 px-4">Month</th>
                <th className="py-3 px-4">Date</th>
                <th className="py-3 px-4">Mode</th>
                <th className="py-3 px-4 text-right">Amount</th>
                <th className="py-3 px-4 text-right">Receipt</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {data.recentPayments.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-8 text-center text-slate-500">
                    No fee payments recorded yet.
                  </td>
                </tr>
              ) : (
                data.recentPayments.map((p) => (
                  <tr key={p.id} className="hover:bg-slate-50/75">
                    <td className="py-3 px-4 font-mono text-xs font-medium text-navy-900 tabular-nums">
                      {p.receipt_no}
                    </td>
                    <td className="py-3 px-4">
                      <div className="font-medium text-slate-900">{p.student_name}</div>
                      <div className="text-xs text-slate-500 font-mono tabular-nums">
                        {p.student_id} · {p.batch}
                      </div>
                    </td>
                    <td className="py-3 px-4 text-slate-700">{formatMonthName(p.billing_month)}</td>
                    <td className="py-3 px-4 text-slate-600 tabular-nums">
                      {formatDateReadable(p.payment_date)}
                    </td>
                    <td className="py-3 px-4 text-slate-600">{p.payment_method}</td>
                    <td className="py-3 px-4 text-right font-mono font-semibold text-slate-900 tabular-nums">
                      {formatINR(p.amount_paid)}
                    </td>
                    <td className="py-3 px-4 text-right">
                      <button
                        type="button"
                        onClick={() => handleOpenReceipt(p.receipt_no)}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-navy-900 hover:bg-slate-100 rounded-md transition-colors"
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

      <ReceiptModal receipt={receipt} onClose={() => setReceipt(null)} />
    </div>
  );
}
