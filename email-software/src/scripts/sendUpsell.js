// Skript: Upsell-E-Mails manuell an alle inaktiven Subscriber senden
// Verwendung: node src/scripts/sendUpsell.js [tage_inaktiv] [limit]

import 'dotenv/config';
import { getInactiveSubscribers } from '../supabase.js';
import { sendUpsellBatch } from '../services/emailService.js';

const daysInactive = Number(process.argv[2] || process.env.UPSELL_DAYS_INACTIVE || 30);
const limit = Math.min(Number(process.argv[3] || 100), 500);

console.log(`🔍 Suche inaktive Subscriber (> ${daysInactive} Tage, max. ${limit})...`);

try {
  const subscribers = await getInactiveSubscribers(daysInactive, limit);

  if (subscribers.length === 0) {
    console.log('ℹ️  Keine inaktiven Subscriber gefunden.');
    process.exit(0);
  }

  console.log(`📤 ${subscribers.length} Subscriber gefunden. Starte Versand...`);
  const results = await sendUpsellBatch(subscribers);

  console.log(`
✅ Upsell-Batch abgeschlossen:
   Gesendet:       ${results.sent}
   Fehlgeschlagen: ${results.failed}
  `);

  if (results.errors.length > 0) {
    console.log('Fehler:');
    results.errors.forEach(e => console.log(`  - ${e.email}: ${e.error}`));
  }
} catch (err) {
  console.error('❌ Fehler:', err.message);
  process.exit(1);
}
