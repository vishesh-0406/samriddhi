"use client";

import { Expense, ExpenseCategory } from "@/types/samriddhi";
import { formatINR, getDayGroupLabel } from "@/lib/formatters/currency";
import { ExpenseCard } from "@/components/ledger/ExpenseCard";

interface DayGroupedFeedProps {
  expenses: Expense[];
  readOnly?: boolean;
  onEdit?: (expense: Expense) => void;
  onUpdateCategory?: (id: string, category: ExpenseCategory) => Promise<void>;
  onDelete?: (id: string) => Promise<void>;
}

const GROUP_ORDER: Array<"Today" | "Yesterday" | "Earlier"> = [
  "Today",
  "Yesterday",
  "Earlier",
];

export function DayGroupedFeed({
  expenses,
  readOnly = false,
  onEdit,
  onUpdateCategory,
  onDelete,
}: DayGroupedFeedProps) {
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

  const grouped: Record<"Today" | "Yesterday" | "Earlier", Expense[]> = {
    Today: [],
    Yesterday: [],
    Earlier: [],
  };

  for (const exp of expenses) {
    grouped[getDayGroupLabel(exp.spent_at)].push(exp);
  }

  return (
    <div className="space-y-5">
      {GROUP_ORDER.map((group) => {
        const items = grouped[group];
        if (items.length === 0) return null;
        const subtotal = items.reduce((acc, e) => acc + Number(e.amount_inr), 0);

        return (
          <section key={group} className="space-y-2.5">
            <div className="flex items-center justify-between px-1">
              <h3 className="text-xs font-bold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                {group}
              </h3>
              <span className="font-mono text-xs font-semibold text-zinc-600 dark:text-zinc-300">
                {formatINR(subtotal, true)}
              </span>
            </div>

            <div className="space-y-2">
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
          </section>
        );
      })}
    </div>
  );
}
