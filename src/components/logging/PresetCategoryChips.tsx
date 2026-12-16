"use client";

import {
  CATEGORY_META,
  Expense,
  ExpenseCategory,
  normalizeLegacyCategory,
} from "@/types/samriddhi";
import { CategoryIcon } from "@/components/ui/CategoryIcon";

const DEFAULT_PRIORITY_SIX: ExpenseCategory[] = [
  "food_and_drinks",
  "commute",
  "groceries",
  "bills_and_utilities",
  "shopping",
  "entertainment",
];

/**
 * Computes the Top 6 most frequently used / highest-spend categories from recent expenses,
 * merging legacy keys cleanly and filling remaining slots from Vignesh's priority defaults.
 */
export function computeTopSixCategories(expenses: Expense[]): ExpenseCategory[] {
  const stats = new Map<ExpenseCategory, { count: number; total: number }>();

  for (const exp of expenses) {
    const cat = normalizeLegacyCategory(exp.category);
    const cur = stats.get(cat) || { count: 0, total: 0 };
    cur.count += 1;
    cur.total += Number(exp.amount_inr) || 0;
    stats.set(cat, cur);
  }

  const ranked = [...stats.entries()]
    .sort(([, a], [, b]) => {
      if (b.count !== a.count) return b.count - a.count;
      return b.total - a.total;
    })
    .map(([cat]) => cat)
    .slice(0, 6);

  const selected = new Set<ExpenseCategory>(ranked);
  for (const fallbackCat of DEFAULT_PRIORITY_SIX) {
    if (ranked.length >= 6) break;
    if (!selected.has(fallbackCat)) {
      ranked.push(fallbackCat);
      selected.add(fallbackCat);
    }
  }

  return ranked;
}

export function PresetCategoryChips({
  categories = DEFAULT_PRIORITY_SIX,
  onSelectCategory,
}: {
  categories?: ExpenseCategory[];
  onSelectCategory: (category: ExpenseCategory) => void;
}) {
  return (
    <div className="grid grid-cols-6 gap-1.5">
      {categories.slice(0, 6).map((cat) => {
        const meta = CATEGORY_META[cat];
        return (
          <button
            key={cat}
            type="button"
            onClick={() => onSelectCategory(cat)}
            className="flex flex-col items-center justify-center gap-1 rounded-2xl border border-[#E7E5E0] bg-white px-1 py-2 text-center shadow-2xs transition hover:border-[#0F5132] active:scale-95 dark:border-[#2E2D2B] dark:bg-[#1C1B1A] dark:hover:border-[#45B87E]"
          >
            <div
              className={`flex h-8 w-8 items-center justify-center rounded-xl ${meta.bgClass} ${meta.textClass}`}
            >
              <CategoryIcon category={cat} className="h-4 w-4" />
            </div>
            <span className="max-w-full truncate text-[10px] font-semibold text-zinc-700 dark:text-zinc-300">
              {cat === "miscellaneous" ? "Misc" : meta.shortLabel}
            </span>
          </button>
        );
      })}
    </div>
  );
}
