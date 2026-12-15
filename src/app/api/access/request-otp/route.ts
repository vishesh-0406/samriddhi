import { NextResponse } from "next/server";
import crypto from "crypto";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { generateSixDigitOtp, hashOtp } from "@/lib/security/crypto";
import { sendAccessOtpEmail } from "@/lib/email/send-otp";

export async function POST(request: Request) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await request.json();
  const targetMemberId = String(body?.targetMemberId || "");
  const enteredEmail = String(body?.targetEmail || "").trim().toLowerCase();

  if (!targetMemberId || !enteredEmail) {
    return NextResponse.json(
      { error: "Target member and their registered email are required." },
      { status: 400 }
    );
  }

  if (targetMemberId === user.id) {
    return NextResponse.json(
      { error: "You already have full access to your own vault." },
      { status: 400 }
    );
  }

  const admin = createAdminClient();

  const { data: requester } = await admin
    .from("members")
    .select("id, household_id, display_name, role_slot")
    .eq("id", user.id)
    .maybeSingle();

  const { data: target } = await admin
    .from("members")
    .select("id, household_id, display_name, email")
    .eq("id", targetMemberId)
    .maybeSingle();

  if (!requester || !target || requester.household_id !== target.household_id) {
    return NextResponse.json({ error: "Member not found in your household." }, { status: 404 });
  }

  if (requester.role_slot !== "me") {
    return NextResponse.json(
      { error: "Only the household admin (Vishesh) can request OTP inspection." },
      { status: 403 }
    );
  }

  // Must match the target member's registered email address
  if (target.email.toLowerCase() !== enteredEmail) {
    return NextResponse.json(
      { error: "Entered email does not match that member's registered email." },
      { status: 403 }
    );
  }

  const requestId = crypto.randomUUID();
  const otp = generateSixDigitOtp();
  const otpHash = hashOtp(otp, requestId);
  const expiresAt = new Date(Date.now() + 10 * 60 * 1000).toISOString();

  const { error: insertErr } = await admin.from("access_otp_requests").insert({
    id: requestId,
    household_id: requester.household_id,
    requester_id: requester.id,
    target_member_id: target.id,
    otp_hash: otpHash,
    expires_at: expiresAt,
  });

  if (insertErr) {
    return NextResponse.json({ error: "Failed to create OTP request." }, { status: 500 });
  }

  const mailResult = await sendAccessOtpEmail({
    toEmail: target.email,
    targetName: target.display_name,
    requesterName: requester.display_name,
    otp,
  });

  if (!mailResult.ok) {
    return NextResponse.json(
      { error: mailResult.error || "Failed to send OTP email." },
      { status: 502 }
    );
  }

  return NextResponse.json({
    ok: true,
    requestId,
    expiresAt,
    message: `6-digit OTP sent to ${target.display_name}'s email.`,
  });
}
