import './config.js'; // ENV-Validierung zuerst
import express from 'express';
import cron from 'node-cron';
import { config } from './config.js';
import apiRouter from './routes/api.js';
import { getInactiveSubscribers, unsubscribeByToken, unsubscribeSubscriber, confirmSubscriber } from './supabase.js';
import { sendUpsellBatch, sendWelcomeEmail } from './services/emailService.js';

const app = express();

// Middleware
app.use(express.json({ limit: '10kb' })); // Request-Größe begrenzen
app.use(express.urlencoded({ extended: false }));

// Request Logging
app.use((req, _res, next) => {
  console.log(`${new Date().toISOString()} ${req.method} ${req.path}`);
  next();
});

// API Routes
app.use('/api', apiRouter);

// ─── GET /confirm – Double Opt-In aus E-Mail-Link ────────────────────────────
app.get('/confirm', async (req, res) => {
  const { token } = req.query;
  const appUrl = config.app.url;

  const errorPage = (msg) => `<!DOCTYPE html><html lang="de"><head><meta charset="UTF-8">
    <title>Fehler</title></head>
    <body style="font-family:sans-serif;max-width:480px;margin:80px auto;text-align:center;color:#555;">
    <h2>&#10007; ${msg}</h2>
    <p>Bitte antworte direkt auf eine unserer E-Mails wenn du Hilfe benötigst.</p>
    </body></html>`;

  if (!token) return res.status(400).send(errorPage('Ungültiger Link'));

  try {
    const subscriber = await confirmSubscriber(token);
    if (!subscriber) return res.status(400).send(errorPage('Link bereits verwendet oder abgelaufen'));

    await sendWelcomeEmail(subscriber);

    res.send(`<!DOCTYPE html><html lang="de"><head><meta charset="UTF-8"><title>Bestätigt</title>
      <style>body{font-family:sans-serif;max-width:480px;margin:80px auto;text-align:center;color:#555;}
      h2{color:#333;}a{color:#3b82f6;}.btn{display:inline-block;background:#3b82f6;color:#fff;
      padding:12px 28px;border-radius:8px;text-decoration:none;margin-top:16px;font-weight:600;}</style>
      </head><body>
      <h2>&#10003; E-Mail bestätigt!</h2>
      <p>Herzlich willkommen! Deine Anmeldung ist jetzt abgeschlossen.</p>
      <a href="${appUrl}" class="btn">Zur App &rarr;</a>
      </body></html>`);
  } catch {
    res.status(500).send(errorPage('Ein Fehler ist aufgetreten'));
  }
});

// ─── GET /unsubscribe – Token-basierte Abmeldung aus E-Mail-Links ─────────────
app.get('/unsubscribe', async (req, res) => {
  const { token, email } = req.query;
  const appUrl = config.app.url;

  const successPage = `<!DOCTYPE html><html lang="de"><head><meta charset="UTF-8"><title>Abgemeldet</title>
    <style>body{font-family:sans-serif;max-width:480px;margin:80px auto;text-align:center;color:#555;}
    h2{color:#333;}a{color:#667eea;}</style></head><body>
    <h2>&#10003; Erfolgreich abgemeldet</h2>
    <p>Du wirst keine weiteren E-Mails von uns erhalten.</p>
    <p><a href="${appUrl}">Zur&uuml;ck zur Startseite</a></p>
    </body></html>`;

  const errorPage = `<!DOCTYPE html><html lang="de"><head><meta charset="UTF-8"><title>Fehler</title></head>
    <body style="font-family:sans-serif;max-width:480px;margin:80px auto;text-align:center;">
    <h2>Ungültiger Abmelde-Link</h2>
    <p>Dieser Link ist nicht mehr gültig. Bitte antworte direkt auf eine unserer E-Mails.</p>
    </body></html>`;

  try {
    const ip = req.headers['x-forwarded-for']?.split(',')[0]?.trim() || req.ip;
    if (token && token !== 'preview-token') {
      await unsubscribeByToken(token, ip);
    } else if (email) {
      await unsubscribeSubscriber(decodeURIComponent(email), ip);
    } else {
      return res.status(400).send(errorPage);
    }
    res.send(successPage);
  } catch {
    res.status(400).send(errorPage);
  }
});

// ─── Cron Job: Täglicher Upsell-Batch ────────────────────────────────────────
let cronRunning = false; // Verhindert parallele Ausführung

cron.schedule(config.upsell.cronSchedule, async () => {
  if (cronRunning) {
    console.log('⏭️  Cron übersprungen (vorheriger Lauf noch aktiv)');
    return;
  }
  cronRunning = true;
  console.log(`⏰ Cron: Starte Upsell-Batch (${new Date().toISOString()})`);

  try {
    const subscribers = await getInactiveSubscribers(
      config.upsell.daysInactive,
      config.upsell.batchLimit
    );

    if (subscribers.length === 0) {
      console.log('ℹ️  Keine inaktiven Subscriber gefunden.');
      return;
    }

    const results = await sendUpsellBatch(subscribers);
    console.log(`✅ Cron fertig: ${results.sent} gesendet, ${results.failed} fehlgeschlagen`);
  } catch (err) {
    console.error('❌ Cron-Fehler:', err.message);
  } finally {
    cronRunning = false;
  }
}, { timezone: config.upsell.cronTimezone });

// ─── Server starten ───────────────────────────────────────────────────────────
app.listen(config.app.port, () => {
  console.log(`
╔════════════════════════════════════════╗
║        Email Software v2               ║
║        Powered by Supabase             ║
╠════════════════════════════════════════╣
║  Port:  ${config.app.port}                          ║
║  URL:   ${config.app.url.padEnd(31)}║
║  Cron:  ${config.upsell.cronSchedule.padEnd(31)}║
╚════════════════════════════════════════╝

  POST /api/subscribe         → Anmelden + Welcome-Mail
  POST /api/welcome           → Welcome-Mail senden
  POST /api/upsell            → Upsell-Mail (einzeln)
  POST /api/upsell/batch      → Upsell-Batch (alle inaktiven)
  GET  /api/preview?type=...  → HTML-Vorschau
  POST /api/preview/send      → Test-Mail senden
  DELETE /api/unsubscribe     → Abmelden
  GET  /api/status            → Health Check (inkl. DB)
  GET  /api/gdpr/export       → Auskunftsrecht (Art. 15 DSGVO)
  DELETE /api/gdpr/delete     → Recht auf Löschung (Art. 17 DSGVO)
  GET  /confirm?token=...     → Double Opt-In bestätigen
  GET  /unsubscribe?token=... → Abmelde-Link aus E-Mails
  `);
});

export default app;
