"use client";

import { useMemo, useState } from "react";
import { ChevronDown, ChevronRight } from "lucide-react";
import { Expense, ExpenseCategory } from "@/types/samriddhi";
import {
  formatDateSectionHeader,
  formatINR,
  getISTDayKey,
  getTodayISTDayKey,
  getYesterdayISTDayKey,
} from "@/lib/formatters/currency";
import { ExpenseCard } from "@/components/ledger/ExpenseCard";

interface DayGroupedFeedProps {
  expenses: Expense[];
  readOnly?: boolean;
  selectedDateKey?: string | null;
  onClearDateFilter?: () => void;
  onEdit?: (expense: Expense) => void;
  onUpdateCategory?: (id: string, category: ExpenseCategory) => Promise<void>;
  onDelete?: (id: string) => Promise<void>;
}

export function DayGroupedFeed({
  expenses,
  readOnly = false,
  selectedDateKey = null,
  onClearDateFilter,
  onEdit,
  onUpdateCategory,
  onDelete,
}: DayGroupedFeedProps) {
  const [toggledDays, setToggledDays] = useState<Record<string, boolean>>({});
  const todayKey = getTodayISTDayKey();
  const yesterdayKey = getYesterdayISTDayKey();

  const dayGroups = useMemo(() => {
    const map = new Map<string, Expense[]>();
    for (const exp of expenses) {
      const key = getISTDayKey(exp.spent_at);
      if (selectedDateKey && key !== selectedDateKey) continue;
      const list = map.get(key) || [];
      list.push(exp);
      map.set(key, list);
    }
    return [...map.entries()]
      .sort(([a], [b]) => b.localeCompare(a))
      .map(([key, list]) => [
        key,
        [...list].sort(
          (a, b) =>
            new Date(b.spent_at).getTime() - new Date(a.spent_at).getTime()
        ),
      ] as [string, Expense[]]);
  }, [expenses, selectedDateKey]);

  if (expenses.length === 0) {
    return (
      <div className="rounded-3xl border border-dashed border-[#E7E5E0] bg-white/70 px-5 py-12 text-center dark:border-[#2E2D2B] dark:bg-[#1C1B1A]/60">
        <p className="text-sm font-semibold text-zinc-700 dark:text-zinc-300">
          No expenses logged yet
        </p>
        <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">
          {readOnly
            ? "This member has not logged any expenses in this period."
            : 'Tap any category chip below or type "180 lunch" in the Quick-Log bar.'}
        </p>
      </div>
    );
  }

  if (selectedDateKey && dayGroups.length === 0) {
    return (
      <div className="rounded-3xl border border-dashed border-[#E7E5E0] bg-white/70 px-5 py-10 text-center dark:border-[#2E2D2B] dark:bg-[#1C1B1A]/60">
        <p className="text-sm font-semibold text-zinc-700 dark:text-zinc-300">
          No expenses on {formatDateSectionHeader(selectedDateKey)}
        </p>
        {onClearDateFilter && (
          <button
            type="button"
            onClick={onClearDateFilter}
            className="mt-3 rounded-xl bg-[#0F5132] px-4 py-2 text-xs font-semibold text-white transition hover:bg-[#0B3E26] dark:bg-[#1F7A4D]"
          >
            Show All Dates
          </button>
        )}
      </div>
    );
  }

  const isDayExpanded = (dayKey: string) => {
    if (selectedDateKey === dayKey) return true;
    if (dayKey in toggledDays) return toggledDays[dayKey];
    return dayKey === todayKey || dayKey === yesterdayKey;
  };

  const toggleDay = (dayKey: string) => {
    setToggledDays((prev) => ({
      ...prev,
      [dayKey]: !isDayExpanded(dayKey),
    }));
  };

  return (
    <div className="space-y-3.5">
      {dayGroups.map(([dayKey, items]) => {
        const subtotal = items.reduce((acc, e) => acc + Number(e.amount_inr), 0);
        const expanded = isDayExpanded(dayKey);
        const headerLabel = formatDateSectionHeader(dayKey);

        return (
          <section key={dayKey} className="space-y-2">
            <button
              type="button"
              onClick={() => toggleDay(dayKey)}
              aria-expanded={expanded}
              className="flex w-full items-center justify-between rounded-2xl border border-[#E7E5E0] bg-white/90 px-3.5 py-2.5 text-left shadow-2xs transition hover:border-[#0F5132]/40 active:scale-[0.99] dark:border-[#2E2D2B] dark:bg-[#1C1B1A]/90 dark:hover:border-[#45B87E]/40"
            >
              <div className="flex min-w-0 items-center gap-1.5">
                {expanded ? (
                  <ChevronDown className="h-4 w-4 shrink-0 text-[#0F5132] dark:text-[#45B87E]" />
                ) : (
                  <ChevronRight className="h-4 w-4 shrink-0 text-zinc-400" />
                )}
                <h3 className="truncate text-xs font-bold tracking-tight text-zinc-800 dark:text-zinc-100">
                  {headerLabel}
                </h3>
              </div>

              <span className="ml-2 shrink-0 font-mono text-xs font-semibold text-zinc-600 dark:text-zinc-300">
                {items.length} {items.length === 1 ? "item" : "items"} · {formatINR(subtotal, true)}
              </span>
            </button>

            {expanded && (
              <div className="space-y-2 pl-0.5">
                {items.map((exp) => (
                  <ExpenseCard
                    key={exp.id}
                    expense={exp}
                    readOnly={readOnly}
                    onEdit={onEdit}
                    onUpdateCategory={onUpdateCategory}
                    onDelete={onDelete}
                  />
                ))}
              </div>
            )}
          </section>
        );
      })}
    </div>
  );
}
