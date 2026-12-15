import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { sendLoginOtpEmail } from "@/lib/email/send-otp";

/**
 * POST /api/auth/send-login-otp
 * Generates a real Supabase Auth OTP via Admin API and delivers it through our
 * configured Gmail SMTP / Resend sender — bypassing Supabase's 2-email/hour free limit.
 */
export async function POST(request: Request) {
  const body = await request.json();
  const email = String(body?.email || "").trim().toLowerCase();

  if (!email || !email.includes("@")) {
    return NextResponse.json({ error: "Please enter a valid email address." }, { status: 400 });
  }

  const admin = createAdminClient();
  const { data, error } = await admin.auth.admin.generateLink({
    type: "magiclink",
    email,
  });

  if (error || !data?.properties?.email_otp) {
    return NextResponse.json(
      { error: error?.message || "Could not generate login code." },
      { status: 500 }
    );
  }

  const otp = data.properties.email_otp;
  const mailResult = await sendLoginOtpEmail({ toEmail: email, otp });

  if (!mailResult.ok) {
    return NextResponse.json(
      { error: mailResult.error || "Failed to send login email." },
      { status: 502 }
    );
  }

  return NextResponse.json({
    ok: true,
    otpLength: otp.length,
  });
}
