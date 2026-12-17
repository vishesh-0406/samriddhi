"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  CheckCircle2,
  Infinity as InfinityIcon,
  Lock,
  Pencil,
  PiggyBank,
  Plus,
  RotateCcw,
  ShieldCheck,
  Trash2,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import {
  CurrentMember,
  Expense,
  SAVINGS_BUCKET_META,
  SavingsBucket,
  SavingsEntry,
} from "@/types/samriddhi";
import { formatINR, formatISTDateShort } from "@/lib/formatters/currency";
import { SavingsBucketIcon } from "@/components/savings/SavingsBucketIcon";
import { SavingsEntryDrawer } from "@/components/savings/SavingsEntryDrawer";

interface SavingsWorkspaceProps {
  member: CurrentMember;
  initialSavings: SavingsEntry[];
  expenses: Expense[];
  readOnly?: boolean;
}

const ALL_BUCKETS: SavingsBucket[] = [
  "stocks_mf",
  "gold",
  "fd_corpus",
  "emergency",
  "budget_surplus",
  "other",
];

const SAVINGS_COLUMNS =
  "id, household_id, member_id, amount_inr, bucket, title, note, surplus_month, saved_at, created_at, updated_at";

function getISTYearMonth(iso: string): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
  }).format(new Date(iso)); // YYYY-MM
}

function formatYearMonthLabel(ym: string): string {
  const [y, m] = ym.split("-");
  const d = new Date(Number(y), Number(m) - 1, 1);
  return d.toLocaleDateString("en-IN", { month: "short", year: "numeric" });
}

