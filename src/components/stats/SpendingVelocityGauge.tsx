"use client";

import { Gauge, Infinity as InfinityIcon } from "lucide-react";
import { formatINR } from "@/lib/formatters/currency";

interface SpendingVelocityGaugeProps {
  periodSpentInr: number;
  monthlyTargetInr: number;
  hasBudgetLimit: boolean;
  activeDaysCount: number;
  elapsedDays: number;
  daysInPeriod: number;
  periodLabel: string;
  isCurrentMonth: boolean;
}

export function SpendingVelocityGauge({
  periodSpentInr,
  monthlyTargetInr,
  hasBudgetLimit,
  activeDaysCount,
  elapsedDays,
  daysInPeriod,
  periodLabel,
  isCurrentMonth,
}: SpendingVelocityGaugeProps) {
  const safeElapsed = Math.max(1, elapsedDays);
  const actualDailyPace = periodSpentInr / safeElapsed;

  // No-Limit Mode or non-current-month historical view
  if (!hasBudgetLimit || !isCurrentMonth) {
    return (
      <section className="rounded-3xl border border-[#E7E5E0] bg-white p-4 shadow-2xs dark:border-[#2E2D2B] dark:bg-[#1C1B1A]">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Gauge className="h-4 w-4 text-[#0F5132] dark:text-[#45B87E]" />
            <h2 className="text-sm font-bold text-zinc-900 dark:text-zinc-100">
              {periodLabel} Burn Rate
            </h2>
          </div>
          {!hasBudgetLimit && (
            <span className="inline-flex items-center gap-1 rounded-full bg-[#F1EFEA] px-2.5 py-0.5 text-[11px] font-semibold text-zinc-600 dark:bg-[#262523] dark:text-zinc-300">
              <InfinityIcon className="h-3 w-3" />
              No Limit Mode
            </span>
          )}
        </div>

        <div className="mt-4 grid grid-cols-3 gap-2 text-center">
          <div className="rounded-2xl bg-[#F8F7F4] p-3 dark:bg-[#121211]">
            <div className="text-[10px] font-medium uppercase text-zinc-500">Total Spent</div>
            <div className="mt-1 font-mono text-base font-bold text-zinc-900 dark:text-zinc-100">
              {formatINR(periodSpentInr)}
            </div>
          </div>
          <div className="rounded-2xl bg-[#F8F7F4] p-3 dark:bg-[#121211]">
            <div className="text-[10px] font-medium uppercase text-zinc-500">Daily Avg</div>
            <div className="mt-1 font-mono text-base font-bold text-[#0F5132] dark:text-[#45B87E]">
              {formatINR(actualDailyPace)}
            </div>
          </div>
          <div className="rounded-2xl bg-[#F8F7F4] p-3 dark:bg-[#121211]">
            <div className="text-[10px] font-medium uppercase text-zinc-500">Active Days</div>
            <div className="mt-1 font-mono text-base font-bold text-zinc-900 dark:text-zinc-100">
              {activeDaysCount}
            </div>
          </div>
        </div>
      </section>
    );
  }

  const targetDailyPace = monthlyTargetInr / Math.max(1, daysInPeriod);
  const projectedMonthEnd = actualDailyPace * daysInPeriod;

  const ratio = targetDailyPace > 0 ? actualDailyPace / targetDailyPace : 0;
  const clamped = Math.min(2, Math.max(0, ratio));
  const angleDeg = -90 + clamped * 90;

  const status =
    ratio <= 0.9
      ? {
          label: "Under Pace",
          color: "text-[#0F5132] dark:text-[#45B87E]",
          badge: "bg-[#0F5132]/10 text-[#0F5132] dark:bg-[#45B87E]/15 dark:text-[#45B87E]",
        }
      : ratio <= 1.1
      ? {
          label: "On Target",
          color: "text-[#C2410C] dark:text-[#EA580C]",
          badge: "bg-[#C2410C]/10 text-[#C2410C] dark:bg-[#EA580C]/15 dark:text-orange-300",
        }
      : {
          label: "Overspending Pace",
          color: "text-rose-600 dark:text-rose-400",
          badge: "bg-rose-600/10 text-rose-600 dark:text-rose-400",
        };

  return (
    <section className="rounded-3xl border border-[#E7E5E0] bg-white p-4 shadow-2xs dark:border-[#2E2D2B] dark:bg-[#1C1B1A]">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Gauge className="h-4 w-4 text-[#0F5132] dark:text-[#45B87E]" />
          <h2 className="text-sm font-bold text-zinc-900 dark:text-zinc-100">
            Spending Velocity Gauge
          </h2>
        </div>
        <span className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${status.badge}`}>
          {status.label}
        </span>
      </div>

      {/* Semicircular SVG Gauge */}
      <div className="mt-3 flex flex-col items-center">
        <svg viewBox="0 0 200 115" className="w-52 overflow-visible">
          <path
            d="M 20 100 A 80 80 0 0 1 180 100"
            fill="none"
            stroke="currentColor"
            strokeWidth="14"
            strokeLinecap="round"
            className="text-[#F1EFEA] dark:text-[#262523]"
          />
          <path
            d="M 20 100 A 80 80 0 0 1 100 20"
            fill="none"
            stroke="#0F5132"
            strokeWidth="14"
            strokeLinecap="round"
            opacity="0.85"
          />
          <path
            d="M 100 20 A 80 80 0 0 1 156 43"
            fill="none"
            stroke="#C2410C"
            strokeWidth="14"
            opacity="0.85"
          />
          <path
            d="M 156 43 A 80 80 0 0 1 180 100"
            fill="none"
            stroke="#E11D48"
            strokeWidth="14"
            strokeLinecap="round"
            opacity="0.85"
          />

          <g transform={`translate(100, 100) rotate(${angleDeg})`}>
            <line
              x1="0"
              y1="0"
              x2="0"
              y2="-64"
              stroke="currentColor"
              strokeWidth="3.5"
              strokeLinecap="round"
              className="text-zinc-900 dark:text-zinc-100"
            />
            <circle cx="0" cy="0" r="6" className="fill-zinc-900 dark:fill-zinc-100" />
          </g>
        </svg>

        <div className="-mt-2 text-center">
          <div className="font-mono text-xl font-bold text-zinc-900 dark:text-zinc-100">
            {formatINR(actualDailyPace)}
            <span className="text-xs font-normal text-zinc-500"> / day</span>
          </div>
          <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
            Target pace: {formatINR(targetDailyPace)}/day · Projected month-end:{" "}
            <strong className={status.color}>{formatINR(projectedMonthEnd)}</strong>
          </p>
        </div>
      </div>
    </section>
  );
}
