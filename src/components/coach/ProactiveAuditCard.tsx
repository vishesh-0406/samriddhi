"use client";

import { AlertTriangle, ShieldCheck, TrendingDown } from "lucide-react";
import { ProactiveAuditSummary } from "@/lib/ai/financial-auditor";
import { formatINR } from "@/lib/formatters/currency";

export function ProactiveAuditCard({
  audit,
  onAskQuestion,
}: {
  audit: ProactiveAuditSummary;
  onAskQuestion: (prompt: string) => void;
}) {
  return (
    <section className="rounded-3xl border border-[#E7E5E0] bg-white p-4 shadow-2xs dark:border-[#2E2D2B] dark:bg-[#1C1B1A]">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#C2410C]/12 text-[#C2410C] dark:bg-[#EA580C]/18 dark:text-[#EA580C]">
            <TrendingDown className="h-4 w-4" />
          </div>
          <div>
            <h2 className="text-sm font-bold text-zinc-900 dark:text-zinc-100">
              Kautilya&apos;s Proactive Audit
            </h2>
            <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
              Scoped strictly to your private ledger
            </p>
          </div>
        </div>

        {audit.weeklyCutbackTargetInr > 0 && (
          <div className="rounded-full bg-[#0F5132]/10 px-2.5 py-1 text-[11px] font-bold text-[#0F5132] dark:bg-[#45B87E]/15 dark:text-[#45B87E]">
            Cut {formatINR(audit.weeklyCutbackTargetInr)}/wk
          </div>
        )}
      </div>

      {audit.flaggedLeaks.length === 0 ? (
        <div className="mt-3 flex items-center gap-2 rounded-2xl bg-[#0F5132]/8 p-3 text-xs text-[#0F5132] dark:bg-[#45B87E]/12 dark:text-[#45B87E]">
          <ShieldCheck className="h-4 w-4 shrink-0" />
          <span>No major impulse leaks flagged yet this month. Keep logging consistently!</span>
        </div>
      ) : (
        <div className="mt-3 space-y-2">
          {audit.flaggedLeaks.slice(0, 3).map((leak, idx) => (
            <div
              key={idx}
              className="flex items-start justify-between gap-2 rounded-2xl bg-[#F8F7F4] px-3 py-2.5 dark:bg-[#121211]"
            >
              <div className="flex items-start gap-2">
                <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#C2410C] dark:text-[#EA580C]" />
                <div>
                  <p className="text-xs font-semibold text-zinc-800 dark:text-zinc-200">
                    {leak.label}
                  </p>
                  <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
                    {leak.reason}
                  </p>
                </div>
              </div>
              <span className="shrink-0 font-mono text-xs font-bold text-rose-600 dark:text-rose-400">
                {formatINR(leak.amount_inr)}
              </span>
            </div>
          ))}
        </div>
      )}

      {/* Quick Coach Prompts */}
      <div className="mt-3 flex flex-wrap gap-1.5">
        {[
          "Where am I wasting money?",
          "Analyze my savings & asset mix",
          "How much did I spend on travel this week?",
          "Give me a weekly ₹ cutback plan",
        ].map((q) => (
          <button
            key={q}
            type="button"
            onClick={() => onAskQuestion(q)}
            className="rounded-full border border-[#E7E5E0] bg-[#F8F7F4] px-2.5 py-1 text-[11px] font-medium text-zinc-700 transition hover:border-[#0F5132] hover:text-[#0F5132] dark:border-[#2E2D2B] dark:bg-[#121211] dark:text-zinc-300 dark:hover:border-[#45B87E]"
          >
            {q}
          </button>
        ))}
      </div>
    </section>
  );
}
