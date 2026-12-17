import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { generateCoachReply } from "@/lib/ai/financial-auditor";
import {
  CurrentMember,
  Expense,
  HouseholdOverviewRow,
  SavingsEntry,
} from "@/types/samriddhi";

export async function POST(request: Request) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await request.json();
  const question = String(body?.message || "").trim();
  if (!question) {
    return NextResponse.json({ error: "Message is required" }, { status: 400 });
  }

  const { data: memberRow } = await supabase
    .from("members")
    .select(
      "id, household_id, role_slot, display_name, email, monthly_target_inr, has_budget_limit, avatar_color, pin_hash"
    )
    .eq("id", user.id)
    .single();

  if (!memberRow) {
    return NextResponse.json({ error: "Member profile not found" }, { status: 404 });
  }

  const member: CurrentMember = {
    id: memberRow.id,
    household_id: memberRow.household_id,
    role_slot: memberRow.role_slot,
    display_name: memberRow.display_name,
    email: memberRow.email,
    monthly_target_inr: Number(memberRow.monthly_target_inr),
    has_budget_limit: memberRow.has_budget_limit !== false,
    avatar_color: memberRow.avatar_color,
    has_pin: Boolean(memberRow.pin_hash),
  };

  const sixtyDaysAgo = new Date(Date.now() - 60 * 24 * 60 * 60 * 1000).toISOString();
  const monthStart = new Date();
  monthStart.setDate(1);
  monthStart.setHours(0, 0, 0, 0);
  const monthEnd = new Date(monthStart);
  monthEnd.setMonth(monthEnd.getMonth() + 1);

  // Strictly scoped by RLS + explicit member_id = user.id filter
  const [{ data: expenses }, { data: savings }, { data: overview }, { data: history }] =
    await Promise.all([
      supabase
        .from("expenses")
        .select("*")
        .eq("member_id", user.id)
        .gte("spent_at", sixtyDaysAgo)
        .order("spent_at", { ascending: false })
        .limit(120),
      supabase
        .from("savings_entries")
        .select("*")
        .eq("member_id", user.id)
        .order("saved_at", { ascending: false })
        .limit(120),
      supabase.rpc("get_household_overview", {
        p_month_start: monthStart.toISOString(),
        p_month_end: monthEnd.toISOString(),
      }),
      supabase
        .from("ai_audit_messages")
        .select("role, content")
        .eq("member_id", user.id)
        .order("created_at", { ascending: false })
        .limit(8),
    ]);

  const { reply, audit } = await generateCoachReply({
    question,
    member,
    expenses: (expenses || []) as Expense[],
    savings: (savings || []) as SavingsEntry[],
    householdOverview: (overview || []) as HouseholdOverviewRow[],
    recentHistory: (
      (history || []) as Array<{ role: "user" | "assistant"; content: string }>
    ).reverse(),
  });

  const { data: savedRows } = await supabase
    .from("ai_audit_messages")
    .insert([
      { member_id: user.id, role: "user", content: question },
      {
        member_id: user.id,
        role: "assistant",
        content: reply,
        audit_flags: {
          impulse_leaks: audit.flaggedLeaks,
          weekly_cutback_target_inr: audit.weeklyCutbackTargetInr,
          top_leak_category: audit.topLeakCategory,
        },
      },
    ])
    .select("*");

  return NextResponse.json({
    reply,
    audit,
    savedMessages: savedRows || [],
  });
}
