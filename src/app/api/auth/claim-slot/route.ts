import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { generateFamilyJoinCode } from "@/lib/security/crypto";
import { ROLE_SLOT_META, RoleSlot } from "@/types/samriddhi";

const VALID_SLOTS: RoleSlot[] = ["me", "brother", "dad", "mom"];

export const dynamic = "force-dynamic";
export const revalidate = 0;
export const preferredRegion = "bom1";

/**
 * GET /api/auth/claim-slot?joinCode=SAM-XXXX
 * Looks up a household by join code and returns which of the 4 slots are taken.
 * Never exposes member emails or sensitive fields.
 */
export async function GET(request: Request) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { searchParams } = new URL(request.url);
  const joinCode = (searchParams.get("joinCode") || "").trim().toUpperCase();
  if (!joinCode) {
    return NextResponse.json({ error: "Join code is required" }, { status: 400 });
  }

  const admin = createAdminClient();
  const { data: household, error } = await admin
    .from("households")
    .select("id, name, join_code, monthly_budget_inr")
    .eq("join_code", joinCode)
    .maybeSingle();

  if (error || !household) {
    return NextResponse.json({ error: "No household found with that code" }, { status: 404 });
  }

  const { data: members } = await admin
    .from("members")
    .select("id, role_slot, display_name, email, pin_hash")
    .eq("household_id", household.id);

  const claimedMembers = (members || []).filter((m) =>
    Boolean(m.id || m.email || m.pin_hash)
  );
  const takenSet = new Set(claimedMembers.map((m) => m.role_slot as RoleSlot));
  const availableSlots = VALID_SLOTS.filter((slot) => !takenSet.has(slot));

  return NextResponse.json(
    {
      household,
      takenSlots: claimedMembers.map((m) => ({
        role_slot: m.role_slot,
        display_name: m.display_name,
      })),
      availableSlots,
      allClaimed: availableSlots.length === 0,
    },
    {
      headers: {
        "Cache-Control": "no-store, max-age=0",
      },
    }
  );
}

/**
 * POST /api/auth/claim-slot
 * Creates a new household OR joins an existing household and binds auth.uid()
 * to one of the 4 slots: dad, mom, brother, me.
 */
export async function POST(request: Request) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user || !user.email) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await request.json();
  const mode = body?.mode as "create" | "join";
  const roleSlot = body?.roleSlot as RoleSlot;
  const displayName = String(body?.displayName || "").trim();
  const monthlyTargetInr = Number(body?.monthlyTargetInr) || ROLE_SLOT_META[roleSlot]?.defaultTargetInr || 15000;

  if (!VALID_SLOTS.includes(roleSlot)) {
    return NextResponse.json({ error: "Invalid family slot" }, { status: 400 });
  }

  if (!displayName || displayName.length > 40) {
    return NextResponse.json({ error: "Please enter a valid name (max 40 chars)" }, { status: 400 });
  }

  const admin = createAdminClient();

  // Check if user already claimed a member profile
  const { data: existingSelf } = await admin
    .from("members")
    .select("id, household_id")
    .eq("id", user.id)
    .maybeSingle();

  if (existingSelf) {
    return NextResponse.json({ error: "Profile already registered" }, { status: 409 });
  }

  let householdId: string;
  let joinCodeOut: string;

  if (mode === "create") {
    const householdName = String(body?.householdName || "Samriddhi Family").trim() || "Samriddhi Family";
    const monthlyBudget = Number(body?.monthlyBudgetInr) || 60000;
    const code = generateFamilyJoinCode();

    const { data: newHousehold, error: hErr } = await admin
      .from("households")
      .insert({
        name: householdName,
        join_code: code,
        monthly_budget_inr: monthlyBudget,
      })
      .select("id, join_code")
      .single();

    if (hErr || !newHousehold) {
      return NextResponse.json({ error: "Failed to create household" }, { status: 500 });
    }
    householdId = newHousehold.id;
    joinCodeOut = newHousehold.join_code;
  } else {
    if (mode !== "join") {
      return NextResponse.json({ error: "Invalid onboarding mode" }, { status: 400 });
    }

    const joinCode = String(body?.joinCode || "").trim().toUpperCase();
    if (!joinCode) {
      return NextResponse.json({ error: "Family join code is required" }, { status: 400 });
    }
    const { data: household, error: hErr } = await admin
      .from("households")
      .select("id, join_code")
      .eq("join_code", joinCode)
      .maybeSingle();

    if (hErr || !household) {
      return NextResponse.json({ error: "Invalid family join code" }, { status: 404 });
    }
    householdId = household.id;
    joinCodeOut = household.join_code;

    // Server-side guard: verify target slot is still unclaimed before inserting
    const { data: existingMembers } = await admin
      .from("members")
      .select("id, role_slot, email, pin_hash")
      .eq("household_id", householdId);

    const claimedSlots = new Set(
      (existingMembers || [])
        .filter((m) => Boolean(m.id || m.email || m.pin_hash))
        .map((m) => m.role_slot as RoleSlot)
    );

    if (claimedSlots.size >= VALID_SLOTS.length) {
      return NextResponse.json(
        {
          error:
            "All family slots in this household are already active. Please sign in with your existing account.",
        },
        { status: 409 }
      );
    }

    if (claimedSlots.has(roleSlot)) {
      return NextResponse.json(
        {
          error: `The ${ROLE_SLOT_META[roleSlot].label} slot is already active. Please choose an available slot or sign in with your existing account.`,
        },
        { status: 409 }
      );
    }
  }

  const { error: mErr } = await admin.from("members").insert({
    id: user.id,
    household_id: householdId,
    role_slot: roleSlot,
    display_name: displayName,
    email: user.email.toLowerCase(),
    monthly_target_inr: monthlyTargetInr,
    avatar_color: ROLE_SLOT_META[roleSlot].defaultColor,
  });

  if (mErr) {
    const message = mErr.code === "23505"
      ? `The ${ROLE_SLOT_META[roleSlot].label} slot is already taken in this household.`
      : mErr.message;
    return NextResponse.json({ error: message }, { status: 409 });
  }

  return NextResponse.json({
    ok: true,
    householdId,
    joinCode: joinCodeOut,
  });
}
