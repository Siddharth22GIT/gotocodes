import nodemailer from "nodemailer";

let transporter = null;

function buildOtpEmailContent({ name, otp }) {
  const displayName = name || "Developer";
  const subject = `${otp} is your GotoCodes password reset OTP`;
  const text = `Hi ${displayName},\n\nYour one-time password (OTP) to reset your GotoCodes password is: ${otp}\n\nThis code expires in 10 minutes. If you didn't request a password reset, you can safely ignore this email.\n\n— GotoCodes`;
  const html = `
    <div style="background:#050505;color:#f5f5f5;font-family:Inter,Arial,sans-serif;padding:32px 20px;">
      <div style="max-width:460px;margin:0 auto;background:#0d0d0d;border:1px solid #262626;border-radius:16px;padding:28px;">
        <div style="font-size:20px;font-weight:700;letter-spacing:-0.5px;color:#ffffff;margin-bottom:16px;">
          gotocodes
        </div>
        <p style="margin:0 0 12px;font-size:14px;color:#d4d4d4;">
          Hi ${displayName},
        </p>
        <p style="margin:0 0 20px;font-size:14px;line-height:1.6;color:#a3a3a3;">
          Use the verification code below to reset your GotoCodes account password. This code is valid for <strong style="color:#ffffff;">10 minutes</strong>.
        </p>
        <div style="background:#171717;border:1px solid #333333;border-radius:12px;padding:18px;text-align:center;margin-bottom:20px;">
          <span style="font-family:'JetBrains Mono',monospace;font-size:32px;font-weight:700;letter-spacing:8px;color:#ffffff;">
            ${otp}
          </span>
        </div>
        <p style="margin:0;font-size:12px;line-height:1.5;color:#737373;">
          If you didn't request this, you can safely ignore this email. Your password will remain unchanged.
        </p>
      </div>
    </div>
  `;
  return { subject, text, html };
}

async function sendViaBrevo({ to, name, subject, text, html }) {
  const apiKey = process.env.BREVO_API_KEY?.trim();
  const senderEmail = process.env.EMAIL_FROM?.trim() || process.env.SMTP_USER?.trim();
  if (!senderEmail) {
    throw new Error("EMAIL_FROM (or SMTP_USER) must be set when using BREVO_API_KEY.");
  }

  const res = await fetch("https://api.brevo.com/v3/smtp/email", {
    method: "POST",
    headers: {
      accept: "application/json",
      "content-type": "application/json",
      "api-key": apiKey,
    },
    body: JSON.stringify({
      sender: { name: "GotoCodes", email: senderEmail },
      to: [{ email: to, name: name || to }],
      subject,
      htmlContent: html,
      textContent: text,
    }),
  });

  if (!res.ok) {
    const errBody = await res.text();
    throw new Error(`Brevo email failed (${res.status}): ${errBody}`);
  }
}

async function sendViaResend({ to, subject, text, html }) {
  const apiKey = process.env.RESEND_API_KEY?.trim();
  const senderEmail = process.env.EMAIL_FROM?.trim() || "GotoCodes <onboarding@resend.dev>";

  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      from: senderEmail,
      to: [to],
      subject,
      html,
      text,
    }),
  });

  if (!res.ok) {
    const errBody = await res.text();
    throw new Error(`Resend email failed (${res.status}): ${errBody}`);
  }
}

function getSmtpTransporter() {
  const host = process.env.SMTP_HOST?.trim() || "smtp.gmail.com";
  const port = Number(process.env.SMTP_PORT) || 587;
  const user = process.env.SMTP_USER?.trim();
  const pass = process.env.SMTP_PASS?.trim();

  if (
    !user ||
    !pass ||
    user === "your_email@gmail.com" ||
    pass === "your_gmail_app_password"
  ) {
    throw new Error(
      "Email service is not configured on the server (set BREVO_API_KEY or SMTP credentials)."
    );
  }

  if (!transporter) {
    transporter = nodemailer.createTransport({
      host,
      port,
      secure: port === 465,
      family: 4, // Force IPv4 to avoid IPv6 hang on cloud hosts
      pool: true,
      maxConnections: 3,
      connectionTimeout: 10000,
      greetingTimeout: 10000,
      socketTimeout: 15000,
      auth: { user, pass },
    });
  }

  return { transporter, fromEmail: user };
}

export async function sendPasswordResetOtpEmail({ to, name, otp }) {
  const { subject, text, html } = buildOtpEmailContent({ name, otp });

  // 1. Prefer HTTPS API providers (never blocked by Render's outbound SMTP firewall)
  if (process.env.BREVO_API_KEY?.trim()) {
    return sendViaBrevo({ to, name, subject, text, html });
  }

  if (process.env.RESEND_API_KEY?.trim()) {
    return sendViaResend({ to, subject, text, html });
  }

  // 2. Fallback to SMTP (works locally or on hosts allowing outbound ports 587/465)
  const { transporter: client, fromEmail } = getSmtpTransporter();
  try {
    await client.sendMail({
      from: `"GotoCodes" <${fromEmail}>`,
      to,
      subject,
      text,
      html,
    });
  } catch (err) {
    if (err?.code === "ETIMEDOUT" || /timeout/i.test(err?.message || "")) {
      throw new Error(
        "SMTP connection timed out (cloud hosts like Render block outbound SMTP ports 465/587). Add BREVO_API_KEY in Render Environment to send emails over HTTPS."
      );
    }
    throw err;
  }
}
