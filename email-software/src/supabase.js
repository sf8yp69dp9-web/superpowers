import { createClient } from '@supabase/supabase-js';
import 'dotenv/config';

const supabaseUrl = process.env.SUPABASE_URL;
const supabaseKey = process.env.SUPABASE_SERVICE_KEY;

if (!supabaseUrl || !supabaseKey) {
  throw new Error('SUPABASE_URL und SUPABASE_SERVICE_KEY müssen in .env gesetzt sein');
}

export const supabase = createClient(supabaseUrl, supabaseKey, {
  auth: { persistSession: false }
});

// Subscriber hinzufügen oder aktualisieren
export async function upsertSubscriber({ email, firstName, lastName, metadata = {} }) {
  const { data, error } = await supabase
    .from('subscribers')
    .upsert(
      {
        email: email.toLowerCase().trim(),
        first_name: firstName,
        last_name: lastName,
        last_active_at: new Date().toISOString(),
        metadata
      },
      { onConflict: 'email', ignoreDuplicates: false }
    )
    .select()
    .single();

  if (error) throw error;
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
  return data;
}

// Inaktive Subscriber für Upsell holen
export async function getInactiveSubscribers(daysInactive = 30, limit = 100) {
  const cutoffDate = new Date();
  cutoffDate.setDate(cutoffDate.getDate() - daysInactive);

  const { data, error } = await supabase
    .from('inactive_subscribers')
    .select('*')
    .limit(limit);

  if (error) throw error;
  return data || [];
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

  if (error) throw error;
}

// Letzten Versand-Zeitpunkt für einen Typ prüfen
export async function getLastEmailSent(subscriberId, emailType) {
  const { data, error } = await supabase
    .from('email_logs')
    .select('sent_at')
    .eq('subscriber_id', subscriberId)
    .eq('email_type', emailType)
    .order('sent_at', { ascending: false })
    .limit(1)
    .single();

  if (error && error.code !== 'PGRST116') throw error;
  return data?.sent_at || null;
}

// Subscriber abmelden
export async function unsubscribeSubscriber(email) {
  const { error } = await supabase
    .from('subscribers')
    .update({ is_active: false, unsubscribed_at: new Date().toISOString() })
    .eq('email', email.toLowerCase().trim());

  if (error) throw error;
}
