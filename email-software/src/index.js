import './config.js'; // ENV-Validierung zuerst
import express from 'express';
import cron from 'node-cron';
import { config } from './config.js';
import apiRouter from './routes/api.js';
import { getInactiveSubscribers, unsubscribeByToken, unsubscribeSubscriber } from './supabase.js';
import { sendUpsellBatch } from './services/emailService.js';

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

// ─── GET /unsubscribe – Token-basierte Abmeldung aus E-Mail-Links ─────────────
app.get('/unsubscribe', async (req, res) => {
  const { token, email } = req.query;
  const successHtml = `<!DOCTYPE html><html lang="de"><head><meta charset="UTF-8"><title>Abgemeldet</title>
    <style>body{font-family:sans-serif;max-width:480px;margin:80px auto;text-align:center;color:#555;}
    h2{color:#333;}a{color:#667eea;}</style></head><body>
    <h2>&#10003; Erfolgreich abgemeldet</h2>
    <p>Du wirst keine weiteren E-Mails von uns erhalten.</p>
    <p><a href="${config.app.url}">Zur&uuml;ck zur Startseite</a></p>
    </body></html>`;

  const errorHtml = `<!DOCTYPE html><html lang="de"><head><meta charset="UTF-8"><title>Fehler</title></head>
    <body style="font-family:sans-serif;max-width:480px;margin:80px auto;text-align:center;">
    <h2>Ungültiger Abmelde-Link</h2>
    <p>Dieser Link ist nicht mehr gültig. Bitte antworte direkt auf eine unserer E-Mails.</p>
    </body></html>`;

  try {
    if (token && token !== 'preview-token') {
      await unsubscribeByToken(token);
    } else if (email) {
      await unsubscribeSubscriber(decodeURIComponent(email));
    } else {
      return res.status(400).send(errorHtml);
    }
    res.send(successHtml);
  } catch {
    res.status(400).send(errorHtml);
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
  GET  /unsubscribe?token=... → Abmelde-Link aus E-Mails
  `);
});

export default app;
