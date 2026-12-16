"use client";

import { useState } from "react";
import { Check, Sparkles, Tag, X } from "lucide-react";
import {
  CATEGORY_META,
  Expense,
  ExpenseCategory,
  PRIORITY_CATEGORIES,
  PaymentMode,
  SECONDARY_CATEGORIES,
  normalizeLegacyCategory,
} from "@/types/samriddhi";

interface EditExpenseDrawerProps {
  expense: Expense;
  saving?: boolean;
  onClose: () => void;
  onSave: (
    id: string,
    payload: {
      amount_inr: number;
      category: ExpenseCategory;
      payment_mode: PaymentMode;
      merchant: string | null;
      note: string | null;
      spent_at: string;
    }
  ) => Promise<void>;
}

const MODES: Array<{ value: PaymentMode; label: string }> = [
  { value: "upi", label: "UPI" },
  { value: "cash", label: "Cash" },
  { value: "card", label: "Card" },
  { value: "netbanking", label: "Netbanking" },
  { value: "other", label: "Other" },
];

function toISTInputValue(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).formatToParts(d);
  const get = (t: string) => parts.find((p) => p.type === t)?.value || "00";
  const hr = get("hour") === "24" ? "00" : get("hour");
  return `${get("year")}-${get("month")}-${get("day")}T${hr}:${get("minute")}`;
}

function istInputToISO(localVal: string): string {
  if (!localVal) return new Date().toISOString();
  const parsed = new Date(`${localVal}:00+05:30`);
  return Number.isNaN(parsed.getTime()) ? new Date().toISOString() : parsed.toISOString();
}

