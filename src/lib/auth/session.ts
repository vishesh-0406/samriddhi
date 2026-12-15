import { cache } from "react";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { CurrentMember, Household } from "@/types/samriddhi";

export interface UnlockedSession {
  userId: string;
  member: CurrentMember;
  household: Household;
}

export const getAuthAndMemberState = cache(async () => {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { user: null, member: null, household: null, hasPin: false, isPinUnlocked: false };
  }

  // Single relational query instead of 2 sequential DB roundtrips
  const { data: memberRow } = await supabase
    .from("members")
    .select(
      "id, household_id, role_slot, display_name, email, pin_hash, monthly_target_inr, has_budget_limit, avatar_color, households(id, name, join_code, monthly_budget_inr, created_at)"
    )
    .eq("id", user.id)
    .maybeSingle();

  if (!memberRow) {
    return { user, member: null, household: null, hasPin: false, isPinUnlocked: false };
  }

  const rawHousehold = Array.isArray(memberRow.households)
    ? memberRow.households[0]
    : memberRow.households;

  const cookieStore = await cookies();
  const pinCookie = cookieStore.get("samriddhi_pin_uid")?.value;
  const hasPin = Boolean(memberRow.pin_hash);
  const isPinUnlocked = hasPin && pinCookie === user.id;

  const member: CurrentMember = {
    id: memberRow.id,
    household_id: memberRow.household_id,
    role_slot: memberRow.role_slot,
    display_name: memberRow.display_name,
    email: memberRow.email,
    monthly_target_inr: Number(memberRow.monthly_target_inr),
    has_budget_limit: memberRow.has_budget_limit !== false,
    avatar_color: memberRow.avatar_color,
    has_pin: hasPin,
  };

  const household: Household | null = rawHousehold
    ? {
        id: rawHousehold.id,
        name: rawHousehold.name,
        join_code: rawHousehold.join_code,
        monthly_budget_inr: Number(rawHousehold.monthly_budget_inr),
        created_at: rawHousehold.created_at,
      }
    : null;

  return {
    user,
    member,
    household,
    hasPin,
    isPinUnlocked,
  };
});

export async function requireUnlockedMember(): Promise<UnlockedSession> {
  const state = await getAuthAndMemberState();

  if (!state.user) {
    redirect("/login");
  }
  if (!state.member || !state.household) {
    redirect("/pin");
  }
  if (!state.hasPin || !state.isPinUnlocked) {
    redirect("/pin");
  }

  return {
    userId: state.user.id,
    member: state.member,
    household: state.household,
  };
}
