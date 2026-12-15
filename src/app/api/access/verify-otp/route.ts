import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { verifyOtpHash } from "@/lib/security/crypto";

const GRANT_DURATION_MINUTES = 30;
const MAX_OTP_ATTEMPTS = 5;

export async function POST(request: Request) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await request.json();
  const requestId = String(body?.requestId || "");
  const otp = String(body?.otp || "").trim();

  if (!requestId || !/^\d{6}$/.test(otp)) {
    return NextResponse.json({ error: "Valid requestId and 6-digit OTP are required." }, { status: 400 });
  }

  const admin = createAdminClient();
  const { data: reqRow, error } = await admin
    .from("access_otp_requests")
    .select("*")
    .eq("id", requestId)
    .eq("requester_id", user.id)
    .maybeSingle();

  if (error || !reqRow) {
    return NextResponse.json({ error: "OTP request not found." }, { status: 404 });
  }

  if (reqRow.consumed_at) {
    return NextResponse.json({ error: "This OTP has already been used." }, { status: 400 });
  }

  if (new Date(reqRow.expires_at) <= new Date()) {
    return NextResponse.json({ error: "OTP has expired. Request a new code." }, { status: 400 });
  }

  if (reqRow.attempts >= MAX_OTP_ATTEMPTS) {
    return NextResponse.json({ error: "Too many failed OTP attempts. Request a new code." }, { status: 429 });
  }

  const isValid = verifyOtpHash(otp, reqRow.id, reqRow.otp_hash);
  if (!isValid) {
    await admin
      .from("access_otp_requests")
      .update({ attempts: reqRow.attempts + 1 })
      .eq("id", reqRow.id);
    const left = MAX_OTP_ATTEMPTS - (reqRow.attempts + 1);
    return NextResponse.json(
      { error: `Invalid OTP (${left} ${left === 1 ? "attempt" : "attempts"} left).` },
      { status: 401 }
    );
  }

  const now = new Date();
  const grantExpiresAt = new Date(now.getTime() + GRANT_DURATION_MINUTES * 60 * 1000).toISOString();

  await admin
    .from("access_otp_requests")
    .update({ consumed_at: now.toISOString() })
    .eq("id", reqRow.id);

  const { data: grant, error: gErr } = await admin
    .from("temp_view_grants")
    .insert({
      household_id: reqRow.household_id,
      viewer_id: reqRow.requester_id,
      target_member_id: reqRow.target_member_id,
      request_id: reqRow.id,
      expires_at: grantExpiresAt,
    })
    .select("id, target_member_id, expires_at")
    .single();

  if (gErr || !grant) {
    return NextResponse.json({ error: "Failed to create temporary view grant." }, { status: 500 });
  }

  return NextResponse.json({
    ok: true,
    grant,
  });
}
