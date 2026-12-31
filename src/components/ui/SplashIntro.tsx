"use client";

import { useEffect, useRef, useState } from "react";

const SPLASH_SESSION_KEY = "samriddhi_splash_seen";

export function SplashIntro() {
  const [phase, setPhase] = useState<"idle" | "visible" | "fading" | "hidden">("idle");
  const fadeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const hideTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    const startTimer = setTimeout(() => {
      const isStandalone =
        typeof window !== "undefined" &&
        (window.matchMedia?.("(display-mode: standalone)")?.matches ||
          (window.navigator as Navigator & { standalone?: boolean }).standalone === true);

      if (isStandalone) {
        setPhase("hidden");
        return;
      }

      try {
        if (sessionStorage.getItem(SPLASH_SESSION_KEY) === "1") {
          setPhase("hidden");
          return;
        }
        sessionStorage.setItem(SPLASH_SESSION_KEY, "1");
      } catch {
        // ignore storage errors in private contexts
      }

      setPhase("visible");
      fadeTimerRef.current = setTimeout(() => setPhase("fading"), 550);
      hideTimerRef.current = setTimeout(() => setPhase("hidden"), 750);
    }, 0);

    return () => {
      clearTimeout(startTimer);
      if (fadeTimerRef.current) clearTimeout(fadeTimerRef.current);
      if (hideTimerRef.current) clearTimeout(hideTimerRef.current);
    };
  }, []);

  if (phase === "idle" || phase === "hidden") {
    return null;
  }

  const dismissEarly = () => {
    if (fadeTimerRef.current) clearTimeout(fadeTimerRef.current);
    if (hideTimerRef.current) clearTimeout(hideTimerRef.current);
    setPhase("hidden");
  };

  return (
    <div
      role="button"
      tabIndex={0}
      aria-label="Dismiss welcome splash"
      onClick={dismissEarly}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " " || e.key === "Escape") dismissEarly();
      }}
      className={`fixed inset-0 z-100 flex flex-col items-center justify-center bg-[#0a0f0d] px-6 text-center transition-opacity duration-200 select-none ${
        phase === "fading" ? "pointer-events-none opacity-0" : "opacity-100"
      }`}
    >
      {/* Subtle radial emerald glow behind emblem */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute h-72 w-72 rounded-full blur-3xl"
        style={{
          background:
            "radial-gradient(circle, rgba(16, 185, 129, 0.24) 0%, rgba(15, 81, 50, 0.08) 55%, transparent 75%)",
        }}
      />

      {/* 3D Floating Rupee Emblem */}
      <div className="splash-perspective relative flex flex-col items-center">
        <div className="splash-float-3d relative flex h-24 w-24 items-center justify-center overflow-hidden rounded-[26px] border border-emerald-400/30 bg-gradient-to-br from-[#16653E] via-[#0F5132] to-[#08301D] shadow-[0_20px_50px_rgba(16,185,129,0.28)]">
          {/* Specular sheen sweep */}
          <div
            aria-hidden="true"
            className="splash-sheen-sweep pointer-events-none absolute inset-y-0 w-10 bg-gradient-to-r from-transparent via-white/30 to-transparent"
          />

          {/* Terracotta accent dot matching PWA icon */}
          <span
            aria-hidden="true"
            className="absolute right-3.5 top-3.5 h-2.5 w-2.5 rounded-full bg-[#EA580C] shadow-[0_0_8px_rgba(234,88,12,0.75)]"
          />

          {/* Crisp Rupee Symbol */}
          <span
            className="relative font-sans text-5xl font-extrabold text-[#F8F7F4] drop-shadow-[0_2px_6px_rgba(0,0,0,0.45)]"
            style={{ transform: "translateZ(18px)" }}
          >
            ₹
          </span>
        </div>

        {/* Pulsing shadow underneath */}
        <div
          aria-hidden="true"
          className="splash-shadow-pulse mt-5 h-3 w-20 rounded-full bg-emerald-500/45 blur-md"
        />
      </div>

      {/* Brand Title & Tagline */}
      <div className="splash-fade-up relative mt-6 space-y-1.5">
        <h1 className="text-2xl font-bold tracking-tight text-[#F8F7F4]">
          Welcome to Samriddhi
        </h1>
        <p className="text-xs font-medium tracking-wide text-emerald-300/85">
          One of the ways for your Abhivriddhi
        </p>
      </div>
    </div>
  );
}
