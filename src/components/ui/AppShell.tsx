"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { BarChart3, Check, Copy, Lock, PiggyBank, SlidersHorizontal, Sparkles, Users, Wallet } from "lucide-react";
import { useEffect, useState } from "react";
import { ThemeToggle } from "@/components/ui/ThemeToggle";
import { ProfileSettingsDrawer } from "@/components/ui/ProfileSettingsDrawer";
import { CurrentMember, Household, ROLE_SLOT_META } from "@/types/samriddhi";

interface AppShellProps {
  member: CurrentMember;
  household: Household;
  children: React.ReactNode;
}

const TABS = [
  { href: "/ledger", label: "Ledger", icon: Wallet },
  { href: "/savings", label: "Savings", icon: PiggyBank },
  { href: "/household", label: "Household", icon: Users },
  { href: "/coach", label: "Kautilya", icon: Sparkles },
  { href: "/stats", label: "Stats", icon: BarChart3 },
];

export function AppShell({ member, household, children }: AppShellProps) {
  const pathname = usePathname();
  const router = useRouter();
  const [copied, setCopied] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [navTarget, setNavTarget] = useState<{ from: string; to: string } | null>(null);

  useEffect(() => {
    for (const tab of TABS) {
      router.prefetch(tab.href);
    }
  }, [router]);

  const isNavigating =
    navTarget !== null && navTarget.from === pathname && navTarget.to !== pathname;
  const activeHref = isNavigating ? navTarget.to : pathname;

  const handleLock = async () => {
    await fetch("/api/auth/pin", { method: "DELETE" });
    router.replace("/pin");
    router.refresh();
  };

  const handleCopyCode = async () => {
    try {
      await navigator.clipboard.writeText(household.join_code);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // ignore clipboard errors
    }
  };

  return (
    <div className="mx-auto flex h-dvh w-full max-w-md flex-col overflow-hidden bg-[#F8F7F4] dark:bg-[#121211]">
      {isNavigating && (
        <div className="fixed left-1/2 top-0 z-50 h-0.5 w-full max-w-md -translate-x-1/2 overflow-hidden bg-transparent">
          <div className="h-full w-1/2 animate-pulse rounded-full bg-[#0F5132] dark:bg-[#45B87E]" />
        </div>
      )}

      {/* Top Header */}
      <header className="no-chrome-select shrink-0 border-b border-[#E7E5E0] bg-[#F8F7F4]/95 px-4 py-3 backdrop-blur-md dark:border-[#2E2D2B] dark:bg-[#121211]/95">
        <div className="flex items-center justify-between gap-2">
          <div className="flex min-w-0 items-center gap-3.5">
            <button
              type="button"
              onClick={() => setSettingsOpen(true)}
              title="Open Profile & Budget Settings"
              className="group relative flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-sm font-bold text-white shadow-2xs transition active:scale-95"
              style={{ backgroundColor: member.avatar_color }}
            >
              {member.display_name.slice(0, 1).toUpperCase()}
              <span className="absolute -bottom-1 -right-1 flex h-4 w-4 items-center justify-center rounded-full border border-[#E7E5E0] bg-white text-zinc-700 ring-2 ring-[#F8F7F4] dark:border-[#2E2D2B] dark:bg-[#1C1B1A] dark:text-zinc-200 dark:ring-[#121211]">
                <SlidersHorizontal className="h-2.5 w-2.5" />
              </span>
            </button>
            <div className="min-w-0">
              <button
                type="button"
                onClick={() => setSettingsOpen(true)}
                className="flex items-center gap-1.5 text-left"
              >
                <span className="truncate text-sm font-bold tracking-tight text-zinc-900 dark:text-zinc-100">
                  {member.display_name}
                </span>
                <span className="shrink-0 rounded-full bg-[#F1EFEA] px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-zinc-600 dark:bg-[#262523] dark:text-zinc-300">
                  {ROLE_SLOT_META[member.role_slot].label}
                </span>
              </button>
              <button
                type="button"
                onClick={handleCopyCode}
                className="flex items-center gap-1 text-[11px] text-zinc-500 transition hover:text-[#0F5132] dark:text-zinc-400 dark:hover:text-[#45B87E]"
                title="Copy family join code"
              >
                <span className="truncate">{household.name}</span>
                <span>•</span>
                <span className="shrink-0 font-mono font-medium">{household.join_code}</span>
                {copied ? (
                  <Check className="h-3 w-3 shrink-0 text-[#0F5132] dark:text-[#45B87E]" />
                ) : (
                  <Copy className="h-3 w-3 shrink-0" />
                )}
              </button>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <ThemeToggle />
            <button
              type="button"
              onClick={handleLock}
              aria-label="Lock Samriddhi"
              title="Lock Vault with PIN"
              className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-[#E7E5E0] bg-white text-zinc-700 shadow-2xs transition hover:bg-[#F1EFEA] active:scale-95 dark:border-[#2E2D2B] dark:bg-[#1C1B1A] dark:text-zinc-200 dark:hover:bg-[#262523]"
            >
              <Lock className="h-4 w-4" />
            </button>
          </div>
        </div>
      </header>

      {/* Main Scrollable Content (contained overscroll prevents browser pull-to-refresh) */}
      <main className="app-scroll-container flex-1 px-4 pt-4 pb-24">{children}</main>

      {/* Bottom Tab Bar */}
      <nav className="no-chrome-select fixed bottom-0 left-1/2 z-40 w-full max-w-md -translate-x-1/2 border-t border-[#E7E5E0] bg-white/95 px-1.5 py-1.5 backdrop-blur-md dark:border-[#2E2D2B] dark:bg-[#1C1B1A]/95">
        <div className="grid grid-cols-5 gap-0.5">
          {TABS.map((tab) => {
            const Icon = tab.icon;
            const active =
              activeHref === tab.href ||
              (tab.href === "/household" && activeHref.startsWith("/inspect"));
            return (
              <Link
                key={tab.href}
                href={tab.href}
                prefetch={true}
                onClick={() => {
                  if (pathname !== tab.href) setNavTarget({ from: pathname, to: tab.href });
                }}
                className={`flex flex-col items-center justify-center gap-0.5 rounded-2xl py-1.5 text-[11px] font-medium transition active:scale-95 ${
                  active
                    ? "text-[#0F5132] dark:text-[#45B87E]"
                    : "text-zinc-500 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-200"
                }`}
              >
                <Icon className={`h-5 w-5 ${active ? "stroke-[2.3]" : "stroke-[1.8]"}`} />
                <span>{tab.label}</span>
              </Link>
            );
          })}
        </div>
      </nav>

      {settingsOpen && (
        <ProfileSettingsDrawer
          member={member}
          household={household}
          onClose={() => setSettingsOpen(false)}
          onSaved={() => {
            setSettingsOpen(false);
            router.refresh();
          }}
        />
      )}
    </div>
  );
}
