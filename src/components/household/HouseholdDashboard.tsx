"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Eye, KeyRound, Lock, ShieldCheck, ShieldOff } from "lucide-react";
import {
  CATEGORY_META,
  CurrentMember,
  ExpenseCategory,
  Household,
  HouseholdOverviewRow,
  ROLE_SLOT_META,
  TempViewGrant,
  normalizeLegacyCategory,
} from "@/types/samriddhi";
import { formatINR } from "@/lib/formatters/currency";
import { HouseholdComparisonChart } from "@/components/household/HouseholdComparisonChart";
import { OtpAccessModal } from "@/components/household/OtpAccessModal";

interface HouseholdDashboardProps {
  currentMember: CurrentMember;
  household: Household;
  rows: HouseholdOverviewRow[];
  activeGrants: TempViewGrant[];
}

function extractRowCategories(row: HouseholdOverviewRow): Array<{ cat: ExpenseCategory; amt: number }> {
  if (row.category_totals && Object.keys(row.category_totals).length > 0) {
    const merged = new Map<ExpenseCategory, number>();
    for (const [k, v] of Object.entries(row.category_totals)) {
      const cat = normalizeLegacyCategory(k);
      merged.set(cat, (merged.get(cat) || 0) + Number(v || 0));
    }
    return [...merged.entries()].map(([cat, amt]) => ({ cat, amt }));
  }

  return [
    { cat: "food_and_drinks", amt: Number(row.food_total_inr) },
    { cat: "travel", amt: Number(row.travel_total_inr) },
    { cat: "groceries", amt: Number(row.groceries_total_inr) },
    { cat: "fuel", amt: Number(row.fuel_total_inr) },
    { cat: "bills_and_utilities", amt: Number(row.bills_total_inr) },
    { cat: "miscellaneous", amt: Number(row.other_total_inr) },
  ];
}

