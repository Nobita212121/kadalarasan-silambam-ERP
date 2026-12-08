import { useState } from 'react';
import { formatINR } from '../lib/api';

interface SeriesItem {
  month: string;
  label: string;
  expected: number;
  collected: number;
  pending: number;
}

export function MonthlyFeeChart({ data }: { data: SeriesItem[] }) {
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  if (!data || data.length === 0) {
    return (
      <div className="h-64 flex items-center justify-center text-sm text-slate-500">
        No monthly fee data recorded yet.
      </div>
    );
  }

  const maxVal = Math.max(
    1000,
    ...data.map((d) => Math.max(d.expected, d.collected + d.pending))
  );
  const roundedMax = Math.ceil(maxVal / 2000) * 2000;

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between text-xs text-slate-500">
        <div className="flex items-center gap-5">
          <span className="inline-flex items-center gap-2 font-medium text-slate-700">
            <span className="w-3 h-3 rounded-xs bg-navy-900 inline-block" />
            Collected Fees
          </span>
          <span className="inline-flex items-center gap-2 font-medium text-slate-700">
            <span className="w-3 h-3 rounded-xs bg-amber-500 inline-block" />
            Pending Balance
          </span>
        </div>
        <span className="tabular-nums">Last {data.length} months</span>
      </div>

      <div className="relative h-60 pt-4 pb-6 px-2">
        {/* Horizontal grid lines */}
        <div className="absolute inset-x-0 top-4 bottom-6 flex flex-col justify-between pointer-events-none">
          {[1, 0.75, 0.5, 0.25, 0].map((ratio) => (
            <div key={ratio} className="flex items-center gap-2 w-full">
              <span className="w-14 text-right text-[11px] font-mono tabular-nums text-slate-400">
                {formatINR(Math.round(roundedMax * ratio))}
              </span>
              <div className="flex-1 border-b border-slate-100" />
            </div>
          ))}
        </div>

        {/* Bars */}
        <div className="relative h-full pl-16 flex items-end justify-around gap-3">
          {data.map((item, idx) => {
            const collectedHeight = Math.round((item.collected / roundedMax) * 100);
            const pendingHeight = Math.round((item.pending / roundedMax) * 100);
            const isHovered = hoveredIdx === idx;

            return (
              <div
                key={item.month}
                onMouseEnter={() => setHoveredIdx(idx)}
                onMouseLeave={() => setHoveredIdx(null)}
                className="relative flex-1 h-full flex flex-col justify-end items-center group"
              >
                {isHovered && (
                  <div className="absolute -top-2 z-20 bg-navy-950 text-white text-xs rounded-lg px-3 py-2 shadow-lg whitespace-nowrap pointer-events-none">
                    <div className="font-semibold mb-1">{item.label}</div>
                    <div className="tabular-nums text-slate-200">Collected: {formatINR(item.collected)}</div>
                    <div className="tabular-nums text-amber-300">Pending: {formatINR(item.pending)}</div>
                  </div>
                )}

                <div className="w-full max-w-[54px] h-full flex items-end justify-center gap-1">
                  <div
                    className="w-5 sm:w-6 bg-navy-900 rounded-t-sm transition-opacity duration-150 group-hover:opacity-90"
                    style={{ height: `${Math.max(2, collectedHeight)}%` }}
                    title={`Collected: ${formatINR(item.collected)}`}
                  />
                  <div
                    className="w-5 sm:w-6 bg-amber-500 rounded-t-sm transition-opacity duration-150 group-hover:opacity-90"
                    style={{ height: `${Math.max(item.pending > 0 ? 3 : 0, pendingHeight)}%` }}
                    title={`Pending: ${formatINR(item.pending)}`}
                  />
                </div>
                <span className="absolute -bottom-6 text-[11px] font-medium text-slate-600 whitespace-nowrap">
                  {item.label}
                </span>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

interface AttendanceDonutProps {
  present: number;
  absent: number;
  leave: number;
  attendanceRate: number;
}

export function AttendanceDonutChart({
  present,
  absent,
  leave,
  attendanceRate,
}: AttendanceDonutProps) {
  const total = present + absent + leave;
  const radius = 56;
  const circumference = 2 * Math.PI * radius;

  const presentLen = total > 0 ? (present / total) * circumference : 0;
  const absentLen = total > 0 ? (absent / total) * circumference : 0;
  const leaveLen = total > 0 ? (leave / total) * circumference : 0;

  return (
    <div className="flex flex-col sm:flex-row items-center justify-between gap-6">
      <div className="relative w-40 h-40 shrink-0">
        <svg viewBox="0 0 140 140" className="w-full h-full -rotate-90">
          <circle
            cx="70"
            cy="70"
            r={radius}
            fill="none"
            stroke="#F1F5F9"
            strokeWidth="16"
          />
          {total > 0 && (
            <>
              <circle
                cx="70"
                cy="70"
                r={radius}
                fill="none"
                stroke="#0B1F44"
                strokeWidth="16"
                strokeDasharray={`${presentLen} ${circumference}`}
                strokeDashoffset={0}
              />
              <circle
                cx="70"
                cy="70"
                r={radius}
                fill="none"
                stroke="#DC2626"
                strokeWidth="16"
                strokeDasharray={`${absentLen} ${circumference}`}
                strokeDashoffset={-presentLen}
              />
              <circle
                cx="70"
                cy="70"
                r={radius}
                fill="none"
                stroke="#D97706"
                strokeWidth="16"
                strokeDasharray={`${leaveLen} ${circumference}`}
                strokeDashoffset={-(presentLen + absentLen)}
              />
            </>
          )}
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
          <span className="text-2xl font-bold font-display text-navy-900 tabular-nums">
            {attendanceRate}%
          </span>
          <span className="text-[11px] font-medium text-slate-500">Attendance</span>
        </div>
      </div>

      <div className="flex-1 w-full space-y-3">
        <div className="flex items-center justify-between border-b border-slate-100 pb-2">
          <span className="inline-flex items-center gap-2 text-sm text-slate-700">
            <span className="w-2.5 h-2.5 rounded-xs bg-navy-900 inline-block" />
            Present Marks
          </span>
          <span className="font-mono text-sm font-semibold text-slate-900 tabular-nums">
            {present}
          </span>
        </div>
        <div className="flex items-center justify-between border-b border-slate-100 pb-2">
          <span className="inline-flex items-center gap-2 text-sm text-slate-700">
            <span className="w-2.5 h-2.5 rounded-xs bg-red-600 inline-block" />
            Absent Marks
          </span>
          <span className="font-mono text-sm font-semibold text-slate-900 tabular-nums">
            {absent}
          </span>
        </div>
        <div className="flex items-center justify-between border-b border-slate-100 pb-2">
          <span className="inline-flex items-center gap-2 text-sm text-slate-700">
            <span className="w-2.5 h-2.5 rounded-xs bg-amber-600 inline-block" />
            Approved Leave
          </span>
          <span className="font-mono text-sm font-semibold text-slate-900 tabular-nums">
            {leave}
          </span>
        </div>
        <div className="flex items-center justify-between text-xs text-slate-500 pt-1">
          <span>Total Attendance Entries</span>
          <span className="font-mono font-medium tabular-nums">{total}</span>
        </div>
      </div>
    </div>
  );
}
