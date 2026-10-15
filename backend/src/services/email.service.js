import nodemailer from 'nodemailer';
import { env, maskSecret } from '../config/env.js';

let transporter = null;

function getTransporter() {
  if (transporter) return transporter;

  const host = process.env.SMTP_HOST || 'smtp.gmail.com';
  const port = Number(process.env.SMTP_PORT) || 587;
  const user = process.env.SMTP_USER || process.env.EMAIL_USER;
  const pass = process.env.SMTP_PASS || process.env.EMAIL_PASS;
  const secure = process.env.SMTP_SECURE === 'true' || port === 465;

  if (user && pass) {
    transporter = nodemailer.createTransport({
      host,
      port,
      secure,
      auth: { user, pass },
      tls: { rejectUnauthorized: env.APP_ENV === 'production' }
    });
  }

  return transporter;
}

/**
 * Dispatch 6-digit authentication verification code via Email
 */
export async function sendAuthOtpEmail({ toEmail, otp, purpose = 'ATTENDEE_LOGIN', recipientName = '' }) {
  const cleanEmail = String(toEmail || '').trim().toLowerCase();
  if (!cleanEmail || !cleanEmail.includes('@')) {
    return { success: false, error: 'Valid email address is required.' };
  }

  const maskedEmail = cleanEmail.replace(/(.{2})(.*)(@.*)/, (_m, p1, p2, p3) => `${p1}${'*'.repeat(Math.max(3, p2.length))}${p3}`);

  const portalLabels = {
    ATTENDEE_LOGIN: 'Attendee Pass Portal',
    STAFF_LOGIN: 'Staff Gate Operations Portal',
    ADMIN_LOGIN: 'Event Administrator Portal',
    SUPER_ADMIN_LOGIN: 'Super Administrator Portal'
  };

  const portalName = portalLabels[purpose] || 'Ek Duje Ke Liye Platform';
  const subject = `Your Verification Code for ${portalName}: ${otp}`;

  const htmlContent = `
<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${subject}</title>
</head>
<body style="margin: 0; padding: 0; background-color: #FAF9F6; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; color: #1c1917;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color: #FAF9F6; padding: 40px 10px;">
    <tr>
      <td align="center">
        <table role="presentation" width="100%" max-width="520" style="max-width: 520px; background-color: #ffffff; border-radius: 16px; border: 1px solid #e7e5e4; box-shadow: 0 4px 12px rgba(0,0,0,0.05); overflow: hidden;">
          <!-- Header -->
          <tr>
            <td style="padding: 32px 32px 24px; text-align: center; background: linear-gradient(135deg, #881337 0%, #be123c 100%);">
              <h1 style="margin: 0; color: #ffffff; font-size: 24px; font-weight: 700; letter-spacing: -0.5px;">Ek Duje Ke Liye</h1>
              <p style="margin: 6px 0 0; color: #fecdd3; font-size: 13px; font-weight: 500; text-transform: uppercase; letter-spacing: 1px;">A Special Interactive Program For Couples</p>
            </td>
          </tr>
          <!-- Body -->
          <tr>
            <td style="padding: 32px;">
              <h2 style="margin: 0 0 12px; font-size: 18px; font-weight: 600; color: #1c1917;">
                ${recipientName ? `Namaste ${recipientName},` : 'Namaste,'}
              </h2>
              <p style="margin: 0 0 24px; font-size: 14px; line-height: 1.6; color: #57534e;">
                Use the verification code below to sign in to your account on the <strong>${portalName}</strong>. This code is valid for <strong>10 minutes</strong>.
              </p>
              
              <!-- OTP Box -->
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="margin: 24px 0;">
                <tr>
                  <td align="center">
                    <div style="display: inline-block; background-color: #f5f5f4; border: 2px dashed #e11d48; border-radius: 12px; padding: 16px 36px; text-align: center;">
                      <span style="font-family: 'Courier New', Courier, monospace; font-size: 32px; font-weight: 700; letter-spacing: 8px; color: #be123c;">${otp}</span>
                    </div>
                  </td>
                </tr>
              </table>

              <p style="margin: 24px 0 0; font-size: 12px; line-height: 1.5; color: #78716c;">
                <strong>Security Reminder:</strong> Never share this code with anyone. Ek Duje Ke Liye staff will never ask for your verification code. If you did not request this login, please ignore this email.
              </p>
            </td>
          </tr>
          <!-- Footer -->
          <tr>
            <td style="padding: 20px 32px; background-color: #fafaf9; border-top: 1px solid #f5f5f4; text-align: center;">
              <p style="margin: 0; font-size: 11px; color: #a8a29e;">
                &copy; 2026 Ek Duje Ke Liye &middot; Led by Mr. Manish Vaghasiya &middot; Highest Security Telemetry
              </p>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>
  `.trim();

  const activeTransporter = getTransporter();

  if (activeTransporter) {
    try {
      const fromAddress = process.env.SMTP_FROM || process.env.EMAIL_FROM || '"Ek Duje Ke Liye" <noreply@ekdujekeliye.in>';
      const info = await activeTransporter.sendMail({
        from: fromAddress,
        to: cleanEmail,
        subject,
        html: htmlContent
      });

      return {
        success: true,
        mode: 'LIVE',
        messageId: info.messageId,
        maskedEmail
      };
    } catch (err) {
      console.error('[sendAuthOtpEmail Error]:', err.message);
      // Fallback: If SMTP send failed, log to console in dev/test
      if (env.APP_ENV !== 'production') {
        console.log(`\n[EMAIL OTP DEV FALLBACK] To: ${cleanEmail} | OTP: ${otp} | Purpose: ${purpose}\n`);
        return {
          success: true,
          mode: 'MOCK',
          maskedEmail
        };
      }
      return {
        success: false,
        error: `Failed to dispatch email verification code: ${err.message}`
      };
    }
  }

  // If SMTP is not yet configured, log to server console
  console.log(`\n==================================================`);
  console.log(`[Email Auth OTP DEV / STANDBY MODE]`);
  console.log(`Recipient: ${cleanEmail} (${maskedEmail})`);
  console.log(`6-Digit Verification Code: >>> ${otp} <<<`);
  console.log(`Purpose: ${purpose}`);
  console.log(`Validity: 10 Minutes`);
  console.log(`Note: Configure SMTP_USER and SMTP_PASS in backend environment to send live emails.`);
  console.log(`==================================================\n`);

  return {
    success: true,
    mode: 'STANDBY',
    message: 'Verification code generated.',
    maskedEmail
  };
}
