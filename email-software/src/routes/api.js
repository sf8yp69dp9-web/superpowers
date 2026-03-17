import { Router } from 'express';
import {
  upsertSubscriber,
  getSubscriberByEmail,
  unsubscribeSubscriber,
  getInactiveSubscribers
} from '../supabase.js';
import { sendWelcomeEmail, sendUpsellEmail, sendUpsellBatch } from '../services/emailService.js';

const router = Router();

// ─── POST /api/subscribe ──────────────────────────────────────────────────────
// Neuen Subscriber anlegen + Willkommens-E-Mail senden
router.post('/subscribe', async (req, res) => {
  try {
    const { email, firstName, lastName } = req.body;

    if (!email || !email.includes('@')) {
      return res.status(400).json({ error: 'Gültige E-Mail-Adresse erforderlich.' });
    }

    // Prüfen ob schon vorhanden
    const existing = await getSubscriberByEmail(email);
    if (existing && !existing.unsubscribed_at) {
      return res.status(409).json({ error: 'Diese E-Mail ist bereits registriert.' });
    }

    // Subscriber anlegen
    const subscriber = await upsertSubscriber({ email, firstName, lastName });

    // Willkommens-E-Mail senden
    const emailResult = await sendWelcomeEmail(subscriber);

    res.status(201).json({
      message: 'Erfolgreich angemeldet! Willkommens-E-Mail wurde gesendet.',
      subscriberId: subscriber.id,
      emailSent: emailResult.success
    });
  } catch (error) {
    console.error('Fehler bei /subscribe:', error);
    res.status(500).json({ error: 'Interner Serverfehler.' });
  }
});

// ─── POST /api/welcome ────────────────────────────────────────────────────────
// Willkommens-E-Mail manuell senden
router.post('/welcome', async (req, res) => {
  try {
    const { email } = req.body;
    if (!email) return res.status(400).json({ error: 'E-Mail erforderlich.' });

    const subscriber = await getSubscriberByEmail(email);
    if (!subscriber) return res.status(404).json({ error: 'Subscriber nicht gefunden.' });

    const result = await sendWelcomeEmail(subscriber);
    res.json({ success: result.success, message: 'Willkommens-E-Mail wurde gesendet.' });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// ─── POST /api/upsell ─────────────────────────────────────────────────────────
// Upsell-E-Mail an einzelnen Subscriber senden
router.post('/upsell', async (req, res) => {
  try {
    const { email } = req.body;
    if (!email) return res.status(400).json({ error: 'E-Mail erforderlich.' });

    const subscriber = await getSubscriberByEmail(email);
    if (!subscriber) return res.status(404).json({ error: 'Subscriber nicht gefunden.' });

    const result = await sendUpsellEmail(subscriber);
    res.json({ success: result.success, message: 'Upsell-E-Mail wurde gesendet.' });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// ─── POST /api/upsell/batch ───────────────────────────────────────────────────
// Upsell-E-Mails an alle inaktiven Subscriber senden
router.post('/upsell/batch', async (req, res) => {
  try {
    const daysInactive = Number(req.body.daysInactive || process.env.UPSELL_DAYS_INACTIVE || 30);
    const limit = Math.min(Number(req.body.limit || 100), 500);

    const subscribers = await getInactiveSubscribers(daysInactive, limit);
    if (subscribers.length === 0) {
      return res.json({ message: 'Keine inaktiven Subscriber gefunden.', sent: 0, failed: 0 });
    }

    console.log(`📤 Sende Upsell-Batch an ${subscribers.length} Subscriber...`);
    const results = await sendUpsellBatch(subscribers);

    res.json({
      message: `Upsell-Batch abgeschlossen.`,
      total: subscribers.length,
      ...results
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// ─── DELETE /api/unsubscribe ──────────────────────────────────────────────────
router.delete('/unsubscribe', async (req, res) => {
  try {
    const { email } = req.body;
    if (!email) return res.status(400).json({ error: 'E-Mail erforderlich.' });

    await unsubscribeSubscriber(email);
    res.json({ message: 'Erfolgreich abgemeldet.' });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// ─── GET /api/status ─────────────────────────────────────────────────────────
router.get('/status', (_req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

export default router;
