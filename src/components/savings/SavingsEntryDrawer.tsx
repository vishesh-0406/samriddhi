"use client";

import { useState } from "react";
import { Check, Tag, X } from "lucide-react";
import {
  SAVINGS_BUCKET_META,
  SavingsBucket,
  SavingsEntry,
} from "@/types/samriddhi";
import { SavingsBucketIcon } from "@/components/savings/SavingsBucketIcon";
import { getISTDayKey } from "@/lib/formatters/currency";

interface SavingsEntryDrawerProps {
  initialEntry?: SavingsEntry | null;
  saving?: boolean;
  onClose: () => void;
  onSave: (payload: {
    id?: string;
    amount_inr: number;
    bucket: SavingsBucket;
    title: string;
    note: string | null;
    saved_at: string;
  }) => Promise<void>;
}

const MANUAL_BUCKETS: SavingsBucket[] = [
  "stocks_mf",
  "gold",
  "fd_corpus",
  "emergency",
  "other",
];

function dateInputToISTISO(dateStr: string): string {
  if (!dateStr) return new Date().toISOString();
  const parsed = new Date(`${dateStr}T12:00:00+05:30`);
  return Number.isNaN(parsed.getTime()) ? new Date().toISOString() : parsed.toISOString();
}

export function SavingsEntryDrawer({
  initialEntry = null,
  saving = false,
  onClose,
  onSave,
}: SavingsEntryDrawerProps) {
  const isEditing = Boolean(initialEntry);
  const initialBucket: SavingsBucket = initialEntry?.bucket || "stocks_mf";
  const isSurplusEdit = initialEntry?.bucket === "budget_surplus";

  const [bucket, setBucket] = useState<SavingsBucket>(initialBucket);
  const [amount, setAmount] = useState(
    initialEntry ? String(initialEntry.amount_inr) : ""
  );
  const [title, setTitle] = useState(initialEntry?.title || "");
  const [note, setNote] = useState(initialEntry?.note || "");
  const [savedDate, setSavedDate] = useState(() =>
    getISTDayKey(initialEntry?.saved_at || new Date().toISOString())
  );
  const [error, setError] = useState<string | null>(null);

  const meta = SAVINGS_BUCKET_META[bucket];

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const num = Number(amount);
    if (!Number.isFinite(num) || num <= 0) {
      setError("Please enter a valid amount greater than ₹0.");
      return;
    }

    const cleanTitle = title.trim() || meta.label;
    await onSave({
      id: initialEntry?.id,
      amount_inr: num,
      bucket,
      title: cleanTitle,
      note: note.trim() || null,
      saved_at: dateInputToISTISO(savedDate),
    });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/55 backdrop-blur-xs sm:items-center">
      <div className="max-h-[92vh] w-full max-w-md overflow-y-auto rounded-t-3xl border border-[#E7E5E0] bg-white p-5 pb-8 shadow-2xl sm:rounded-3xl dark:border-[#2E2D2B] dark:bg-[#1C1B1A]">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div
              className={`flex h-9 w-9 items-center justify-center rounded-xl ${meta.bgClass} ${meta.textClass}`}
            >
              <SavingsBucketIcon bucket={bucket} className="h-4 w-4" />
            </div>
            <div>
              <h2 className="text-base font-bold text-zinc-900 dark:text-zinc-100">
                {isEditing ? "Edit Saving / Investment" : "Log Saving / Investment"}
              </h2>
              <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
                Tracked separately from your expense budget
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

        <form onSubmit={handleSubmit} className="mt-4 space-y-4">
          {/* Bucket Selector Chips */}
          {!isSurplusEdit && (
            <div>
              <label className="mb-1.5 block text-xs font-medium text-zinc-700 dark:text-zinc-300">
                Wealth Bucket
              </label>
              <div className="grid grid-cols-3 gap-1.5">
                {MANUAL_BUCKETS.map((b) => {
                  const bMeta = SAVINGS_BUCKET_META[b];
                  const active = bucket === b;
                  return (
                    <button
                      key={b}
                      type="button"
                      onClick={() => setBucket(b)}
                      className={`flex items-center justify-center gap-1.5 rounded-xl px-2 py-2.5 text-[11px] font-semibold transition ${
                        active
                          ? "bg-[#0F5132] text-white dark:bg-[#1F7A4D]"
                          : "bg-[#F1EFEA] text-zinc-700 hover:bg-[#E7E5E0] dark:bg-[#262523] dark:text-zinc-300"
                      }`}
                    >
                      <SavingsBucketIcon bucket={b} className="h-3.5 w-3.5 shrink-0" />
                      <span className="truncate">{bMeta.shortLabel}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Amount */}
          <div>
            <label className="mb-1 block text-xs font-medium text-zinc-700 dark:text-zinc-300">
              Amount (₹)
            </label>
            <input
              type="number"
              step="0.01"
              min="1"
              required
              autoFocus={!isEditing}
              placeholder="5000"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              className="w-full rounded-2xl border border-[#E7E5E0] bg-[#F8F7F4] px-4 py-3 font-mono text-2xl font-bold text-zinc-900 outline-none placeholder:text-zinc-400 focus:border-[#0F5132] dark:border-[#2E2D2B] dark:bg-[#121211] dark:text-zinc-100"
            />
          </div>

          {/* Instrument / Goal Label */}
          <div>
            <label className="mb-1 block text-xs font-medium text-zinc-700 dark:text-zinc-300">
              {bucket === "other" ? "Custom Goal Label" : "Instrument / Scheme Name"}
            </label>
            <div className="relative">
              {bucket === "other" && (
                <Tag className="pointer-events-none absolute left-3 top-3 h-3.5 w-3.5 text-[#C2410C] dark:text-[#EA580C]" />
              )}
              <input
                type="text"
                required
                maxLength={60}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder={meta.placeholder}
                className={`w-full rounded-xl border py-2.5 text-sm text-zinc-900 outline-none placeholder:text-zinc-400 dark:text-zinc-100 ${
                  bucket === "other"
                    ? "border-[#C2410C]/40 bg-[#C2410C]/5 pl-8 pr-3 focus:border-[#C2410C] dark:border-[#EA580C]/40 dark:bg-[#EA580C]/10"
                    : "border-[#E7E5E0] bg-[#F8F7F4] px-3 focus:border-[#0F5132] dark:border-[#2E2D2B] dark:bg-[#121211]"
                }`}
              />
            </div>
          </div>

          {/* Note & Date */}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-medium text-zinc-700 dark:text-zinc-300">
                Note (Optional)
              </label>
              <input
                type="text"
                maxLength={100}
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="e.g., Monthly SIP"
                className="w-full rounded-xl border border-[#E7E5E0] bg-[#F8F7F4] px-3 py-2 text-xs text-zinc-900 outline-none focus:border-[#0F5132] dark:border-[#2E2D2B] dark:bg-[#121211] dark:text-zinc-100"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-zinc-700 dark:text-zinc-300">
                Date
              </label>
              <input
                type="date"
                required
                value={savedDate}
                onChange={(e) => setSavedDate(e.target.value)}
                className="w-full rounded-xl border border-[#E7E5E0] bg-[#F8F7F4] px-2.5 py-2 text-xs text-zinc-900 outline-none focus:border-[#0F5132] dark:border-[#2E2D2B] dark:bg-[#121211] dark:text-zinc-100"
              />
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
            {saving
              ? "Saving..."
              : isEditing
              ? "Update Saving Entry"
              : "Save to Wealth Vault"}
          </button>
        </form>
      </div>
    </div>
  );
}
