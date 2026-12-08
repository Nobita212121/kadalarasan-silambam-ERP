import { Printer, X } from 'lucide-react';
import { useEffect } from 'react';
import { formatDateReadable, formatINR, formatMonthName } from '../lib/api';
import type { ReceiptDetail } from '../types';
import { AcademyLogo } from './AcademyLogo';

interface ReceiptModalProps {
  receipt: ReceiptDetail | null;
  onClose: () => void;
}

export function ReceiptModal({ receipt, onClose }: ReceiptModalProps) {
  useEffect(() => {
    if (!receipt) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [receipt, onClose]);

  if (!receipt) return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/60 flex items-center justify-center p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="receipt-title"
    >
      <div className="bg-white rounded-xl border border-slate-200 w-full max-w-2xl overflow-hidden shadow-xl print-only-container">
        {/* Action bar (hidden when printing) */}
        <div className="flex items-center justify-between px-6 py-4 bg-slate-50 border-b border-slate-200 no-print">
          <div>
            <h3 id="receipt-title" className="text-base font-semibold text-slate-900">
              Official Payment Receipt
            </h3>
            <p className="text-xs text-slate-500 font-mono tabular-nums">{receipt.receipt_no}</p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium bg-navy-900 text-white rounded-lg hover:bg-navy-800 transition-colors whitespace-nowrap"
            >
              <Printer className="w-4 h-4" />
              Print Receipt
            </button>
            <button
              type="button"
              onClick={onClose}
              className="p-2 text-slate-500 hover:text-slate-900 hover:bg-slate-200 rounded-lg transition-colors"
              aria-label="Close receipt"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Printable Receipt Body */}
        <div className="p-6 sm:p-8 space-y-6 bg-white">
          <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 border-b-2 border-navy-900 pb-6">
            <div className="flex items-center gap-4">
              <AcademyLogo size="lg" />
              <div>
                <h2 className="text-lg sm:text-xl font-bold text-navy-900 leading-tight">
                  {receipt.academy.academy_name}
                </h2>
                <p className="text-xs sm:text-sm text-slate-600 mt-1">
                  Master {receipt.academy.master_name} · Three-Time International Silambam Champion
                </p>
                <p className="text-xs text-slate-500 mt-0.5 tabular-nums">
                  Contact: +91 {receipt.academy.contact_number}
                </p>
              </div>
            </div>
            <div className="sm:text-right shrink-0">
              <div className="text-xs font-semibold tracking-wide text-slate-500 uppercase">
                Fee Receipt
              </div>
              <div className="text-base font-bold font-mono text-navy-900 tabular-nums mt-0.5">
                {receipt.receipt_no}
              </div>
              <div className="text-xs text-slate-500 tabular-nums mt-1">
                Date: {formatDateReadable(receipt.payment_date)}
              </div>
            </div>
          </div>

          {/* Student & Billing Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 text-sm">
            <div className="space-y-2">
              <div className="text-xs font-semibold text-slate-500">Student Details</div>
              <div className="font-semibold text-slate-900 text-base">{receipt.student_name}</div>
              <div className="text-slate-600 font-mono text-xs tabular-nums">
                Student ID: {receipt.student_id}
              </div>
              <div className="text-slate-600 text-xs">
                Batch: {receipt.batch} · Mobile: <span className="tabular-nums">{receipt.mobile}</span>
              </div>
              <div className="text-slate-500 text-xs">{receipt.address}</div>
            </div>

            <div className="space-y-2 sm:text-right">
              <div className="text-xs font-semibold text-slate-500">Payment Summary</div>
              <div className="text-slate-700 text-sm">
                Billing Month: <span className="font-semibold text-slate-900">{formatMonthName(receipt.billing_month)}</span>
              </div>
              <div className="text-slate-700 text-sm">
                Payment Mode: <span className="font-semibold text-slate-900">{receipt.payment_method}</span>
              </div>
              <div className="text-slate-700 text-sm">
                Month Status:{' '}
                <span
                  className={`font-semibold ${
                    receipt.month_fee_status === 'Paid' ? 'text-emerald-700' : 'text-red-700'
                  }`}
                >
                  {receipt.month_fee_status}
                </span>
              </div>
            </div>
          </div>

          {/* Line Items Table */}
          <div className="border border-slate-200 rounded-lg overflow-hidden">
            <table className="w-full text-sm">
              <thead className="bg-navy-900 text-white">
                <tr>
                  <th className="text-left py-2.5 px-4 font-medium">Description</th>
                  <th className="text-right py-2.5 px-4 font-medium">Amount</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                <tr>
                  <td className="py-3 px-4 text-slate-800">
                    Monthly Silambam Training Fee ({formatMonthName(receipt.billing_month)})
                    {receipt.notes ? (
                      <div className="text-xs text-slate-500 mt-0.5">Note: {receipt.notes}</div>
                    ) : null}
                  </td>
                  <td className="py-3 px-4 text-right font-mono font-semibold text-slate-900 tabular-nums">
                    {formatINR(receipt.amount_paid)}
                  </td>
                </tr>
                <tr className="bg-slate-50">
                  <td className="py-2.5 px-4 text-xs text-slate-600">
                    Total Monthly Fee Due for {formatMonthName(receipt.billing_month)}
                  </td>
                  <td className="py-2.5 px-4 text-right font-mono text-xs text-slate-700 tabular-nums">
                    {formatINR(receipt.month_expected_fee)}
                  </td>
                </tr>
                <tr className="bg-slate-50">
                  <td className="py-2.5 px-4 text-xs text-slate-600">
                    Total Paid to Date for {formatMonthName(receipt.billing_month)}
                  </td>
                  <td className="py-2.5 px-4 text-right font-mono text-xs text-slate-700 tabular-nums">
                    {formatINR(receipt.month_total_paid)}
                  </td>
                </tr>
                <tr>
                  <td className="py-3 px-4 font-semibold text-slate-900">
                    Remaining Balance for {formatMonthName(receipt.billing_month)}
                  </td>
                  <td className="py-3 px-4 text-right font-mono font-bold text-navy-900 tabular-nums">
                    {formatINR(receipt.month_pending_balance)}
                  </td>
                </tr>
              </tbody>
            </table>
          </div>

          {/* Signature Footer */}
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-6 pt-4 border-t border-slate-200 text-xs text-slate-500">
            <div>
              <p>Recorded by: {receipt.recorded_by}</p>
              <p className="mt-1">
                This is a computer-generated official fee receipt from Kadalarasan Silambam Sports &amp; Martial Arts Academy.
              </p>
            </div>
            <div className="sm:text-right shrink-0 pt-4 sm:pt-0">
              <div className="w-44 border-b border-slate-400 mb-1 sm:ml-auto" />
              <div className="font-semibold text-slate-800">Master {receipt.academy.master_name}</div>
              <div>Chief Coach &amp; Academy Head</div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
