import { createClient } from "@/lib/supabase/server";
import { requireUnlockedMember } from "@/lib/auth/session";
import { LedgerWorkspace } from "@/components/ledger/LedgerWorkspace";
import { Expense } from "@/types/samriddhi";

const EXPENSE_LIST_COLUMNS =
  "id, household_id, member_id, amount_inr, category, need_or_want, payment_mode, merchant, note, spent_at, created_at, updated_at";

export default async function LedgerPage() {
  const [{ member }, supabase] = await Promise.all([
    requireUnlockedMember(),
    createClient(),
  ]);

  const monthStart = new Date();
  monthStart.setDate(1);
  monthStart.setHours(0, 0, 0, 0);

  const { data } = await supabase
    .from("expenses")
    .select(EXPENSE_LIST_COLUMNS)
    .eq("member_id", member.id)
    .gte("spent_at", monthStart.toISOString())
    .order("spent_at", { ascending: false })
    .limit(150);

  return (
    <LedgerWorkspace
      member={member}
      initialExpenses={(data || []) as Expense[]}
    />
  );
}
