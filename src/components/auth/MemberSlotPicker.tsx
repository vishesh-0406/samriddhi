"use client";

import { useState } from "react";
import { Check, Home, Users } from "lucide-react";
import { ROLE_SLOT_META, RoleSlot } from "@/types/samriddhi";

interface MemberSlotPickerProps {
  userEmail: string;
  onClaimed: () => void;
}

const SLOTS: RoleSlot[] = ["me", "brother", "dad", "mom"];

export function MemberSlotPicker({ userEmail, onClaimed }: MemberSlotPickerProps) {
  const [mode, setMode] = useState<"create" | "join">("create");
  const [householdName, setHouseholdName] = useState("Samriddhi Family");
  const [monthlyBudgetInr, setMonthlyBudgetInr] = useState("60000");
  const [joinCode, setJoinCode] = useState("");
  const [lookedUpHousehold, setLookedUpHousehold] = useState<{
    name: string;
    takenSlots: Array<{ role_slot: RoleSlot; display_name: string }>;
  } | null>(null);
  const [selectedSlot, setSelectedSlot] = useState<RoleSlot>("me");
  const [displayName, setDisplayName] = useState(ROLE_SLOT_META.me.label);
  const [monthlyTargetInr, setMonthlyTargetInr] = useState(
    String(ROLE_SLOT_META.me.defaultTargetInr)
  );
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleLookup = async () => {
    setError(null);
    setLoading(true);
    try {
      const res = await fetch(
        `/api/auth/claim-slot?joinCode=${encodeURIComponent(joinCode.trim().toUpperCase())}`
      );
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Household not found");
        setLookedUpHousehold(null);
      } else {
        setLookedUpHousehold({
          name: data.household.name,
          takenSlots: data.takenSlots || [],
        });
        const takenSet = new Set(
          (data.takenSlots || []).map((s: { role_slot: RoleSlot }) => s.role_slot)
        );
        const firstOpen = SLOTS.find((s) => !takenSet.has(s));
        if (firstOpen) {
          setSelectedSlot(firstOpen);
          setDisplayName(ROLE_SLOT_META[firstOpen].label);
          setMonthlyTargetInr(String(ROLE_SLOT_META[firstOpen].defaultTargetInr));
        }
      }
    } catch {
      setError("Failed to look up family code");
    } finally {
      setLoading(false);
    }
  };

  const handleSelectSlot = (slot: RoleSlot) => {
    setSelectedSlot(slot);
    setDisplayName(ROLE_SLOT_META[slot].label);
    setMonthlyTargetInr(String(ROLE_SLOT_META[slot].defaultTargetInr));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res = await fetch("/api/auth/claim-slot", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mode,
          householdName,
          monthlyBudgetInr: Number(monthlyBudgetInr),
          joinCode: joinCode.trim().toUpperCase(),
          roleSlot: selectedSlot,
          displayName: displayName.trim(),
          monthlyTargetInr: Number(monthlyTargetInr),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Unable to complete registration");
      } else {
        onClaimed();
      }
    } catch {
      setError("Network error while saving profile");
    } finally {
      setLoading(false);
    }
  };

  const takenMap = new Map(
    (lookedUpHousehold?.takenSlots || []).map((s) => [s.role_slot, s.display_name])
  );

  return (
    <form onSubmit={handleSubmit} className="space-y-5">
      <div>
        <span className="inline-flex items-center gap-1.5 rounded-full bg-[#0F5132]/10 px-3 py-1 text-xs font-medium text-[#0F5132] dark:bg-[#45B87E]/15 dark:text-[#45B87E]">
          Verified: {userEmail}
        </span>
        <h1 className="mt-3 text-xl font-semibold text-zinc-900 dark:text-zinc-100">
          Claim Your Family Slot
        </h1>
        <p className="mt-1 text-xs leading-relaxed text-zinc-500 dark:text-zinc-400">
          Your expenses stay strictly private to your account — even Vishesh (Admin) cannot view them without your OTP.
        </p>
      </div>

      {/* Create vs Join Toggle */}
      <div className="grid grid-cols-2 gap-2 rounded-2xl bg-[#F1EFEA] p-1 dark:bg-[#262523]">
        <button
          type="button"
          onClick={() => {
            setMode("create");
            setError(null);
          }}
          className={`flex items-center justify-center gap-1.5 rounded-xl py-2.5 text-xs font-semibold transition ${
            mode === "create"
              ? "bg-white text-zinc-900 shadow-2xs dark:bg-[#1C1B1A] dark:text-zinc-100"
              : "text-zinc-500 dark:text-zinc-400"
          }`}
        >
          <Home className="h-3.5 w-3.5" />
          New Household
        </button>
        <button
          type="button"
          onClick={() => {
            setMode("join");
            setError(null);
          }}
          className={`flex items-center justify-center gap-1.5 rounded-xl py-2.5 text-xs font-semibold transition ${
            mode === "join"
              ? "bg-white text-zinc-900 shadow-2xs dark:bg-[#1C1B1A] dark:text-zinc-100"
              : "text-zinc-500 dark:text-zinc-400"
          }`}
        >
          <Users className="h-3.5 w-3.5" />
          Join with Code
        </button>
      </div>

      {mode === "create" ? (
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="mb-1 block text-xs font-medium text-zinc-700 dark:text-zinc-300">
              Family Name
            </label>
            <input
              type="text"
              required
              value={householdName}
              onChange={(e) => setHouseholdName(e.target.value)}
              className="w-full rounded-xl border border-[#E7E5E0] bg-[#F8F7F4] px-3 py-2.5 text-sm text-zinc-900 outline-none focus:border-[#0F5132] dark:border-[#2E2D2B] dark:bg-[#121211] dark:text-zinc-100"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-zinc-700 dark:text-zinc-300">
              Family Budget (₹)
            </label>
            <input
              type="number"
              min={1000}
              required
              value={monthlyBudgetInr}
              onChange={(e) => setMonthlyBudgetInr(e.target.value)}
              className="w-full rounded-xl border border-[#E7E5E0] bg-[#F8F7F4] px-3 py-2.5 text-sm text-zinc-900 outline-none focus:border-[#0F5132] dark:border-[#2E2D2B] dark:bg-[#121211] dark:text-zinc-100"
            />
          </div>
        </div>
      ) : (
        <div className="space-y-2">
          <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300">
            Enter Family Join Code (e.g., SAM-4X9K)
          </label>
          <div className="flex gap-2">
            <input
              type="text"
              placeholder="SAM-XXXX"
              value={joinCode}
              onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
              className="flex-1 rounded-xl border border-[#E7E5E0] bg-[#F8F7F4] px-3 py-2.5 text-sm uppercase tracking-wider text-zinc-900 outline-none focus:border-[#0F5132] dark:border-[#2E2D2B] dark:bg-[#121211] dark:text-zinc-100"
            />
            <button
              type="button"
              disabled={loading || !joinCode.trim()}
              onClick={handleLookup}
              className="rounded-xl bg-zinc-900 px-4 text-xs font-semibold text-white transition hover:bg-zinc-800 disabled:opacity-50 dark:bg-zinc-100 dark:text-zinc-900"
            >
              Check
            </button>
          </div>
          {lookedUpHousehold && (
            <p className="text-xs font-medium text-[#0F5132] dark:text-[#45B87E]">
              Found: {lookedUpHousehold.name}
            </p>
          )}
        </div>
      )}

      {/* 4 Family Member Slots */}
      <div>
        <label className="mb-2 block text-xs font-medium text-zinc-700 dark:text-zinc-300">
          Who are you in this household?
        </label>
        <div className="grid grid-cols-2 gap-2.5">
          {SLOTS.map((slot) => {
            const takenBy = mode === "join" ? takenMap.get(slot) : undefined;
            const active = selectedSlot === slot;
            return (
              <button
                key={slot}
                type="button"
                disabled={Boolean(takenBy)}
                onClick={() => handleSelectSlot(slot)}
                className={`flex items-center justify-between rounded-2xl border p-3 text-left transition ${
                  takenBy
                    ? "cursor-not-allowed border-[#E7E5E0] bg-[#F1EFEA] opacity-50 dark:border-[#2E2D2B] dark:bg-[#121211]"
                    : active
                    ? "border-[#0F5132] bg-[#0F5132]/8 ring-1 ring-[#0F5132] dark:border-[#45B87E] dark:bg-[#45B87E]/12 dark:ring-[#45B87E]"
                    : "border-[#E7E5E0] bg-white hover:border-zinc-300 dark:border-[#2E2D2B] dark:bg-[#262523]"
                }`}
              >
                <div>
                  <div className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                    {ROLE_SLOT_META[slot].label}
                  </div>
                  <div className="text-[11px] text-zinc-500 dark:text-zinc-400">
                    {takenBy
                      ? `Claimed (${takenBy})`
                      : `${ROLE_SLOT_META[slot].relationHint} · Available`}
                  </div>
                </div>
                {active && !takenBy && (
                  <Check className="h-4 w-4 text-[#0F5132] dark:text-[#45B87E]" />
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* Display Name & Personal Target */}
      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className="mb-1 block text-xs font-medium text-zinc-700 dark:text-zinc-300">
            Display Name
          </label>
          <input
            type="text"
            required
            value={displayName}
            onChange={(e) => setDisplayName(e.target.value)}
            className="w-full rounded-xl border border-[#E7E5E0] bg-[#F8F7F4] px-3 py-2.5 text-sm text-zinc-900 outline-none focus:border-[#0F5132] dark:border-[#2E2D2B] dark:bg-[#121211] dark:text-zinc-100"
          />
        </div>
        <div>
          <label className="mb-1 block text-xs font-medium text-zinc-700 dark:text-zinc-300">
            Monthly Target (₹)
          </label>
          <input
            type="number"
            min={500}
            required
            value={monthlyTargetInr}
            onChange={(e) => setMonthlyTargetInr(e.target.value)}
            className="w-full rounded-xl border border-[#E7E5E0] bg-[#F8F7F4] px-3 py-2.5 text-sm text-zinc-900 outline-none focus:border-[#0F5132] dark:border-[#2E2D2B] dark:bg-[#121211] dark:text-zinc-100"
          />
        </div>
      </div>

      {error && (
        <p className="rounded-xl bg-rose-600/10 px-3 py-2 text-xs font-medium text-rose-600 dark:text-rose-400">
          {error}
        </p>
      )}

      <button
        type="submit"
        disabled={loading || (mode === "join" && !lookedUpHousehold)}
        className="w-full rounded-2xl bg-[#0F5132] py-3 text-sm font-semibold text-white shadow-xs transition hover:bg-[#0B3E26] active:scale-[0.99] disabled:opacity-50 dark:bg-[#1F7A4D] dark:hover:bg-[#19643F]"
      >
        {loading ? "Setting up your vault..." : "Continue to App PIN Setup"}
      </button>
    </form>
  );
}
