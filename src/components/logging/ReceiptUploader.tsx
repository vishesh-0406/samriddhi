"use client";

import { useRef, useState } from "react";
import { Camera, Check, Loader2, Upload, X } from "lucide-react";
import {
  CATEGORY_META,
  ExpenseCategory,
  NeedOrWant,
  PRIORITY_CATEGORIES,
  PaymentMode,
  SECONDARY_CATEGORIES,
} from "@/types/samriddhi";
import { formatINR } from "@/lib/formatters/currency";

interface ReceiptUploaderProps {
  onClose: () => void;
  onConfirmSave: (payload: {
    amount_inr: number;
    category: ExpenseCategory;
    need_or_want: NeedOrWant;
    payment_mode: PaymentMode;
    merchant: string | null;
    note: string;
    spent_at?: string | null;
    receipt_path: string | null;
  }) => Promise<boolean | void>;
}

export function ReceiptUploader({ onClose, onConfirmSave }: ReceiptUploaderProps) {
  const fileRef = useRef<HTMLInputElement>(null);
  const [parsing, setParsing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [receiptPath, setReceiptPath] = useState<string | null>(null);
  const [parsed, setParsed] = useState<{
    amount_inr: number;
    category: ExpenseCategory;
    need_or_want: NeedOrWant;
    payment_mode: PaymentMode;
    merchant: string | null;
    note: string;
    spent_at?: string | null;
  } | null>(null);

  const handleFileChange = async (file: File | undefined) => {
    if (!file) return;
    setError(null);
    setParsing(true);
    setPreviewUrl(URL.createObjectURL(file));

    try {
      const formData = new FormData();
      formData.append("file", file);

      const res = await fetch("/api/expenses/parse-receipt", {
        method: "POST",
        body: formData,
      });
      const data = await res.json();
      if (data.receipt_path) {
        setReceiptPath(data.receipt_path);
      }
      if (!res.ok) {
        setError(data.error || "Could not parse receipt image.");
      } else {
        setParsed(data.parsed);
      }
    } catch {
      setError("Failed to upload receipt.");
    } finally {
      setParsing(false);
    }
  };

  const handleSave = async () => {
    if (!parsed) return;
    setSaving(true);
    try {
      const ok = await onConfirmSave({
        ...parsed,
        receipt_path: receiptPath,
      });
      if (ok !== false) {
        onClose();
      }
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/55 backdrop-blur-xs">
      <div className="w-full max-w-md rounded-t-3xl border-t border-[#E7E5E0] bg-white p-5 pb-8 shadow-2xl dark:border-[#2E2D2B] dark:bg-[#1C1B1A]">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-base font-bold text-zinc-900 dark:text-zinc-100">
              Receipt / UPI Screenshot Parser
            </h2>
            <p className="text-xs text-zinc-500 dark:text-zinc-400">
              Extracts amount, merchant, and date automatically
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

        <input
          ref={fileRef}
          type="file"
          accept="image/*"
          capture="environment"
          className="hidden"
          onChange={(e) => handleFileChange(e.target.files?.[0])}
        />

        {!previewUrl ? (
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            className="mt-4 flex w-full flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-[#E7E5E0] bg-[#F8F7F4] py-10 text-zinc-600 transition hover:border-[#0F5132] dark:border-[#2E2D2B] dark:bg-[#121211] dark:text-zinc-300 dark:hover:border-[#45B87E]"
          >
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#0F5132]/10 text-[#0F5132] dark:bg-[#45B87E]/15 dark:text-[#45B87E]">
              <Camera className="h-6 w-6" />
            </div>
            <span className="text-sm font-semibold">Tap to snap bill or pick UPI screenshot</span>
            <span className="text-xs text-zinc-400">GPay, PhonePe, Paytm, or paper bills</span>
          </button>
        ) : (
          <div className="mt-4 space-y-3">
            <div className="relative h-40 overflow-hidden rounded-2xl border border-[#E7E5E0] bg-[#F1EFEA] dark:border-[#2E2D2B] dark:bg-[#121211]">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={previewUrl}
                alt="Receipt preview"
                className="h-full w-full object-contain"
              />
              {parsing && (
                <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-[#121211]/75 text-white">
                  <Loader2 className="h-6 w-6 animate-spin text-[#45B87E]" />
                  <span className="text-xs font-medium">Reading receipt with AI...</span>
                </div>
              )}
            </div>

            {error && (
              <div className="rounded-xl bg-rose-600/10 p-3 text-xs text-rose-600 dark:text-rose-400">
                {error}
              </div>
            )}

            {parsed && (
              <div className="space-y-3 rounded-2xl border border-[#0F5132]/25 bg-[#0F5132]/5 p-4 dark:border-[#45B87E]/30 dark:bg-[#45B87E]/8">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium text-zinc-500 dark:text-zinc-400">
                    Detected Amount
                  </span>
                  <span className="font-mono text-2xl font-bold text-[#0F5132] dark:text-[#45B87E]">
                    {formatINR(parsed.amount_inr, true)}
                  </span>
                </div>
                <div className="grid grid-cols-2 gap-2 text-xs">
                  <div>
                    <span className="text-zinc-400">Merchant:</span>{" "}
                    <span className="font-semibold text-zinc-800 dark:text-zinc-200">
                      {parsed.merchant || "Unknown"}
                    </span>
                  </div>
                  <div>
                    <span className="text-zinc-400">Mode:</span>{" "}
                    <span className="font-semibold uppercase text-zinc-800 dark:text-zinc-200">
                      {parsed.payment_mode}
                    </span>
                  </div>
                </div>

                {/* Grouped Category Selector */}
                <select
                  value={parsed.category}
                  onChange={(e) =>
                    setParsed({ ...parsed, category: e.target.value as ExpenseCategory })
                  }
                  className="w-full rounded-xl border border-[#E7E5E0] bg-white px-3 py-2 text-xs font-semibold text-zinc-900 outline-none focus:border-[#0F5132] dark:border-[#2E2D2B] dark:bg-[#1C1B1A] dark:text-zinc-100"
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

                <button
                  type="button"
                  disabled={saving}
                  onClick={handleSave}
                  className="flex w-full items-center justify-center gap-2 rounded-2xl bg-[#0F5132] py-3 text-sm font-semibold text-white transition hover:bg-[#0B3E26] disabled:opacity-50 dark:bg-[#1F7A4D] dark:hover:bg-[#19643F]"
                >
                  <Check className="h-4 w-4" />
                  {saving ? "Saving..." : "Confirm & Log Expense"}
                </button>
              </div>
            )}

            <button
              type="button"
              onClick={() => {
                setPreviewUrl(null);
                setParsed(null);
                setError(null);
                fileRef.current?.click();
              }}
              className="flex w-full items-center justify-center gap-1.5 rounded-xl border border-[#E7E5E0] py-2 text-xs font-medium text-zinc-600 dark:border-[#2E2D2B] dark:text-zinc-300"
            >
              <Upload className="h-3.5 w-3.5" />
              Choose another image
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
