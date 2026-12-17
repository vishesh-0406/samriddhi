"use client";

import {
  ALL_EXPENSE_CATEGORIES,
  CATEGORY_META,
  ExpenseCategory,
  HouseholdOverviewRow,
  normalizeLegacyCategory,
} from "@/types/samriddhi";
import { formatINR } from "@/lib/formatters/currency";

function getRowCategoryMap(row: HouseholdOverviewRow): Partial<Record<ExpenseCategory, number>> {
  if (row.category_totals && Object.keys(row.category_totals).length > 0) {
    const out: Partial<Record<ExpenseCategory, number>> = {};
    for (const [rawKey, val] of Object.entries(row.category_totals)) {
      const cat = normalizeLegacyCategory(rawKey);
      out[cat] = (out[cat] || 0) + Number(val || 0);
    }
    return out;
  }

  return {
    food_and_drinks: Number(row.food_total_inr),
    travel: Number(row.travel_total_inr),
    groceries: Number(row.groceries_total_inr),
    fuel: Number(row.fuel_total_inr),
    bills_and_utilities: Number(row.bills_total_inr),
    miscellaneous: Number(row.other_total_inr),
  };
}

export function HouseholdComparisonChart({
  rows,
  isAdmin = true,
}: {
  rows: HouseholdOverviewRow[];
  isAdmin?: boolean;
}) {
  const maxTotal = Math.max(
    1,
    ...rows.map((r) => Math.max(Number(r.total_spent_inr), Number(r.monthly_target_inr)))
  );

  // Show only categories that actually have spending across rows in the legend
  const activeLegendCats = ALL_EXPENSE_CATEGORIES.filter((cat) =>
    rows.some((r) => (getRowCategoryMap(r)[cat] || 0) > 0)
  );

  return (
    <section className="rounded-3xl border border-[#E7E5E0] bg-white p-4 shadow-2xs dark:border-[#2E2D2B] dark:bg-[#1C1B1A]">
      <div className="mb-3 flex items-center justify-between">
        <div>
          <h2 className="text-sm font-bold text-zinc-900 dark:text-zinc-100">
            {isAdmin ? "Household Spending Comparison" : "Your Share vs. Rest of Household"}
          </h2>
          <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
            {isAdmin
              ? "Aggregated category distribution only — private notes stay hidden"
              : "Anonymized household aggregate — individual member details hidden"}
          </p>
        </div>
      </div>

      <div className="space-y-3.5">
        {rows.map((row) => {
          const total = Number(row.total_spent_inr);
          const barWidthPct = Math.round((total / maxTotal) * 100);
          const catMap = getRowCategoryMap(row);

          return (
            <div key={row.member_id || row.role_slot} className="space-y-1.5">
              <div className="flex items-center justify-between text-xs">
                <div className="flex items-center gap-2">
                  <span
                    className="h-2.5 w-2.5 rounded-full"
                    style={{ backgroundColor: row.avatar_color }}
                  />
                  <span className="font-semibold text-zinc-800 dark:text-zinc-200">
                    {row.display_name}
                  </span>
                </div>
                <span className="font-mono font-semibold text-zinc-900 dark:text-zinc-100">
                  {formatINR(total)}
                </span>
              </div>

              {/* Stacked Category Bar */}
              <div className="h-3 w-full overflow-hidden rounded-full bg-[#F1EFEA] dark:bg-[#262523]">
                <div
                  className="flex h-full overflow-hidden rounded-full transition-all duration-300"
                  style={{ width: `${Math.max(total > 0 ? 4 : 0, barWidthPct)}%` }}
                >
                  {ALL_EXPENSE_CATEGORIES.map((cat) => {
                    const catAmt = catMap[cat] || 0;
                    if (catAmt <= 0 || total <= 0) return null;
                    const segPct = (catAmt / total) * 100;
                    return (
                      <div
                        key={cat}
                        style={{
                          width: `${segPct}%`,
                          backgroundColor: CATEGORY_META[cat].color,
                        }}
                        title={`${CATEGORY_META[cat].label}: ${formatINR(catAmt)}`}
                      />
                    );
                  })}
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Category Legend (only active categories to keep UI clean) */}
      {activeLegendCats.length > 0 && (
        <div className="mt-4 flex flex-wrap gap-x-3 gap-y-1.5 border-t border-[#E7E5E0] pt-3 dark:border-[#2E2D2B]">
          {activeLegendCats.map((cat) => (
            <div
              key={cat}
              className="flex items-center gap-1.5 text-[10px] text-zinc-500 dark:text-zinc-400"
            >
              <span
                className="h-2 w-2 rounded-full"
                style={{ backgroundColor: CATEGORY_META[cat].color }}
              />
              <span>{CATEGORY_META[cat].shortLabel}</span>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
