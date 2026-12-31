import { createClient } from "@/lib/supabase/server";
import { requireUnlockedMember } from "@/lib/auth/session";
import { PersonalStatsDashboard } from "@/components/stats/PersonalStatsDashboard";
import { Expense, HouseholdOverviewRow } from "@/types/samriddhi";

export const dynamic = "force-dynamic";
export const revalidate = 0;
export const preferredRegion = "bom1";

export default async function StatsPage() {
  const [{ member }, supabase] = await Promise.all([
    requireUnlockedMember(),
    createClient(),
  ]);

  const now = new Date();
  const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);
  const monthEnd = new Date(now.getFullYear(), now.getMonth() + 1, 1);

  const [{ data: expenses }, { data: overviewRows }] = await Promise.all([
    supabase
      .from("expenses")
      .select("id, amount_inr, category, need_or_want, spent_at")
      .eq("member_id", member.id)
      .order("spent_at", { ascending: false })
      .limit(1000),
    supabase.rpc("get_household_overview", {
      p_month_start: monthStart.toISOString(),
      p_month_end: monthEnd.toISOString(),
    }),
  ]);

  return (
    <PersonalStatsDashboard
      member={member}
      expenses={(expenses || []) as Expense[]}
      overviewRows={(overviewRows || []) as HouseholdOverviewRow[]}
    />
  );
}