export function SavingsWorkspace({
  member,
  initialSavings,
  expenses,
  readOnly = false,
}: SavingsWorkspaceProps) {
  const router = useRouter();
  const [entries, setEntries] = useState<SavingsEntry[]>(initialSavings);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [editingEntry, setEditingEntry] = useState<SavingsEntry | null>(null);
  const [saving, setSaving] = useState(false);
  const [lockingMonth, setLockingMonth] = useState<string | null>(null);
  const [revokingId, setRevokingId] = useState<string | null>(null);
  const [toast, setToast] = useState<{
    text: string;
    tone: "success" | "info" | "error";
  } | null>(null);

  const showToast = useCallback(
    (text: string, tone: "success" | "info" | "error" = "success") => {
      setToast({ text, tone });
      setTimeout(() => setToast(null), 2800);
    },
    []
  );

  const refreshSavingsFromDb = useCallback(async () => {
    const supabase = createClient();
    const { data, error } = await supabase
      .from("savings_entries")
      .select(SAVINGS_COLUMNS)
      .eq("member_id", member.id)
      .order("saved_at", { ascending: false })
      .limit(500);

    if (!error && data) {
      setEntries(data as SavingsEntry[]);
    }
  }, [member.id]);

  // Always hydrate fresh savings entries on mount so prefetched router payloads never show stale ₹0
  useEffect(() => {
    if (readOnly) return;
    let active = true;
    const supabase = createClient();
    supabase
      .from("savings_entries")
      .select(SAVINGS_COLUMNS)
      .eq("member_id", member.id)
      .order("saved_at", { ascending: false })
      .limit(500)
      .then(({ data, error }) => {
        if (active && !error && data) {
          setEntries(data as SavingsEntry[]);
        }
      });
    return () => {
      active = false;
    };
  }, [member.id, readOnly]);

  const currentMonthKey = getISTYearMonth(new Date().toISOString());

  const analytics = useMemo(() => {
    const totalCumulative = entries.reduce((s, e) => s + Number(e.amount_inr), 0);
    const surplusSavedTotal = entries
      .filter((e) => e.bucket === "budget_surplus")
      .reduce((s, e) => s + Number(e.amount_inr), 0);
    const investedWealthTotal = totalCumulative - surplusSavedTotal;

    const expenseByMonth = new Map<string, number>();
    for (const exp of expenses) {
      const ym = getISTYearMonth(exp.spent_at);
      expenseByMonth.set(ym, (expenseByMonth.get(ym) || 0) + Number(exp.amount_inr));
    }

    const thisMonthSpent = expenseByMonth.get(currentMonthKey) || 0;
    const currentMonthProjectedSurplus = member.has_budget_limit
      ? Math.max(0, member.monthly_target_inr - thisMonthSpent)
      : 0;

    const lockedEntryByMonth = new Map<string, SavingsEntry>();
    for (const e of entries) {
      if (e.bucket === "budget_surplus" && e.surplus_month) {
        lockedEntryByMonth.set(e.surplus_month, e);
      }
    }

    const historicalSurpluses = member.has_budget_limit
      ? [...expenseByMonth.entries()]
          .filter(([ym, spent]) => ym < currentMonthKey && spent < member.monthly_target_inr)
          .sort(([a], [b]) => b.localeCompare(a))
          .slice(0, 6)
          .map(([ym, spent]) => ({
            ym,
            label: formatYearMonthLabel(ym),
            spent,
            surplus: Math.max(0, member.monthly_target_inr - spent),
            lockedEntry: lockedEntryByMonth.get(ym) || null,
          }))
      : [];

    const thisMonthSavedEntries = entries
      .filter((e) => getISTYearMonth(e.saved_at) === currentMonthKey)
      .reduce((s, e) => s + Number(e.amount_inr), 0);

    const effectiveThisMonthSavings =
      thisMonthSavedEntries +
      (lockedEntryByMonth.has(currentMonthKey) ? 0 : currentMonthProjectedSurplus);
    const totalFlow = thisMonthSpent + effectiveThisMonthSavings;
    const savingsRatePct =
      totalFlow > 0 ? Math.round((effectiveThisMonthSavings / totalFlow) * 100) : 0;

    const allocationRows = ALL_BUCKETS.map((b) => {
      const amt = entries
        .filter((e) => e.bucket === b)
        .reduce((s, e) => s + Number(e.amount_inr), 0);
      return {
        bucket: b,
        amount: amt,
        pct: totalCumulative > 0 ? Math.round((amt / totalCumulative) * 100) : 0,
      };
    })
      .filter((r) => r.amount > 0)
      .sort((a, b) => b.amount - a.amount);

    return {
      totalCumulative,
      surplusSavedTotal,
      investedWealthTotal,
      thisMonthSpent,
      currentMonthProjectedSurplus,
      lockedCurrentEntry: lockedEntryByMonth.get(currentMonthKey) || null,
      historicalSurpluses,
      savingsRatePct,
      allocationRows,
    };
  }, [entries, expenses, currentMonthKey, member.has_budget_limit, member.monthly_target_inr]);

  const handleSaveEntry = async (payload: {
    id?: string;
    amount_inr: number;
    bucket: SavingsBucket;
    title: string;
    note: string | null;
    saved_at: string;
  }) => {
    if (readOnly) return;
    setSaving(true);
    try {
      const supabase = createClient();
      if (payload.id) {
        const { data, error } = await supabase
          .from("savings_entries")
          .update({
            amount_inr: payload.amount_inr,
            bucket: payload.bucket,
            title: payload.title,
            note: payload.note,
            saved_at: payload.saved_at,
          })
          .eq("id", payload.id)
          .select(SAVINGS_COLUMNS)
          .single();

        if (error || !data) {
          showToast(error?.message || "Failed to update saving", "error");
          return;
        }
        setEntries((prev) =>
          prev
            .map((e) => (e.id === payload.id ? (data as SavingsEntry) : e))
            .sort(
              (a, b) =>
                new Date(b.saved_at).getTime() - new Date(a.saved_at).getTime()
            )
        );
        router.refresh();
        showToast("Saving updated");
      } else {
        const { data, error } = await supabase
          .from("savings_entries")
          .insert({
            household_id: member.household_id,
            member_id: member.id,
            amount_inr: payload.amount_inr,
            bucket: payload.bucket,
            title: payload.title,
            note: payload.note,
            saved_at: payload.saved_at,
          })
          .select(SAVINGS_COLUMNS)
          .single();

        if (error || !data) {
          showToast(error?.message || "Failed to log saving", "error");
          return;
        }
        setEntries((prev) =>
          [data as SavingsEntry, ...prev].sort(
            (a, b) =>
              new Date(b.saved_at).getTime() - new Date(a.saved_at).getTime()
          )
        );
        router.refresh();
        showToast(`Saved ${formatINR(payload.amount_inr, true)}`);
      }
      setDrawerOpen(false);
      setEditingEntry(null);
    } finally {
      setSaving(false);
    }
  };

  const handleLockSurplus = async (ym: string, amountInr: number) => {
    if (readOnly || amountInr <= 0) return;
    setLockingMonth(ym);
    try {
      const supabase = createClient();
      const label = formatYearMonthLabel(ym);
      const { data, error } = await supabase
        .from("savings_entries")
        .insert({
          household_id: member.household_id,
          member_id: member.id,
          amount_inr: amountInr,
          bucket: "budget_surplus",
          title: `${label} Budget Surplus`,
          note: `Unspent balance from ${formatINR(member.monthly_target_inr)} target`,
          surplus_month: ym,
          saved_at: new Date().toISOString(),
        })
        .select(SAVINGS_COLUMNS)
        .single();

      if (error) {
        if (error.code === "23505" || error.message.includes("idx_savings_unique_surplus_month")) {
          await refreshSavingsFromDb();
          router.refresh();
          showToast("This month's surplus is already rolled over.", "info");
          return;
        }
        showToast(error.message || "Could not lock surplus", "error");
        return;
      }

      if (data) {
        setEntries((prev) => [data as SavingsEntry, ...prev]);
        router.refresh();
        showToast(`Locked ${formatINR(amountInr)} surplus into Savings`);
      }
    } finally {
      setLockingMonth(null);
    }
  };

  const handleDeleteOrRevokeEntry = async (id: string, isRevoke = false) => {
    if (readOnly) return;
    setRevokingId(id);
    try {
      const supabase = createClient();
      const { error } = await supabase
        .from("savings_entries")
        .delete()
        .eq("id", id)
        .eq("member_id", member.id);

      if (error) {
        showToast(error.message || "Failed to remove entry", "error");
        return;
      }
      setEntries((prev) => prev.filter((e) => e.id !== id));
      router.refresh();
      showToast(isRevoke ? "Rollover revoked" : "Entry deleted");
    } finally {
      setRevokingId(null);
    }
  };

  return (
    <div className="space-y-4 pb-8">
      {toast && (
        <div
          className={`fixed left-1/2 top-16 z-50 -translate-x-1/2 rounded-full px-4 py-2 text-xs font-semibold text-white shadow-lg ${
            toast.tone === "error"
              ? "bg-rose-600"
              : toast.tone === "info"
              ? "bg-zinc-800 dark:bg-zinc-700"
              : "bg-zinc-900 dark:bg-[#1F7A4D]"
          }`}
        >
          {toast.text}
        </div>
      )}

      {/* Top Cumulative Wealth Summary Card */}
      <section className="rounded-3xl border border-[#E7E5E0] bg-white p-4 shadow-2xs dark:border-[#2E2D2B] dark:bg-[#1C1B1A]">
        <div className="flex items-start justify-between">
          <div>
            <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#0F5132] dark:text-[#45B87E]">
              <ShieldCheck className="h-3.5 w-3.5" />
              {readOnly ? `${member.display_name}'s Savings Vault` : "Private Savings & Wealth Vault"}
            </span>
            <div className="mt-1 font-mono text-2xl font-bold tracking-tight text-zinc-900 dark:text-zinc-100">
              {formatINR(analytics.totalCumulative)}
            </div>
            <p className="text-xs text-zinc-500 dark:text-zinc-400">
              Total cumulative savings &amp; investments
            </p>
          </div>
          <span className="rounded-full bg-[#0F5132]/10 px-2.5 py-1 font-mono text-xs font-bold text-[#0F5132] dark:bg-[#45B87E]/15 dark:text-[#45B87E]">
            {analytics.savingsRatePct}% Rate
          </span>
        </div>

        <div className="mt-3 grid grid-cols-2 gap-2">
          <div className="rounded-2xl bg-[#F8F7F4] p-3 dark:bg-[#121211]">
            <span className="text-[10px] font-semibold uppercase tracking-wider text-zinc-500">
              Budget Surplus Saved
            </span>
            <div className="mt-0.5 font-mono text-sm font-bold text-[#0F5132] dark:text-[#45B87E]">
              {formatINR(analytics.surplusSavedTotal)}
            </div>
          </div>
          <div className="rounded-2xl bg-[#F8F7F4] p-3 dark:bg-[#121211]">
            <span className="text-[10px] font-semibold uppercase tracking-wider text-zinc-500">
              Invested Wealth
            </span>
            <div className="mt-0.5 font-mono text-sm font-bold text-zinc-900 dark:text-zinc-100">
              {formatINR(analytics.investedWealthTotal)}
            </div>
          </div>
        </div>

        {!readOnly && (
          <button
            type="button"
            onClick={() => {
              setEditingEntry(null);
              setDrawerOpen(true);
            }}
            className="mt-3 flex w-full items-center justify-center gap-1.5 rounded-2xl bg-[#0F5132] py-3 text-sm font-semibold text-white shadow-2xs transition hover:bg-[#0B3E26] active:scale-[0.99] dark:bg-[#1F7A4D] dark:hover:bg-[#19643F]"
          >
            <Plus className="h-4 w-4" />
            Log Saving / Investment
          </button>
        )}
      </section>

      {/* Pillar 1: Auto-Calculated Budget Surplus */}
      <section className="rounded-3xl border border-[#E7E5E0] bg-white p-4 shadow-2xs dark:border-[#2E2D2B] dark:bg-[#1C1B1A]">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <PiggyBank className="h-4 w-4 text-[#0F5132] dark:text-[#45B87E]" />
            <h2 className="text-sm font-bold text-zinc-900 dark:text-zinc-100">
              Auto-Calculated Budget Surplus
            </h2>
          </div>
          {!member.has_budget_limit && (
            <span className="inline-flex items-center gap-1 rounded-full bg-[#F1EFEA] px-2 py-0.5 text-[10px] font-semibold text-zinc-600 dark:bg-[#262523] dark:text-zinc-300">
              <InfinityIcon className="h-3 w-3" />
              No Limit
            </span>
          )}
        </div>

        {!member.has_budget_limit ? (
          <p className="mt-2 rounded-2xl bg-[#F8F7F4] p-3 text-xs text-zinc-600 dark:bg-[#121211] dark:text-zinc-400">
            No Limit active — set a monthly target (tap your profile icon above) to auto-track budget surplus. Manual savings &amp; investment logging remains fully active.
          </p>
        ) : (
          <div className="mt-3 space-y-2.5">
            {/* Current Month Projected Surplus */}
            <div className="flex items-center justify-between gap-3 rounded-2xl bg-[#F8F7F4] p-3.5 dark:bg-[#121211]">
              <div>
                <p className="text-xs font-semibold text-zinc-800 dark:text-zinc-200">
                  {formatYearMonthLabel(currentMonthKey)} Projected Surplus
                </p>
                <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
                  {formatINR(member.monthly_target_inr)} target − {formatINR(analytics.thisMonthSpent)} spent
                </p>
              </div>

              <div className="text-right">
                {analytics.lockedCurrentEntry ? (
                  <div className="flex flex-col items-end gap-1">
                    <span className="inline-flex items-center gap-1 font-mono text-xs font-bold text-[#0F5132] dark:text-[#45B87E]">
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      Rolled Over ({formatINR(Number(analytics.lockedCurrentEntry.amount_inr))})
                    </span>
                    {!readOnly && (
                      <button
                        type="button"
                        disabled={revokingId === analytics.lockedCurrentEntry.id}
                        onClick={() =>
                          handleDeleteOrRevokeEntry(analytics.lockedCurrentEntry!.id, true)
                        }
                        className="inline-flex items-center gap-1 rounded-lg border border-rose-500/30 bg-rose-500/10 px-2.5 py-1 text-[10px] font-semibold text-rose-600 transition hover:bg-rose-500/15 disabled:opacity-50 dark:text-rose-400"
                      >
                        <RotateCcw className="h-2.5 w-2.5" />
                        {revokingId === analytics.lockedCurrentEntry.id
                          ? "Revoking..."
                          : "Revoke / Undo"}
                      </button>
                    )}
                  </div>
                ) : (
                  <>
                    <div className="font-mono text-base font-bold text-[#0F5132] dark:text-[#45B87E]">
                      {formatINR(analytics.currentMonthProjectedSurplus)}
                    </div>
                    {!readOnly && analytics.currentMonthProjectedSurplus > 0 && (
                      <button
                        type="button"
                        disabled={lockingMonth === currentMonthKey}
                        onClick={() =>
                          handleLockSurplus(
                            currentMonthKey,
                            analytics.currentMonthProjectedSurplus
                          )
                        }
                        className="mt-1 inline-flex items-center gap-1 rounded-lg bg-[#0F5132] px-2.5 py-1 text-[10px] font-semibold text-white transition hover:bg-[#0B3E26] disabled:opacity-50 dark:bg-[#1F7A4D]"
                      >
                        <Lock className="h-2.5 w-2.5" />
                        {lockingMonth === currentMonthKey ? "Locking..." : "Roll Over"}
                      </button>
                    )}
                  </>
                )}
              </div>
            </div>

            {/* Historical Monthly Surpluses */}
            {analytics.historicalSurpluses.length > 0 && (
              <div className="space-y-1.5 border-t border-[#E7E5E0] pt-2.5 dark:border-[#2E2D2B]">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                  Past Months Under Target
                </p>
                {analytics.historicalSurpluses.map((h) => (
                  <div
                    key={h.ym}
                    className="flex items-center justify-between rounded-xl bg-[#F8F7F4] px-3 py-2 text-xs dark:bg-[#121211]"
                  >
                    <div>
                      <span className="font-semibold text-zinc-800 dark:text-zinc-200">
                        {h.label}
                      </span>
                      <span className="ml-2 text-[11px] text-zinc-500">
                        spent {formatINR(h.spent)}
                      </span>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="font-mono font-bold text-[#0F5132] dark:text-[#45B87E]">
                        +{formatINR(h.lockedEntry ? Number(h.lockedEntry.amount_inr) : h.surplus)}
                      </span>
                      {h.lockedEntry ? (
                        <div className="flex items-center gap-1.5">
                          <CheckCircle2 className="h-4 w-4 text-[#0F5132] dark:text-[#45B87E]" />
                          {!readOnly && (
                            <button
                              type="button"
                              disabled={revokingId === h.lockedEntry.id}
                              onClick={() => handleDeleteOrRevokeEntry(h.lockedEntry!.id, true)}
                              className="rounded-lg border border-rose-500/30 bg-rose-500/10 px-2 py-0.5 text-[10px] font-semibold text-rose-600 dark:text-rose-400"
                            >
                              Undo
                            </button>
                          )}
                        </div>
                      ) : (
                        !readOnly && (
                          <button
                            type="button"
                            disabled={lockingMonth === h.ym}
                            onClick={() => handleLockSurplus(h.ym, h.surplus)}
                            className="rounded-lg border border-[#E7E5E0] bg-white px-2 py-0.5 text-[10px] font-semibold text-zinc-700 hover:border-[#0F5132] dark:border-[#2E2D2B] dark:bg-[#1C1B1A] dark:text-zinc-200"
                          >
                            Lock
                          </button>
                        )
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </section>

      {/* Allocation Breakdown */}
      {analytics.allocationRows.length > 0 && (
        <section className="rounded-3xl border border-[#E7E5E0] bg-white p-4 shadow-2xs dark:border-[#2E2D2B] dark:bg-[#1C1B1A]">
          <h2 className="mb-3 text-sm font-bold text-zinc-900 dark:text-zinc-100">
            Wealth Allocation Mix
          </h2>
          <div className="space-y-2.5">
            {analytics.allocationRows.map((row) => {
              const meta = SAVINGS_BUCKET_META[row.bucket];
              return (
                <div key={row.bucket} className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-zinc-700 dark:text-zinc-300">
                      {meta.shortLabel}
                    </span>
                    <span className="font-mono text-zinc-900 dark:text-zinc-100">
                      {formatINR(row.amount)} <span className="text-zinc-400">({row.pct}%)</span>
                    </span>
                  </div>
                  <div className="h-2 w-full overflow-hidden rounded-full bg-[#F1EFEA] dark:bg-[#262523]">
                    <div
                      className="h-full rounded-full transition-all duration-300"
                      style={{
                        width: `${Math.max(4, row.pct)}%`,
                        backgroundColor: meta.color,
                      }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* Chronological Savings History Feed */}
      <section className="space-y-2.5">
        <h2 className="px-1 text-xs font-bold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
          Savings &amp; Investment History ({entries.length})
        </h2>

        {entries.length === 0 ? (
          <div className="rounded-3xl border border-dashed border-[#E7E5E0] bg-white/70 px-5 py-10 text-center dark:border-[#2E2D2B] dark:bg-[#1C1B1A]/60">
            <p className="text-sm font-semibold text-zinc-700 dark:text-zinc-300">
              No savings entries yet
            </p>
            <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">
              {readOnly
                ? "This member has not logged any savings entries yet."
                : "Log a SIP, Gold Scheme, FD, Emergency fund, or lock your monthly budget surplus."}
            </p>
          </div>
        ) : (
          <div className="space-y-2">
            {entries.map((entry) => {
              const meta = SAVINGS_BUCKET_META[entry.bucket] || SAVINGS_BUCKET_META.other;
              const isSurplus = entry.bucket === "budget_surplus";
              return (
                <div
                  key={entry.id}
                  className="rounded-2xl border border-[#E7E5E0] bg-white p-3.5 shadow-2xs dark:border-[#2E2D2B] dark:bg-[#1C1B1A]"
                >
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex min-w-0 items-center gap-3">
                      <div
                        className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${meta.bgClass} ${meta.textClass}`}
                      >
                        <SavingsBucketIcon bucket={entry.bucket} className="h-4 w-4" />
                      </div>
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                          {entry.title}
                        </p>
                        <div className="mt-0.5 flex flex-wrap items-center gap-1.5">
                          <span
                            className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${meta.bgClass} ${meta.textClass}`}
                          >
                            {meta.shortLabel}
                          </span>
                          {entry.note && (
                            <span className="truncate text-[11px] text-zinc-500 dark:text-zinc-400">
                              {entry.note}
                            </span>
                          )}
                        </div>
                      </div>
                    </div>

                    <div className="flex shrink-0 items-center gap-1.5">
                      <div className="text-right">
                        <div className="font-mono text-base font-bold text-[#0F5132] dark:text-[#45B87E]">
                          +{formatINR(Number(entry.amount_inr), true)}
                        </div>
                        <div className="text-[10px] text-zinc-400">
                          {formatISTDateShort(entry.saved_at)}
                        </div>
                      </div>

                      {!readOnly && (
                        <div className="flex items-center gap-0.5">
                          <button
                            type="button"
                            onClick={() => {
                              setEditingEntry(entry);
                              setDrawerOpen(true);
                            }}
                            aria-label="Edit saving"
                            className="flex h-8 w-8 items-center justify-center rounded-xl text-zinc-400 hover:bg-[#F1EFEA] hover:text-zinc-700 dark:hover:bg-[#262523] dark:hover:text-zinc-200"
                          >
                            <Pencil className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            disabled={revokingId === entry.id}
                            onClick={() => handleDeleteOrRevokeEntry(entry.id, isSurplus)}
                            aria-label={isSurplus ? "Revoke rollover" : "Delete saving"}
                            title={isSurplus ? "Revoke rollover" : "Delete saving"}
                            className="flex h-8 w-8 items-center justify-center rounded-xl text-zinc-400 hover:bg-rose-600/10 hover:text-rose-600 disabled:opacity-50"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {!readOnly && drawerOpen && (
        <SavingsEntryDrawer
          initialEntry={editingEntry}
          saving={saving}
          onClose={() => {
            setDrawerOpen(false);
            setEditingEntry(null);
          }}
          onSave={handleSaveEntry}
        />
      )}
    </div>
  );
}