export function HouseholdDashboard({
  currentMember,
  household,
  rows,
  activeGrants: initialGrants,
}: HouseholdDashboardProps) {
  const router = useRouter();
  const [selectedTarget, setSelectedTarget] = useState<HouseholdOverviewRow | null>(null);
  const [grants, setGrants] = useState<TempViewGrant[]>(initialGrants);
  const [revokingId, setRevokingId] = useState<string | null>(null);

  const isAdmin = currentMember.role_slot === "me";
  const familyTotal = rows.reduce((s, r) => s + Number(r.total_spent_inr), 0);
  const familyPct = Math.min(
    100,
    Math.round((familyTotal / Math.max(1, household.monthly_budget_inr)) * 100)
  );

  const incomingGrants = grants.filter(
    (g) => g.target_member_id === currentMember.id && !g.revoked_at
  );

  const outgoingGrantMap = new Map(
    grants
      .filter((g) => g.viewer_id === currentMember.id && !g.revoked_at)
      .map((g) => [g.target_member_id, g])
  );

  const memberNameById = new Map(
    rows.filter((r) => r.member_id).map((r) => [r.member_id as string, r.display_name])
  );

  const handleRevoke = async (grantId: string) => {
    setRevokingId(grantId);
    try {
      const res = await fetch("/api/access/revoke", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ grantId }),
      });
      if (res.ok) {
        setGrants((prev) => prev.filter((g) => g.id !== grantId));
      }
    } finally {
      setRevokingId(null);
    }
  };

  const getTopCategories = (row: HouseholdOverviewRow) => {
    const total = Number(row.total_spent_inr);
    if (total <= 0) return [];
    return extractRowCategories(row)
      .filter((p) => p.amt > 0)
      .sort((a, b) => b.amt - a.amt)
      .slice(0, 3)
      .map((p) => ({
        cat: p.cat,
        pct: Math.round((p.amt / total) * 100),
      }));
  };

  const visibleRows = isAdmin
    ? rows
    : rows.filter((r) => r.member_id === currentMember.id);

  const combinedCategories: Array<{ cat: ExpenseCategory; pct: number }> = (() => {
    if (familyTotal <= 0) return [];
    const totals = new Map<ExpenseCategory, number>();
    for (const row of rows) {
      for (const { cat, amt } of extractRowCategories(row)) {
        if (amt > 0) totals.set(cat, (totals.get(cat) || 0) + amt);
      }
    }
    return [...totals.entries()]
      .sort((a, b) => b[1] - a[1])
      .slice(0, 5)
      .map(([cat, amt]) => ({
        cat,
        pct: Math.round((amt / familyTotal) * 100),
      }));
  })();

  return (
    <div className="space-y-4 pb-6">
      {/* Household Total Banner */}
      <section className="rounded-3xl border border-[#E7E5E0] bg-white p-4 shadow-2xs dark:border-[#2E2D2B] dark:bg-[#1C1B1A]">
        <div className="flex items-start justify-between">
          <div>
            <span className="text-[11px] font-semibold uppercase tracking-wider text-[#0F5132] dark:text-[#45B87E]">
              {household.name} · Month Total
            </span>
            <div className="mt-1 font-mono text-2xl font-bold text-zinc-900 dark:text-zinc-100">
              {formatINR(familyTotal)}
            </div>
            <p className="text-xs text-zinc-500 dark:text-zinc-400">
              Combined household spend · Budget {formatINR(household.monthly_budget_inr)}
            </p>
          </div>
          <span className="rounded-full bg-[#F1EFEA] px-2.5 py-1 font-mono text-xs font-semibold text-zinc-700 dark:bg-[#262523] dark:text-zinc-200">
            {familyPct}%
          </span>
        </div>

        <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-[#F1EFEA] dark:bg-[#262523]">
          <div
            className={`h-full rounded-full ${
              familyPct > 90
                ? "bg-rose-600"
                : familyPct > 75
                ? "bg-[#C2410C] dark:bg-[#EA580C]"
                : "bg-[#0F5132] dark:bg-[#45B87E]"
            }`}
            style={{ width: `${familyPct}%` }}
          />
        </div>

        {!isAdmin && combinedCategories.length > 0 && (
          <div className="mt-3 flex flex-wrap gap-1.5 border-t border-[#E7E5E0] pt-3 dark:border-[#2E2D2B]">
            {combinedCategories.map(({ cat, pct }) => (
              <span
                key={cat}
                className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${CATEGORY_META[cat].bgClass} ${CATEGORY_META[cat].textClass}`}
              >
                {CATEGORY_META[cat].shortLabel} {pct}%
              </span>
            ))}
          </div>
        )}
      </section>

      {/* Active Incoming Grants Alert (Instant Revoke) */}
      {incomingGrants.length > 0 && (
        <section className="space-y-2 rounded-2xl border border-[#C2410C]/35 bg-[#C2410C]/8 p-3.5 dark:border-[#EA580C]/40 dark:bg-[#EA580C]/10">
          <div className="text-xs font-bold text-[#C2410C] dark:text-orange-300">
            Active Temporary Access to Your Vault
          </div>
          {incomingGrants.map((g) => (
            <div
              key={g.id}
              className="flex items-center justify-between gap-2 rounded-xl bg-white/90 px-3 py-2 text-xs dark:bg-[#1C1B1A]"
            >
              <span className="text-zinc-700 dark:text-zinc-200">
                <strong>{memberNameById.get(g.viewer_id) || "Vishesh"}</strong> has read-only
                view until{" "}
                {new Date(g.expires_at).toLocaleTimeString("en-IN", {
                  hour: "2-digit",
                  minute: "2-digit",
                })}
              </span>
              <button
                type="button"
                disabled={revokingId === g.id}
                onClick={() => handleRevoke(g.id)}
                className="inline-flex items-center gap-1 rounded-lg bg-rose-600 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-rose-500"
              >
                <ShieldOff className="h-3 w-3" />
                Revoke
              </button>
            </div>
          ))}
        </section>
      )}

      {/* Privacy-Safe Comparison Chart */}
      <HouseholdComparisonChart rows={rows} isAdmin={isAdmin} />

      {/* Member Cards: Admin sees all 4; Non-admins see only their own private vault */}
      <section className="space-y-2.5">
        <div className="flex items-center justify-between px-1">
          <h2 className="text-xs font-bold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
            {isAdmin ? `Family Members (${visibleRows.length}/4 Joined)` : "Your Private Vault"}
          </h2>
          {!isAdmin && (
            <span className="inline-flex items-center gap-1 text-[11px] text-zinc-500 dark:text-zinc-400">
              <ShieldCheck className="h-3.5 w-3.5 text-[#0F5132] dark:text-[#45B87E]" />
              Other member profiles hidden
            </span>
          )}
        </div>

        {visibleRows.map((row) => {
          const isSelf = row.member_id === currentMember.id;
          const activeOutgoing = row.member_id ? outgoingGrantMap.get(row.member_id) : undefined;
          const topCats = getTopCategories(row);
          const roleMeta =
            row.role_slot !== "other_members" ? ROLE_SLOT_META[row.role_slot] : null;

          return (
            <div
              key={row.member_id || row.role_slot}
              className="rounded-2xl border border-[#E7E5E0] bg-white p-4 shadow-2xs dark:border-[#2E2D2B] dark:bg-[#1C1B1A]"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div
                    className="flex h-10 w-10 items-center justify-center rounded-xl text-sm font-bold text-white"
                    style={{ backgroundColor: row.avatar_color }}
                  >
                    {row.display_name.slice(0, 1).toUpperCase()}
                  </div>
                  <div>
                    <div className="flex items-center gap-1.5">
                      <span className="text-sm font-bold text-zinc-900 dark:text-zinc-100">
                        {row.display_name}
                      </span>
                      {roleMeta && (
                        <span className="rounded-full bg-[#F1EFEA] px-2 py-0.5 text-[10px] font-semibold uppercase text-zinc-600 dark:bg-[#262523] dark:text-zinc-300">
                          {roleMeta.label}
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-zinc-500 dark:text-zinc-400">
                      {row.expense_count} logs · {row.logging_days_count} active days
                    </p>
                  </div>
                </div>

                <div className="text-right">
                  <div className="font-mono text-base font-bold text-zinc-900 dark:text-zinc-100">
                    {formatINR(Number(row.total_spent_inr))}
                  </div>
                  <div className="text-[11px] text-zinc-400">
                    {row.has_budget_limit !== false
                      ? `of ${formatINR(Number(row.monthly_target_inr))}`
                      : "No Limit Mode"}
                  </div>
                </div>
              </div>

              {/* Category % Pills */}
              {topCats.length > 0 && (
                <div className="mt-3 flex flex-wrap gap-1.5">
                  {topCats.map(({ cat, pct }) => (
                    <span
                      key={cat}
                      className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${CATEGORY_META[cat].bgClass} ${CATEGORY_META[cat].textClass}`}
                    >
                      {CATEGORY_META[cat].shortLabel} {pct}%
                    </span>
                  ))}
                </div>
              )}

              {/* Action Row */}
              <div className="mt-3 border-t border-[#E7E5E0] pt-3 dark:border-[#2E2D2B]">
                {isSelf ? (
                  <Link
                    href="/ledger"
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0F5132] dark:text-[#45B87E]"
                  >
                    <Lock className="h-3.5 w-3.5" />
                    Your Private Vault (Open Ledger)
                  </Link>
                ) : activeOutgoing && row.member_id ? (
                  <Link
                    href={`/inspect/${row.member_id}`}
                    className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-[#0F5132] py-2 text-xs font-semibold text-white transition hover:bg-[#0B3E26] dark:bg-[#1F7A4D]"
                  >
                    <Eye className="h-3.5 w-3.5" />
                    Open Active Read-Only View
                  </Link>
                ) : (
                  <button
                    type="button"
                    onClick={() => setSelectedTarget(row)}
                    className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl border border-[#E7E5E0] bg-[#F8F7F4] py-2 text-xs font-semibold text-zinc-700 transition hover:border-[#0F5132] hover:text-[#0F5132] dark:border-[#2E2D2B] dark:bg-[#121211] dark:text-zinc-200 dark:hover:border-[#45B87E] dark:hover:text-[#45B87E]"
                  >
                    <KeyRound className="h-3.5 w-3.5" />
                    Request OTP Access to Details
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </section>

      {isAdmin && selectedTarget && (
        <OtpAccessModal
          target={selectedTarget}
          onClose={() => setSelectedTarget(null)}
          onGranted={(memberId) => {
            setSelectedTarget(null);
            router.push(`/inspect/${memberId}`);
          }}
        />
      )}
    </div>
  );
}
