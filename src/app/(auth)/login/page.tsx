"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight, KeyRound, Lock, Mail, Shield, Sparkles } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { ThemeToggle } from "@/components/ui/ThemeToggle";
import { OtpDigitBoxes } from "@/components/auth/OtpDigitBoxes";

export default function LoginPage() {
  const router = useRouter();
  const [authTab, setAuthTab] = useState<"otp" | "password">("otp");
  const [passwordMode, setPasswordMode] = useState<"signin" | "signup">("signin");
  const [step, setStep] = useState<"email" | "otp">("email");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [otp, setOtp] = useState("");
  const [otpLength, setOtpLength] = useState(8);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);

  const handlePasswordAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setInfo(null);
    setLoading(true);
    try {
      const supabase = createClient();
      const cleanEmail = email.trim().toLowerCase();

      if (passwordMode === "signup") {
        const { data, error: signUpErr } = await supabase.auth.signUp({
          email: cleanEmail,
          password,
          options: {
            emailRedirectTo: `${window.location.origin}/auth/callback?next=/pin`,
          },
        });
        if (signUpErr) {
          setError(signUpErr.message);
        } else if (data.session) {
          router.replace("/pin");
          router.refresh();
        } else {
          setInfo(
            "Account created! Check your email to confirm, or turn off 'Confirm email' in Supabase Auth."
          );
        }
      } else {
        const { error: signInErr } = await supabase.auth.signInWithPassword({
          email: cleanEmail,
          password,
        });
        if (signInErr) {
          setError(signInErr.message);
        } else {
          router.replace("/pin");
          router.refresh();
        }
      }
    } catch {
      setError("Failed to connect to Supabase Auth.");
    } finally {
      setLoading(false);
    }
  };

  const handleSendOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setInfo(null);
    setLoading(true);
    try {
      const res = await fetch("/api/auth/send-login-otp", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: email.trim().toLowerCase() }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Could not send login code.");
      } else {
        const len = Number(data.otpLength) || 8;
        setOtpLength(len);
        setOtp("");
        setStep("otp");
        setInfo(`We sent a ${len}-digit login code to your email.`);
      }
    } catch {
      setError("Failed to connect to login service.");
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const supabase = createClient();
      const { error: verifyErr } = await supabase.auth.verifyOtp({
        email: email.trim().toLowerCase(),
        token: otp.trim(),
        type: "email",
      });
      if (verifyErr) {
        setError(verifyErr.message);
      } else {
        router.replace("/pin");
        router.refresh();
      }
    } catch {
      setError("Verification failed. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="mx-auto flex min-h-screen w-full max-w-md flex-col justify-between bg-[#F8F7F4] px-5 py-8 dark:bg-[#121211]">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#0F5132] font-bold text-white shadow-xs dark:bg-[#1F7A4D]">
            ₹
          </div>
          <div>
            <span className="text-base font-bold tracking-tight text-zinc-900 dark:text-zinc-100">
              Samriddhi
            </span>
            <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
              Family Vault &amp; AI Auditor
            </p>
          </div>
        </div>
        <ThemeToggle />
      </div>

      <section className="my-auto rounded-3xl border border-[#E7E5E0] bg-white p-6 shadow-xs dark:border-[#2E2D2B] dark:bg-[#1C1B1A]">
        <div className="mb-4 inline-flex items-center gap-1.5 rounded-full bg-[#0F5132]/10 px-3 py-1 text-xs font-medium text-[#0F5132] dark:bg-[#45B87E]/15 dark:text-[#45B87E]">
          <Shield className="h-3.5 w-3.5" />
          Zero Admin Bypass Privacy
        </div>

        {/* Auth Method Toggle */}
        <div className="mb-5 grid grid-cols-2 gap-1.5 rounded-2xl bg-[#F1EFEA] p-1 dark:bg-[#262523]">
          <button
            type="button"
            onClick={() => {
              setAuthTab("otp");
              setStep("email");
              setError(null);
              setInfo(null);
            }}
            className={`flex items-center justify-center gap-1.5 rounded-xl py-2 text-xs font-semibold transition ${
              authTab === "otp"
                ? "bg-white text-zinc-900 shadow-2xs dark:bg-[#1C1B1A] dark:text-zinc-100"
                : "text-zinc-500 dark:text-zinc-400"
            }`}
          >
            <KeyRound className="h-3.5 w-3.5" />
            Email Code
          </button>
          <button
            type="button"
            onClick={() => {
              setAuthTab("password");
              setError(null);
              setInfo(null);
            }}
            className={`flex items-center justify-center gap-1.5 rounded-xl py-2 text-xs font-semibold transition ${
              authTab === "password"
                ? "bg-white text-zinc-900 shadow-2xs dark:bg-[#1C1B1A] dark:text-zinc-100"
                : "text-zinc-500 dark:text-zinc-400"
            }`}
          >
            <Lock className="h-3.5 w-3.5" />
            Email + Password
          </button>
        </div>

        {authTab === "password" ? (
          <form onSubmit={handlePasswordAuth} className="space-y-4">
            <div>
              <h1 className="text-2xl font-bold tracking-tight text-zinc-900 dark:text-zinc-100">
                {passwordMode === "signin" ? "Sign in" : "Create Member Account"}
              </h1>
              <p className="mt-1 text-xs leading-relaxed text-zinc-500 dark:text-zinc-400">
                Sign in once with your email, then set a 4-digit App Lock PIN for daily unlocks.
              </p>
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-medium text-zinc-700 dark:text-zinc-300">
                Your Email Address
              </label>
              <div className="relative">
                <Mail className="pointer-events-none absolute left-3.5 top-3.5 h-4 w-4 text-zinc-400" />
                <input
                  type="email"
                  required
                  placeholder="you@example.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full rounded-2xl border border-[#E7E5E0] bg-[#F8F7F4] py-3 pl-10 pr-4 text-sm text-zinc-900 outline-none transition placeholder:text-zinc-400 focus:border-[#0F5132] focus:bg-white dark:border-[#2E2D2B] dark:bg-[#121211] dark:text-zinc-100 dark:focus:border-[#45B87E] dark:focus:bg-[#1C1B1A]"
                />
              </div>
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-medium text-zinc-700 dark:text-zinc-300">
                Password
              </label>
              <div className="relative">
                <Lock className="pointer-events-none absolute left-3.5 top-3.5 h-4 w-4 text-zinc-400" />
                <input
                  type="password"
                  required
                  minLength={6}
                  placeholder="At least 6 characters"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full rounded-2xl border border-[#E7E5E0] bg-[#F8F7F4] py-3 pl-10 pr-4 text-sm text-zinc-900 outline-none transition placeholder:text-zinc-400 focus:border-[#0F5132] focus:bg-white dark:border-[#2E2D2B] dark:bg-[#121211] dark:text-zinc-100 dark:focus:border-[#45B87E] dark:focus:bg-[#1C1B1A]"
                />
              </div>
            </div>

            {info && (
              <p className="rounded-xl bg-[#0F5132]/10 px-3 py-2 text-xs font-medium text-[#0F5132] dark:bg-[#45B87E]/15 dark:text-[#45B87E]">
                {info}
              </p>
            )}

            {error && (
              <p className="rounded-xl bg-rose-600/10 px-3 py-2 text-xs font-medium text-rose-600 dark:text-rose-400">
                {error}
              </p>
            )}

            <button
              type="submit"
              disabled={loading}
              className="flex w-full items-center justify-center gap-2 rounded-2xl bg-[#0F5132] py-3.5 text-sm font-semibold text-white shadow-xs transition hover:bg-[#0B3E26] active:scale-[0.99] disabled:opacity-50 dark:bg-[#1F7A4D] dark:hover:bg-[#19643F]"
            >
              {loading
                ? "Please wait..."
                : passwordMode === "signin"
                ? "Sign In"
                : "Create Account"}
              <ArrowRight className="h-4 w-4" />
            </button>

            <button
              type="button"
              onClick={() => {
                setPasswordMode(passwordMode === "signin" ? "signup" : "signin");
                setError(null);
                setInfo(null);
              }}
              className="w-full text-center text-xs font-medium text-[#0F5132] hover:underline dark:text-[#45B87E]"
            >
              {passwordMode === "signin"
                ? "First time here? Create your family member account"
                : "Already registered? Sign in instead"}
            </button>
          </form>
        ) : step === "email" ? (
          <form onSubmit={handleSendOtp} className="space-y-4">
            <div>
              <h1 className="text-2xl font-bold tracking-tight text-zinc-900 dark:text-zinc-100">
                Sign in with Email Code
              </h1>
              <p className="mt-1 text-xs leading-relaxed text-zinc-500 dark:text-zinc-400">
                Vishesh, Vignesh, Venkatesh, and Madhavi each sign in with their own email and 4-digit PIN.
              </p>
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-medium text-zinc-700 dark:text-zinc-300">
                Your Email Address
              </label>
              <div className="relative">
                <Mail className="pointer-events-none absolute left-3.5 top-3.5 h-4 w-4 text-zinc-400" />
                <input
                  type="email"
                  required
                  placeholder="you@example.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full rounded-2xl border border-[#E7E5E0] bg-[#F8F7F4] py-3 pl-10 pr-4 text-sm text-zinc-900 outline-none transition placeholder:text-zinc-400 focus:border-[#0F5132] focus:bg-white dark:border-[#2E2D2B] dark:bg-[#121211] dark:text-zinc-100 dark:focus:border-[#45B87E] dark:focus:bg-[#1C1B1A]"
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
              className="flex w-full items-center justify-center gap-2 rounded-2xl bg-[#0F5132] py-3.5 text-sm font-semibold text-white shadow-xs transition hover:bg-[#0B3E26] active:scale-[0.99] disabled:opacity-50 dark:bg-[#1F7A4D] dark:hover:bg-[#19643F]"
            >
              {loading ? "Sending code..." : "Send Login Code"}
              <ArrowRight className="h-4 w-4" />
            </button>
          </form>
        ) : (
          <form onSubmit={handleVerifyOtp} className="space-y-4">
            <div>
              <h1 className="text-2xl font-bold tracking-tight text-zinc-900 dark:text-zinc-100">
                Enter Email Code
              </h1>
              <p className="mt-1 text-sm text-zinc-500 dark:text-zinc-400">
                Sent to <span className="font-medium text-zinc-900 dark:text-zinc-100">{email}</span>
              </p>
            </div>

            {info && (
              <p className="rounded-xl bg-[#0F5132]/10 px-3 py-2 text-xs font-medium text-[#0F5132] dark:bg-[#45B87E]/15 dark:text-[#45B87E]">
                {info}
              </p>
            )}

            <div>
              <label className="mb-2 block text-xs font-medium text-zinc-700 dark:text-zinc-300">
                {otpLength}-Digit OTP Code
              </label>
              <OtpDigitBoxes
                length={otpLength}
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
              disabled={loading || otp.length < 6}
              className="w-full rounded-2xl bg-[#0F5132] py-3.5 text-sm font-semibold text-white shadow-xs transition hover:bg-[#0B3E26] disabled:opacity-50 dark:bg-[#1F7A4D] dark:hover:bg-[#19643F]"
            >
              {loading ? "Verifying..." : "Verify & Continue"}
            </button>

            <button
              type="button"
              onClick={() => {
                setStep("email");
                setOtp("");
                setError(null);
              }}
              className="w-full text-center text-xs font-medium text-zinc-500 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100"
            >
              Use a different email
            </button>
          </form>
        )}
      </section>

      <div className="flex items-center justify-center gap-1.5 text-xs text-zinc-500 dark:text-zinc-400">
        <Sparkles className="h-3.5 w-3.5 text-[#C2410C] dark:text-[#EA580C]" />
        <span>Row-Level Security ensures private family vaults</span>
      </div>
    </main>
  );
}
