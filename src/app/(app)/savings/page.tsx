import { createClient } from "@/lib/supabase/server";
import { requireUnlockedMember } from "@/lib/auth/session";
import { SavingsWorkspace } from "@/components/savings/SavingsWorkspace";
import { Expense, SavingsEntry } from "@/types/samriddhi";

export const dynamic = "force-dynamic";
export const revalidate = 0;
export const preferredRegion = "bom1";

export default async function SavingsPage() {
  const [{ member }, supabase] = await Promise.all([
    requireUnlockedMember(),
    createClient(),
  ]);

  const [{ data: savings }, { data: expenses }] = await Promise.all([
    supabase
      .from("savings_entries")
      .select("id, household_id, member_id, amount_inr, bucket, title, note, surplus_month, saved_at, created_at, updated_at")
      .eq("member_id", member.id)
      .order("saved_at", { ascending: false })
      .limit(500),
    supabase
      .from("expenses")
      .select("id, amount_inr, spent_at")
      .eq("member_id", member.id)
      .order("spent_at", { ascending: false })
      .limit(1000),
  ]);

  const initialSavings = (savings || []) as SavingsEntry[];
  const syncKey = initialSavings.map((s) => `${s.id}:${s.updated_at}`).join("|");

  return (
    <SavingsWorkspace
      key={syncKey || "empty"}
      member={member}
      initialSavings={initialSavings}
      expenses={(expenses || []) as Expense[]}
    />
  );
}
