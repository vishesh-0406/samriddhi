"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ArrowLeft, Clock, Eye } from "lucide-react";

export function ReadOnlyBanner({
  targetName,
  expiresAt,
}: {
  targetName: string;
  expiresAt: string;
}) {
  const [secondsLeft, setSecondsLeft] = useState(() =>
    Math.max(0, Math.floor((new Date(expiresAt).getTime() - Date.now()) / 1000))
  );

  useEffect(() => {
    const timer = setInterval(() => {
      setSecondsLeft(
        Math.max(0, Math.floor((new Date(expiresAt).getTime() - Date.now()) / 1000))
      );
    }, 1000);
    return () => clearInterval(timer);
  }, [expiresAt]);

  const mins = Math.floor(secondsLeft / 60);
  const secs = secondsLeft % 60;

  return (
    <div className="space-y-3">
      <Link
        href="/household"
        className="inline-flex items-center gap-1.5 text-xs font-semibold text-zinc-500 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100"
      >
        <ArrowLeft className="h-3.5 w-3.5" />
        Back to Household Overview
      </Link>

      <div className="flex items-center justify-between rounded-2xl border border-[#0F5132]/30 bg-[#0F5132]/8 px-4 py-3 dark:border-[#45B87E]/30 dark:bg-[#45B87E]/10">
        <div className="flex items-center gap-2">
          <Eye className="h-4 w-4 text-[#0F5132] dark:text-[#45B87E]" />
          <div>
            <p className="text-xs font-bold text-zinc-900 dark:text-zinc-100">
              Inspecting {targetName}&apos;s Ledger (Read-Only)
            </p>
            <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
              OTP-verified temporary view — editing &amp; deleting disabled
            </p>
          </div>
        </div>

        <div className="inline-flex items-center gap-1 rounded-full bg-white px-2.5 py-1 font-mono text-xs font-semibold text-[#0F5132] dark:bg-[#1C1B1A] dark:text-[#45B87E]">
          <Clock className="h-3 w-3" />
          {mins}:{String(secs).padStart(2, "0")}
        </div>
      </div>
    </div>
  );
}
