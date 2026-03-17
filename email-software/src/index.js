import 'dotenv/config';
import express from 'express';
import cron from 'node-cron';
import apiRouter from './routes/api.js';
import { getInactiveSubscribers } from './supabase.js';
import { sendUpsellBatch } from './services/emailService.js';

const app = express();
const PORT = process.env.PORT || 3000;

// Middleware
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Logging
app.use((req, _res, next) => {
  console.log(`${new Date().toISOString()} ${req.method} ${req.path}`);
  next();
});

// Routes
app.use('/api', apiRouter);

// Unsubscribe-Seite (GET für E-Mail Links)
app.get('/unsubscribe', async (req, res) => {
  const { email } = req.query;
  if (!email) {
    return res.send('<h2>Keine E-Mail angegeben.</h2>');
  }

  try {
    const { unsubscribeSubscriber } = await import('./supabase.js');
    await unsubscribeSubscriber(email);
    res.send(`
      <!DOCTYPE html>
      <html lang="de">
      <head><meta charset="UTF-8"><title>Abgemeldet</title>
      <style>body{font-family:sans-serif;max-width:500px;margin:80px auto;text-align:center;color:#555;}
      h2{color:#333;}a{color:#764ba2;}</style></head>
      <body>
        <h2>Erfolgreich abgemeldet</h2>
        <p>Du wirst keine weiteren E-Mails von uns erhalten.</p>
        <p><a href="/">Zurück zur Startseite</a></p>
      </body></html>
    `);
  } catch (err) {
    res.status(500).send('<h2>Fehler beim Abmelden. Bitte versuche es erneut.</h2>');
  }
});

// ─── Cron Jobs ────────────────────────────────────────────────────────────────

// Upsell-E-Mails: täglich um 10:00 Uhr
cron.schedule('0 10 * * *', async () => {
  console.log('⏰ Cron: Starte täglichen Upsell-Batch...');
  try {
    const daysInactive = Number(process.env.UPSELL_DAYS_INACTIVE || 30);
    const subscribers = await getInactiveSubscribers(daysInactive, 100);

    if (subscribers.length === 0) {
      console.log('ℹ️  Keine inaktiven Subscriber gefunden.');
      return;
    }

    const results = await sendUpsellBatch(subscribers);
    console.log(`✅ Upsell-Batch: ${results.sent} gesendet, ${results.failed} fehlgeschlagen`);
  } catch (err) {
    console.error('❌ Cron-Fehler:', err.message);
  }
}, { timezone: 'Europe/Berlin' });

// ─── Start ────────────────────────────────────────────────────────────────────

app.listen(PORT, () => {
  console.log(`
╔════════════════════════════════════════╗
║        📧 Email Software               ║
║        Powered by Supabase             ║
╠════════════════════════════════════════╣
║  Server läuft auf Port ${PORT}           ║
║  Cron: Upsell täglich um 10:00 Uhr    ║
╚════════════════════════════════════════╝

API Endpunkte:
  POST /api/subscribe      → Anmelden + Willkommens-Email
  POST /api/welcome        → Willkommens-Email senden
  POST /api/upsell         → Upsell-Email (einzeln)
  POST /api/upsell/batch   → Upsell-Batch (alle inaktiven)
  DELETE /api/unsubscribe  → Abmelden
  GET  /api/status         → Health Check
  `);
});

export default app;
