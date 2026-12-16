"use client";

import { useRef, useState } from "react";
import { Pencil, Trash2 } from "lucide-react";
import {
  CATEGORY_META,
  Expense,
  ExpenseCategory,
  PRIORITY_CATEGORIES,
  SECONDARY_CATEGORIES,
  normalizeLegacyCategory,
} from "@/types/samriddhi";
import { CategoryIcon } from "@/components/ui/CategoryIcon";
import {
  formatINR,
  formatISTDateShort,
  formatISTTime,
} from "@/lib/formatters/currency";

interface ExpenseCardProps {
  expense: Expense;
  readOnly?: boolean;
  onEdit?: (expense: Expense) => void;
  onUpdateCategory?: (id: string, category: ExpenseCategory) => Promise<void>;
  onDelete?: (id: string) => Promise<void>;
}

export function ExpenseCard({
  expense,
  readOnly = false,
  onEdit,
  onUpdateCategory,
  onDelete,
}: ExpenseCardProps) {
  const [offsetX, setOffsetX] = useState(0);
  const [editingCat, setEditingCat] = useState(false);
  const [busy, setBusy] = useState(false);
  const startXRef = useRef<number | null>(null);

  const canonicalCategory = normalizeLegacyCategory(expense.category);
  const meta = CATEGORY_META[canonicalCategory];

  const handleTouchStart = (clientX: number) => {
    if (readOnly) return;
    startXRef.current = clientX;
  };

  const handleTouchMove = (clientX: number) => {
    if (readOnly || startXRef.current === null) return;
    const delta = clientX - startXRef.current;
    if (delta < 0) {
      setOffsetX(Math.max(-84, delta));
    } else if (offsetX < 0) {
      setOffsetX(Math.min(0, -84 + delta));
    }
  };

  const handleTouchEnd = () => {
    if (readOnly || startXRef.current === null) return;
    startXRef.current = null;
    if (offsetX < -42) {
      setOffsetX(-80);
    } else {
      setOffsetX(0);
    }
  };

  const handleCategoryChange = async (cat: ExpenseCategory) => {
    setEditingCat(false);
    if (cat === canonicalCategory || !onUpdateCategory) return;
    setBusy(true);
    try {
      await onUpdateCategory(expense.id, cat);
    } finally {
      setBusy(false);
    }
  };

  const handleDelete = async () => {
    if (!onDelete || busy) return;
    setBusy(true);
    try {
      await onDelete(expense.id);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="relative overflow-hidden rounded-2xl">
      {/* Swipe-to-Delete Backdrop */}
      {!readOnly && (
        <div className="absolute inset-y-0 right-0 flex w-20 items-center justify-center bg-rose-600">
          <button
            type="button"
            disabled={busy}
            onClick={handleDelete}
            aria-label="Delete expense"
            className="flex h-full w-full flex-col items-center justify-center gap-0.5 text-white"
          >
            <Trash2 className="h-4 w-4" />
            <span className="text-[10px] font-semibold">Delete</span>
          </button>
        </div>
      )}

      {/* Main Card Surface */}
      <div
        onTouchStart={(e) => handleTouchStart(e.touches[0].clientX)}
        onTouchMove={(e) => handleTouchMove(e.touches[0].clientX)}
        onTouchEnd={handleTouchEnd}
        onMouseDown={(e) => handleTouchStart(e.clientX)}
        onMouseMove={(e) => {
          if (e.buttons === 1) handleTouchMove(e.clientX);
        }}
        onMouseUp={handleTouchEnd}
        style={{ transform: `translateX(${offsetX}px)` }}
        className="relative z-10 rounded-2xl border border-[#E7E5E0] bg-white p-3.5 shadow-2xs transition-transform duration-150 dark:border-[#2E2D2B] dark:bg-[#1C1B1A]"
      >
        <div className="flex items-center justify-between gap-3">
          <div className="flex min-w-0 items-center gap-3">
            <div
              className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${meta.bgClass} ${meta.textClass}`}
            >
              <CategoryIcon category={canonicalCategory} className="h-4 w-4" />
            </div>

            <div className="min-w-0">
              <button
                type="button"
                disabled={readOnly}
                onClick={() => !readOnly && onEdit?.(expense)}
                className={`block max-w-full truncate text-left text-sm font-semibold text-zinc-900 dark:text-zinc-100 ${
                  readOnly ? "cursor-default" : "hover:text-[#0F5132] dark:hover:text-[#45B87E]"
                }`}
              >
                {expense.note || expense.merchant || meta.label}
              </button>
              <div className="mt-1 flex flex-wrap items-center gap-1.5">
                {/* 1-Tap Category Pill */}
                <button
                  type="button"
                  disabled={readOnly || busy}
                  onClick={() => !readOnly && setEditingCat((v) => !v)}
                  className={`rounded-full px-2 py-0.5 text-[10px] font-semibold transition ${meta.bgClass} ${meta.textClass} ${
                    readOnly ? "cursor-default" : "hover:opacity-80 active:scale-95"
                  }`}
                  title={readOnly ? undefined : "Tap to change category"}
                >
                  {meta.shortLabel}
                </button>

                {/* Objective AI-Classified Need / Want Pill (Read-Only) */}
                <span
                  title="Auto-classified by Samriddhi AI"
                  className={`rounded-full px-2 py-0.5 text-[10px] font-semibold capitalize ${
                    expense.need_or_want === "want"
                      ? "bg-[#C2410C]/12 text-[#C2410C] dark:bg-[#EA580C]/20 dark:text-orange-300"
                      : "bg-[#F1EFEA] text-zinc-600 dark:bg-[#262523] dark:text-zinc-400"
                  }`}
                >
                  {expense.need_or_want}
                </span>

                <span className="text-[10px] uppercase text-zinc-400">
                  {expense.payment_mode}
                </span>
              </div>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            <div className="text-right">
              <div className="font-mono text-base font-bold text-zinc-900 dark:text-zinc-100">
                {formatINR(Number(expense.amount_inr), true)}
              </div>
              <div className="text-[10px] text-zinc-400">
                {formatISTDateShort(expense.spent_at)} · {formatISTTime(expense.spent_at)}
              </div>
            </div>

            {!readOnly && onEdit && (
              <button
                type="button"
                onClick={() => onEdit(expense)}
                aria-label="Edit expense"
                className="flex h-8 w-8 items-center justify-center rounded-xl text-zinc-400 transition hover:bg-[#F1EFEA] hover:text-zinc-700 active:scale-95 dark:hover:bg-[#262523] dark:hover:text-zinc-200"
              >
                <Pencil className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        </div>

        {/* Grouped 17-Category Selector on Tap */}
        {editingCat && !readOnly && (
          <div className="mt-2.5 border-t border-[#E7E5E0] pt-2.5 dark:border-[#2E2D2B]">
            <select
              value={canonicalCategory}
              disabled={busy}
              onChange={(e) => handleCategoryChange(e.target.value as ExpenseCategory)}
              className="w-full rounded-xl border border-[#E7E5E0] bg-[#F8F7F4] px-3 py-2 text-xs font-semibold text-zinc-900 outline-none focus:border-[#0F5132] dark:border-[#2E2D2B] dark:bg-[#121211] dark:text-zinc-100"
            >
              <optgroup label="Priority Categories">
                {PRIORITY_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {CATEGORY_META[cat].label}
                  </option>
                ))}
              </optgroup>
              <optgroup label="Secondary Categories">
                {SECONDARY_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {CATEGORY_META[cat].label}
                  </option>
                ))}
              </optgroup>
            </select>
          </div>
        )}
      </div>
    </div>
  );
}
