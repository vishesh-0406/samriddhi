"use client";

import { useState } from "react";
import { Check, Infinity as InfinityIcon, SlidersHorizontal, X } from "lucide-react";
import { CurrentMember, Household, ROLE_SLOT_META } from "@/types/samriddhi";

interface ProfileSettingsDrawerProps {
  member: CurrentMember;
  household: Household;
  onClose: () => void;
  onSaved: () => void;
}

const PRESET_TARGETS = [5000, 10000, 15000, 20000, 30000];

export function ProfileSettingsDrawer({
  member,
  household,
  onClose,
  onSaved,
}: ProfileSettingsDrawerProps) {
  const [displayName, setDisplayName] = useState(member.display_name);
  const [hasBudgetLimit, setHasBudgetLimit] = useState(member.has_budget_limit);
  const [monthlyTarget, setMonthlyTarget] = useState(String(member.monthly_target_inr));
  const [householdBudget, setHouseholdBudget] = useState(String(household.monthly_budget_inr));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const isAdmin = member.role_slot === "me";

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSaving(true);
    try {
      const res = await fetch("/api/member/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          display_name: displayName.trim(),
          has_budget_limit: hasBudgetLimit,
          monthly_target_inr: Number(monthlyTarget),
          household_budget_inr: isAdmin ? Number(householdBudget) : undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Failed to update settings");
      } else {
        onSaved();
      }
    } catch {
      setError("Network error while saving settings");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/55 backdrop-blur-xs sm:items-center">
      <div className="w-full max-w-md rounded-t-3xl border border-[#E7E5E0] bg-white p-5 pb-8 shadow-2xl sm:rounded-3xl dark:border-[#2E2D2B] dark:bg-[#1C1B1A]">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div
              className="flex h-9 w-9 items-center justify-center rounded-xl text-sm font-bold text-white"
              style={{ backgroundColor: member.avatar_color }}
            >
              <SlidersHorizontal className="h-4 w-4" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-zinc-900 dark:text-zinc-100">
                Profile &amp; Flexible Budget
              </h2>
              <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
                {ROLE_SLOT_META[member.role_slot].label} · Adjust anytime
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="rounded-full p-2 text-zinc-400 hover:bg-[#F1EFEA] dark:hover:bg-[#262523]"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSave} className="mt-4 space-y-4">
          {/* Display Name */}
          <div>
            <label className="mb-1 block text-xs font-medium text-zinc-700 dark:text-zinc-300">
              Display Name
            </label>
            <input
              type="text"
              required
              maxLength={40}
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              className="w-full rounded-xl border border-[#E7E5E0] bg-[#F8F7F4] px-3 py-2.5 text-sm text-zinc-900 outline-none focus:border-[#0F5132] dark:border-[#2E2D2B] dark:bg-[#121211] dark:text-zinc-100"
            />
          </div>

          {/* Budget Mode Toggle: Limit vs No Limit */}
          <div>
            <label className="mb-1.5 block text-xs font-medium text-zinc-700 dark:text-zinc-300">
              Personal Monthly Budget Mode
            </label>
            <div className="grid grid-cols-2 gap-1.5 rounded-2xl bg-[#F1EFEA] p-1 dark:bg-[#262523]">
              <button
                type="button"
                onClick={() => setHasBudgetLimit(true)}
                className={`rounded-xl py-2 text-xs font-semibold transition ${
                  hasBudgetLimit
                    ? "bg-white text-zinc-900 shadow-2xs dark:bg-[#1C1B1A] dark:text-zinc-100"
                    : "text-zinc-500 dark:text-zinc-400"
                }`}
              >
                Set Monthly Limit
              </button>
              <button
                type="button"
                onClick={() => setHasBudgetLimit(false)}
                className={`flex items-center justify-center gap-1 rounded-xl py-2 text-xs font-semibold transition ${
                  !hasBudgetLimit
                    ? "bg-white text-[#0F5132] shadow-2xs dark:bg-[#1C1B1A] dark:text-[#45B87E]"
                    : "text-zinc-500 dark:text-zinc-400"
                }`}
              >
                <InfinityIcon className="h-3.5 w-3.5" />
                No Limit
              </button>
            </div>
          </div>

          {hasBudgetLimit ? (
            <div className="space-y-2">
              <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300">
                Personal Monthly Target (₹) — Expand or shrink anytime
              </label>
              <input
                type="number"
                min={100}
                required
                value={monthlyTarget}
                onChange={(e) => setMonthlyTarget(e.target.value)}
                className="w-full rounded-xl border border-[#E7E5E0] bg-[#F8F7F4] px-3 py-2.5 font-mono text-base font-bold text-zinc-900 outline-none focus:border-[#0F5132] dark:border-[#2E2D2B] dark:bg-[#121211] dark:text-zinc-100"
              />
              <div className="flex flex-wrap gap-1.5">
                {PRESET_TARGETS.map((amt) => (
                  <button
                    key={amt}
                    type="button"
                    onClick={() => setMonthlyTarget(String(amt))}
                    className={`rounded-full px-2.5 py-1 font-mono text-[11px] font-semibold transition ${
                      Number(monthlyTarget) === amt
                        ? "bg-[#0F5132] text-white dark:bg-[#1F7A4D]"
                        : "bg-[#F1EFEA] text-zinc-600 dark:bg-[#262523] dark:text-zinc-300"
                    }`}
                  >
                    ₹{(amt / 1000).toFixed(0)}k
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <div className="rounded-2xl border border-[#0F5132]/20 bg-[#0F5132]/6 p-3 text-xs text-zinc-600 dark:border-[#45B87E]/25 dark:bg-[#45B87E]/10 dark:text-zinc-300">
              <strong>No Limit Mode active:</strong> Overspend warnings and target countdowns are hidden—only your total spend, daily average burn rate, and Need vs. Want ratio are tracked. You can turn a limit back on anytime.
            </div>
          )}

          {isAdmin && (
            <div className="border-t border-[#E7E5E0] pt-3 dark:border-[#2E2D2B]">
              <label className="mb-1 block text-xs font-medium text-zinc-700 dark:text-zinc-300">
                Overall Family Monthly Budget (₹)
              </label>
              <input
                type="number"
                min={1000}
                required
                value={householdBudget}
                onChange={(e) => setHouseholdBudget(e.target.value)}
                className="w-full rounded-xl border border-[#E7E5E0] bg-[#F8F7F4] px-3 py-2 font-mono text-sm font-semibold text-zinc-900 outline-none focus:border-[#0F5132] dark:border-[#2E2D2B] dark:bg-[#121211] dark:text-zinc-100"
              />
            </div>
          )}

          {error && (
            <p className="rounded-xl bg-rose-600/10 px-3 py-2 text-xs font-medium text-rose-600 dark:text-rose-400">
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={saving}
            className="flex w-full items-center justify-center gap-2 rounded-2xl bg-[#0F5132] py-3 text-sm font-semibold text-white transition hover:bg-[#0B3E26] disabled:opacity-50 dark:bg-[#1F7A4D] dark:hover:bg-[#19643F]"
          >
            <Check className="h-4 w-4" />
            {saving ? "Saving..." : "Save Budget Settings"}
          </button>
        </form>
      </div>
    </div>
  );
}
