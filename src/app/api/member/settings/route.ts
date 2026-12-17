import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";

export async function PATCH(request: Request) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await request.json();
  const displayName = String(body?.display_name || "").trim();
  const hasBudgetLimit = Boolean(body?.has_budget_limit);
  const monthlyTargetInr = Number(body?.monthly_target_inr);
  const householdBudgetInr =
    body?.household_budget_inr !== undefined ? Number(body.household_budget_inr) : null;

  if (!displayName || displayName.length > 40) {
    return NextResponse.json({ error: "Please enter a valid name (1-40 chars)." }, { status: 400 });
  }

  if (hasBudgetLimit && (!Number.isFinite(monthlyTargetInr) || monthlyTargetInr < 100)) {
    return NextResponse.json(
      { error: "Monthly target must be at least ₹100." },
      { status: 400 }
    );
  }

  const admin = createAdminClient();
  const { data: self, error: selfErr } = await admin
    .from("members")
    .select("id, household_id, role_slot, monthly_target_inr")
    .eq("id", user.id)
    .single();

  if (selfErr || !self) {
    return NextResponse.json({ error: "Member profile not found" }, { status: 404 });
  }

  const nextTarget =
    hasBudgetLimit && Number.isFinite(monthlyTargetInr)
      ? Math.round(monthlyTargetInr)
      : Number(self.monthly_target_inr) || 15000;

  const { error: uErr } = await admin
    .from("members")
    .update({
      display_name: displayName,
      has_budget_limit: hasBudgetLimit,
      monthly_target_inr: nextTarget,
    })
    .eq("id", user.id);

  if (uErr) {
    return NextResponse.json({ error: uErr.message }, { status: 500 });
  }

  if (
    self.role_slot === "me" &&
    householdBudgetInr !== null &&
    Number.isFinite(householdBudgetInr) &&
    householdBudgetInr >= 1000
  ) {
    await admin
      .from("households")
      .update({ monthly_budget_inr: Math.round(householdBudgetInr) })
      .eq("id", self.household_id);
  }

  return NextResponse.json({ ok: true });
}
