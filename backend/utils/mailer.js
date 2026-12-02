import nodemailer from "nodemailer";

let transporter = null;

function getTransporter() {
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
      "Email service (SMTP_USER / SMTP_PASS) is not configured on the server."
    );
  }

  if (!transporter) {
    transporter = nodemailer.createTransport({
      host,
      port,
      secure: port === 465,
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
  const { transporter: client, fromEmail } = getTransporter();
  const displayName = name || "Developer";

  await client.sendMail({
    from: `"GotoCodes" <${fromEmail}>`,
    to,
    subject: `${otp} is your GotoCodes password reset OTP`,
    text: `Hi ${displayName},\n\nYour one-time password (OTP) to reset your GotoCodes password is: ${otp}\n\nThis code expires in 10 minutes. If you didn't request a password reset, you can safely ignore this email.\n\n— GotoCodes`,
    html: `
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
    `,
  });
}
