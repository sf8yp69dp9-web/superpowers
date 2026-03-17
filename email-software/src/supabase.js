import { createClient } from '@supabase/supabase-js';
import { createHash } from 'crypto';
import { config } from './config.js';
import { crmContactCreated, crmContactUnsubscribed, crmEmailSent } from './integrations/crm.js';

export const supabase = createClient(config.supabase.url, config.supabase.serviceKey, {
  auth: { persistSession: false }
});

// ─── GDPR Audit Log ───────────────────────────────────────────────────────────

function hashEmail(email) {
  return createHash('sha256').update(email.toLowerCase().trim()).digest('hex');
}

export async function gdprLog({ subscriberId, email, action, ip, details = {} }) {
  const { error } = await supabase.from('gdpr_audit_log').insert({
    subscriber_id: subscriberId || null,
    subscriber_email_hash: email ? hashEmail(email) : null,
    action,
    ip_address: ip || null,
    details
  });
  if (error) console.error('Fehler beim GDPR-Log:', error.message);
}

// ─── Subscriber ───────────────────────────────────────────────────────────────

// Neuen Subscriber anlegen (noch unbestätigt – Double Opt-In)
export async function createSubscriber({ email, firstName, lastName, consentSource = 'api', consentIp, metadata = {} }) {
  const { data, error } = await supabase
    .from('subscribers')
    .upsert(
      {
        email: email.toLowerCase().trim(),
        first_name: firstName || null,
        last_name: lastName || null,
        last_active_at: new Date().toISOString(),
        consent_given_at: new Date().toISOString(),
        consent_source: consentSource,
        consent_ip: consentIp || null,
        is_confirmed: false,
        metadata
      },
      { onConflict: 'email', ignoreDuplicates: false }
    )
    .select()
    .single();

  if (error) throw error;

  await gdprLog({
    subscriberId: data.id,
    email: data.email,
    action: 'consent_given',
    ip: consentIp,
    details: { source: consentSource, consent_version: data.consent_version }
  });

  return data;
}

// Double Opt-In bestätigen
export async function confirmSubscriber(token) {
  const { data, error } = await supabase
    .from('subscribers')
    .update({ is_confirmed: true, confirmed_at: new Date().toISOString() })
    .eq('confirmation_token', token)
    .eq('is_confirmed', false)
    .select()
    .single();

  if (error && error.code !== 'PGRST116') throw error;
  if (!data) return null;

  await gdprLog({ subscriberId: data.id, email: data.email, action: 'confirmed' });
  crmContactCreated(data).catch(() => {});

  return data;
}

// Subscriber per E-Mail holen (nur nicht-anonymisierte)
export async function getSubscriberByEmail(email) {
  const { data, error } = await supabase
    .from('subscribers')
    .select('*')
    .eq('email', email.toLowerCase().trim())
    .is('anonymized_at', null)
    .single();

  if (error && error.code !== 'PGRST116') throw error;
  return data || null;
}

// Subscriber per Abmelde-Token holen
export async function getSubscriberByUnsubToken(token) {
  const { data, error } = await supabase
    .from('subscribers')
    .select('*')
    .eq('unsubscribe_token', token)
    .is('anonymized_at', null)
    .single();

  if (error && error.code !== 'PGRST116') throw error;
  return data || null;
}

// Inaktive Subscriber für Upsell (nur bestätigte)
export async function getInactiveSubscribers(daysInactive = 30, limit = 200) {
  const cutoffDate = new Date();
  cutoffDate.setDate(cutoffDate.getDate() - daysInactive);
  const upsellCutoff = new Date();
  upsellCutoff.setDate(upsellCutoff.getDate() - 14);

  const { data, error } = await supabase
    .from('subscribers')
    .select('*, email_logs!left(sent_at, email_type)')
    .eq('is_active', true)
    .eq('is_confirmed', true)        // Nur bestätigte Subscriber
    .is('unsubscribed_at', null)
    .is('anonymized_at', null)
    .lt('last_active_at', cutoffDate.toISOString())
    .limit(limit);

  if (error) throw error;

  return (data || []).filter(s => {
    const recentUpsell = (s.email_logs || [])
      .filter(l => l.email_type === 'upsell')
      .some(l => new Date(l.sent_at) > upsellCutoff);
    return !recentUpsell;
  }).map(({ email_logs: _logs, ...s }) => s);
}

// E-Mail Log eintragen
export async function logEmail({ subscriberId, emailType, subject, status = 'sent', errorMessage }) {
  const { error } = await supabase.from('email_logs').insert({
    subscriber_id: subscriberId !== 'preview' ? subscriberId : null,
    email_type: emailType,
    subject,
    status,
    error_message: errorMessage || null
  });
  if (error) console.error('Fehler beim E-Mail-Log:', error.message);
}

// Subscriber abmelden (per E-Mail)
export async function unsubscribeSubscriber(email, ip) {
  const { data, error } = await supabase
    .from('subscribers')
    .update({ is_active: false, unsubscribed_at: new Date().toISOString() })
    .eq('email', email.toLowerCase().trim())
    .is('anonymized_at', null)
    .select('id, email')
    .single();

  if (error && error.code !== 'PGRST116') throw error;
  if (data) {
    await gdprLog({ subscriberId: data.id, email: data.email, action: 'unsubscribed', ip });
    crmContactUnsubscribed(data).catch(() => {});
  }
}

// Subscriber abmelden (per Token)
export async function unsubscribeByToken(token, ip) {
  const { data, error } = await supabase
    .from('subscribers')
    .update({ is_active: false, unsubscribed_at: new Date().toISOString() })
    .eq('unsubscribe_token', token)
    .is('anonymized_at', null)
    .select('id, email')
    .single();

  if (error && error.code !== 'PGRST116') throw error;
  if (data) {
    await gdprLog({ subscriberId: data.id, email: data.email, action: 'unsubscribed', ip });
    crmContactUnsubscribed(data).catch(() => {});
  }
  return data || null;
}

// ─── DSGVO: Auskunftsrecht ────────────────────────────────────────────────────

export async function exportSubscriberData(email) {
  const subscriber = await getSubscriberByEmail(email);
  if (!subscriber) return null;

  const { data: emailLogs } = await supabase
    .from('email_logs')
    .select('email_type, subject, sent_at, status')
    .eq('subscriber_id', subscriber.id)
    .order('sent_at', { ascending: false });

  await gdprLog({ subscriberId: subscriber.id, email, action: 'data_exported' });

  // Nur relevante Felder zurückgeben, keine internen Tokens
  const { confirmation_token: _, unsubscribe_token: __, ...publicData } = subscriber;

  return {
    subscriber: publicData,
    email_logs: emailLogs || [],
    exported_at: new Date().toISOString()
  };
}

// ─── DSGVO: Löschrecht (Anonymisierung) ──────────────────────────────────────

export async function anonymizeSubscriber(email, ip) {
  const subscriber = await getSubscriberByEmail(email);
  if (!subscriber) return null;

  // Supabase-Funktion für Anonymisierung aufrufen
  const { error } = await supabase.rpc('anonymize_subscriber', { target_id: subscriber.id });
  if (error) throw error;

  await gdprLog({
    subscriberId: subscriber.id,
    email,
    action: 'data_deleted',
    ip,
    details: { method: 'anonymization' }
  });

  crmContactUnsubscribed({ email }).catch(() => {});
  return { deleted: true };
}

// ─── DB-Verbindung testen ─────────────────────────────────────────────────────

export async function pingDatabase() {
  const { error } = await supabase.from('subscribers').select('id').limit(1);
  if (error && error.code !== 'PGRST116') throw error;
}
