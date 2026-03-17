// ============================================
// Zentrales Config & ENV-Validierung
// ============================================
import 'dotenv/config';

const REQUIRED = [
  'SUPABASE_URL',
  'SUPABASE_SERVICE_KEY',
  'SMTP_HOST',
  'SMTP_USER',
  'SMTP_PASS',
  'EMAIL_FROM_ADDRESS',
  'APP_URL'
];

const missing = REQUIRED.filter(key => !process.env[key]);
if (missing.length > 0) {
  console.error(`\n❌ Fehlende Umgebungsvariablen in .env:\n  ${missing.join('\n  ')}\n`);
  process.exit(1);
}

export const config = {
  supabase: {
    url: process.env.SUPABASE_URL,
    serviceKey: process.env.SUPABASE_SERVICE_KEY
  },
  smtp: {
    host: process.env.SMTP_HOST,
    port: Number(process.env.SMTP_PORT) || 587,
    secure: process.env.SMTP_SECURE === 'true',
    user: process.env.SMTP_USER,
    pass: process.env.SMTP_PASS
  },
  email: {
    fromName: process.env.EMAIL_FROM_NAME || 'Dein Team',
    fromAddress: process.env.EMAIL_FROM_ADDRESS
  },
  app: {
    port: Number(process.env.PORT) || 3000,
    url: process.env.APP_URL.replace(/\/$/, '') // trailing slash entfernen
  },
  upsell: {
    daysInactive: Number(process.env.UPSELL_DAYS_INACTIVE) || 30,
    batchLimit: Number(process.env.UPSELL_BATCH_LIMIT) || 200,
    cronSchedule: process.env.CRON_SCHEDULE || '0 10 * * *',
    cronTimezone: process.env.CRON_TIMEZONE || 'Europe/Berlin'
  },
  email_regex: /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/
};
