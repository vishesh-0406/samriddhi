"use client";

import { useRef } from "react";

interface OtpDigitBoxesProps {
  length: number;
  value: string;
  onChange: (nextValue: string) => void;
  disabled?: boolean;
}

export function OtpDigitBoxes({
  length,
  value,
  onChange,
  disabled = false,
}: OtpDigitBoxesProps) {
  const inputRefs = useRef<Array<HTMLInputElement | null>>([]);
  const digits = Array.from({ length }, (_, idx) => value[idx] || "");

  const focusBox = (idx: number) => {
    const clamped = Math.max(0, Math.min(length - 1, idx));
    inputRefs.current[clamped]?.focus();
    inputRefs.current[clamped]?.select();
  };

  const handleDigitChange = (idx: number, raw: string) => {
    const cleaned = raw.replace(/\D/g, "");
    if (!cleaned) {
      const next = digits.map((d, i) => (i === idx ? "" : d)).join("");
      onChange(next);
      return;
    }

    // Handle multi-digit paste or autofill into a single input
    if (cleaned.length > 1) {
      const nextArr = [...digits];
      for (let offset = 0; offset < cleaned.length && idx + offset < length; offset++) {
        nextArr[idx + offset] = cleaned[offset];
      }
      onChange(nextArr.join("").slice(0, length));
      focusBox(Math.min(length - 1, idx + cleaned.length));
      return;
    }

    const nextArr = [...digits];
    nextArr[idx] = cleaned[0];
    onChange(nextArr.join(""));
    if (idx < length - 1) {
      focusBox(idx + 1);
    }
  };

  const handleKeyDown = (idx: number, e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Backspace") {
      if (digits[idx]) {
        const nextArr = [...digits];
        nextArr[idx] = "";
        onChange(nextArr.join(""));
      } else if (idx > 0) {
        const nextArr = [...digits];
        nextArr[idx - 1] = "";
        onChange(nextArr.join(""));
        focusBox(idx - 1);
      }
      e.preventDefault();
    } else if (e.key === "ArrowLeft" && idx > 0) {
      e.preventDefault();
      focusBox(idx - 1);
    } else if (e.key === "ArrowRight" && idx < length - 1) {
      e.preventDefault();
      focusBox(idx + 1);
    }
  };

  const handlePaste = (idx: number, e: React.ClipboardEvent<HTMLInputElement>) => {
    e.preventDefault();
    const pasted = e.clipboardData.getData("text").replace(/\D/g, "");
    if (!pasted) return;
    const nextArr = [...digits];
    const start = pasted.length >= length ? 0 : idx;
    for (let offset = 0; offset < pasted.length && start + offset < length; offset++) {
      nextArr[start + offset] = pasted[offset];
    }
    onChange(nextArr.join("").slice(0, length));
    focusBox(Math.min(length - 1, start + pasted.length - 1));
  };

  return (
    <div
      className={`grid gap-1.5 ${
        length === 8 ? "grid-cols-8" : "grid-cols-6"
      }`}
    >
      {digits.map((digit, idx) => (
        <input
          key={idx}
          ref={(el) => {
            inputRefs.current[idx] = el;
          }}
          type="text"
          inputMode="numeric"
          autoComplete={idx === 0 ? "one-time-code" : "off"}
          maxLength={length}
          disabled={disabled}
          aria-label={`OTP digit ${idx + 1}`}
          value={digit}
          onChange={(e) => handleDigitChange(idx, e.target.value)}
          onKeyDown={(e) => handleKeyDown(idx, e)}
          onPaste={(e) => handlePaste(idx, e)}
          onFocus={(e) => e.currentTarget.select()}
          className="h-12 w-full rounded-xl border border-[#E7E5E0] bg-white text-center font-mono text-lg font-semibold text-zinc-900 caret-[#0F5132] shadow-2xs outline-none transition focus:border-[#0F5132] focus:ring-2 focus:ring-[#0F5132]/20 disabled:opacity-50 dark:border-[#2E2D2B] dark:bg-[#1C1B1A] dark:text-zinc-100 dark:caret-[#45B87E] dark:focus:border-[#45B87E] dark:focus:ring-[#45B87E]/25"
        />
      ))}
    </div>
  );
}
