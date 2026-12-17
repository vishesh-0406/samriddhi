"use client";

import { useMemo, useState } from "react";
import { Calendar, ChevronLeft, ChevronRight, X } from "lucide-react";
import {
  formatDateSectionHeader,
  getRecentISTDays,
  getTodayISTDayKey,
} from "@/lib/formatters/currency";

interface DateNavigatorProps {
  activeDayKeys: Set<string>;
  selectedDateKey: string | null;
  onSelectDate: (dayKey: string | null) => void;
}

const WEEKDAY_LABELS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

export function DateNavigator({
  activeDayKeys,
  selectedDateKey,
  onSelectDate,
}: DateNavigatorProps) {
  const [calendarOpen, setCalendarOpen] = useState(false);
  const todayKey = getTodayISTDayKey();
  const [viewMonth, setViewMonth] = useState(() => {
    const [y, m] = (selectedDateKey || todayKey).split("-").map(Number);
    return { year: y, month: m }; // 1-indexed month
  });

  const recentDays = useMemo(() => getRecentISTDays(7), []);

  const monthGrid = useMemo(() => {
    const { year, month } = viewMonth;
    const firstDay = new Date(year, month - 1, 1);
    const daysInMonth = new Date(year, month, 0).getDate();
    // Monday-first offset: JS getDay() gives 0=Sun..6=Sat -> 0=Mon..6=Sun
    const startOffset = (firstDay.getDay() + 6) % 7;

    const cells: Array<{ key: string; dayNum: number } | null> = [];
    for (let i = 0; i < startOffset; i++) {
      cells.push(null);
    }
    for (let d = 1; d <= daysInMonth; d++) {
      const mm = String(month).padStart(2, "0");
      const dd = String(d).padStart(2, "0");
      cells.push({ key: `${year}-${mm}-${dd}`, dayNum: d });
    }
    return cells;
  }, [viewMonth]);

  const monthLabel = new Date(viewMonth.year, viewMonth.month - 1, 1).toLocaleDateString(
    "en-IN",
    { month: "long", year: "numeric" }
  );

  const shiftMonth = (delta: number) => {
    setViewMonth((prev) => {
      const next = new Date(prev.year, prev.month - 1 + delta, 1);
      return { year: next.getFullYear(), month: next.getMonth() + 1 };
    });
  };

  const isCustomOlderDate =
    selectedDateKey !== null && !recentDays.some((d) => d.key === selectedDateKey);

  return (
    <>
      {/* Slim Horizontal 7-Day Strip + Calendar Trigger */}
      <div className="flex items-center gap-1.5">
        <div className="flex flex-1 items-center gap-1.5 overflow-x-auto py-0.5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          <button
            type="button"
            onClick={() => onSelectDate(null)}
            className={`flex h-11 shrink-0 items-center justify-center rounded-2xl border px-3.5 text-xs font-semibold transition active:scale-95 ${
              selectedDateKey === null
                ? "border-[#0F5132] bg-[#0F5132] text-white shadow-2xs dark:border-[#1F7A4D] dark:bg-[#1F7A4D]"
                : "border-[#E7E5E0] bg-white text-zinc-700 hover:border-[#0F5132] dark:border-[#2E2D2B] dark:bg-[#1C1B1A] dark:text-zinc-300"
            }`}
          >
            All
          </button>

          {isCustomOlderDate && selectedDateKey && (
            <button
              type="button"
              onClick={() => onSelectDate(null)}
              className="flex h-11 shrink-0 items-center gap-1 rounded-2xl border border-[#0F5132] bg-[#0F5132] px-3 text-xs font-semibold text-white shadow-2xs dark:border-[#1F7A4D] dark:bg-[#1F7A4D]"
            >
              <span>{formatDateSectionHeader(selectedDateKey)}</span>
              <X className="h-3 w-3 opacity-80" />
            </button>
          )}

          {recentDays.map((day) => {
            const active = selectedDateKey === day.key;
            const hasExpenses = activeDayKeys.has(day.key);
            return (
              <button
                key={day.key}
                type="button"
                onClick={() => onSelectDate(active ? null : day.key)}
                className={`flex h-11 min-w-[46px] shrink-0 flex-col items-center justify-center rounded-2xl border px-2 transition active:scale-95 ${
                  active
                    ? "border-[#0F5132] bg-[#0F5132] text-white shadow-2xs dark:border-[#1F7A4D] dark:bg-[#1F7A4D]"
                    : "border-[#E7E5E0] bg-white text-zinc-700 hover:border-[#0F5132] dark:border-[#2E2D2B] dark:bg-[#1C1B1A] dark:text-zinc-300"
                }`}
              >
                <span
                  className={`text-[9px] font-medium uppercase leading-none ${
                    active ? "text-white/80" : "text-zinc-400"
                  }`}
                >
                  {day.key === todayKey ? "Today" : day.weekdayShort}
                </span>
                <span className="mt-0.5 font-mono text-xs font-bold leading-none">
                  {day.dayNum}
                </span>
                <span
                  className={`mt-1 h-1 w-1 rounded-full ${
                    hasExpenses
                      ? active
                        ? "bg-white"
                        : "bg-[#C2410C] dark:bg-[#EA580C]"
                      : "bg-transparent"
                  }`}
                />
              </button>
            );
          })}
        </div>

        {/* Compact Calendar Modal Button */}
        <button
          type="button"
          onClick={() => {
            const [y, m] = (selectedDateKey || todayKey).split("-").map(Number);
            setViewMonth({ year: y, month: m });
            setCalendarOpen(true);
          }}
          aria-label="Open month calendar"
          title="Jump to any date"
          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border border-[#E7E5E0] bg-white text-zinc-700 shadow-2xs transition hover:border-[#0F5132] hover:text-[#0F5132] active:scale-95 dark:border-[#2E2D2B] dark:bg-[#1C1B1A] dark:text-zinc-200 dark:hover:border-[#45B87E] dark:hover:text-[#45B87E]"
        >
          <Calendar className="h-4 w-4" />
        </button>
      </div>

      {/* Bottom-Sheet Month Calendar Modal */}
      {calendarOpen && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/55 backdrop-blur-xs sm:items-center"
          onClick={() => setCalendarOpen(false)}
        >
          <div
            className="w-full max-w-md rounded-t-3xl border border-[#E7E5E0] bg-white p-5 pb-7 shadow-2xl sm:rounded-3xl dark:border-[#2E2D2B] dark:bg-[#1C1B1A]"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Header */}
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => shiftMonth(-1)}
                  aria-label="Previous month"
                  className="flex h-9 w-9 items-center justify-center rounded-xl border border-[#E7E5E0] bg-[#F8F7F4] text-zinc-700 hover:bg-[#F1EFEA] active:scale-95 dark:border-[#2E2D2B] dark:bg-[#121211] dark:text-zinc-200"
                >
                  <ChevronLeft className="h-4 w-4" />
                </button>
                <h2 className="min-w-[140px] text-center text-sm font-bold text-zinc-900 dark:text-zinc-100">
                  {monthLabel}
                </h2>
                <button
                  type="button"
                  onClick={() => shiftMonth(1)}
                  aria-label="Next month"
                  className="flex h-9 w-9 items-center justify-center rounded-xl border border-[#E7E5E0] bg-[#F8F7F4] text-zinc-700 hover:bg-[#F1EFEA] active:scale-95 dark:border-[#2E2D2B] dark:bg-[#121211] dark:text-zinc-200"
                >
                  <ChevronRight className="h-4 w-4" />
                </button>
              </div>

              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    onSelectDate(null);
                    setCalendarOpen(false);
                  }}
                  className="rounded-xl bg-[#F1EFEA] px-3 py-1.5 text-xs font-semibold text-zinc-700 hover:bg-[#E7E5E0] dark:bg-[#262523] dark:text-zinc-200"
                >
                  Show All
                </button>
                <button
                  type="button"
                  onClick={() => setCalendarOpen(false)}
                  aria-label="Close calendar"
                  className="rounded-full p-1.5 text-zinc-400 hover:bg-[#F1EFEA] dark:hover:bg-[#262523]"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>

            {/* Weekday Header */}
            <div className="mt-4 grid grid-cols-7 gap-1 text-center">
              {WEEKDAY_LABELS.map((w) => (
                <div
                  key={w}
                  className="py-1 text-[10px] font-semibold uppercase tracking-wider text-zinc-400"
                >
                  {w}
                </div>
              ))}
            </div>

            {/* Calendar Grid */}
            <div className="mt-1 grid grid-cols-7 gap-1">
              {monthGrid.map((cell, idx) => {
                if (!cell) {
                  return <div key={`empty-${idx}`} className="h-10" />;
                }
                const isSelected = selectedDateKey === cell.key;
                const isToday = cell.key === todayKey;
                const hasData = activeDayKeys.has(cell.key);

                return (
                  <button
                    key={cell.key}
                    type="button"
                    onClick={() => {
                      onSelectDate(isSelected ? null : cell.key);
                      setCalendarOpen(false);
                    }}
                    className={`flex h-10 flex-col items-center justify-center rounded-xl font-mono text-xs font-semibold transition active:scale-95 ${
                      isSelected
                        ? "bg-[#0F5132] text-white shadow-2xs dark:bg-[#1F7A4D]"
                        : isToday
                        ? "border border-[#0F5132]/40 bg-[#0F5132]/8 text-[#0F5132] dark:border-[#45B87E]/40 dark:bg-[#45B87E]/12 dark:text-[#45B87E]"
                        : hasData
                        ? "bg-[#F8F7F4] text-zinc-900 hover:bg-[#F1EFEA] dark:bg-[#121211] dark:text-zinc-100 dark:hover:bg-[#262523]"
                        : "text-zinc-400 hover:bg-[#F8F7F4] dark:text-zinc-500 dark:hover:bg-[#121211]"
                    }`}
                  >
                    <span>{cell.dayNum}</span>
                    <span
                      className={`mt-0.5 h-1 w-1 rounded-full ${
                        hasData
                          ? isSelected
                            ? "bg-white"
                            : "bg-[#C2410C] dark:bg-[#EA580C]"
                          : "bg-transparent"
                      }`}
                    />
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </>
  );
}
