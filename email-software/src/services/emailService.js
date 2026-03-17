import nodemailer from 'nodemailer';
import { htmlToText } from 'html-to-text';
import 'dotenv/config';
import { logEmail } from '../supabase.js';
import { getWelcomeEmail } from '../emails/welcome.js';
import { getUpsellEmail } from '../emails/upsell.js';

// SMTP Transporter erstellen
function createTransporter() {
  return nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port: Number(process.env.SMTP_PORT) || 587,
    secure: process.env.SMTP_SECURE === 'true',
    auth: {
      user: process.env.SMTP_USER,
      pass: process.env.SMTP_PASS
    }
  });
}

const FROM = `"${process.env.EMAIL_FROM_NAME}" <${process.env.EMAIL_FROM_ADDRESS}>`;

// Generische E-Mail senden
async function sendEmail({ to, subject, html, text }) {
  const transporter = createTransporter();
  const plainText = text || htmlToText(html, { wordwrap: 80 });

  const info = await transporter.sendMail({
    from: FROM,
    to,
    subject,
    html,
    text: plainText
  });

  console.log(`✉️  E-Mail gesendet an ${to} [${info.messageId}]`);
  return info;
}

// ─── Willkommens-E-Mail ───────────────────────────────────────────────────────

export async function sendWelcomeEmail(subscriber) {
  const appUrl = process.env.APP_URL || 'https://example.com';
  const { subject, html, text } = getWelcomeEmail({
    firstName: subscriber.first_name,
    appUrl
  });

  try {
    await sendEmail({ to: subscriber.email, subject, html, text });
    await logEmail({
      subscriberId: subscriber.id,
      emailType: 'welcome',
      subject,
      status: 'sent'
    });
    return { success: true };
  } catch (error) {
    console.error(`❌ Willkommens-E-Mail an ${subscriber.email} fehlgeschlagen:`, error.message);
    await logEmail({
      subscriberId: subscriber.id,
      emailType: 'welcome',
      subject,
      status: 'failed',
      errorMessage: error.message
    }).catch(() => {}); // Log-Fehler ignorieren
    return { success: false, error: error.message };
  }
}

// ─── Upsell / Win-Back E-Mail ─────────────────────────────────────────────────

export async function sendUpsellEmail(subscriber) {
  const appUrl = process.env.APP_URL || 'https://example.com';
  const daysSinceActive = subscriber.days_inactive || 30;

  const { subject, html, text } = getUpsellEmail({
    firstName: subscriber.first_name,
    appUrl,
    daysSinceActive
  });

  try {
    await sendEmail({ to: subscriber.email, subject, html, text });
    await logEmail({
      subscriberId: subscriber.id,
      emailType: 'upsell',
      subject,
      status: 'sent'
    });
    return { success: true };
  } catch (error) {
    console.error(`❌ Upsell-E-Mail an ${subscriber.email} fehlgeschlagen:`, error.message);
    await logEmail({
      subscriberId: subscriber.id,
      emailType: 'upsell',
      subject,
      status: 'failed',
      errorMessage: error.message
    }).catch(() => {});
    return { success: false, error: error.message };
  }
}

// ─── Batch Upsell ─────────────────────────────────────────────────────────────

export async function sendUpsellBatch(subscribers, delayMs = 200) {
  const results = { sent: 0, failed: 0, errors: [] };

  for (const subscriber of subscribers) {
    const result = await sendUpsellEmail(subscriber);
    if (result.success) {
      results.sent++;
    } else {
      results.failed++;
      results.errors.push({ email: subscriber.email, error: result.error });
    }

    // Kurze Pause zwischen E-Mails (Rate Limiting)
    if (delayMs > 0) {
      await new Promise(resolve => setTimeout(resolve, delayMs));
    }
  }

  return results;
}
