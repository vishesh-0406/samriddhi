import { createClient } from "@/lib/supabase/server";
import { requireUnlockedMember } from "@/lib/auth/session";
import { computeProactiveAudit } from "@/lib/ai/financial-auditor";
import { CoachWorkspace } from "@/components/coach/CoachWorkspace";
import { AiAuditMessage, Expense } from "@/types/samriddhi";
import { getDaysAgoISO } from "@/lib/formatters/currency";

const EXPENSE_AUDIT_COLUMNS =
  "id, household_id, member_id, amount_inr, category, need_or_want, payment_mode, merchant, note, spent_at";

export const dynamic = "force-dynamic";
export const revalidate = 0;
export const preferredRegion = "bom1";

export default async function CoachPage() {
  const [{ member }, supabase] = await Promise.all([
    requireUnlockedMember(),
    createClient(),
  ]);

  const sixtyDaysAgo = getDaysAgoISO(60);

  const [{ data: expenses }, { data: messages }] = await Promise.all([
    supabase
      .from("expenses")
      .select(EXPENSE_AUDIT_COLUMNS)
      .eq("member_id", member.id)
      .gte("spent_at", sixtyDaysAgo)
      .order("spent_at", { ascending: false })
      .limit(120),
    supabase
      .from("ai_audit_messages")
      .select("id, member_id, role, content, audit_flags, created_at")
      .eq("member_id", member.id)
      .order("created_at", { ascending: true })
      .limit(40),
  ]);

  const audit = computeProactiveAudit(
    (expenses || []) as Expense[],
    member.monthly_target_inr
  );
  const syncKey = `${audit.monthTotalInr}:${audit.weekTotalInr}:${audit.wantsTotalInr}:${(messages || []).length}`;

  return (
    <CoachWorkspace
      key={syncKey}
      member={member}
      initialAudit={audit}
      initialMessages={(messages || []) as AiAuditMessage[]}
    />
  );
}
