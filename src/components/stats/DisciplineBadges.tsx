"use client";

import { Award, Flame, ShieldCheck } from "lucide-react";
import { HouseholdOverviewRow } from "@/types/samriddhi";
import { formatINR } from "@/lib/formatters/currency";

export function DisciplineBadges({
  rows,
  isAdmin = true,
  personalActiveDays = 0,
  personalWantsRatio = 0,
  personalExpenseCount = 0,
}: {
  rows: HouseholdOverviewRow[];
  isAdmin?: boolean;
  personalActiveDays?: number;
  personalWantsRatio?: number;
  personalExpenseCount?: number;
}) {
  // Non-admins see ONLY their own personal discipline milestones (never other members' names)
  if (!isAdmin) {
    const personalCards = [
      {
        title: "Logging Streak",
        winner: `${personalActiveDays} days`,
        metric: `${personalExpenseCount} total entries logged`,
        icon: Flame,
        accent: "bg-[#C2410C]/12 text-[#C2410C] dark:bg-[#EA580C]/18 dark:text-[#EA580C]",
      },
      {
        title: "Impulse Discipline",
        winner: `${personalWantsRatio}% Wants`,
        metric: personalWantsRatio <= 30 ? "Healthy ≤ 30% Wants zone" : "Aim to keep Wants ≤ 30%",
        icon: Award,
        accent: "bg-[#0F5132]/10 text-[#0F5132] dark:bg-[#45B87E]/15 dark:text-[#45B87E]",
      },
    ];

    return (
      <section className="rounded-3xl border border-[#E7E5E0] bg-white p-4 shadow-2xs dark:border-[#2E2D2B] dark:bg-[#1C1B1A]">
        <div className="mb-3">
          <h2 className="text-sm font-bold text-zinc-900 dark:text-zinc-100">
            Your Discipline Streaks
          </h2>
          <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
            Personal consistency &amp; impulse control
          </p>
        </div>

        <div className="space-y-2.5">
          {personalCards.map((b) => {
            const Icon = b.icon;
            return (
              <div
                key={b.title}
                className="flex items-center justify-between rounded-2xl bg-[#F8F7F4] px-3.5 py-3 dark:bg-[#121211]"
              >
                <div className="flex items-center gap-3">
                  <div className={`flex h-9 w-9 items-center justify-center rounded-xl ${b.accent}`}>
                    <Icon className="h-4 w-4" />
                  </div>
                  <div>
                    <p className="text-xs font-bold text-zinc-900 dark:text-zinc-100">{b.title}</p>
                    <p className="text-[11px] text-zinc-500 dark:text-zinc-400">{b.metric}</p>
                  </div>
                </div>
                <span className="rounded-full bg-white px-3 py-1 font-mono text-xs font-bold text-zinc-800 shadow-2xs dark:bg-[#1C1B1A] dark:text-zinc-100">
                  {b.winner}
                </span>
              </div>
            );
          })}
        </div>
      </section>
    );
  }

  const realMembers = rows.filter((r) => !r.is_anonymized_aggregate);
  if (realMembers.length === 0) return null;

  const activeRows = realMembers.filter((r) => Number(r.expense_count) > 0);

  const mostConsistent = [...realMembers].sort(
    (a, b) => Number(b.logging_days_count) - Number(a.logging_days_count)
  )[0];

  const lowestImpulse = [...activeRows].sort((a, b) => {
    const ratioA = Number(a.wants_total_inr) / Math.max(1, Number(a.total_spent_inr));
    const ratioB = Number(b.wants_total_inr) / Math.max(1, Number(b.total_spent_inr));
    return ratioA - ratioB;
  })[0];

  const limitedMembers = realMembers.filter((r) => r.has_budget_limit !== false);
  const budgetGuardian = [...(limitedMembers.length > 0 ? limitedMembers : realMembers)].sort(
    (a, b) => {
      const pctA = Number(a.total_spent_inr) / Math.max(1, Number(a.monthly_target_inr));
      const pctB = Number(b.total_spent_inr) / Math.max(1, Number(b.monthly_target_inr));
      return pctA - pctB;
    }
  )[0];

  const badges = [
    {
      title: "Most Consistent Logger",
      winner: mostConsistent?.display_name || "—",
      metric: `${mostConsistent?.logging_days_count || 0} active days`,
      icon: Flame,
      accent: "bg-[#C2410C]/12 text-[#C2410C] dark:bg-[#EA580C]/18 dark:text-[#EA580C]",
    },
    {
      title: "Lowest Impulse Ratio",
      winner: lowestImpulse?.display_name || "Log expenses to unlock",
      metric: lowestImpulse
        ? `${Math.round(
            (Number(lowestImpulse.wants_total_inr) /
              Math.max(1, Number(lowestImpulse.total_spent_inr))) *
              100
          )}% Wants`
        : "0% Wants",
      icon: Award,
      accent: "bg-[#0F5132]/10 text-[#0F5132] dark:bg-[#45B87E]/15 dark:text-[#45B87E]",
    },
    {
      title: "Budget Guardian",
      winner: budgetGuardian?.display_name || "—",
      metric:
        budgetGuardian && budgetGuardian.has_budget_limit !== false
          ? `${formatINR(
              Math.max(
                0,
                Number(budgetGuardian.monthly_target_inr) -
                  Number(budgetGuardian.total_spent_inr)
              )
            )} under target`
          : "Flexible Budget",
      icon: ShieldCheck,
      accent: "bg-sky-700/10 text-sky-700 dark:bg-sky-500/18 dark:text-sky-300",
    },
  ];

  return (
    <section className="rounded-3xl border border-[#E7E5E0] bg-white p-4 shadow-2xs dark:border-[#2E2D2B] dark:bg-[#1C1B1A]">
      <div className="mb-3">
        <h2 className="text-sm font-bold text-zinc-900 dark:text-zinc-100">
          Savings &amp; Discipline Streaks
        </h2>
        <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
          Monthly household leaderboard based on aggregated habits
        </p>
      </div>

      <div className="space-y-2.5">
        {badges.map((b) => {
          const Icon = b.icon;
          return (
            <div
              key={b.title}
              className="flex items-center justify-between rounded-2xl bg-[#F8F7F4] px-3.5 py-3 dark:bg-[#121211]"
            >
              <div className="flex items-center gap-3">
                <div className={`flex h-9 w-9 items-center justify-center rounded-xl ${b.accent}`}>
                  <Icon className="h-4 w-4" />
                </div>
                <div>
                  <p className="text-xs font-bold text-zinc-900 dark:text-zinc-100">{b.title}</p>
                  <p className="text-[11px] text-zinc-500 dark:text-zinc-400">{b.metric}</p>
                </div>
              </div>

              <span className="rounded-full bg-white px-3 py-1 text-xs font-bold text-zinc-800 shadow-2xs dark:bg-[#1C1B1A] dark:text-zinc-100">
                {b.winner}
              </span>
            </div>
          );
        })}
      </div>
    </section>
  );
}
