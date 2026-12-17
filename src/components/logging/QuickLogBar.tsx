"use client";

import { useState } from "react";
import { Camera, Loader2, Mic, MicOff, Send } from "lucide-react";
import { useSpeechInput } from "@/hooks/useSpeechInput";
import { VoiceWaveform } from "@/components/logging/VoiceWaveform";
import { PresetCategoryChips } from "@/components/logging/PresetCategoryChips";
import { ExpenseCategory } from "@/types/samriddhi";

interface QuickLogBarProps {
  presetCategories?: ExpenseCategory[];
  onSelectPresetCategory: (category: ExpenseCategory) => void;
  onOpenReceipt: () => void;
  onSubmitNaturalPhrase: (text: string) => Promise<boolean | void>;
}

export function QuickLogBar({
  presetCategories,
  onSelectPresetCategory,
  onOpenReceipt,
  onSubmitNaturalPhrase,
}: QuickLogBarProps) {
  const [text, setText] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const handleFinalVoice = async (spoken: string) => {
    setText(spoken);
    if (spoken.trim()) {
      setSubmitting(true);
      try {
        const ok = await onSubmitNaturalPhrase(spoken.trim());
        if (ok !== false) {
          setText("");
        }
      } finally {
        setSubmitting(false);
      }
    }
  };

  const { supported, listening, transcript, error: speechError, start, stop } =
    useSpeechInput(handleFinalVoice);

  const displayText = listening ? transcript || "Listening..." : text;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const value = text.trim();
    if (!value || submitting) return;
    setSubmitting(true);
    try {
      const ok = await onSubmitNaturalPhrase(value);
      if (ok !== false) {
        setText("");
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed bottom-[60px] left-1/2 z-30 w-full max-w-md -translate-x-1/2 border-t border-[#E7E5E0] bg-[#F8F7F4]/95 px-3 pb-2.5 pt-2 backdrop-blur-md dark:border-[#2E2D2B] dark:bg-[#121211]/95">
      {/* Dynamic Top-6 Preset Category Chips */}
      <PresetCategoryChips
        categories={presetCategories}
        onSelectCategory={onSelectPresetCategory}
      />

      {speechError && (
        <p className="mt-1.5 text-center text-[11px] text-rose-600 dark:text-rose-400">
          {speechError}
        </p>
      )}

      {/* WhatsApp-style Bottom Quick-Log Input */}
      <form onSubmit={handleSubmit} className="mt-2 flex items-center gap-1.5">
        <button
          type="button"
          onClick={onOpenReceipt}
          aria-label="Scan receipt or UPI screenshot"
          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border border-[#E7E5E0] bg-white text-zinc-600 transition hover:bg-[#F1EFEA] active:scale-95 dark:border-[#2E2D2B] dark:bg-[#1C1B1A] dark:text-zinc-300 dark:hover:bg-[#262523]"
        >
          <Camera className="h-5 w-5" />
        </button>

        <div className="flex flex-1 items-center rounded-2xl border border-[#E7E5E0] bg-white px-3 py-1.5 focus-within:border-[#0F5132] dark:border-[#2E2D2B] dark:bg-[#1C1B1A] dark:focus-within:border-[#45B87E]">
          {listening ? (
            <div className="flex flex-1 items-center justify-between py-1">
              <span className="truncate text-xs font-medium text-[#0F5132] dark:text-[#45B87E]">
                {displayText}
              </span>
              <VoiceWaveform active={listening} />
            </div>
          ) : (
            <input
              type="text"
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder='Try "180 lunch" or "500 fuel UPI"'
              className="h-8 w-full bg-transparent text-sm text-zinc-900 outline-none placeholder:text-zinc-400 dark:text-zinc-100"
            />
          )}
        </div>

        {text.trim() && !listening ? (
          <button
            type="submit"
            disabled={submitting}
            aria-label="Log expense"
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-[#0F5132] text-white shadow-2xs transition hover:bg-[#0B3E26] active:scale-95 disabled:opacity-50 dark:bg-[#1F7A4D]"
          >
            {submitting ? (
              <Loader2 className="h-5 w-5 animate-spin" />
            ) : (
              <Send className="h-4 w-4" />
            )}
          </button>
        ) : (
          <button
            type="button"
            disabled={!supported || submitting}
            onClick={listening ? stop : start}
            aria-label={listening ? "Stop voice input" : "Speak expense"}
            className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl text-white shadow-2xs transition active:scale-95 disabled:opacity-40 ${
              listening
                ? "bg-rose-600 hover:bg-rose-500"
                : "bg-[#0F5132] hover:bg-[#0B3E26] dark:bg-[#1F7A4D] dark:hover:bg-[#19643F]"
            }`}
          >
            {listening ? <MicOff className="h-5 w-5" /> : <Mic className="h-5 w-5" />}
          </button>
        )}
      </form>
    </div>
  );
}
