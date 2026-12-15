"use client";

import { useState } from "react";
import { Mail, ShieldAlert, X } from "lucide-react";
import { HouseholdOverviewRow, ROLE_SLOT_META } from "@/types/samriddhi";
import { OtpDigitBoxes } from "@/components/auth/OtpDigitBoxes";

interface OtpAccessModalProps {
  target: HouseholdOverviewRow;
  onClose: () => void;
  onGranted: (targetMemberId: string) => void;
}

export function OtpAccessModal({
  target,
  onClose,
  onGranted,
}: OtpAccessModalProps) {
  const [step, setStep] = useState<"email" | "otp">("email");
  const [targetEmail, setTargetEmail] = useState("");
  const [requestId, setRequestId] = useState("");
  const [otp, setOtp] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);

  const handleRequestOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setInfo(null);
    setLoading(true);
    try {
      const res = await fetch("/api/access/request-otp", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          targetMemberId: target.member_id,
          targetEmail: targetEmail.trim().toLowerCase(),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Could not send OTP");
      } else {
        setRequestId(data.requestId);
        setOtp("");
        setInfo(data.message);
        setStep("otp");
      }
    } catch {
      setError("Network error sending OTP request.");
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res = await fetch("/api/access/verify-otp", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ requestId, otp: otp.trim() }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Invalid OTP");
      } else if (target.member_id) {
        onGranted(target.member_id);
      }
    } catch {
      setError("Network error verifying OTP.");
    } finally {
      setLoading(false);
    }
  };

  const roleLabel =
    target.role_slot !== "other_members"
      ? ROLE_SLOT_META[target.role_slot].label
      : target.display_name;

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/55 backdrop-blur-xs sm:items-center">
      <div className="w-full max-w-md rounded-t-3xl border border-[#E7E5E0] bg-white p-5 pb-8 shadow-2xl sm:rounded-3xl dark:border-[#2E2D2B] dark:bg-[#1C1B1A]">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div
              className="flex h-9 w-9 items-center justify-center rounded-xl text-sm font-bold text-white"
              style={{ backgroundColor: target.avatar_color }}
            >
              {target.display_name.slice(0, 1).toUpperCase()}
            </div>
            <div>
              <h2 className="text-sm font-bold text-zinc-900 dark:text-zinc-100">
                Inspect {target.display_name}&apos;s Vault
              </h2>
              <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
                {roleLabel} · OTP-Gated Read-Only Access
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

        <div className="mt-4 flex items-start gap-2 rounded-2xl bg-[#C2410C]/10 p-3 text-xs text-[#C2410C] dark:bg-[#EA580C]/15 dark:text-orange-300">
          <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" />
          <span>
            Samriddhi enforces strict isolation. Even Vishesh (Admin) must verify{" "}
            <strong>{target.display_name}</strong>&apos;s email and enter the 6-digit OTP they share.
          </span>
        </div>

        {step === "email" ? (
          <form onSubmit={handleRequestOtp} className="mt-4 space-y-4">
            <div>
              <label className="mb-1.5 block text-xs font-medium text-zinc-700 dark:text-zinc-300">
                Enter {target.display_name}&apos;s Registered Email
              </label>
              <div className="relative">
                <Mail className="pointer-events-none absolute left-3.5 top-3.5 h-4 w-4 text-zinc-400" />
                <input
                  type="email"
                  required
                  placeholder={`${target.display_name.toLowerCase()}@example.com`}
                  value={targetEmail}
                  onChange={(e) => setTargetEmail(e.target.value)}
                  className="w-full rounded-2xl border border-[#E7E5E0] bg-[#F8F7F4] py-3 pl-10 pr-4 text-sm text-zinc-900 outline-none placeholder:text-zinc-400 focus:border-[#0F5132] focus:bg-white dark:border-[#2E2D2B] dark:bg-[#121211] dark:text-zinc-100 dark:focus:border-[#45B87E]"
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
              disabled={loading}
              className="w-full rounded-2xl bg-[#0F5132] py-3 text-sm font-semibold text-white transition hover:bg-[#0B3E26] disabled:opacity-50 dark:bg-[#1F7A4D] dark:hover:bg-[#19643F]"
            >
              {loading ? "Sending 6-digit OTP..." : "Send Access OTP to Their Email"}
            </button>
          </form>
        ) : (
          <form onSubmit={handleVerifyOtp} className="mt-4 space-y-4">
            {info && (
              <p className="rounded-xl bg-[#0F5132]/10 px-3 py-2 text-xs font-medium text-[#0F5132] dark:bg-[#45B87E]/15 dark:text-[#45B87E]">
                {info}
              </p>
            )}

            <div>
              <label className="mb-2 block text-xs font-medium text-zinc-700 dark:text-zinc-300">
                Enter 6-Digit OTP Shared by {target.display_name}
              </label>
              <OtpDigitBoxes
                length={6}
                value={otp}
                onChange={setOtp}
                disabled={loading}
              />
            </div>

            {error && (
              <p className="rounded-xl bg-rose-600/10 px-3 py-2 text-xs font-medium text-rose-600 dark:text-rose-400">
                {error}
              </p>
            )}

            <button
              type="submit"
              disabled={loading || otp.length !== 6}
              className="w-full rounded-2xl bg-[#0F5132] py-3 text-sm font-semibold text-white transition hover:bg-[#0B3E26] disabled:opacity-50 dark:bg-[#1F7A4D] dark:hover:bg-[#19643F]"
            >
              {loading ? "Verifying OTP..." : "Unlock 30-Min Read-Only View"}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
