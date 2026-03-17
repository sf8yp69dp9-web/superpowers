// Skript: Willkommens-E-Mail manuell senden
// Verwendung: node src/scripts/sendWelcome.js email@beispiel.de "Vorname"

import 'dotenv/config';
import { upsertSubscriber, getSubscriberByEmail } from '../supabase.js';
import { sendWelcomeEmail } from '../services/emailService.js';

const [,, email, firstName, lastName] = process.argv;

if (!email) {
  console.error('Verwendung: node src/scripts/sendWelcome.js <email> [vorname] [nachname]');
  process.exit(1);
}

console.log(`📧 Sende Willkommens-E-Mail an: ${email}`);

try {
  let subscriber = await getSubscriberByEmail(email);
  if (!subscriber) {
    subscriber = await upsertSubscriber({ email, firstName, lastName });
    console.log('✅ Neuer Subscriber angelegt:', subscriber.id);
  }

  const result = await sendWelcomeEmail(subscriber);
  if (result.success) {
    console.log('✅ Willkommens-E-Mail erfolgreich gesendet!');
  } else {
    console.error('❌ Fehler:', result.error);
    process.exit(1);
  }
} catch (err) {
  console.error('❌ Fehler:', err.message);
  process.exit(1);
}
