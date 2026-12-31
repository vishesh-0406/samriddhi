export default function LedgerLoading() {
  return (
    <div className="space-y-4 pb-36 animate-pulse">
      {/* Monthly Ledger Summary Card Skeleton */}
      <div className="rounded-3xl border border-[#E7E5E0] bg-white p-4 dark:border-[#2E2D2B] dark:bg-[#1C1B1A]">
        <div className="flex items-start justify-between">
          <div className="space-y-2">
            <div className="h-3.5 w-32 rounded-full bg-[#F1EFEA] dark:bg-[#262523]" />
            <div className="h-7 w-28 rounded-xl bg-[#F1EFEA] dark:bg-[#262523]" />
            <div className="h-3 w-44 rounded-full bg-[#F1EFEA] dark:bg-[#262523]" />
          </div>
          <div className="h-6 w-20 rounded-full bg-[#F1EFEA] dark:bg-[#262523]" />
        </div>
        <div className="mt-3.5 h-2 w-full rounded-full bg-[#F1EFEA] dark:bg-[#262523]" />
      </div>

      {/* Date Strip Skeleton */}
      <div className="flex items-center gap-2 overflow-hidden">
        {[0, 1, 2, 3, 4, 5].map((i) => (
          <div
            key={i}
            className="h-12 w-12 shrink-0 rounded-2xl border border-[#E7E5E0] bg-white dark:border-[#2E2D2B] dark:bg-[#1C1B1A]"
          />
        ))}
      </div>

      {/* Day-Grouped Expense Cards Skeleton */}
      <div className="space-y-2.5">
        <div className="h-10 rounded-2xl border border-[#E7E5E0] bg-white/90 dark:border-[#2E2D2B] dark:bg-[#1C1B1A]/90" />
        <div className="h-20 rounded-2xl border border-[#E7E5E0] bg-white dark:border-[#2E2D2B] dark:bg-[#1C1B1A]" />
        <div className="h-20 rounded-2xl border border-[#E7E5E0] bg-white dark:border-[#2E2D2B] dark:bg-[#1C1B1A]" />
        <div className="h-20 rounded-2xl border border-[#E7E5E0] bg-white dark:border-[#2E2D2B] dark:bg-[#1C1B1A]" />
      </div>
    </div>
  );
}
