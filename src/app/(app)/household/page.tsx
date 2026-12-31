import { createClient } from "@/lib/supabase/server";
import { requireUnlockedMember } from "@/lib/auth/session";
import { HouseholdDashboard } from "@/components/household/HouseholdDashboard";
import { HouseholdOverviewRow, TempViewGrant } from "@/types/samriddhi";

export const dynamic = "force-dynamic";
export const revalidate = 0;
export const preferredRegion = "bom1";

export default async function HouseholdPage() {
  const [{ member, household }, supabase] = await Promise.all([
    requireUnlockedMember(),
    createClient(),
  ]);

  const monthStart = new Date();
  monthStart.setDate(1);
  monthStart.setHours(0, 0, 0, 0);
  const monthEnd = new Date(monthStart);
  monthEnd.setMonth(monthEnd.getMonth() + 1);

  const [{ data: overviewRows }, { data: grants }] = await Promise.all([
    supabase.rpc("get_household_overview", {
      p_month_start: monthStart.toISOString(),
      p_month_end: monthEnd.toISOString(),
    }),
    supabase
      .from("temp_view_grants")
      .select("id, household_id, viewer_id, target_member_id, expires_at, revoked_at, created_at")
      .is("revoked_at", null)
      .gt("expires_at", new Date().toISOString()),
  ]);

  const syncKey = `${(overviewRows || []).map((r: HouseholdOverviewRow) => `${r.member_id}:${r.total_spent_inr}`).join("|")}::${(grants || []).map((g: TempViewGrant) => g.id).join(",")}`;

  return (
    <HouseholdDashboard
      key={syncKey}
      currentMember={member}
      household={household}
      rows={(overviewRows || []) as HouseholdOverviewRow[]}
      activeGrants={(grants || []) as TempViewGrant[]}
    />
  );
}
