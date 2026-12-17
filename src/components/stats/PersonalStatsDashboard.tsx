"use client";

import { useMemo, useState } from "react";
import { CalendarRange, TrendingDown, TrendingUp } from "lucide-react";
import {
  ALL_EXPENSE_CATEGORIES,
  CATEGORY_META,
  CurrentMember,
  Expense,
  ExpenseCategory,
  HouseholdOverviewRow,
  normalizeLegacyCategory,
} from "@/types/samriddhi";
import { formatINR, getISTDayKey } from "@/lib/formatters/currency";
import { SpendingVelocityGauge } from "@/components/stats/SpendingVelocityGauge";
import {
  CategorySubsetItem,
  NeedsWantsBreakdown,
} from "@/components/stats/NeedsWantsBreakdown";
import { HouseholdComparisonChart } from "@/components/household/HouseholdComparisonChart";
import { DisciplineBadges } from "@/components/stats/DisciplineBadges";

type PeriodKey = "week" | "month" | "last_month" | "all";

const PERIODS: Array<{ key: PeriodKey; label: string }> = [
  { key: "week", label: "This Week" },
  { key: "month", label: "This Month" },
  { key: "last_month", label: "Last Month" },
  { key: "all", label: "All Time" },
];

function getMonthKey(iso: string): string {
  const d = new Date(iso);
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
  }).format(d);
}

function formatMonthShort(ym: string): string {
  const [y, m] = ym.split("-");
  const d = new Date(Number(y), Number(m) - 1, 1);
  return d.toLocaleDateString("en-IN", { month: "short" });
}

function buildSubsets(list: Expense[], parentTotal: number): CategorySubsetItem[] {
  const map = new Map<ExpenseCategory, number>();
  for (const e of list) {
    const cat = normalizeLegacyCategory(e.category);
    map.set(cat, (map.get(cat) || 0) + Number(e.amount_inr));
  }
  return [...map.entries()]
    .map(([category, amount]) => ({
      category,
      amount,
      pct: parentTotal > 0 ? Math.round((amount / parentTotal) * 100) : 0,
    }))
    .sort((a, b) => b.amount - a.amount);
}

