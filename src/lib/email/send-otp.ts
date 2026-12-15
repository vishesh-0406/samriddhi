import nodemailer from "nodemailer";

interface DeliverEmailParams {
  toEmail: string;
  subject: string;
  html: string;
}

async function deliverEmail({
  toEmail,
  subject,
  html,
}: DeliverEmailParams): Promise<{ ok: boolean; error?: string }> {
  // 1. Prefer Resend if configured
  const resendKey = process.env.RESEND_API_KEY;
  if (resendKey) {
    const from = process.env.EMAIL_FROM || "Samriddhi <onboarding@resend.dev>";
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${resendKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from,
        to: [toEmail],
        subject,
        html,
      }),
    });
    if (res.ok) {
      return { ok: true };
    }
    const errText = await res.text();
    return { ok: false, error: `Email delivery failed: ${errText}` };
  }

  // 2. Nodemailer SMTP (e.g. Gmail App Password)
  const smtpHost = process.env.SMTP_HOST;
  const smtpUser = process.env.SMTP_USER;
  const smtpPass = process.env.SMTP_PASS;
  if (smtpHost && smtpUser && smtpPass) {
    try {
      const transporter = nodemailer.createTransport({
        host: smtpHost,
        port: Number(process.env.SMTP_PORT || 587),
        secure: Number(process.env.SMTP_PORT || 587) === 465,
        auth: { user: smtpUser, pass: smtpPass },
      });
      const fromAddress =
        process.env.EMAIL_FROM && !process.env.EMAIL_FROM.includes("resend.dev")
          ? process.env.EMAIL_FROM
          : `Samriddhi <${smtpUser}>`;
      await transporter.sendMail({
        from: fromAddress,
        to: toEmail,
        subject,
        html,
      });
      return { ok: true };
    } catch (err) {
      return {
        ok: false,
        error: err instanceof Error ? err.message : "SMTP email failed",
      };
    }
  }

  return {
    ok: false,
    error:
      "Email provider not configured. Set RESEND_API_KEY or SMTP_HOST/SMTP_USER/SMTP_PASS in .env.local.",
  };
}

interface SendAccessOtpEmailParams {
  toEmail: string;
  targetName: string;
  requesterName: string;
  otp: string;
}

export async function sendAccessOtpEmail({
  toEmail,
  targetName,
  requesterName,
  otp,
}: SendAccessOtpEmailParams): Promise<{ ok: boolean; error?: string }> {
  const subject = `Samriddhi Access OTP: ${otp} (Requested by ${requesterName})`;
  const html = `
    <div style="font-family:system-ui,-apple-system,sans-serif;max-width:480px;margin:0 auto;padding:24px;border:1px solid #e2e8f0;border-radius:16px;">
      <h2 style="margin:0 0 8px;color:#0f172a;">Samriddhi Privacy Access Request</h2>
      <p style="color:#475569;font-size:14px;line-height:1.5;">
        Hi <strong>${targetName}</strong>,<br/>
        <strong>${requesterName}</strong> is requesting temporary, read-only access (30 minutes) to inspect your detailed expense book.
      </p>
      <div style="margin:20px 0;padding:16px;background:#f1f5f9;border-radius:12px;text-align:center;">
        <div style="font-size:11px;text-transform:uppercase;letter-spacing:1px;color:#64748b;">One-Time Password</div>
        <div style="font-size:32px;font-weight:700;letter-spacing:8px;color:#059669;margin-top:4px;">${otp}</div>
      </div>
      <p style="color:#64748b;font-size:12px;line-height:1.5;">
        Only share this 6-digit OTP with ${requesterName} if you approve read-only access. It expires in 10 minutes, and you can revoke access anytime from your Household tab.
      </p>
    </div>
  `;

  return deliverEmail({ toEmail, subject, html });
}

export async function sendLoginOtpEmail({
  toEmail,
  otp,
}: {
  toEmail: string;
  otp: string;
}): Promise<{ ok: boolean; error?: string }> {
  const subject = `Your Samriddhi Login Code: ${otp}`;
  const html = `
    <div style="font-family:system-ui,-apple-system,sans-serif;max-width:480px;margin:0 auto;padding:24px;border:1px solid #e2e8f0;border-radius:16px;">
      <h2 style="margin:0 0 8px;color:#0f172a;">Sign in to Samriddhi</h2>
      <p style="color:#475569;font-size:14px;line-height:1.5;">
        Use the login code below to sign in to your private family vault:
      </p>
      <div style="margin:20px 0;padding:16px;background:#f1f5f9;border-radius:12px;text-align:center;">
        <div style="font-size:11px;text-transform:uppercase;letter-spacing:1px;color:#64748b;">Login Code</div>
        <div style="font-size:32px;font-weight:700;letter-spacing:6px;color:#059669;margin-top:4px;">${otp}</div>
      </div>
      <p style="color:#64748b;font-size:12px;line-height:1.5;">
        If you did not request this login code, you can safely ignore this email.
      </p>
    </div>
  `;

  return deliverEmail({ toEmail, subject, html });
}
