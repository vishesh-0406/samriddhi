import { createClient } from "@/lib/supabase/server";
import { requireUnlockedMember } from "@/lib/auth/session";
import { LedgerWorkspace } from "@/components/ledger/LedgerWorkspace";
import { Expense } from "@/types/samriddhi";
import { getDaysAgoISO } from "@/lib/formatters/currency";

const EXPENSE_LIST_COLUMNS =
  "id, household_id, member_id, amount_inr, category, need_or_want, payment_mode, merchant, note, spent_at, created_at, updated_at";

export const dynamic = "force-dynamic";
export const revalidate = 0;
export const preferredRegion = "bom1";

export default async function LedgerPage() {
  const [{ member }, supabase] = await Promise.all([
    requireUnlockedMember(),
    createClient(),
  ]);

  // Load recent 180 days (up to 400 rows) so the date strip & bottom-sheet calendar can inspect older dates
  const windowStart = getDaysAgoISO(180);

  const { data } = await supabase
    .from("expenses")
    .select(EXPENSE_LIST_COLUMNS)
    .eq("member_id", member.id)
    .gte("spent_at", windowStart)
    .order("spent_at", { ascending: false })
    .limit(400);

  return (
    <LedgerWorkspace
      member={member}
      initialExpenses={(data || []) as Expense[]}
    />
  );
}
