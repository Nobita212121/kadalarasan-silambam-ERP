import { Download, Printer, Search, Settings2, X } from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import {
  apiRequest,
  exportToCSV,
  formatDateReadable,
  formatINR,
  formatMonthName,
  getCurrentYM,
  getTodayYMD,
} from '../../lib/api';
import type { MonthlyFeeRow, PaymentRecord, ReceiptDetail } from '../../types';
import { ReceiptModal } from '../ReceiptModal';

interface FeeSummaryStats {
  totalExpected: number;
  totalCollected: number;
  totalPending: number;
  paidCount: number;
  unpaidCount: number;
}

interface OutstandingItem {
  student_id: string;
  name: string;
  mobile: string;
  parent_contact: string;
  batch: string;
  total_expected: number;
  total_paid: number;
  total_pending: number;
  unpaid_months: Array<{ month: string; expected: number; paid: number; balance: number }>;
}

export function FeeManager() {
  const [subTab, setSubTab] = useState<'ledger' | 'history' | 'outstanding'>('ledger');
  const [selectedMonth, setSelectedMonth] = useState(getCurrentYM());
  const [statusFilter, setStatusFilter] = useState('all');
  const [search, setSearch] = useState('');

  const [defaultMonthlyFee, setDefaultMonthlyFee] = useState(1000);
  const [summary, setSummary] = useState<FeeSummaryStats | null>(null);
  const [rows, setRows] = useState<MonthlyFeeRow[]>([]);
  const [payments, setPayments] = useState<PaymentRecord[]>([]);
  const [outstanding, setOutstanding] = useState<OutstandingItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  const [defaultPaymentMethod, setDefaultPaymentMethod] = useState<'Cash' | 'UPI' | 'Bank Transfer' | 'Card'>('Cash');
  const [markingStudentId, setMarkingStudentId] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [modalError, setModalError] = useState<string | null>(null);

  // Set Monthly Fee Modal
  const [showFeeSettings, setShowFeeSettings] = useState(false);
  const [newDefaultFee, setNewDefaultFee] = useState('1000');

  // Override individual student month fee modal
  const [overrideTarget, setOverrideTarget] = useState<MonthlyFeeRow | null>(null);
  const [overrideAmount, setOverrideAmount] = useState('');

  // Receipt Modal
  const [receipt, setReceipt] = useState<ReceiptDetail | null>(null);

  const loadFees = async () => {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams({ month: selectedMonth });
      if (statusFilter !== 'all') params.set('status', statusFilter);
      if (search.trim()) params.set('search', search.trim());

      const res = await apiRequest<{
        month: string;
        defaultMonthlyFee: number;
        summary: FeeSummaryStats;
        rows: MonthlyFeeRow[];
        payments: PaymentRecord[];
      }>(`/admin/fees?${params.toString()}`);

      setDefaultMonthlyFee(res.defaultMonthlyFee);
      setNewDefaultFee(String(res.defaultMonthlyFee));
      setSummary(res.summary);
      setRows(res.rows);
      setPayments(res.payments);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load fee records.');
    } finally {
      setLoading(false);
    }
  };

  const loadOutstanding = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await apiRequest<{ report: OutstandingItem[] }>('/admin/fees/outstanding-report');
      setOutstanding(res.report);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load outstanding report.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (subTab === 'outstanding') {
      loadOutstanding();
    } else {
      const t = setTimeout(loadFees, 120);
      return () => clearTimeout(t);
    }
  }, [subTab, selectedMonth, statusFilter, search]);

  const handleMarkFeeStatus = async (row: MonthlyFeeRow, nextStatus: 'Paid' | 'Unpaid') => {
    if (row.fee_status === nextStatus) return;
    setMarkingStudentId(row.student_id);
    setError(null);
    setFeedback(null);

    try {
      const res = await apiRequest<{
        student_id: string;
        billing_month: string;
        fee_status: 'Paid' | 'Unpaid';
        receiptNo?: string | null;
      }>('/admin/fees/mark-status', {
        method: 'POST',
        body: JSON.stringify({
          student_id: row.student_id,
          billing_month: selectedMonth,
          status: nextStatus,
          payment_method: defaultPaymentMethod,
          payment_date: getTodayYMD(),
        }),
      });
      setFeedback(
        nextStatus === 'Paid'
          ? `${row.name} marked Paid for ${formatMonthName(selectedMonth)}${res.receiptNo ? ` (Receipt ${res.receiptNo})` : ''}.`
          : `${row.name} marked Unpaid for ${formatMonthName(selectedMonth)}.`
      );
      await loadFees();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to update fee status.');
    } finally {
      setMarkingStudentId(null);
    }
  };

  const handleOpenReceipt = async (receiptNo: string) => {
    try {
      const res = await apiRequest<{ receipt: ReceiptDetail }>(
        `/admin/fees/receipt/${encodeURIComponent(receiptNo)}`
      );
      setReceipt(res.receipt);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load receipt.');
    }
  };

  const handleSaveDefaultFee = async (e: FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setModalError(null);
    setError(null);
    try {
      await apiRequest('/admin/fees/settings', {
        method: 'PUT',
        body: JSON.stringify({ default_monthly_fee: Number(newDefaultFee) }),
      });
      setShowFeeSettings(false);
      setFeedback(`Default monthly training fee updated to ${formatINR(Number(newDefaultFee))}.`);
      await loadFees();
    } catch (err) {
      setModalError(err instanceof Error ? err.message : 'Unable to update default fee.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleSaveOverride = async (e: FormEvent) => {
    e.preventDefault();
    if (!overrideTarget) return;
    setSubmitting(true);
    setModalError(null);
    setError(null);
    try {
      await apiRequest('/admin/fees/override', {
        method: 'PUT',
        body: JSON.stringify({
          student_id: overrideTarget.student_id,
          billing_month: selectedMonth,
          expected_amount: Number(overrideAmount),
        }),
      });
      setOverrideTarget(null);
      setFeedback(`Updated ${formatMonthName(selectedMonth)} fee for ${overrideTarget.name}.`);
      await loadFees();
    } catch (err) {
      setModalError(err instanceof Error ? err.message : 'Unable to save fee adjustment.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* Top Sub-tabs & Global Fee Control */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-lg border border-slate-200 w-fit">
          {(
            [
              { id: 'ledger', label: 'Monthly Fee Ledger' },
              { id: 'history', label: 'Payment History' },
              { id: 'outstanding', label: 'Outstanding Fee Report' },
            ] as const
          ).map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => {
                setSubTab(t.id);
                setError(null);
                setFeedback(null);
              }}
              className={`px-3.5 py-2 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
                subTab === t.id
                  ? 'bg-navy-900 text-white shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="text-xs text-slate-600">
            Standard Monthly Fee:{' '}
            <strong className="font-mono text-navy-900 tabular-nums">
              {formatINR(defaultMonthlyFee)}
            </strong>
          </div>
          <button
            type="button"
            onClick={() => {
              setModalError(null);
              setShowFeeSettings(true);
            }}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold bg-slate-100 hover:bg-slate-200 text-slate-800 rounded-lg transition-colors whitespace-nowrap"
          >
            <Settings2 className="w-3.5 h-3.5" />
            Set Monthly Fee
          </button>
        </div>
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

      {subTab !== 'outstanding' && summary && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="bg-white border border-slate-200 rounded-xl p-4">
            <div className="text-xs font-medium text-slate-500">Expected ({formatMonthName(selectedMonth)})</div>
            <div className="text-xl font-bold font-display text-navy-900 tabular-nums mt-1">
              {formatINR(summary.totalExpected)}
            </div>
          </div>
          <div className="bg-white border border-slate-200 rounded-xl p-4">
            <div className="text-xs font-medium text-slate-500">Total Collected</div>
            <div className="text-xl font-bold font-display text-emerald-700 tabular-nums mt-1">
              {formatINR(summary.totalCollected)}
            </div>
          </div>
          <div className="bg-white border border-slate-200 rounded-xl p-4">
            <div className="text-xs font-medium text-slate-500">Pending Balance</div>
            <div className="text-xl font-bold font-display text-amber-700 tabular-nums mt-1">
              {formatINR(summary.totalPending)}
            </div>
          </div>
          <div className="bg-white border border-slate-200 rounded-xl p-4">
            <div className="text-xs font-medium text-slate-500">Status Breakdown</div>
            <div className="text-xs font-semibold text-slate-700 tabular-nums mt-2 flex items-center gap-3">
              <span className="text-emerald-700">{summary.paidCount} Paid</span>
              <span aria-hidden="true">·</span>
              <span className="text-red-700">{summary.unpaidCount} Unpaid</span>
            </div>
          </div>
        </div>
      )}

      {subTab === 'ledger' && (
        <div className="space-y-4">
          <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-wrap items-center justify-between gap-4">
            <div className="flex flex-wrap items-center gap-3">
              <label className="flex items-center gap-2 text-xs font-semibold text-slate-700">
                <span>Month</span>
                <input
                  type="month"
                  value={selectedMonth}
                  onChange={(e) => setSelectedMonth(e.target.value || getCurrentYM())}
                  className="px-3 py-2 rounded-lg border border-slate-300 text-sm font-mono focus:outline-none focus:ring-2 focus:ring-navy-900"
                />
              </label>

              <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg border border-slate-200">
                {(['all', 'Paid', 'Unpaid'] as const).map((st) => (
                  <button
                    key={st}
                    type="button"
                    onClick={() => setStatusFilter(st)}
                    className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
                      statusFilter === st
                        ? 'bg-white text-navy-900 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {st === 'all' ? 'All' : st}
                  </button>
                ))}
              </div>

              <label className="flex items-center gap-2 text-xs font-semibold text-slate-700">
                <span>Collection Mode</span>
                <select
                  value={defaultPaymentMethod}
                  onChange={(e) =>
                    setDefaultPaymentMethod(
                      e.target.value as 'Cash' | 'UPI' | 'Bank Transfer' | 'Card'
                    )
                  }
                  className="px-3 py-2 rounded-lg border border-slate-300 text-xs bg-white focus:outline-none focus:ring-2 focus:ring-navy-900"
                >
                  <option value="Cash">Cash</option>
                  <option value="UPI">UPI</option>
                  <option value="Bank Transfer">Bank Transfer</option>
                  <option value="Card">Card</option>
                </select>
              </label>

              <div className="relative min-w-[200px]">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search student..."
                  className="pl-9 pr-3 py-2 rounded-lg border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-navy-900"
                />
              </div>
            </div>

            <button
              type="button"
              onClick={() =>
                exportToCSV(
                  `kadalarasan-fees-${selectedMonth}.csv`,
                  ['Student ID', 'Name', 'Batch', 'Expected Fee', 'Paid', 'Pending', 'Status'],
                  rows.map((r) => [
                    r.student_id,
                    r.name,
                    r.batch,
                    r.expected_fee,
                    r.amount_paid,
                    r.pending_balance,
                    r.fee_status,
                  ])
                )
              }
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold bg-slate-100 hover:bg-slate-200 text-slate-800 rounded-lg transition-colors whitespace-nowrap"
            >
              <Download className="w-3.5 h-3.5" />
              Export Month CSV
            </button>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                  <tr>
                    <th className="py-3 px-4">Student ID</th>
                    <th className="py-3 px-4">Student Name</th>
                    <th className="py-3 px-4 text-right">Monthly Fee</th>
                    <th className="py-3 px-4 text-right">Paid</th>
                    <th className="py-3 px-4 text-right">Pending</th>
                    <th className="py-3 px-4">Status</th>
                    <th className="py-3 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {loading ? (
                    <tr>
                      <td colSpan={7} className="py-10 text-center text-slate-500">
                        Loading fee ledger...
                      </td>
                    </tr>
                  ) : rows.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="py-10 text-center text-slate-500">
                        No students match this fee filter for {formatMonthName(selectedMonth)}.
                      </td>
                    </tr>
                  ) : (
                    rows.map((row) => (
                      <tr key={row.student_id} className="hover:bg-slate-50/75">
                        <td className="py-3 px-4 font-mono text-xs font-semibold text-navy-900 tabular-nums whitespace-nowrap">
                          {row.student_id}
                        </td>
                        <td className="py-3 px-4">
                          <div className="font-medium text-slate-900">{row.name}</div>
                          <div className="text-xs text-slate-500 tabular-nums">
                            {row.batch} · {row.mobile}
                          </div>
                        </td>
                        <td className="py-3 px-4 text-right font-mono tabular-nums">
                          <button
                            type="button"
                            onClick={() => {
                              setOverrideTarget(row);
                              setOverrideAmount(String(row.expected_fee));
                              setModalError(null);
                            }}
                            className="text-slate-800 hover:text-navy-900 underline decoration-dotted underline-offset-2"
                            title="Adjust fee for this month"
                          >
                            {formatINR(row.expected_fee)}
                          </button>
                        </td>
                        <td className="py-3 px-4 text-right font-mono font-semibold text-emerald-700 tabular-nums">
                          {formatINR(row.amount_paid)}
                        </td>
                        <td className="py-3 px-4 text-right font-mono font-semibold text-slate-900 tabular-nums">
                          {formatINR(row.pending_balance)}
                        </td>
                        <td className="py-3 px-4 text-xs font-semibold whitespace-nowrap">
                          <span
                            className={
                              row.fee_status === 'Paid' ? 'text-emerald-700' : 'text-red-700'
                            }
                          >
                            {row.fee_status}
                          </span>
                        </td>
                        <td className="py-3 px-4 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-2">
                            {row.last_receipt_no && (
                              <button
                                type="button"
                                onClick={() => handleOpenReceipt(row.last_receipt_no!)}
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100 rounded-md"
                              >
                                <Printer className="w-3.5 h-3.5" />
                                Receipt
                              </button>
                            )}
                            <div className="inline-flex items-center gap-1 p-1 bg-slate-100 rounded-lg border border-slate-200">
                              <button
                                type="button"
                                disabled={markingStudentId === row.student_id}
                                onClick={() => handleMarkFeeStatus(row, 'Paid')}
                                className={`px-3 py-1 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
                                  row.fee_status === 'Paid'
                                    ? 'bg-emerald-700 text-white'
                                    : 'text-slate-600 hover:text-slate-900'
                                }`}
                              >
                                Paid
                              </button>
                              <button
                                type="button"
                                disabled={markingStudentId === row.student_id}
                                onClick={() => handleMarkFeeStatus(row, 'Unpaid')}
                                className={`px-3 py-1 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
                                  row.fee_status === 'Unpaid'
                                    ? 'bg-red-700 text-white'
                                    : 'text-slate-600 hover:text-slate-900'
                                }`}
                              >
                                Unpaid
                              </button>
                            </div>
                          </div>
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

      {subTab === 'history' && (
        <div className="space-y-4">
          <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-wrap items-center justify-between gap-4">
            <label className="flex items-center gap-2 text-xs font-semibold text-slate-700">
              <span>Month</span>
              <input
                type="month"
                value={selectedMonth}
                onChange={(e) => setSelectedMonth(e.target.value || getCurrentYM())}
                className="px-3 py-2 rounded-lg border border-slate-300 text-sm font-mono focus:outline-none focus:ring-2 focus:ring-navy-900"
              />
            </label>
            <div className="flex items-center gap-4">
              <div className="text-xs text-slate-500 tabular-nums">
                {payments.length} transactions in {formatMonthName(selectedMonth)}
              </div>
              <button
                type="button"
                onClick={() =>
                  exportToCSV(
                    `kadalarasan-payments-${selectedMonth}.csv`,
                    ['Receipt No', 'Student ID', 'Student Name', 'Payment Date', 'Method', 'Amount Paid', 'Notes'],
                    payments.map((p) => [
                      p.receipt_no,
                      p.student_id,
                      p.student_name || '',
                      p.payment_date,
                      p.payment_method,
                      p.amount_paid,
                      p.notes || '',
                    ])
                  )
                }
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold bg-slate-100 hover:bg-slate-200 text-slate-800 rounded-lg transition-colors whitespace-nowrap"
              >
                <Download className="w-3.5 h-3.5" />
                Export History CSV
              </button>
            </div>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                  <tr>
                    <th className="py-3 px-4">Receipt No</th>
                    <th className="py-3 px-4">Student</th>
                    <th className="py-3 px-4">Payment Date</th>
                    <th className="py-3 px-4">Method</th>
                    <th className="py-3 px-4">Notes</th>
                    <th className="py-3 px-4 text-right">Amount Paid</th>
                    <th className="py-3 px-4 text-right">Receipt</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {payments.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="py-10 text-center text-slate-500">
                        No payments recorded for {formatMonthName(selectedMonth)}.
                      </td>
                    </tr>
                  ) : (
                    payments.map((p) => (
                      <tr key={p.id} className="hover:bg-slate-50/75">
                        <td className="py-3 px-4 font-mono text-xs font-semibold text-navy-900 tabular-nums">
                          {p.receipt_no}
                        </td>
                        <td className="py-3 px-4">
                          <div className="font-medium text-slate-900">{p.student_name}</div>
                          <div className="text-xs text-slate-500 font-mono tabular-nums">{p.student_id}</div>
                        </td>
                        <td className="py-3 px-4 text-slate-700 tabular-nums">
                          {formatDateReadable(p.payment_date)}
                        </td>
                        <td className="py-3 px-4 text-slate-600">{p.payment_method}</td>
                        <td className="py-3 px-4 text-xs text-slate-500">{p.notes || '—'}</td>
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

      {subTab === 'outstanding' && (
        <div className="space-y-4">
          <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-wrap items-center justify-between gap-4">
            <div>
              <h3 className="text-base font-semibold text-navy-900">
                Cumulative Outstanding Fee Report
              </h3>
              <p className="text-xs text-slate-500">
                All active students with pending balances across current and prior months
              </p>
            </div>
            <button
              type="button"
              onClick={() =>
                exportToCSV(
                  `kadalarasan-outstanding-fees-${getTodayYMD()}.csv`,
                  ['Student ID', 'Name', 'Mobile', 'Parent Contact', 'Batch', 'Total Expected', 'Total Paid', 'Total Pending'],
                  outstanding.map((o) => [
                    o.student_id,
                    o.name,
                    o.mobile,
                    o.parent_contact,
                    o.batch,
                    o.total_expected,
                    o.total_paid,
                    o.total_pending,
                  ])
                )
              }
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold bg-navy-900 hover:bg-navy-800 text-white rounded-lg transition-colors whitespace-nowrap"
            >
              <Download className="w-3.5 h-3.5" />
              Export Outstanding CSV
            </button>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                  <tr>
                    <th className="py-3 px-4">Student</th>
                    <th className="py-3 px-4">Parent Contact</th>
                    <th className="py-3 px-4">Pending Months</th>
                    <th className="py-3 px-4 text-right">Total Expected</th>
                    <th className="py-3 px-4 text-right">Total Paid</th>
                    <th className="py-3 px-4 text-right">Total Pending</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {loading ? (
                    <tr>
                      <td colSpan={6} className="py-10 text-center text-slate-500">
                        Generating outstanding fee report...
                      </td>
                    </tr>
                  ) : outstanding.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="py-10 text-center text-emerald-700 font-medium">
                        All active students are up to date with zero pending balances.
                      </td>
                    </tr>
                  ) : (
                    outstanding.map((item) => (
                      <tr key={item.student_id} className="hover:bg-slate-50/75">
                        <td className="py-3 px-4">
                          <div className="font-medium text-slate-900">{item.name}</div>
                          <div className="text-xs text-slate-500 font-mono tabular-nums">
                            {item.student_id} · {item.batch}
                          </div>
                        </td>
                        <td className="py-3 px-4 text-xs text-slate-700 font-mono tabular-nums">
                          {item.parent_contact}
                        </td>
                        <td className="py-3 px-4 text-xs text-slate-600">
                          {item.unpaid_months
                            .map((um) => `${formatMonthName(um.month)} (${formatINR(um.balance)})`)
                            .join(' · ')}
                        </td>
                        <td className="py-3 px-4 text-right font-mono text-slate-700 tabular-nums">
                          {formatINR(item.total_expected)}
                        </td>
                        <td className="py-3 px-4 text-right font-mono text-emerald-700 tabular-nums">
                          {formatINR(item.total_paid)}
                        </td>
                        <td className="py-3 px-4 text-right font-mono font-bold text-red-700 tabular-nums">
                          {formatINR(item.total_pending)}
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



      {/* Default Monthly Fee Modal */}
      {showFeeSettings && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/60 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-white rounded-xl border border-slate-200 w-full max-w-sm overflow-hidden shadow-xl">
            <div className="flex items-center justify-between px-6 py-4 bg-navy-900 text-white">
              <h3 className="text-base font-semibold">Set Standard Monthly Fee</h3>
              <button
                type="button"
                onClick={() => setShowFeeSettings(false)}
                className="p-1.5 text-slate-300 hover:text-white rounded-lg"
                aria-label="Close"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleSaveDefaultFee} className="p-6 space-y-4">
              {modalError && (
                <div role="alert" className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-800">
                  {modalError}
                </div>
              )}
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Standard Monthly Training Fee (INR)
                </label>
                <input
                  type="number"
                  min="0"
                  required
                  value={newDefaultFee}
                  onChange={(e) => setNewDefaultFee(e.target.value)}
                  className="w-full px-3 py-2.5 rounded-lg border border-slate-300 text-sm font-mono focus:outline-none focus:ring-2 focus:ring-navy-900"
                />
                <p className="text-xs text-slate-500 mt-1.5">
                  Applies as the default fee for newly registered students and students without custom fee plans.
                </p>
              </div>
              <div className="flex items-center justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setShowFeeSettings(false)}
                  className="px-4 py-2 text-sm font-medium text-slate-700 bg-slate-100 rounded-lg"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-4 py-2 text-sm font-semibold text-white bg-navy-900 hover:bg-navy-800 rounded-lg"
                >
                  Save Fee
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Override Student Month Fee Modal */}
      {overrideTarget && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/60 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-white rounded-xl border border-slate-200 w-full max-w-sm overflow-hidden shadow-xl">
            <div className="flex items-center justify-between px-6 py-4 bg-navy-900 text-white">
              <div>
                <h3 className="text-base font-semibold">Adjust Month Fee</h3>
                <p className="text-xs text-slate-300 mt-0.5">
                  {overrideTarget.name} · {formatMonthName(selectedMonth)}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setOverrideTarget(null)}
                className="p-1.5 text-slate-300 hover:text-white rounded-lg"
                aria-label="Close"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleSaveOverride} className="p-6 space-y-4">
              {modalError && (
                <div role="alert" className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-800">
                  {modalError}
                </div>
              )}
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Expected Fee for {formatMonthName(selectedMonth)} (INR)
                </label>
                <input
                  type="number"
                  min="0"
                  required
                  value={overrideAmount}
                  onChange={(e) => setOverrideAmount(e.target.value)}
                  className="w-full px-3 py-2.5 rounded-lg border border-slate-300 text-sm font-mono focus:outline-none focus:ring-2 focus:ring-navy-900"
                />
              </div>
              <div className="flex items-center justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setOverrideTarget(null)}
                  className="px-4 py-2 text-sm font-medium text-slate-700 bg-slate-100 rounded-lg"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-4 py-2 text-sm font-semibold text-white bg-navy-900 hover:bg-navy-800 rounded-lg"
                >
                  Apply Adjustment
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <ReceiptModal receipt={receipt} onClose={() => setReceipt(null)} />
    </div>
  );
}
