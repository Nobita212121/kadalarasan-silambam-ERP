import { CheckCheck, Save, Search, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import {
  apiRequest,
  exportToCSV,
  formatDateReadable,
  formatMonthName,
  getCurrentYM,
  getTodayYMD,
} from '../../lib/api';
import type {
  AttendanceStatus,
  DailyAttendanceRow,
  MonthlyAttendanceSummaryRow,
} from '../../types';

export function AttendanceManager() {
  const [subTab, setSubTab] = useState<'daily' | 'monthly'>('daily');

  // Daily tab state
  const [selectedDate, setSelectedDate] = useState(getTodayYMD());
  const [batchFilter, setBatchFilter] = useState('all');
  const [search, setSearch] = useState('');
  const [dailyRows, setDailyRows] = useState<DailyAttendanceRow[]>([]);
  const [draftStatuses, setDraftStatuses] = useState<Record<string, AttendanceStatus>>({});
  const [draftRemarks, setDraftRemarks] = useState<Record<string, string>>({});
  const [loadingDaily, setLoadingDaily] = useState(true);
  const [saving, setSaving] = useState(false);

  // Monthly tab state
  const [selectedMonth, setSelectedMonth] = useState(getCurrentYM());
  const [monthlySearch, setMonthlySearch] = useState('');
  const [monthlyRows, setMonthlyRows] = useState<MonthlyAttendanceSummaryRow[]>([]);
  const [loadingMonthly, setLoadingMonthly] = useState(false);
  const [detailStudent, setDetailStudent] = useState<MonthlyAttendanceSummaryRow | null>(null);

  const [feedback, setFeedback] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const loadDailyAttendance = async () => {
    setLoadingDaily(true);
    setError(null);
    try {
      const params = new URLSearchParams({ date: selectedDate });
      if (batchFilter !== 'all') params.set('batch', batchFilter);
      if (search.trim()) params.set('search', search.trim());
      const res = await apiRequest<{ date: string; rows: DailyAttendanceRow[] }>(
        `/admin/attendance?${params.toString()}`
      );
      setDailyRows(res.rows);

      const nextStatus: Record<string, AttendanceStatus> = {};
      const nextRemarks: Record<string, string> = {};
      for (const r of res.rows) {
        if (r.attendance_status) {
          nextStatus[r.student_id] = r.attendance_status;
        }
        nextRemarks[r.student_id] = r.remarks || '';
      }
      setDraftStatuses(nextStatus);
      setDraftRemarks(nextRemarks);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load daily attendance.');
    } finally {
      setLoadingDaily(false);
    }
  };

  const loadMonthlySummary = async () => {
    setLoadingMonthly(true);
    setError(null);
    try {
      const params = new URLSearchParams({ month: selectedMonth });
      if (monthlySearch.trim()) params.set('search', monthlySearch.trim());
      const res = await apiRequest<{ month: string; summary: MonthlyAttendanceSummaryRow[] }>(
        `/admin/attendance/monthly?${params.toString()}`
      );
      setMonthlyRows(res.summary);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load monthly attendance summary.');
    } finally {
      setLoadingMonthly(false);
    }
  };

  useEffect(() => {
    if (subTab === 'daily') {
      const t = setTimeout(loadDailyAttendance, 120);
      return () => clearTimeout(t);
    }
  }, [subTab, selectedDate, batchFilter, search]);

  useEffect(() => {
    if (subTab === 'monthly') {
      const t = setTimeout(loadMonthlySummary, 120);
      return () => clearTimeout(t);
    }
  }, [subTab, selectedMonth, monthlySearch]);

  const handleMarkAllPresent = () => {
    const updated = { ...draftStatuses };
    for (const r of dailyRows) {
      updated[r.student_id] = 'Present';
    }
    setDraftStatuses(updated);
  };

  const handleSaveAttendance = async () => {
    setSaving(true);
    setError(null);
    setFeedback(null);

    const records = dailyRows
      .filter((r) => Boolean(draftStatuses[r.student_id]))
      .map((r) => ({
        student_id: r.student_id,
        status: draftStatuses[r.student_id],
        remarks: draftRemarks[r.student_id] || '',
      }));

    if (records.length === 0) {
      setSaving(false);
      setError('Please mark attendance for at least one student before saving.');
      return;
    }

    try {
      const res = await apiRequest<{ date: string; savedCount: number }>('/admin/attendance', {
        method: 'POST',
        body: JSON.stringify({ date: selectedDate, records }),
      });
      setFeedback(
        `Saved attendance for ${res.savedCount} students on ${formatDateReadable(res.date)}.`
      );
      await loadDailyAttendance();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save attendance.');
    } finally {
      setSaving(false);
    }
  };

  const handleViewStudentHistory = async (studentId: string) => {
    try {
      const res = await apiRequest<{ month: string; summary: MonthlyAttendanceSummaryRow[] }>(
        `/admin/attendance/monthly?month=${encodeURIComponent(selectedMonth)}&studentId=${encodeURIComponent(studentId)}`
      );
      if (res.summary.length > 0) {
        setDetailStudent(res.summary[0]);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load student history.');
    }
  };

  const presentCount = Object.values(draftStatuses).filter((s) => s === 'Present').length;
  const absentCount = Object.values(draftStatuses).filter((s) => s === 'Absent').length;
  const leaveCount = Object.values(draftStatuses).filter((s) => s === 'Leave').length;

  return (
    <div className="space-y-5">
      {/* Sub-tab Switcher */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg border border-slate-200 w-fit">
          <button
            type="button"
            onClick={() => {
              setSubTab('daily');
              setError(null);
              setFeedback(null);
            }}
            className={`px-4 py-2 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
              subTab === 'daily'
                ? 'bg-navy-900 text-white shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Daily Attendance Marking
          </button>
          <button
            type="button"
            onClick={() => {
              setSubTab('monthly');
              setError(null);
              setFeedback(null);
            }}
            className={`px-4 py-2 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
              subTab === 'monthly'
                ? 'bg-navy-900 text-white shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Monthly Attendance Percentages
          </button>
        </div>

        {subTab === 'daily' ? (
          <div className="flex items-center gap-4 text-xs text-slate-600 tabular-nums">
            <span>
              Present: <strong className="text-emerald-700">{presentCount}</strong>
            </span>
            <span>
              Absent: <strong className="text-red-700">{absentCount}</strong>
            </span>
            <span>
              Leave: <strong className="text-amber-700">{leaveCount}</strong>
            </span>
          </div>
        ) : (
          <button
            type="button"
            onClick={() =>
              exportToCSV(
                `kadalarasan-attendance-${selectedMonth}.csv`,
                ['Student ID', 'Name', 'Batch', 'Present Days', 'Absent Days', 'Leave Days', 'Total Marked', 'Attendance %'],
                monthlyRows.map((r) => [
                  r.student_id,
                  r.name,
                  r.batch,
                  r.present_days,
                  r.absent_days,
                  r.leave_days,
                  r.total_days,
                  `${r.attendance_percentage}%`,
                ])
              )
            }
            className="px-3.5 py-2 text-xs font-semibold bg-slate-100 hover:bg-slate-200 text-slate-800 rounded-lg transition-colors whitespace-nowrap self-start sm:self-auto"
          >
            Export Monthly CSV
          </button>
        )}
      </div>

      {feedback && (
        <div className="p-3.5 rounded-lg bg-emerald-50 border border-emerald-200 text-sm text-emerald-800 flex items-center justify-between">
          <span>{feedback}</span>
          <button type="button" onClick={() => setFeedback(null)} className="text-xs font-semibold">
            Dismiss
          </button>
        </div>
      )}

      {error && (
        <div className="p-3.5 rounded-lg bg-red-50 border border-red-200 text-sm text-red-800">
          {error}
        </div>
      )}

      {subTab === 'daily' ? (
        <div className="space-y-4">
          <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div className="flex flex-wrap items-center gap-3">
              <label className="flex items-center gap-2 text-xs font-semibold text-slate-700">
                <span>Date</span>
                <input
                  type="date"
                  value={selectedDate}
                  onChange={(e) => setSelectedDate(e.target.value || getTodayYMD())}
                  className="px-3 py-2 rounded-lg border border-slate-300 text-sm font-mono text-slate-900 focus:outline-none focus:ring-2 focus:ring-navy-900"
                />
              </label>

              <select
                value={batchFilter}
                onChange={(e) => setBatchFilter(e.target.value)}
                aria-label="Filter by batch"
                className="px-3 py-2 rounded-lg border border-slate-300 text-sm text-slate-700 bg-white focus:outline-none focus:ring-2 focus:ring-navy-900"
              >
                <option value="all">All Batches</option>
                <option value="Morning">Morning</option>
                <option value="Evening">Evening</option>
                <option value="Weekend">Weekend</option>
              </select>

              <div className="relative min-w-[200px]">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Filter student..."
                  className="pl-9 pr-3 py-2 rounded-lg border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-navy-900"
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleMarkAllPresent}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold bg-slate-100 hover:bg-slate-200 text-slate-800 rounded-lg transition-colors whitespace-nowrap"
              >
                <CheckCheck className="w-4 h-4" />
                Mark All Present
              </button>
              <button
                type="button"
                onClick={handleSaveAttendance}
                disabled={saving}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold bg-navy-900 hover:bg-navy-800 disabled:opacity-60 text-white rounded-lg transition-colors whitespace-nowrap"
              >
                <Save className="w-4 h-4" />
                {saving ? 'Saving...' : 'Save Attendance'}
              </button>
            </div>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                  <tr>
                    <th className="py-3 px-4">Student ID</th>
                    <th className="py-3 px-4">Student Name</th>
                    <th className="py-3 px-4">Batch</th>
                    <th className="py-3 px-4">Status</th>
                    <th className="py-3 px-4">Remarks</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {loadingDaily ? (
                    <tr>
                      <td colSpan={5} className="py-10 text-center text-slate-500">
                        Loading student roster...
                      </td>
                    </tr>
                  ) : dailyRows.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="py-10 text-center text-slate-500">
                        No active students found for this filter.
                      </td>
                    </tr>
                  ) : (
                    dailyRows.map((row) => {
                      const current = draftStatuses[row.student_id];
                      return (
                        <tr key={row.student_id} className="hover:bg-slate-50/75">
                          <td className="py-3 px-4 font-mono text-xs font-semibold text-navy-900 tabular-nums whitespace-nowrap">
                            {row.student_id}
                          </td>
                          <td className="py-3 px-4">
                            <div className="font-medium text-slate-900">{row.name}</div>
                            <div className="text-xs text-slate-500 tabular-nums">{row.mobile}</div>
                          </td>
                          <td className="py-3 px-4 text-xs text-slate-600">{row.batch}</td>
                          <td className="py-3 px-4">
                            <div className="inline-flex items-center gap-1 p-1 bg-slate-100 rounded-lg border border-slate-200">
                              {(['Present', 'Absent', 'Leave'] as const).map((status) => {
                                const isActive = current === status;
                                let activeStyle = 'bg-navy-900 text-white';
                                if (status === 'Present' && isActive) {
                                  activeStyle = 'bg-emerald-700 text-white';
                                } else if (status === 'Absent' && isActive) {
                                  activeStyle = 'bg-red-700 text-white';
                                } else if (status === 'Leave' && isActive) {
                                  activeStyle = 'bg-amber-600 text-white';
                                }
                                return (
                                  <button
                                    key={status}
                                    type="button"
                                    onClick={() =>
                                      setDraftStatuses((prev) => ({
                                        ...prev,
                                        [row.student_id]: status,
                                      }))
                                    }
                                    className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
                                      isActive
                                        ? activeStyle
                                        : 'text-slate-600 hover:text-slate-900'
                                    }`}
                                  >
                                    {status}
                                  </button>
                                );
                              })}
                            </div>
                          </td>
                          <td className="py-3 px-4">
                            <input
                              type="text"
                              value={draftRemarks[row.student_id] || ''}
                              onChange={(e) =>
                                setDraftRemarks((prev) => ({
                                  ...prev,
                                  [row.student_id]: e.target.value,
                                }))
                              }
                              placeholder="Optional note..."
                              className="w-full min-w-[160px] px-2.5 py-1.5 text-xs rounded-md border border-slate-200 focus:outline-none focus:ring-2 focus:ring-navy-900"
                            />
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-wrap items-center gap-4">
            <label className="flex items-center gap-2 text-xs font-semibold text-slate-700">
              <span>Month</span>
              <input
                type="month"
                value={selectedMonth}
                onChange={(e) => setSelectedMonth(e.target.value || getCurrentYM())}
                className="px-3 py-2 rounded-lg border border-slate-300 text-sm font-mono text-slate-900 focus:outline-none focus:ring-2 focus:ring-navy-900"
              />
            </label>
            <div className="relative flex-1 min-w-[220px] max-w-sm">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={monthlySearch}
                onChange={(e) => setMonthlySearch(e.target.value)}
                placeholder="Search by Student Name or ID..."
                className="w-full pl-9 pr-3 py-2 rounded-lg border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-navy-900"
              />
            </div>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                  <tr>
                    <th className="py-3 px-4">Student ID</th>
                    <th className="py-3 px-4">Name</th>
                    <th className="py-3 px-4">Batch</th>
                    <th className="py-3 px-4 text-right">Present</th>
                    <th className="py-3 px-4 text-right">Absent</th>
                    <th className="py-3 px-4 text-right">Leave</th>
                    <th className="py-3 px-4 text-right">Total Days</th>
                    <th className="py-3 px-4 text-right">Attendance %</th>
                    <th className="py-3 px-4 text-right">Log</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {loadingMonthly ? (
                    <tr>
                      <td colSpan={9} className="py-10 text-center text-slate-500">
                        Calculating monthly percentages...
                      </td>
                    </tr>
                  ) : monthlyRows.length === 0 ? (
                    <tr>
                      <td colSpan={9} className="py-10 text-center text-slate-500">
                        No students found.
                      </td>
                    </tr>
                  ) : (
                    monthlyRows.map((row) => (
                      <tr key={row.student_id} className="hover:bg-slate-50/75">
                        <td className="py-3 px-4 font-mono text-xs font-semibold text-navy-900 tabular-nums">
                          {row.student_id}
                        </td>
                        <td className="py-3 px-4 font-medium text-slate-900">{row.name}</td>
                        <td className="py-3 px-4 text-xs text-slate-600">{row.batch}</td>
                        <td className="py-3 px-4 text-right font-mono text-emerald-700 font-semibold tabular-nums">
                          {row.present_days}
                        </td>
                        <td className="py-3 px-4 text-right font-mono text-red-700 font-semibold tabular-nums">
                          {row.absent_days}
                        </td>
                        <td className="py-3 px-4 text-right font-mono text-amber-700 font-semibold tabular-nums">
                          {row.leave_days}
                        </td>
                        <td className="py-3 px-4 text-right font-mono text-slate-700 tabular-nums">
                          {row.total_days}
                        </td>
                        <td className="py-3 px-4 text-right font-mono font-bold tabular-nums">
                          <span
                            className={
                              row.attendance_percentage >= 75
                                ? 'text-emerald-700'
                                : row.attendance_percentage >= 50
                                ? 'text-amber-700'
                                : 'text-red-700'
                            }
                          >
                            {row.attendance_percentage}%
                          </span>
                        </td>
                        <td className="py-3 px-4 text-right">
                          <button
                            type="button"
                            onClick={() => handleViewStudentHistory(row.student_id)}
                            className="text-xs font-semibold text-navy-900 hover:underline whitespace-nowrap"
                          >
                            View Dates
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

      {/* Per-student monthly date log modal */}
      {detailStudent && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/60 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-white rounded-xl border border-slate-200 w-full max-w-lg overflow-hidden shadow-xl">
            <div className="flex items-center justify-between px-6 py-4 bg-navy-900 text-white">
              <div>
                <h3 className="text-base font-semibold">{detailStudent.name}</h3>
                <p className="text-xs text-slate-300 font-mono tabular-nums mt-0.5">
                  {detailStudent.student_id} · {formatMonthName(selectedMonth)} ({detailStudent.attendance_percentage}%)
                </p>
              </div>
              <button
                type="button"
                onClick={() => setDetailStudent(null)}
                className="p-1.5 text-slate-300 hover:text-white rounded-lg"
                aria-label="Close"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="max-h-96 overflow-y-auto divide-y divide-slate-100">
              {!detailStudent.records || detailStudent.records.length === 0 ? (
                <div className="p-8 text-center text-sm text-slate-500">
                  No attendance marked for {formatMonthName(selectedMonth)}.
                </div>
              ) : (
                detailStudent.records.map((rec) => (
                  <div key={rec.date} className="flex items-center justify-between px-6 py-3 text-sm">
                    <div>
                      <div className="font-mono text-xs font-semibold text-slate-900 tabular-nums">
                        {formatDateReadable(rec.date)}
                      </div>
                      {rec.remarks && <div className="text-xs text-slate-500 mt-0.5">{rec.remarks}</div>}
                    </div>
                    <span
                      className={`text-xs font-semibold ${
                        rec.status === 'Present'
                          ? 'text-emerald-700'
                          : rec.status === 'Absent'
                          ? 'text-red-700'
                          : 'text-amber-700'
                      }`}
                    >
                      {rec.status}
                    </span>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
