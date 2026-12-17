"use client";

import { useState } from "react";
import { Check, Home, Info, Users } from "lucide-react";
import { ROLE_SLOT_META, RoleSlot } from "@/types/samriddhi";

interface MemberSlotPickerProps {
  userEmail: string;
  onClaimed: () => void;
  onUseExistingAccount?: () => void;
}

const SLOTS: RoleSlot[] = ["me", "brother", "dad", "mom"];

export function MemberSlotPicker({
  userEmail,
  onClaimed,
  onUseExistingAccount,
}: MemberSlotPickerProps) {
  const [mode, setMode] = useState<"create" | "join">("create");
  const [householdName, setHouseholdName] = useState("Samriddhi Family");
  const [monthlyBudgetInr, setMonthlyBudgetInr] = useState("60000");
  const [joinCode, setJoinCode] = useState("");
  const [lookedUpHousehold, setLookedUpHousehold] = useState<{
    name: string;
    availableSlots: RoleSlot[];
  } | null>(null);
  const [selectedSlot, setSelectedSlot] = useState<RoleSlot | null>("me");
  const [displayName, setDisplayName] = useState(ROLE_SLOT_META.me.label);
  const [monthlyTargetInr, setMonthlyTargetInr] = useState(
    String(ROLE_SLOT_META.me.defaultTargetInr)
  );
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleLookup = async (codeOverride?: string) => {
    const cleanCode = (codeOverride ?? joinCode).trim().toUpperCase();
    if (!cleanCode) return;
    setError(null);
    setLoading(true);
    try {
      const res = await fetch(
        `/api/auth/claim-slot?joinCode=${encodeURIComponent(cleanCode)}`,
        { cache: "no-store" }
      );
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Household not found");
        setLookedUpHousehold(null);
      } else {
        const takenSet = new Set(
          (data.takenSlots || []).map((s: { role_slot: RoleSlot }) => s.role_slot)
        );
        const availableSlots: RoleSlot[] = Array.isArray(data.availableSlots)
          ? (data.availableSlots as RoleSlot[]).filter((s) => SLOTS.includes(s))
          : SLOTS.filter((s) => !takenSet.has(s));

        setLookedUpHousehold({
          name: data.household.name,
          availableSlots,
        });

        const firstOpen = availableSlots[0] ?? null;
        setSelectedSlot(firstOpen);
        if (firstOpen) {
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

  const visibleSlots: RoleSlot[] =
    mode === "create"
      ? SLOTS
      : lookedUpHousehold
      ? lookedUpHousehold.availableSlots
      : [];

  const allJoinSlotsClaimed =
    mode === "join" &&
    lookedUpHousehold !== null &&
    lookedUpHousehold.availableSlots.length === 0;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedSlot) return;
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
        if (res.status === 409 && mode === "join") {
          void handleLookup(joinCode);
        }
      } else {
        onClaimed();
      }
    } catch {
      setError("Network error while saving profile");
    } finally {
      setLoading(false);
    }
  };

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
            setSelectedSlot("me");
            setDisplayName(ROLE_SLOT_META.me.label);
            setMonthlyTargetInr(String(ROLE_SLOT_META.me.defaultTargetInr));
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
            setSelectedSlot(lookedUpHousehold?.availableSlots[0] ?? null);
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
              onChange={(e) => {
                setJoinCode(e.target.value.toUpperCase());
                if (lookedUpHousehold) {
                  setLookedUpHousehold(null);
                  setSelectedSlot(null);
                }
              }}
              className="flex-1 rounded-xl border border-[#E7E5E0] bg-[#F8F7F4] px-3 py-2.5 text-sm uppercase tracking-wider text-zinc-900 outline-none focus:border-[#0F5132] dark:border-[#2E2D2B] dark:bg-[#121211] dark:text-zinc-100"
            />
            <button
              type="button"
              disabled={loading || !joinCode.trim()}
              onClick={() => void handleLookup()}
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

      {/* Unclaimed Family Member Slots */}
      {mode === "join" && !lookedUpHousehold ? (
        <div className="rounded-2xl border border-dashed border-[#E7E5E0] bg-[#F8F7F4] p-4 text-center text-xs text-zinc-500 dark:border-[#2E2D2B] dark:bg-[#121211] dark:text-zinc-400">
          Enter your family join code above and tap <span className="font-semibold text-zinc-800 dark:text-zinc-200">Check</span> to see available slots.
        </div>
      ) : allJoinSlotsClaimed ? (
        <div className="space-y-3 rounded-2xl border border-amber-500/30 bg-amber-500/8 p-4 text-center dark:border-amber-400/25 dark:bg-amber-500/10">
          <div className="mx-auto flex h-9 w-9 items-center justify-center rounded-xl bg-amber-500/15 text-amber-700 dark:text-amber-300">
            <Info className="h-4 w-4" />
          </div>
          <p className="text-xs font-medium leading-relaxed text-zinc-800 dark:text-zinc-200">
            All family slots are already active. Please sign in with your existing account.
          </p>
          {onUseExistingAccount && (
            <button
              type="button"
              onClick={onUseExistingAccount}
              className="inline-flex items-center justify-center rounded-xl bg-[#0F5132] px-4 py-2 text-xs font-semibold text-white transition hover:bg-[#0B3E26] dark:bg-[#1F7A4D]"
            >
              Sign In with Existing Account
            </button>
          )}
        </div>
      ) : (
        <>
          <div>
            <label className="mb-2 block text-xs font-medium text-zinc-700 dark:text-zinc-300">
              Who are you in this household?
            </label>
            <div className="grid grid-cols-2 gap-2.5">
              {visibleSlots.map((slot) => {
                const active = selectedSlot === slot;
                return (
                  <button
                    key={slot}
                    type="button"
                    onClick={() => handleSelectSlot(slot)}
                    className={`flex items-center justify-between rounded-2xl border p-3 text-left transition ${
                      active
                        ? "border-[#0F5132] bg-[#0F5132]/8 ring-1 ring-[#0F5132] dark:border-[#45B87E] dark:bg-[#45B87E]/12 dark:ring-[#45B87E]"
                        : "border-[#E7E5E0] bg-white hover:border-zinc-300 dark:border-[#2E2D2B] dark:bg-[#262523]"
                    }`}
                  >
                    <div>
                      <div className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                        {ROLE_SLOT_META[slot].label}
                      </div>
                      <div className="text-[11px] text-zinc-500 dark:text-zinc-400">
                        {ROLE_SLOT_META[slot].relationHint} · Available
                      </div>
                    </div>
                    {active && (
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
        </>
      )}

      {error && (
        <p className="rounded-xl bg-rose-600/10 px-3 py-2 text-xs font-medium text-rose-600 dark:text-rose-400">
          {error}
        </p>
      )}

      {!allJoinSlotsClaimed && (
        <button
          type="submit"
          disabled={loading || !selectedSlot || (mode === "join" && !lookedUpHousehold)}
          className="w-full rounded-2xl bg-[#0F5132] py-3 text-sm font-semibold text-white shadow-xs transition hover:bg-[#0B3E26] active:scale-[0.99] disabled:opacity-50 dark:bg-[#1F7A4D] dark:hover:bg-[#19643F]"
        >
          {loading ? "Setting up your vault..." : "Continue to App PIN Setup"}
        </button>
      )}
    </form>
  );
}