export function EditExpenseDrawer({
  expense,
  saving = false,
  onClose,
  onSave,
}: EditExpenseDrawerProps) {
  const [amount, setAmount] = useState(String(expense.amount_inr));
  const [category, setCategory] = useState<ExpenseCategory>(() =>
    normalizeLegacyCategory(expense.category)
  );
  const [note, setNote] = useState(expense.note || "");
  const [merchant, setMerchant] = useState(expense.merchant || "");
  const [paymentMode, setPaymentMode] = useState<PaymentMode>(expense.payment_mode);
  const [spentAtLocal, setSpentAtLocal] = useState(() =>
    toISTInputValue(expense.spent_at)
  );
  const [error, setError] = useState<string | null>(null);

  const isMisc = category === "miscellaneous";

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const num = Number(amount);
    if (!Number.isFinite(num) || num <= 0) {
      setError("Please enter a valid amount greater than ₹0.");
      return;
    }

    const cleanNote = note.trim();
    const cleanMerchant = merchant.trim();

    await onSave(expense.id, {
      amount_inr: num,
      category,
      payment_mode: paymentMode,
      merchant: cleanMerchant || (isMisc && cleanNote ? cleanNote : null),
      note: cleanNote || CATEGORY_META[category].label,
      spent_at: istInputToISO(spentAtLocal),
    });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/55 backdrop-blur-xs sm:items-center">
      <div className="max-h-[92vh] w-full max-w-md overflow-y-auto rounded-t-3xl border border-[#E7E5E0] bg-white p-5 pb-8 shadow-2xl sm:rounded-3xl dark:border-[#2E2D2B] dark:bg-[#1C1B1A]">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-base font-bold text-zinc-900 dark:text-zinc-100">
              Edit Expense
            </h2>
            <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
              Fix amount, category, note, mode, or date/time
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-full p-2 text-zinc-400 hover:bg-[#F1EFEA] dark:hover:bg-[#262523]"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-4 space-y-4">
          {/* Amount */}
          <div>
            <label className="mb-1 block text-xs font-medium text-zinc-700 dark:text-zinc-300">
              Amount (₹)
            </label>
            <input
              type="number"
              step="0.01"
              min="0.01"
              required
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              className="w-full rounded-2xl border border-[#E7E5E0] bg-[#F8F7F4] px-4 py-3 font-mono text-2xl font-bold text-zinc-900 outline-none focus:border-[#0F5132] dark:border-[#2E2D2B] dark:bg-[#121211] dark:text-zinc-100"
            />
          </div>

          {/* 17-Category Grouped Dropdown (11 Priority first, 6 Secondary next) */}
          <div>
            <div className="mb-1.5 flex items-center justify-between">
              <label className="text-xs font-medium text-zinc-700 dark:text-zinc-300">
                Category
              </label>
              <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-[#0F5132] dark:text-[#45B87E]">
                <Sparkles className="h-3 w-3" />
                Need/Want auto-updates
              </span>
            </div>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value as ExpenseCategory)}
              className="w-full rounded-xl border border-[#E7E5E0] bg-[#F8F7F4] px-3 py-2.5 text-sm font-semibold text-zinc-900 outline-none focus:border-[#0F5132] dark:border-[#2E2D2B] dark:bg-[#121211] dark:text-zinc-100"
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

          {/* Note / Custom Label */}
          <div>
            <label className="mb-1 block text-xs font-medium text-zinc-700 dark:text-zinc-300">
              {isMisc ? "Custom Label / Item" : "Note / Description"}
            </label>
            <div className="relative">
              {isMisc && (
                <Tag className="pointer-events-none absolute left-3 top-3 h-3.5 w-3.5 text-[#C2410C] dark:text-[#EA580C]" />
              )}
              <input
                type="text"
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder={
                  isMisc
                    ? "What is this for? e.g., Gadget, Medical, Books, Gift"
                    : "e.g., Lunch, Metro ticket, Vegetables"
                }
                className={`w-full rounded-xl border py-2.5 text-sm text-zinc-900 outline-none dark:text-zinc-100 ${
                  isMisc
                    ? "border-[#C2410C]/40 bg-[#C2410C]/5 pl-8 pr-3 focus:border-[#C2410C] dark:border-[#EA580C]/40 dark:bg-[#EA580C]/10"
                    : "border-[#E7E5E0] bg-[#F8F7F4] px-3 focus:border-[#0F5132] dark:border-[#2E2D2B] dark:bg-[#121211]"
                }`}
              />
            </div>
          </div>

          {/* Merchant + Date/Time */}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-medium text-zinc-700 dark:text-zinc-300">
                Merchant (Optional)
              </label>
              <input
                type="text"
                value={merchant}
                onChange={(e) => setMerchant(e.target.value)}
                placeholder="e.g., Swiggy, DMart"
                className="w-full rounded-xl border border-[#E7E5E0] bg-[#F8F7F4] px-3 py-2 text-xs text-zinc-900 outline-none focus:border-[#0F5132] dark:border-[#2E2D2B] dark:bg-[#121211] dark:text-zinc-100"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-zinc-700 dark:text-zinc-300">
                Date &amp; Time
              </label>
              <input
                type="datetime-local"
                value={spentAtLocal}
                onChange={(e) => setSpentAtLocal(e.target.value)}
                className="w-full rounded-xl border border-[#E7E5E0] bg-[#F8F7F4] px-2.5 py-2 text-xs text-zinc-900 outline-none focus:border-[#0F5132] dark:border-[#2E2D2B] dark:bg-[#121211] dark:text-zinc-100"
              />
            </div>
          </div>

          {/* Payment Mode */}
          <div>
            <label className="mb-1.5 block text-xs font-medium text-zinc-700 dark:text-zinc-300">
              Payment Mode
            </label>
            <div className="flex flex-wrap gap-1.5">
              {MODES.map((m) => (
                <button
                  key={m.value}
                  type="button"
                  onClick={() => setPaymentMode(m.value)}
                  className={`rounded-xl px-3 py-1.5 text-xs font-semibold transition ${
                    paymentMode === m.value
                      ? "bg-[#0F5132] text-white dark:bg-[#1F7A4D]"
                      : "bg-[#F1EFEA] text-zinc-600 dark:bg-[#262523] dark:text-zinc-300"
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>
          </div>

          {error && (
            <p className="rounded-xl bg-rose-600/10 px-3 py-2 text-xs font-medium text-rose-600 dark:text-rose-400">
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={saving}
            className="flex w-full items-center justify-center gap-2 rounded-2xl bg-[#0F5132] py-3.5 text-sm font-semibold text-white shadow-xs transition hover:bg-[#0B3E26] disabled:opacity-50 dark:bg-[#1F7A4D] dark:hover:bg-[#19643F]"
          >
            <Check className="h-4 w-4" />
            {saving ? "Updating..." : "Save Changes"}
          </button>
        </form>
      </div>
    </div>
  );
}
