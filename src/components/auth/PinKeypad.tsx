"use client";

import { useCallback, useEffect, useState } from "react";
import { Delete, Loader2, Lock, ShieldCheck } from "lucide-react";

interface PinKeypadProps {
  title: string;
  subtitle: string;
  loading?: boolean;
  statusText?: string;
  error?: string | null;
  onComplete: (pin: string) => void;
  onForgotPin?: () => void;
}

export function PinKeypad({
  title,
  subtitle,
  loading = false,
  statusText = "Unlocking...",
  error = null,
  onComplete,
  onForgotPin,
}: PinKeypadProps) {
  const [digits, setDigits] = useState("");

  useEffect(() => {
    if (!error) return;
    const t = setTimeout(() => setDigits(""), 350);
    return () => clearTimeout(t);
  }, [error]);

  const pushDigit = useCallback(
    (d: string) => {
      if (loading) return;
      setDigits((prev) => {
        if (prev.length >= 4) return prev;
        const next = prev + d;
        if (next.length === 4) {
          setTimeout(() => onComplete(next), 0);
        }
        return next;
      });
    },
    [loading, onComplete]
  );

  const popDigit = useCallback(() => {
    if (loading) return;
    setDigits((prev) => prev.slice(0, -1));
  }, [loading]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (/^\d$/.test(e.key)) {
        pushDigit(e.key);
      } else if (e.key === "Backspace") {
        popDigit();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [pushDigit, popDigit]);

  const keys = ["1", "2", "3", "4", "5", "6", "7", "8", "9", "clear", "0", "back"];

  return (
    <div className="flex flex-col items-center">
      <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-2xl bg-[#0F5132]/10 text-[#0F5132] dark:bg-[#45B87E]/15 dark:text-[#45B87E]">
        {loading ? <ShieldCheck className="h-6 w-6 animate-pulse" /> : <Lock className="h-6 w-6" />}
      </div>

      <h1 className="text-xl font-semibold tracking-tight text-zinc-900 dark:text-zinc-100">
        {title}
      </h1>
      <p className="mt-1 text-center text-sm text-zinc-500 dark:text-zinc-400">
        {subtitle}
      </p>

      {/* 4 PIN Dots */}
      <div
        key={error || "pin-ok"}
        className={`mt-6 flex items-center gap-4 ${error ? "animate-pin-shake" : ""}`}
        aria-label={`Entered ${digits.length} of 4 digits`}
      >
        {[0, 1, 2, 3].map((idx) => {
          const filled = idx < digits.length;
          return (
            <div
              key={idx}
              className={`h-4 w-4 rounded-full border-2 transition-all duration-150 ${
                filled
                  ? "scale-110 border-[#0F5132] bg-[#0F5132] shadow-[0_0_10px_rgba(15,81,50,0.35)] dark:border-[#45B87E] dark:bg-[#45B87E]"
                  : "border-zinc-300 bg-transparent dark:border-zinc-700"
              }`}
            />
          );
        })}
      </div>

      <div className="mt-4 flex min-h-5 items-center justify-center text-center text-xs font-medium">
        {loading ? (
          <span className="inline-flex items-center gap-1.5 text-[#0F5132] dark:text-[#45B87E]">
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
            {statusText}
          </span>
        ) : error ? (
          <span className="text-rose-600 dark:text-rose-400">{error}</span>
        ) : null}
      </div>

      {/* Numeric Keypad */}
      <div className="mt-4 grid w-full max-w-[272px] grid-cols-3 gap-3">
        {keys.map((k) => {
          if (k === "clear") {
            return (
              <button
                key={k}
                type="button"
                disabled={loading}
                onClick={() => setDigits("")}
                className="flex h-16 items-center justify-center rounded-2xl text-xs font-medium text-zinc-500 transition hover:bg-[#F1EFEA] active:scale-95 dark:text-zinc-400 dark:hover:bg-[#262523]"
              >
                Clear
              </button>
            );
          }

          if (k === "back") {
            return (
              <button
                key={k}
                type="button"
                disabled={loading}
                onClick={popDigit}
                aria-label="Backspace"
                className="flex h-16 items-center justify-center rounded-2xl text-zinc-600 transition hover:bg-[#F1EFEA] active:scale-95 dark:text-zinc-300 dark:hover:bg-[#262523]"
              >
                <Delete className="h-5 w-5" />
              </button>
            );
          }

          return (
            <button
              key={k}
              type="button"
              disabled={loading}
              onClick={() => pushDigit(k)}
              className="flex h-16 items-center justify-center rounded-2xl border border-[#E7E5E0] bg-white text-xl font-semibold text-zinc-900 shadow-2xs transition hover:bg-[#F8F7F4] active:scale-95 dark:border-[#2E2D2B] dark:bg-[#262523] dark:text-zinc-100 dark:hover:bg-[#2E2D2B]"
            >
              {k}
            </button>
          );
        })}
      </div>

      {onForgotPin && (
        <button
          type="button"
          onClick={onForgotPin}
          className="mt-6 text-xs font-medium text-[#0F5132] hover:underline dark:text-[#45B87E]"
        >
          Forgot PIN? Re-verify with Email
        </button>
      )}
    </div>
  );
}
