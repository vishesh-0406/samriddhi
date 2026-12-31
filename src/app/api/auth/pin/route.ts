import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { hashPin, verifyPinHash } from "@/lib/security/crypto";

const PIN_COOKIE_NAME = "samriddhi_pin_uid";
const MAX_ATTEMPTS = 5;
const LOCK_MINUTES = 5;

export const preferredRegion = "bom1";

/**
 * POST /api/auth/pin
 * body: { action: "setup" | "verify" | "reset", pin: "1234" }
 */
export async function POST(request: Request) {
  const supabase = await createClient();
  const [{ data: { user } }, body, cookieStore] = await Promise.all([
    supabase.auth.getUser(),
    request.json().catch(() => ({})),
    cookies(),
  ]);

  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const action = body?.action as "setup" | "verify" | "reset";
  const pin = String(body?.pin || "");

  if (!/^\d{4}$/.test(pin)) {
    return NextResponse.json({ error: "PIN must be exactly 4 digits." }, { status: 400 });
  }

  const admin = createAdminClient();
  const { data: member, error } = await admin
    .from("members")
    .select("id, pin_hash, pin_failed_attempts, pin_locked_until")
    .eq("id", user.id)
    .maybeSingle();

  if (error || !member) {
    return NextResponse.json({ error: "Member profile not found" }, { status: 404 });
  }

  if (action === "setup" || action === "reset") {
    if (member.pin_hash && action === "setup") {
      return NextResponse.json({ error: "PIN already configured" }, { status: 409 });
    }

    if (action === "reset" && member.pin_hash) {
      const lastSignInMs = user.last_sign_in_at
        ? new Date(user.last_sign_in_at).getTime()
        : 0;
      const isFreshLogin = Date.now() - lastSignInMs < 5 * 60 * 1000;
      if (!isFreshLogin) {
        return NextResponse.json(
          { error: "Please re-verify your email before resetting your PIN." },
          { status: 403 }
        );
      }
    }

    const pinHash = hashPin(pin);
    const { error: uErr } = await admin
      .from("members")
      .update({
        pin_hash: pinHash,
        pin_failed_attempts: 0,
        pin_locked_until: null,
      })
      .eq("id", user.id);

    if (uErr) {
      return NextResponse.json({ error: "Failed to save PIN" }, { status: 500 });
    }

    cookieStore.set(PIN_COOKIE_NAME, user.id, {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: 60 * 60 * 12,
    });

    return NextResponse.json({ ok: true, unlocked: true });
  }

  if (action === "verify") {
    if (!member.pin_hash) {
      return NextResponse.json({ error: "PIN not set up yet", needsSetup: true }, { status: 400 });
    }

    if (member.pin_locked_until && new Date(member.pin_locked_until) > new Date()) {
      const remainingSec = Math.ceil(
        (new Date(member.pin_locked_until).getTime() - Date.now()) / 1000
      );
      return NextResponse.json(
        { error: `Too many failed attempts. Try again in ${remainingSec}s.` },
        { status: 429 }
      );
    }

    const isValid = verifyPinHash(pin, member.pin_hash);
    if (!isValid) {
      const nextAttempts = (member.pin_failed_attempts || 0) + 1;
      const shouldLock = nextAttempts >= MAX_ATTEMPTS;
      await admin
        .from("members")
        .update({
          pin_failed_attempts: shouldLock ? 0 : nextAttempts,
          pin_locked_until: shouldLock
            ? new Date(Date.now() + LOCK_MINUTES * 60 * 1000).toISOString()
            : null,
        })
        .eq("id", user.id);

      return NextResponse.json(
        {
          error: shouldLock
            ? `Incorrect PIN. Locked for ${LOCK_MINUTES} minutes.`
            : `Incorrect PIN (${MAX_ATTEMPTS - nextAttempts} tries left).`,
        },
        { status: 401 }
      );
    }

    if ((member.pin_failed_attempts || 0) > 0 || member.pin_locked_until !== null) {
      await admin
        .from("members")
        .update({ pin_failed_attempts: 0, pin_locked_until: null })
        .eq("id", user.id);
    }

    cookieStore.set(PIN_COOKIE_NAME, user.id, {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: 60 * 60 * 12,
    });

    return NextResponse.json({ ok: true, unlocked: true });
  }

  return NextResponse.json({ error: "Invalid PIN action" }, { status: 400 });
}

/**
 * DELETE /api/auth/pin
 * Immediately locks the app by clearing the PIN unlock cookie.
 */
export async function DELETE() {
  const cookieStore = await cookies();
  cookieStore.delete(PIN_COOKIE_NAME);
  return NextResponse.json({ ok: true, locked: true });
}
