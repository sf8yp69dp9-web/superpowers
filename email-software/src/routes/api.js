import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import { config } from '../config.js';
import {
  createSubscriber,
  confirmSubscriber,
  getSubscriberByEmail,
  unsubscribeSubscriber,
  unsubscribeByToken,
  getInactiveSubscribers,
  exportSubscriberData,
  anonymizeSubscriber
} from '../supabase.js';
import { sendConfirmationEmail, sendWelcomeEmail, sendUpsellEmail, sendUpsellBatch } from '../services/emailService.js';
import { getWelcomeEmail } from '../emails/welcome.js';
import { getUpsellEmail } from '../emails/upsell.js';

const router = Router();

// ─── Rate Limiting ────────────────────────────────────────────────────────────

const subscribeLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  max: 10,
  message: { error: 'Zu viele Anfragen. Bitte warte eine Stunde.' },
  standardHeaders: true, legacyHeaders: false
});

const emailLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 20,
  message: { error: 'Zu viele Anfragen. Bitte kurz warten.' }
});

const gdprLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  max: 5,
  message: { error: 'Zu viele Anfragen. Bitte warte eine Stunde.' }
});

// ─── Hilfsfunktionen ──────────────────────────────────────────────────────────

function isValidEmail(email) {
  return typeof email === 'string' && config.email_regex.test(email.trim());
}

function getClientIp(req) {
  return req.headers['x-forwarded-for']?.split(',')[0]?.trim() || req.ip || null;
}

// ─── POST /api/subscribe ──────────────────────────────────────────────────────
// Double Opt-In: Bestätigungs-E-Mail senden, kein direktes Aktivieren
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
    if (existing && existing.is_confirmed && !existing.unsubscribed_at) {
      return res.status(409).json({ error: 'Diese E-Mail ist bereits registriert.' });
    }

    const subscriber = await createSubscriber({
      email,
      firstName: firstName?.trim().slice(0, 100),
      lastName: lastName?.trim().slice(0, 100),
      consentSource: 'api',
      consentIp: getClientIp(req)
    });

    // Bestätigungs-E-Mail senden (Double Opt-In)
    await sendConfirmationEmail(subscriber);

    res.status(201).json({
      message: 'Bitte bestätige deine E-Mail-Adresse. Wir haben dir eine Bestätigungs-E-Mail gesendet.',
      subscriberId: subscriber.id
    });
  } catch (error) {
    console.error('Fehler bei /subscribe:', error.message);
    res.status(500).json({ error: 'Interner Serverfehler.' });
  }
});

// ─── GET /api/confirm ─────────────────────────────────────────────────────────
// Double Opt-In bestätigen + Welcome-Mail senden
router.get('/confirm', async (req, res) => {
  try {
    const { token } = req.query;
    if (!token) return res.status(400).json({ error: 'Token fehlt.' });

    const subscriber = await confirmSubscriber(token);
    if (!subscriber) {
      return res.status(400).json({ error: 'Ungültiger oder bereits verwendeter Token.' });
    }

    // Willkommens-E-Mail erst nach Bestätigung senden
    await sendWelcomeEmail(subscriber);

    res.json({ message: 'E-Mail-Adresse bestätigt! Willkommen an Bord.' });
  } catch (error) {
    console.error('Fehler bei /confirm:', error.message);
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
    if (!subscriber.is_confirmed) return res.status(403).json({ error: 'Subscriber noch nicht bestätigt.' });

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
    if (!subscriber.is_confirmed) return res.status(403).json({ error: 'Subscriber noch nicht bestätigt.' });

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

// ─── DELETE /api/unsubscribe ──────────────────────────────────────────────────
router.delete('/unsubscribe', async (req, res) => {
  try {
    const { email, token } = req.body;
    const ip = getClientIp(req);

    if (token) {
      await unsubscribeByToken(token, ip);
    } else if (isValidEmail(email)) {
      await unsubscribeSubscriber(email, ip);
    } else {
      return res.status(400).json({ error: 'E-Mail oder Token erforderlich.' });
    }

    res.json({ message: 'Erfolgreich abgemeldet.' });
  } catch (error) {
    res.status(500).json({ error: 'Interner Serverfehler.' });
  }
});

// ─── DSGVO: GET /api/gdpr/export ─────────────────────────────────────────────
// Auskunftsrecht: alle gespeicherten Daten abrufen
router.get('/gdpr/export', gdprLimiter, async (req, res) => {
  try {
    const { email } = req.query;
    if (!isValidEmail(email)) return res.status(400).json({ error: 'Gültige E-Mail erforderlich.' });

    const data = await exportSubscriberData(email);
    if (!data) return res.status(404).json({ error: 'Keine Daten gefunden.' });

    res.json(data);
  } catch (error) {
    console.error('Fehler bei /gdpr/export:', error.message);
    res.status(500).json({ error: 'Interner Serverfehler.' });
  }
});

// ─── DSGVO: DELETE /api/gdpr/delete ──────────────────────────────────────────
// Recht auf Vergessenwerden: Daten anonymisieren
router.delete('/gdpr/delete', gdprLimiter, async (req, res) => {
  try {
    const { email } = req.body;
    if (!isValidEmail(email)) return res.status(400).json({ error: 'Gültige E-Mail erforderlich.' });

    const result = await anonymizeSubscriber(email, getClientIp(req));
    if (!result) return res.status(404).json({ error: 'Keine Daten gefunden.' });

    res.json({ message: 'Alle personenbezogenen Daten wurden gelöscht.' });
  } catch (error) {
    console.error('Fehler bei /gdpr/delete:', error.message);
    res.status(500).json({ error: 'Interner Serverfehler.' });
  }
});

// ─── GET /api/preview ─────────────────────────────────────────────────────────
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
router.post('/preview/send', emailLimiter, async (req, res) => {
  try {
    const { email, type = 'welcome', firstName } = req.body;
    if (!isValidEmail(email)) return res.status(400).json({ error: 'Gültige E-Mail erforderlich.' });

    const fakeSubscriber = {
      id: 'preview',
      email,
      first_name: firstName || null,
      unsubscribe_token: 'preview-token',
      is_confirmed: true
    };

    const result = type === 'upsell'
      ? await sendUpsellEmail(fakeSubscriber)
      : await sendWelcomeEmail(fakeSubscriber);

    res.json({ success: result.success });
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
