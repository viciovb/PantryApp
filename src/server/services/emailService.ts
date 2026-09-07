import nodemailer, { Transporter } from 'nodemailer';
import { getSetting } from '../db/settings.js';

export interface SmtpConfig {
  host: string;
  port: number;
  secure: boolean;
  auth?: {
    user: string;
    pass: string;
  };
  from: string;
}

export function getSmtpConfig(): SmtpConfig {
  const host = getSetting('smtp_host') || process.env.SMTP_HOST || 'smtp.gmail.com';
  const port = parseInt(getSetting('smtp_port') || process.env.SMTP_PORT || '587', 10);
  const secureSetting = getSetting('smtp_secure') || process.env.SMTP_SECURE;
  const secure = secureSetting === 'true' || port === 465;

  const user = getSetting('smtp_user') || process.env.SMTP_USER || '';
  const pass = getSetting('smtp_pass') || process.env.SMTP_PASS || '';
  const from = getSetting('smtp_from') || process.env.SMTP_FROM || (user ? `Pantry Hub <${user}>` : 'Pantry Hub <noreply@pantryhub.local>');

  const config: SmtpConfig = {
    host,
    port,
    secure,
    from
  };

  if (user && pass) {
    config.auth = { user, pass };
  }

  return config;
}

export function getTransporter(): Transporter {
  const config = getSmtpConfig();
  return nodemailer.createTransport({
    host: config.host,
    port: config.port,
    secure: config.secure,
    auth: config.auth,
    connectionTimeout: 10000,
    greetingTimeout: 10000,
    socketTimeout: 15000
  });
}

function escapeHtml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

export async function sendPasswordResetEmail(params: {
  to: string;
  username: string;
  resetUrl: string;
}): Promise<{ sent: boolean; messageId?: string }> {
  const config = getSmtpConfig();
  const transporter = getTransporter();

  const html = `
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Reset Your Pantry Hub Password</title>
</head>
<body style="margin: 0; padding: 24px; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; background-color: #f8fafc; color: #0f172a;">
  <div style="max-width: 520px; margin: 0 auto; background-color: #ffffff; border-radius: 16px; padding: 32px; border: 1px solid #e2e8f0; box-shadow: 0 4px 6px -1px rgba(0, 0, 0, 0.05);">
    <div style="display: flex; align-items: center; margin-bottom: 24px;">
      <span style="font-size: 28px; margin-right: 8px;">🥫</span>
      <h2 style="margin: 0; font-size: 20px; font-weight: 700; color: #0f172a;">Pantry Hub</h2>
    </div>

    <h3 style="margin: 0 0 12px 0; font-size: 18px; font-weight: 600; color: #0f172a;">Reset Your Password</h3>
    <p style="margin: 0 0 16px 0; font-size: 14px; line-height: 1.5; color: #475569;">
      Hello <strong>${escapeHtml(params.username)}</strong>,
    </p>
    <p style="margin: 0 0 24px 0; font-size: 14px; line-height: 1.5; color: #475569;">
      We received a request to reset the password for your Pantry Hub account. Click the button below to choose a new password. This link is valid for <strong>30 minutes</strong>.
    </p>

    <div style="text-align: center; margin: 32px 0;">
      <a href="${params.resetUrl}" style="display: inline-block; background-color: #059669; color: #ffffff; text-decoration: none; font-weight: 600; font-size: 14px; padding: 12px 28px; border-radius: 10px; box-shadow: 0 2px 4px rgba(5, 150, 105, 0.2);">
        Reset Password
      </a>
    </div>

    <p style="margin: 0 0 8px 0; font-size: 12px; color: #64748b; word-break: break-all;">
      Or copy and paste this link into your browser:<br>
      <a href="${params.resetUrl}" style="color: #059669;">${params.resetUrl}</a>
    </p>

    <hr style="border: none; border-top: 1px solid #f1f5f9; margin: 24px 0 16px 0;">
    <p style="margin: 0; font-size: 11px; color: #94a3b8; text-align: center;">
      If you did not request a password reset, you can safely ignore this email. Your password will remain unchanged.
    </p>
  </div>
</body>
</html>
  `.trim();

  const text = `
Hello ${params.username},

We received a request to reset the password for your Pantry Hub account.

To choose a new password, visit the link below (valid for 30 minutes):
${params.resetUrl}

If you did not request this, you can safely ignore this email.
  `.trim();

  const info = await transporter.sendMail({
    from: config.from,
    to: params.to,
    subject: 'Reset Your Pantry Hub Password',
    text,
    html
  });

  return {
    sent: true,
    messageId: info.messageId
  };
}

export async function sendTestEmail(to: string): Promise<{ sent: boolean; messageId?: string }> {
  const config = getSmtpConfig();
  const transporter = getTransporter();

  const info = await transporter.sendMail({
    from: config.from,
    to,
    subject: '🥫 Pantry Hub — SMTP Test Email',
    text: 'Your SMTP email configuration in Pantry Hub is working successfully!',
    html: `
      <div style="font-family: sans-serif; padding: 20px; background-color: #f8fafc; border-radius: 12px;">
        <h2 style="color: #059669; margin-top: 0;">🥫 Pantry Hub</h2>
        <p>Your SMTP configuration has been verified and is working successfully!</p>
        <p style="font-size: 12px; color: #64748b;">Sent at ${new Date().toISOString()}</p>
      </div>
    `
  });

  return {
    sent: true,
    messageId: info.messageId
  };
}
