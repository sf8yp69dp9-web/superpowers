import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import { config } from '../config.js';
import {
  upsertSubscriber,
  getSubscriberByEmail,
  unsubscribeSubscriber,
  unsubscribeByToken,
  getInactiveSubscribers
} from '../supabase.js';
import { sendWelcomeEmail, sendUpsellEmail, sendUpsellBatch } from '../services/emailService.js';
import { getWelcomeEmail } from '../emails/welcome.js';
import { getUpsellEmail } from '../emails/upsell.js';

const router = Router();

// ─── Rate Limiting ────────────────────────────────────────────────────────────

const subscribeLimiter = rateLimit({
  windowMs: 60 * 60 * 1000, // 1 Stunde
  max: 10,
  message: { error: 'Zu viele Anfragen. Bitte warte eine Stunde.' },
  standardHeaders: true,
  legacyHeaders: false
});

const emailLimiter = rateLimit({
  windowMs: 60 * 1000, // 1 Minute
  max: 20,
  message: { error: 'Zu viele Anfragen. Bitte kurz warten.' }
});

// ─── Hilfsfunktionen ──────────────────────────────────────────────────────────

function isValidEmail(email) {
  return typeof email === 'string' && config.email_regex.test(email.trim());
}

// ─── POST /api/subscribe ──────────────────────────────────────────────────────
router.post('/subscribe', subscribeLimiter, async (req, res) => {
  try {
    const { email, firstName, lastName } = req.body;

    if (!isValidEmail(email)) {
      return res.status(400).json({ error: 'Gültige E-Mail-Adresse erforderlich.' });
    }
    if (firstName && typeof firstName !== 'string') {
      return res.status(400).json({ error: 'Ungültiger Vorname.' });
    }

    const existing = await getSubscriberByEmail(email);
    if (existing && !existing.unsubscribed_at) {
      return res.status(409).json({ error: 'Diese E-Mail ist bereits registriert.' });
    }

    const subscriber = await upsertSubscriber({
      email,
      firstName: firstName?.trim().slice(0, 100),
      lastName: lastName?.trim().slice(0, 100)
    });

    const emailResult = await sendWelcomeEmail(subscriber);

    res.status(201).json({
      message: 'Erfolgreich angemeldet! Willkommens-E-Mail wurde gesendet.',
      subscriberId: subscriber.id,
      emailSent: emailResult.success
    });
  } catch (error) {
    console.error('Fehler bei /subscribe:', error.message);
    res.status(500).json({ error: 'Interner Serverfehler.' });
  }
});

// ─── POST /api/welcome ────────────────────────────────────────────────────────
router.post('/welcome', emailLimiter, async (req, res) => {
  try {
    const { email } = req.body;
    if (!isValidEmail(email)) return res.status(400).json({ error: 'Gültige E-Mail erforderlich.' });

    const subscriber = await getSubscriberByEmail(email);
    if (!subscriber) return res.status(404).json({ error: 'Subscriber nicht gefunden.' });

    const result = await sendWelcomeEmail(subscriber);
    res.json({ success: result.success });
  } catch (error) {
    res.status(500).json({ error: 'Interner Serverfehler.' });
  }
});

// ─── POST /api/upsell ─────────────────────────────────────────────────────────
router.post('/upsell', emailLimiter, async (req, res) => {
  try {
    const { email } = req.body;
    if (!isValidEmail(email)) return res.status(400).json({ error: 'Gültige E-Mail erforderlich.' });

    const subscriber = await getSubscriberByEmail(email);
    if (!subscriber) return res.status(404).json({ error: 'Subscriber nicht gefunden.' });

    const result = await sendUpsellEmail(subscriber);
    res.json({ success: result.success });
  } catch (error) {
    res.status(500).json({ error: 'Interner Serverfehler.' });
  }
});

// ─── POST /api/upsell/batch ───────────────────────────────────────────────────
router.post('/upsell/batch', async (req, res) => {
  try {
    const daysInactive = Math.max(1, Number(req.body.daysInactive || config.upsell.daysInactive));
    const limit = Math.min(Number(req.body.limit || config.upsell.batchLimit), 1000);

    const subscribers = await getInactiveSubscribers(daysInactive, limit);
    if (subscribers.length === 0) {
      return res.json({ message: 'Keine inaktiven Subscriber gefunden.', sent: 0, failed: 0 });
    }

    console.log(`📤 Upsell-Batch: ${subscribers.length} Subscriber (${daysInactive} Tage inaktiv)`);
    const results = await sendUpsellBatch(subscribers);

    res.json({ total: subscribers.length, ...results });
  } catch (error) {
    console.error('Fehler bei /upsell/batch:', error.message);
    res.status(500).json({ error: 'Interner Serverfehler.' });
  }
});

// ─── GET /api/preview ─────────────────────────────────────────────────────────
// Test-E-Mail-Vorschau (HTML) ohne tatsächlichen Versand
router.get('/preview', (req, res) => {
  const { type = 'welcome', firstName } = req.query;
  const appUrl = config.app.url;
  const unsubscribeUrl = `${appUrl}/unsubscribe?token=preview-token`;

  let result;
  if (type === 'upsell') {
    result = getUpsellEmail({ firstName, appUrl, unsubscribeUrl });
  } else {
    result = getWelcomeEmail({ firstName, appUrl, unsubscribeUrl });
  }

  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  res.send(result.html);
});

// ─── POST /api/preview/send ───────────────────────────────────────────────────
// Test-E-Mail an eigene Adresse senden
router.post('/preview/send', emailLimiter, async (req, res) => {
  try {
    const { email, type = 'welcome', firstName } = req.body;
    if (!isValidEmail(email)) return res.status(400).json({ error: 'Gültige E-Mail erforderlich.' });

    const fakeSubscriber = {
      id: 'preview',
      email,
      first_name: firstName || null,
      unsubscribe_token: 'preview-token'
    };

    const result = type === 'upsell'
      ? await sendUpsellEmail(fakeSubscriber)
      : await sendWelcomeEmail(fakeSubscriber);

    res.json({ success: result.success });
  } catch (error) {
    res.status(500).json({ error: 'Interner Serverfehler.' });
  }
});

// ─── DELETE /api/unsubscribe ──────────────────────────────────────────────────
router.delete('/unsubscribe', async (req, res) => {
  try {
    const { email, token } = req.body;

    if (token) {
      await unsubscribeByToken(token);
    } else if (isValidEmail(email)) {
      await unsubscribeSubscriber(email);
    } else {
      return res.status(400).json({ error: 'E-Mail oder Token erforderlich.' });
    }

    res.json({ message: 'Erfolgreich abgemeldet.' });
  } catch (error) {
    res.status(500).json({ error: 'Interner Serverfehler.' });
  }
});

// ─── GET /api/status ─────────────────────────────────────────────────────────
router.get('/status', async (_req, res) => {
  const { pingDatabase } = await import('../supabase.js');
  try {
    await pingDatabase();
    res.json({ status: 'ok', db: 'connected', timestamp: new Date().toISOString() });
  } catch (err) {
    res.status(503).json({ status: 'error', db: 'unreachable', error: err.message });
  }
});

export default router;
