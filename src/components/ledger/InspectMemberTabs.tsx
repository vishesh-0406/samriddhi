"use client";

import { useState } from "react";
import { PiggyBank, Wallet } from "lucide-react";
import { CurrentMember, Expense, SavingsEntry } from "@/types/samriddhi";
import { formatINR } from "@/lib/formatters/currency";
import { DayGroupedFeed } from "@/components/ledger/DayGroupedFeed";
import { SavingsWorkspace } from "@/components/savings/SavingsWorkspace";

export function InspectMemberTabs({
  targetMember,
  expenses,
  savings,
}: {
  targetMember: CurrentMember;
  expenses: Expense[];
  savings: SavingsEntry[];
}) {
  const [tab, setTab] = useState<"expenses" | "savings">("expenses");
  const totalExpenses = expenses.reduce((s, e) => s + Number(e.amount_inr), 0);

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-1.5 rounded-2xl border border-[#E7E5E0] bg-white p-1 dark:border-[#2E2D2B] dark:bg-[#1C1B1A]">
        <button
          type="button"
          onClick={() => setTab("expenses")}
          className={`flex items-center justify-center gap-1.5 rounded-xl py-2 text-xs font-semibold transition ${
            tab === "expenses"
              ? "bg-[#0F5132] text-white dark:bg-[#1F7A4D]"
              : "text-zinc-500 dark:text-zinc-400"
          }`}
        >
          <Wallet className="h-3.5 w-3.5" />
          Expenses ({expenses.length})
        </button>
        <button
          type="button"
          onClick={() => setTab("savings")}
          className={`flex items-center justify-center gap-1.5 rounded-xl py-2 text-xs font-semibold transition ${
            tab === "savings"
              ? "bg-[#0F5132] text-white dark:bg-[#1F7A4D]"
              : "text-zinc-500 dark:text-zinc-400"
          }`}
        >
          <PiggyBank className="h-3.5 w-3.5" />
          Savings ({savings.length})
        </button>
      </div>

      {tab === "expenses" ? (
        <>
          <div className="rounded-2xl border border-[#E7E5E0] bg-white p-4 dark:border-[#2E2D2B] dark:bg-[#1C1B1A]">
            <span className="text-xs text-zinc-500 dark:text-zinc-400">
              Total Logged ({expenses.length} entries)
            </span>
            <div className="mt-0.5 font-mono text-2xl font-bold text-zinc-900 dark:text-zinc-100">
              {formatINR(totalExpenses)}
            </div>
          </div>

          <DayGroupedFeed expenses={expenses} readOnly />
        </>
      ) : (
        <SavingsWorkspace
          member={targetMember}
          initialSavings={savings}
          expenses={expenses}
          readOnly
        />
      )}
    </div>
  );
}
