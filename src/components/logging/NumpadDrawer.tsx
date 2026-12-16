"use client";

import { useState } from "react";
import { Check, Delete, Sparkles, Tag, X } from "lucide-react";
import {
  CATEGORY_META,
  ExpenseCategory,
  PaymentMode,
} from "@/types/samriddhi";
import { CategoryIcon } from "@/components/ui/CategoryIcon";

interface NumpadDrawerProps {
  category: ExpenseCategory;
  saving?: boolean;
  onClose: () => void;
  onSave: (payload: {
    amount_inr: number;
    category: ExpenseCategory;
    payment_mode: PaymentMode;
    merchant: string | null;
    note: string | null;
    hasCustomNote: boolean;
  }) => Promise<void>;
}

const MODES: Array<{ value: PaymentMode; label: string }> = [
  { value: "upi", label: "UPI" },
  { value: "cash", label: "Cash" },
  { value: "card", label: "Card" },
];

export function NumpadDrawer({
  category,
  saving = false,
  onClose,
  onSave,
}: NumpadDrawerProps) {
  const meta = CATEGORY_META[category];
  const isMisc = category === "miscellaneous";
  const [rawAmount, setRawAmount] = useState("0");
  const [paymentMode, setPaymentMode] = useState<PaymentMode>("upi");
  const [note, setNote] = useState("");

  const appendDigit = (val: string) => {
    setRawAmount((prev) => {
      if (val === "." && prev.includes(".")) return prev;
      if (prev === "0" && val !== ".") return val;
      if (prev.length >= 9) return prev;
      const [, dec] = prev.split(".");
      if (dec && dec.length >= 2) return prev;
      return prev + val;
    });
  };

  const backspace = () => {
    setRawAmount((prev) => (prev.length <= 1 ? "0" : prev.slice(0, -1)));
  };

  const numericAmount = Number(rawAmount);
  const canSave = Number.isFinite(numericAmount) && numericAmount > 0 && !saving;

  const handleConfirm = async () => {
    if (!canSave) return;
    const customLabel = note.trim();
    await onSave({
      amount_inr: numericAmount,
      category,
      payment_mode: paymentMode,
      merchant: isMisc && customLabel ? customLabel : null,
      note: customLabel || meta.label,
      hasCustomNote: Boolean(customLabel),
    });
  };

  const keys = ["1", "2", "3", "4", "5", "6", "7", "8", "9", ".", "0", "back"];

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 backdrop-blur-xs">
      <div className="w-full max-w-md rounded-t-3xl border-t border-[#E7E5E0] bg-white p-5 pb-7 shadow-2xl dark:border-[#2E2D2B] dark:bg-[#1C1B1A]">
        {/* Header */}
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div
              className={`flex h-9 w-9 items-center justify-center rounded-xl ${meta.bgClass} ${meta.textClass}`}
            >
              <CategoryIcon category={category} className="h-4 w-4" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-zinc-900 dark:text-zinc-100">
                {isMisc ? "Other / Miscellaneous" : meta.label}
              </h2>
              <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
                {isMisc ? "Add custom label + amount" : "2-Tap Quick Entry"}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="rounded-full p-2 text-zinc-400 hover:bg-[#F1EFEA] dark:hover:bg-[#262523]"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Amount Display */}
        <div className="my-4 rounded-2xl bg-[#F8F7F4] px-4 py-4 text-center dark:bg-[#121211]">
          <div className="font-mono text-4xl font-bold tracking-tight text-zinc-900 dark:text-zinc-100">
            <span className="mr-1 text-[#0F5132] dark:text-[#45B87E]">₹</span>
            {rawAmount}
          </div>
        </div>

        {/* Auto-Classify Badge + Payment Mode */}
        <div className="mb-3 flex items-center justify-between gap-2">
          <div className="inline-flex items-center gap-1.5 rounded-xl bg-[#0F5132]/8 px-2.5 py-1.5 text-[11px] font-semibold text-[#0F5132] dark:bg-[#45B87E]/15 dark:text-[#45B87E]">
            <Sparkles className="h-3 w-3" />
            <span>Auto Need / Want</span>
          </div>

          <div className="flex rounded-xl bg-[#F1EFEA] p-0.5 dark:bg-[#262523]">
            {MODES.map((m) => (
              <button
                key={m.value}
                type="button"
                onClick={() => setPaymentMode(m.value)}
                className={`rounded-lg px-2.5 py-1.5 text-xs font-semibold transition ${
                  paymentMode === m.value
                    ? "bg-white text-[#0F5132] shadow-2xs dark:bg-[#1C1B1A] dark:text-[#45B87E]"
                    : "text-zinc-500 dark:text-zinc-400"
                }`}
              >
                {m.label}
              </button>
            ))}
          </div>
        </div>

        {/* Custom Label Input */}
        <div className="relative mb-3">
          {isMisc && (
            <Tag className="pointer-events-none absolute left-3 top-2.5 h-3.5 w-3.5 text-[#C2410C] dark:text-[#EA580C]" />
          )}
          <input
            type="text"
            autoFocus={isMisc}
            placeholder={
              isMisc
                ? "What is this for? e.g., Gadget, Medical, Books, Gift"
                : "Optional note (e.g., Swiggy, Metro, Milk)"
            }
            value={note}
            onChange={(e) => setNote(e.target.value)}
            className={`w-full rounded-xl border py-2 text-xs text-zinc-900 outline-none placeholder:text-zinc-400 dark:text-zinc-100 ${
              isMisc
                ? "border-[#C2410C]/40 bg-[#C2410C]/5 pl-8 pr-3 focus:border-[#C2410C] dark:border-[#EA580C]/40 dark:bg-[#EA580C]/10"
                : "border-[#E7E5E0] bg-[#F8F7F4] px-3 focus:border-[#0F5132] dark:border-[#2E2D2B] dark:bg-[#121211] dark:focus:border-[#45B87E]"
            }`}
          />
        </div>

        {/* Calculator Keypad */}
        <div className="grid grid-cols-3 gap-2">
          {keys.map((k) => (
            <button
              key={k}
              type="button"
              onClick={() => (k === "back" ? backspace() : appendDigit(k))}
              className="flex h-13 items-center justify-center rounded-2xl border border-[#E7E5E0] bg-white text-lg font-semibold text-zinc-900 transition hover:bg-[#F8F7F4] active:scale-95 dark:border-[#2E2D2B] dark:bg-[#262523] dark:text-zinc-100"
            >
              {k === "back" ? <Delete className="h-5 w-5 text-zinc-500" /> : k}
            </button>
          ))}
        </div>

        <button
          type="button"
          disabled={!canSave}
          onClick={handleConfirm}
          className="mt-3 flex w-full items-center justify-center gap-2 rounded-2xl bg-[#0F5132] py-3.5 text-sm font-semibold text-white shadow-xs transition hover:bg-[#0B3E26] active:scale-[0.99] disabled:opacity-40 dark:bg-[#1F7A4D] dark:hover:bg-[#19643F]"
        >
          <Check className="h-4 w-4" />
          {saving ? "Saving..." : `Log ₹${rawAmount}`}
        </button>
      </div>
    </div>
  );
}
