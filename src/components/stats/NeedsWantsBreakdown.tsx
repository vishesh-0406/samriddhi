"use client";

import { CATEGORY_META, ExpenseCategory } from "@/types/samriddhi";
import { formatINR } from "@/lib/formatters/currency";

export interface CategorySubsetItem {
  category: ExpenseCategory;
  amount: number;
  pct: number;
}

interface NeedsWantsBreakdownProps {
  personalNeedsInr: number;
  personalWantsInr: number;
  householdNeedsInr: number;
  householdWantsInr: number;
  needSubsets?: CategorySubsetItem[];
  wantSubsets?: CategorySubsetItem[];
}

function RatioBar({
  label,
  needs,
  wants,
}: {
  label: string;
  needs: number;
  wants: number;
}) {
  const total = needs + wants;
  const needsPct = total > 0 ? Math.round((needs / total) * 100) : 0;
  const wantsPct = total > 0 ? 100 - needsPct : 0;

  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between text-xs">
        <span className="font-semibold text-zinc-700 dark:text-zinc-300">{label}</span>
        <span className="font-mono text-zinc-500 dark:text-zinc-400">
          {needsPct}% Needs · {wantsPct}% Wants
        </span>
      </div>

      <div className="flex h-3 w-full overflow-hidden rounded-full bg-[#F1EFEA] dark:bg-[#262523]">
        {total > 0 && (
          <>
            <div
              className="h-full bg-[#0F5132] transition-all duration-300 dark:bg-[#45B87E]"
              style={{ width: `${needsPct}%` }}
            />
            <div
              className="h-full bg-[#C2410C] transition-all duration-300 dark:bg-[#EA580C]"
              style={{ width: `${wantsPct}%` }}
            />
          </>
        )}
      </div>

      <div className="flex justify-between font-mono text-[11px] text-zinc-500 dark:text-zinc-400">
        <span>Needs: {formatINR(needs)}</span>
        <span>Wants: {formatINR(wants)}</span>
      </div>
    </div>
  );
}

function SubsetGroup({
  title,
  accentClass,
  barColor,
  items,
}: {
  title: string;
  accentClass: string;
  barColor: string;
  items: CategorySubsetItem[];
}) {
  if (items.length === 0) return null;

  return (
    <div className="rounded-2xl bg-[#F8F7F4] p-3 dark:bg-[#121211]">
      <div className={`mb-2 text-[11px] font-bold uppercase tracking-wider ${accentClass}`}>
        {title}
      </div>
      <div className="space-y-2">
        {items.map((item) => (
          <div key={item.category} className="space-y-1">
            <div className="flex items-center justify-between text-[11px]">
              <span className="font-medium text-zinc-700 dark:text-zinc-300">
                {CATEGORY_META[item.category].label}
              </span>
              <span className="font-mono font-semibold text-zinc-900 dark:text-zinc-100">
                {formatINR(item.amount)}{" "}
                <span className="text-zinc-400">({item.pct}%)</span>
              </span>
            </div>
            <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#E7E5E0] dark:bg-[#262523]">
              <div
                className="h-full rounded-full"
                style={{ width: `${Math.max(4, item.pct)}%`, backgroundColor: barColor }}
              />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

export function NeedsWantsBreakdown({
  personalNeedsInr,
  personalWantsInr,
  householdNeedsInr,
  householdWantsInr,
  needSubsets = [],
  wantSubsets = [],
}: NeedsWantsBreakdownProps) {
  return (
    <section className="space-y-4 rounded-3xl border border-[#E7E5E0] bg-white p-4 shadow-2xs dark:border-[#2E2D2B] dark:bg-[#1C1B1A]">
      <div>
        <h2 className="text-sm font-bold text-zinc-900 dark:text-zinc-100">
          Needs vs. Wants Ratio
        </h2>
        <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
          Parent sets with nested category breakdowns (ideal: ≤ 30% Wants)
        </p>
      </div>

      <RatioBar
        label="Your Vault"
        needs={personalNeedsInr}
        wants={personalWantsInr}
      />

      {/* Nested Subsets under Need & Want */}
      {(needSubsets.length > 0 || wantSubsets.length > 0) && (
        <div className="grid gap-2.5 sm:grid-cols-2">
          <SubsetGroup
            title="Need Subsets"
            accentClass="text-[#0F5132] dark:text-[#45B87E]"
            barColor="#0F5132"
            items={needSubsets}
          />
          <SubsetGroup
            title="Want Subsets"
            accentClass="text-[#C2410C] dark:text-[#EA580C]"
            barColor="#C2410C"
            items={wantSubsets}
          />
        </div>
      )}

      <div className="border-t border-[#E7E5E0] pt-3 dark:border-[#2E2D2B]">
        <RatioBar
          label="Household Combined"
          needs={householdNeedsInr}
          wants={householdWantsInr}
        />
      </div>
    </section>
  );
}
