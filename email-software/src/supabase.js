import { createClient } from '@supabase/supabase-js';
import { config } from './config.js';
import { crmContactCreated, crmContactUpdated, crmContactUnsubscribed } from './integrations/crm.js';

export const supabase = createClient(config.supabase.url, config.supabase.serviceKey, {
  auth: { persistSession: false }
});

// Subscriber hinzufügen oder aktualisieren
export async function upsertSubscriber({ email, firstName, lastName, metadata = {} }) {
  const { data, error } = await supabase
    .from('subscribers')
    .upsert(
      {
        email: email.toLowerCase().trim(),
        first_name: firstName || null,
        last_name: lastName || null,
        last_active_at: new Date().toISOString(),
        metadata
      },
      { onConflict: 'email', ignoreDuplicates: false }
    )
    .select()
    .single();

  if (error) throw error;

  // CRM synchronisieren (non-blocking)
  if (data) crmContactCreated(data).catch(() => {});

  return data;
}

// Subscriber per E-Mail holen
export async function getSubscriberByEmail(email) {
  const { data, error } = await supabase
    .from('subscribers')
    .select('*')
    .eq('email', email.toLowerCase().trim())
    .single();

  if (error && error.code !== 'PGRST116') throw error;
  return data || null;
}

// Subscriber per Abmelde-Token holen
export async function getSubscriberByToken(token) {
  const { data, error } = await supabase
    .from('subscribers')
    .select('*')
    .eq('unsubscribe_token', token)
    .single();

  if (error && error.code !== 'PGRST116') throw error;
  return data || null;
}

// Inaktive Subscriber für Upsell holen (dynamische Abfrage – kein View)
export async function getInactiveSubscribers(daysInactive = 30, limit = 200) {
  const cutoffDate = new Date();
  cutoffDate.setDate(cutoffDate.getDate() - daysInactive);

  // Letzte Upsell-E-Mail vor mindestens 14 Tagen gesendet (oder noch nie)
  const upsellCutoff = new Date();
  upsellCutoff.setDate(upsellCutoff.getDate() - 14);

  const { data, error } = await supabase
    .from('subscribers')
    .select(`
      *,
      email_logs!left(sent_at, email_type)
    `)
    .eq('is_active', true)
    .is('unsubscribed_at', null)
    .lt('last_active_at', cutoffDate.toISOString())
    .limit(limit);

  if (error) throw error;

  // Clientseitig: Nur Subscriber ohne kürzlichen Upsell behalten
  return (data || []).filter(s => {
    const recentUpsell = (s.email_logs || [])
      .filter(l => l.email_type === 'upsell')
      .some(l => new Date(l.sent_at) > upsellCutoff);
    return !recentUpsell;
  }).map(({ email_logs: _logs, ...s }) => s); // email_logs-Join aus Ergebnis entfernen
}

// E-Mail Log eintragen
export async function logEmail({ subscriberId, emailType, subject, status = 'sent', errorMessage }) {
  const { error } = await supabase
    .from('email_logs')
    .insert({
      subscriber_id: subscriberId,
      email_type: emailType,
      subject,
      status,
      error_message: errorMessage || null
    });

  if (error) console.error('Fehler beim E-Mail-Log:', error.message);
}

// Subscriber abmelden (per E-Mail)
export async function unsubscribeSubscriber(email) {
  const { error } = await supabase
    .from('subscribers')
    .update({ is_active: false, unsubscribed_at: new Date().toISOString() })
    .eq('email', email.toLowerCase().trim());

  if (error) throw error;
  crmContactUnsubscribed({ email }).catch(() => {});
}

// Subscriber abmelden (per Token)
export async function unsubscribeByToken(token) {
  const { data, error } = await supabase
    .from('subscribers')
    .update({ is_active: false, unsubscribed_at: new Date().toISOString() })
    .eq('unsubscribe_token', token)
    .select('email')
    .single();

  if (error) throw error;
  if (data) crmContactUnsubscribed(data).catch(() => {});
  return data;
}

// DB-Verbindung testen
export async function pingDatabase() {
  const { error } = await supabase.from('subscribers').select('id').limit(1);
  if (error && error.code !== 'PGRST116') throw error;
}