export function PersonalStatsDashboard({
  member,
  expenses,
  overviewRows,
}: {
  member: CurrentMember;
  expenses: Expense[];
  overviewRows: HouseholdOverviewRow[];
}) {
  const [period, setPeriod] = useState<PeriodKey>("month");
  const isAdmin = member.role_slot === "me";

  const stats = useMemo(() => {
    const now = new Date();
    const thisMonthStart = new Date(now.getFullYear(), now.getMonth(), 1);
    const lastMonthStart = new Date(now.getFullYear(), now.getMonth() - 1, 1);
    const weekStart = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
    const prevWeekStart = new Date(now.getTime() - 14 * 24 * 60 * 60 * 1000);

    const inPeriod = (e: Expense) => {
      const dt = new Date(e.spent_at);
      if (period === "week") return dt >= weekStart;
      if (period === "month") return dt >= thisMonthStart;
      if (period === "last_month") return dt >= lastMonthStart && dt < thisMonthStart;
      return true;
    };

    const filtered = expenses.filter(inPeriod);
    const totalSpent = filtered.reduce((s, e) => s + Number(e.amount_inr), 0);
    const needList = filtered.filter((e) => e.need_or_want === "need");
    const wantList = filtered.filter((e) => e.need_or_want === "want");

    const needsTotal = needList.reduce((s, e) => s + Number(e.amount_inr), 0);
    const wantsTotal = wantList.reduce((s, e) => s + Number(e.amount_inr), 0);

    const needSubsets = buildSubsets(needList, needsTotal);
    const wantSubsets = buildSubsets(wantList, wantsTotal);

    const activeDaysCount = new Set(filtered.map((e) => getISTDayKey(e.spent_at))).size;

    let baselineLabel = "";
    let baselineTotal = 0;
    if (period === "month") {
      baselineLabel = "last month";
      baselineTotal = expenses
        .filter((e) => {
          const dt = new Date(e.spent_at);
          return dt >= lastMonthStart && dt < thisMonthStart;
        })
        .reduce((s, e) => s + Number(e.amount_inr), 0);
    } else if (period === "week") {
      baselineLabel = "previous 7 days";
      baselineTotal = expenses
        .filter((e) => {
          const dt = new Date(e.spent_at);
          return dt >= prevWeekStart && dt < weekStart;
        })
        .reduce((s, e) => s + Number(e.amount_inr), 0);
    }

    const catTotals = ALL_EXPENSE_CATEGORIES.map((cat) => {
      const amt = filtered
        .filter((e) => normalizeLegacyCategory(e.category) === cat)
        .reduce((s, e) => s + Number(e.amount_inr), 0);
      return {
        cat,
        amt,
        pct: totalSpent > 0 ? Math.round((amt / totalSpent) * 100) : 0,
      };
    })
      .filter((c) => c.amt > 0)
      .sort((a, b) => b.amt - a.amt);

    const monthBuckets = new Map<string, { needs: number; wants: number; total: number }>();
    for (const e of expenses) {
      const ym = getMonthKey(e.spent_at);
      const cur = monthBuckets.get(ym) || { needs: 0, wants: 0, total: 0 };
      const amt = Number(e.amount_inr);
      cur.total += amt;
      if (e.need_or_want === "want") cur.wants += amt;
      else cur.needs += amt;
      monthBuckets.set(ym, cur);
    }
    const monthlyHistory = [...monthBuckets.entries()]
      .sort(([a], [b]) => a.localeCompare(b))
      .slice(-6)
      .map(([ym, vals]) => ({ ym, label: formatMonthShort(ym), ...vals }));

    const daysInCurrentMonth = new Date(
      now.getFullYear(),
      now.getMonth() + 1,
      0
    ).getDate();
    const daysInLastMonth = new Date(now.getFullYear(), now.getMonth(), 0).getDate();

    const elapsedDays =
      period === "week"
        ? 7
        : period === "month"
        ? now.getDate()
        : period === "last_month"
        ? daysInLastMonth
        : Math.max(1, activeDaysCount);

    return {
      filtered,
      totalSpent,
      needsTotal,
      wantsTotal,
      needSubsets,
      wantSubsets,
      activeDaysCount,
      baselineLabel,
      baselineTotal,
      catTotals,
      monthlyHistory,
      elapsedDays,
      daysInCurrentMonth,
    };
  }, [expenses, period]);

  const householdNeeds = overviewRows.reduce((s, r) => s + Number(r.needs_total_inr), 0);
  const householdWants = overviewRows.reduce((s, r) => s + Number(r.wants_total_inr), 0);

  const periodLabel = PERIODS.find((p) => p.key === period)?.label || "This Month";
  const maxHistory = Math.max(1, ...stats.monthlyHistory.map((m) => m.total));

  const deltaInr = stats.baselineTotal > 0 ? stats.totalSpent - stats.baselineTotal : null;
  const deltaPct =
    stats.baselineTotal > 0
      ? Math.round(((stats.totalSpent - stats.baselineTotal) / stats.baselineTotal) * 100)
      : null;

  return (
    <div className="space-y-4 pb-6">
      {/* Period Switcher */}
      <div className="grid grid-cols-4 gap-1 rounded-2xl border border-[#E7E5E0] bg-white p-1 dark:border-[#2E2D2B] dark:bg-[#1C1B1A]">
        {PERIODS.map((p) => (
          <button
            key={p.key}
            type="button"
            onClick={() => setPeriod(p.key)}
            className={`rounded-xl py-2 text-[11px] font-semibold transition ${
              period === p.key
                ? "bg-[#0F5132] text-white shadow-2xs dark:bg-[#1F7A4D]"
                : "text-zinc-500 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-200"
            }`}
          >
            {p.label}
          </button>
        ))}
      </div>

      {/* Baseline Comparison / Starter Card */}
      {expenses.length === 0 ? (
        <div className="rounded-3xl border border-dashed border-[#E7E5E0] bg-white/70 p-6 text-center dark:border-[#2E2D2B] dark:bg-[#1C1B1A]/60">
          <CalendarRange className="mx-auto h-6 w-6 text-[#0F5132] dark:text-[#45B87E]" />
          <p className="mt-2 text-sm font-semibold text-zinc-900 dark:text-zinc-100">
            Your Historical Baseline Starts Today
          </p>
          <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">
            Log expenses on your Ledger tab—Samriddhi automatically builds your weekly, monthly, and multi-month trends as days accumulate.
          </p>
        </div>
      ) : (
        stats.baselineLabel && (
          <div className="flex items-center justify-between rounded-2xl border border-[#E7E5E0] bg-white px-4 py-3 text-xs dark:border-[#2E2D2B] dark:bg-[#1C1B1A]">
            <span className="text-zinc-600 dark:text-zinc-300">
              {deltaInr !== null ? (
                <>
                  {deltaInr <= 0 ? "Spending down" : "Spending up"} vs. {stats.baselineLabel} (
                  {formatINR(stats.baselineTotal)})
                </>
              ) : (
                <>Building baseline — keep logging to compare against {stats.baselineLabel}</>
              )}
            </span>
            {deltaPct !== null && (
              <span
                className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 font-mono font-bold ${
                  deltaPct <= 0
                    ? "bg-[#0F5132]/10 text-[#0F5132] dark:bg-[#45B87E]/15 dark:text-[#45B87E]"
                    : "bg-[#C2410C]/10 text-[#C2410C] dark:bg-[#EA580C]/15 dark:text-orange-300"
                }`}
              >
                {deltaPct <= 0 ? (
                  <TrendingDown className="h-3 w-3" />
                ) : (
                  <TrendingUp className="h-3 w-3" />
                )}
                {deltaPct > 0 ? `+${deltaPct}%` : `${deltaPct}%`}
              </span>
            )}
          </div>
        )
      )}

      {/* Adaptive Spending Velocity / Burn Rate */}
      <SpendingVelocityGauge
        periodSpentInr={stats.totalSpent}
        monthlyTargetInr={member.monthly_target_inr}
        hasBudgetLimit={member.has_budget_limit}
        activeDaysCount={stats.activeDaysCount}
        elapsedDays={stats.elapsedDays}
        daysInPeriod={stats.daysInCurrentMonth}
        periodLabel={periodLabel}
        isCurrentMonth={period === "month"}
      />

      {/* Needs vs Wants + Nested Subsets */}
      <NeedsWantsBreakdown
        personalNeedsInr={stats.needsTotal}
        personalWantsInr={stats.wantsTotal}
        householdNeedsInr={householdNeeds}
        householdWantsInr={householdWants}
        needSubsets={stats.needSubsets}
        wantSubsets={stats.wantSubsets}
      />

      {/* Personal Category Breakdown for Selected Period */}
      {stats.catTotals.length > 0 && (
        <section className="rounded-3xl border border-[#E7E5E0] bg-white p-4 shadow-2xs dark:border-[#2E2D2B] dark:bg-[#1C1B1A]">
          <h2 className="mb-3 text-sm font-bold text-zinc-900 dark:text-zinc-100">
            {periodLabel} by Category
          </h2>
          <div className="space-y-2.5">
            {stats.catTotals.map(({ cat, amt, pct }) => (
              <div key={cat} className="space-y-1">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-zinc-700 dark:text-zinc-300">
                    {CATEGORY_META[cat].label}
                  </span>
                  <span className="font-mono text-zinc-900 dark:text-zinc-100">
                    {formatINR(amt)} <span className="text-zinc-400">({pct}%)</span>
                  </span>
                </div>
                <div className="h-2 w-full overflow-hidden rounded-full bg-[#F1EFEA] dark:bg-[#262523]">
                  <div
                    className="h-full rounded-full"
                    style={{
                      width: `${Math.max(4, pct)}%`,
                      backgroundColor: CATEGORY_META[cat].color,
                    }}
                  />
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Multi-Month Historical Trend */}
      {stats.monthlyHistory.length > 0 && (
        <section className="rounded-3xl border border-[#E7E5E0] bg-white p-4 shadow-2xs dark:border-[#2E2D2B] dark:bg-[#1C1B1A]">
          <div className="mb-3">
            <h2 className="text-sm font-bold text-zinc-900 dark:text-zinc-100">
              Your Monthly Trend
            </h2>
            <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
              Needs (green) vs. Wants (terracotta) across months
            </p>
          </div>

          <div className="grid grid-cols-6 items-end gap-2 pt-2">
            {stats.monthlyHistory.map((m) => {
              const barPct = Math.max(8, Math.round((m.total / maxHistory) * 100));
              const needsPct = m.total > 0 ? Math.round((m.needs / m.total) * 100) : 0;
              const wantsPct = m.total > 0 ? 100 - needsPct : 0;
              return (
                <div key={m.ym} className="flex flex-col items-center gap-1.5">
                  <span className="font-mono text-[9px] font-semibold text-zinc-500">
                    {m.total >= 1000
                      ? `₹${(m.total / 1000).toFixed(1)}k`
                      : `₹${Math.round(m.total)}`}
                  </span>
                  <div className="flex h-24 w-6 items-end overflow-hidden rounded-lg bg-[#F1EFEA] dark:bg-[#262523]">
                    <div
                      className="flex w-full flex-col-reverse overflow-hidden rounded-lg"
                      style={{ height: `${barPct}%` }}
                    >
                      <div
                        className="w-full bg-[#0F5132] dark:bg-[#45B87E]"
                        style={{ height: `${needsPct}%` }}
                      />
                      <div
                        className="w-full bg-[#C2410C] dark:bg-[#EA580C]"
                        style={{ height: `${wantsPct}%` }}
                      />
                    </div>
                  </div>
                  <span className="text-[10px] font-semibold text-zinc-600 dark:text-zinc-400">
                    {m.label}
                  </span>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* Household Comparison */}
      <HouseholdComparisonChart rows={overviewRows} isAdmin={isAdmin} />

      {/* Discipline Badges */}
      <DisciplineBadges
        rows={overviewRows}
        isAdmin={isAdmin}
        personalActiveDays={stats.activeDaysCount}
        personalWantsRatio={
          stats.totalSpent > 0
            ? Math.round((stats.wantsTotal / stats.totalSpent) * 100)
            : 0
        }
        personalExpenseCount={stats.filtered.length}
      />
    </div>
  );
}
