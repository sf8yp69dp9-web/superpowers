import nodemailer from 'nodemailer';
import { htmlToText } from 'html-to-text';
import { config } from '../config.js';
import { logEmail } from '../supabase.js';
import { getConfirmationEmail } from '../emails/confirmation.js';
import { getWelcomeEmail } from '../emails/welcome.js';
import { getUpsellEmail } from '../emails/upsell.js';
import { crmEmailSent } from '../integrations/crm.js';

// Transporter einmal erstellen (nicht pro E-Mail)
const transporter = nodemailer.createTransport({
  host: config.smtp.host,
  port: config.smtp.port,
  secure: config.smtp.secure,
  auth: { user: config.smtp.user, pass: config.smtp.pass },
  pool: true,        // Connection Pool für Batch-Versand
  maxConnections: 5,
  maxMessages: 100
});

const FROM = `"${config.email.fromName}" <${config.email.fromAddress}>`;

// Generische E-Mail senden mit Retry
async function sendEmail({ to, subject, html, text, headers = {} }, maxRetries = 3) {
  const plainText = text || htmlToText(html, { wordwrap: 80 });

  for (let attempt = 1; attempt <= maxRetries; attempt++) {
    try {
      const info = await transporter.sendMail({
        from: FROM,
        to,
        subject,
        html,
        text: plainText,
        headers
      });
      console.log(`✉️  Gesendet an ${to} [${info.messageId}]`);
      return info;
    } catch (err) {
      const isTransient = err.responseCode >= 400 && err.responseCode < 500
        ? false  // Permanenter Fehler (4xx) – nicht nochmal versuchen
        : true;

      if (!isTransient || attempt === maxRetries) throw err;

      const delay = Math.pow(2, attempt) * 500; // 1s, 2s, 4s
      console.warn(`⚠️  Versuch ${attempt}/${maxRetries} fehlgeschlagen (${err.message}). Warte ${delay}ms...`);
      await new Promise(r => setTimeout(r, delay));
    }
  }
}

// Abmelde-URL mit Token generieren
function buildUnsubscribeUrl(subscriber) {
  const token = subscriber.unsubscribe_token;
  if (token) return `${config.app.url}/unsubscribe?token=${token}`;
  return `${config.app.url}/unsubscribe?email=${encodeURIComponent(subscriber.email)}`;
}

// ─── Double Opt-In Bestätigungs-E-Mail ───────────────────────────────────────

export async function sendConfirmationEmail(subscriber) {
  const confirmUrl = `${config.app.url}/api/confirm?token=${subscriber.confirmation_token}`;
  const { subject, html, text } = getConfirmationEmail({
    firstName: subscriber.first_name,
    confirmUrl,
    appUrl: config.app.url
  });

  try {
    await sendEmail({ to: subscriber.email, subject, html, text });
    await logEmail({ subscriberId: subscriber.id, emailType: 'confirmation', subject, status: 'sent' });
    return { success: true };
  } catch (error) {
    console.error(`❌ Bestätigungs-E-Mail an ${subscriber.email} fehlgeschlagen:`, error.message);
    await logEmail({ subscriberId: subscriber.id, emailType: 'confirmation', subject, status: 'failed', errorMessage: error.message });
    return { success: false, error: error.message };
  }
}

// ─── Willkommens-E-Mail ───────────────────────────────────────────────────────

export async function sendWelcomeEmail(subscriber) {
  const unsubscribeUrl = buildUnsubscribeUrl(subscriber);
  const { subject, html, text } = getWelcomeEmail({
    firstName: subscriber.first_name,
    appUrl: config.app.url,
    unsubscribeUrl
  });

  const headers = {
    'List-Unsubscribe': `<${unsubscribeUrl}>`,
    'List-Unsubscribe-Post': 'List-Unsubscribe=One-Click'
  };

  try {
    await sendEmail({ to: subscriber.email, subject, html, text, headers });
    await logEmail({ subscriberId: subscriber.id, emailType: 'welcome', subject, status: 'sent' });
    crmEmailSent({ subscriber, emailType: 'welcome', subject }).catch(() => {});
    return { success: true };
  } catch (error) {
    console.error(`❌ Willkommens-E-Mail an ${subscriber.email} fehlgeschlagen:`, error.message);
    await logEmail({
      subscriberId: subscriber.id, emailType: 'welcome', subject,
      status: 'failed', errorMessage: error.message
    });
    return { success: false, error: error.message };
  }
}

// ─── Upsell / Win-Back E-Mail ─────────────────────────────────────────────────

export async function sendUpsellEmail(subscriber) {
  const unsubscribeUrl = buildUnsubscribeUrl(subscriber);
  const { subject, html, text } = getUpsellEmail({
    firstName: subscriber.first_name,
    appUrl: config.app.url,
    unsubscribeUrl
  });

  const headers = {
    'List-Unsubscribe': `<${unsubscribeUrl}>`,
    'List-Unsubscribe-Post': 'List-Unsubscribe=One-Click'
  };

  try {
    await sendEmail({ to: subscriber.email, subject, html, text, headers });
    await logEmail({ subscriberId: subscriber.id, emailType: 'upsell', subject, status: 'sent' });
    crmEmailSent({ subscriber, emailType: 'upsell', subject }).catch(() => {});
    return { success: true };
  } catch (error) {
    console.error(`❌ Upsell-E-Mail an ${subscriber.email} fehlgeschlagen:`, error.message);
    await logEmail({
      subscriberId: subscriber.id, emailType: 'upsell', subject,
      status: 'failed', errorMessage: error.message
    });
    return { success: false, error: error.message };
  }
}

// ─── Batch Upsell (mit paralleler Verarbeitung) ───────────────────────────────

export async function sendUpsellBatch(subscribers, concurrency = 5) {
  const results = { sent: 0, failed: 0, errors: [] };
  const queue = [...subscribers];

  // Verarbeite `concurrency` E-Mails gleichzeitig
  async function worker() {
    while (queue.length > 0) {
      const subscriber = queue.shift();
      if (!subscriber) break;

      const result = await sendUpsellEmail(subscriber);
      if (result.success) {
        results.sent++;
      } else {
        results.failed++;
        results.errors.push({ email: subscriber.email, error: result.error });
      }
    }
  }

  await Promise.all(Array.from({ length: concurrency }, worker));
  return results;
}
