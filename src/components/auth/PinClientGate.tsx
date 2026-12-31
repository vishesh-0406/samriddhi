"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { LogOut } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { PinKeypad } from "@/components/auth/PinKeypad";
import { MemberSlotPicker } from "@/components/auth/MemberSlotPicker";
import { ThemeToggle } from "@/components/ui/ThemeToggle";

interface PinClientGateProps {
  userEmail: string;
  needsSlotClaim: boolean;
  needsPinSetup: boolean;
  memberName?: string;
  roleLabel?: string;
  isResetMode?: boolean;
}

export function PinClientGate({
  userEmail,
  needsSlotClaim,
  needsPinSetup,
  memberName,
  roleLabel,
  isResetMode = false,
}: PinClientGateProps) {
  const router = useRouter();
  const [slotDone, setSlotDone] = useState(!needsSlotClaim);
  const [setupFirstPin, setSetupFirstPin] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [unlocking, setUnlocking] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const isSetup = !slotDone ? false : needsPinSetup || isResetMode;

  const handlePinComplete = async (pin: string) => {
    setError(null);

    if (isSetup) {
      if (!setupFirstPin) {
        setSetupFirstPin(pin);
        return;
      }
      if (setupFirstPin !== pin) {
        setSetupFirstPin(null);
        setError("PINs did not match. Please enter again.");
        return;
      }

      setLoading(true);
      try {
        const res = await fetch("/api/auth/pin", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            action: isResetMode ? "reset" : "setup",
            pin,
          }),
        });
        const data = await res.json();
        if (!res.ok) {
          setSetupFirstPin(null);
          setError(data.error || "Failed to save PIN");
        } else {
          setUnlocking(true);
          // Full browser navigation ensures the fresh HttpOnly PIN cookie is sent without Router Cache collision
          // eslint-disable-next-line @next/next/no-location-assign-relative-destination
          window.location.assign("/ledger");
        }
      } catch {
        setError("Network error while saving PIN");
      } finally {
        setLoading(false);
      }
      return;
    }

    // Verify daily PIN
    setLoading(true);
    try {
      const res = await fetch("/api/auth/pin", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "verify", pin }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Incorrect PIN");
      } else {
        setUnlocking(true);
        // Full browser navigation ensures the fresh HttpOnly PIN cookie is sent without Router Cache collision
        // eslint-disable-next-line @next/next/no-location-assign-relative-destination
        window.location.assign("/ledger");
      }
    } catch {
      setError("Network error verifying PIN");
    } finally {
      setLoading(false);
    }
  };

  const handleSignOut = async () => {
    const supabase = createClient();
    await fetch("/api/auth/pin", { method: "DELETE" });
    await supabase.auth.signOut();
    router.replace("/login");
    router.refresh();
  };

  return (
    <main className="mx-auto flex min-h-screen w-full max-w-md flex-col justify-between bg-[#F8F7F4] px-5 py-8 dark:bg-[#121211]">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#0F5132] font-bold text-white shadow-xs dark:bg-[#1F7A4D]">
            ₹
          </div>
          <span className="text-base font-bold tracking-tight text-zinc-900 dark:text-zinc-100">
            Samriddhi
          </span>
        </div>
        <div className="flex items-center gap-2">
          <ThemeToggle />
          <button
            type="button"
            onClick={handleSignOut}
            title="Sign out"
            className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-[#E7E5E0] bg-white text-zinc-600 transition hover:bg-[#F1EFEA] dark:border-[#2E2D2B] dark:bg-[#1C1B1A] dark:text-zinc-300 dark:hover:bg-[#262523]"
          >
            <LogOut className="h-4 w-4" />
          </button>
        </div>
      </div>

      <section className="my-auto rounded-3xl border border-[#E7E5E0] bg-white p-6 shadow-xs dark:border-[#2E2D2B] dark:bg-[#1C1B1A]">
        {!slotDone ? (
          <MemberSlotPicker
            userEmail={userEmail}
            onUseExistingAccount={handleSignOut}
            onClaimed={() => {
              setSlotDone(true);
              router.refresh();
            }}
          />
        ) : isSetup ? (
          <PinKeypad
            key={setupFirstPin ? "confirm" : "create"}
            title={setupFirstPin ? "Confirm your 4-digit PIN" : "Create your App Lock PIN"}
            subtitle={
              setupFirstPin
                ? "Re-enter the same 4 digits to lock your vault"
                : "Used for fast daily unlocking on this device"
            }
            loading={loading || unlocking}
            statusText={unlocking ? "Unlocking..." : "Saving PIN..."}
            error={error}
            onComplete={handlePinComplete}
          />
        ) : (
          <PinKeypad
            title={`Welcome back, ${memberName || "Member"}`}
            subtitle={`Enter your 4-digit PIN (${roleLabel || "Vault"})`}
            loading={loading || unlocking}
            statusText={unlocking ? "Unlocking..." : "Unlocking..."}
            error={error}
            onComplete={handlePinComplete}
            onForgotPin={handleSignOut}
          />
        )}
      </section>

      <p className="text-center text-xs text-zinc-500 dark:text-zinc-400">
        Signed in as {userEmail}
      </p>
    </main>
  );
}
