-- ============================================
-- Email Software - Supabase Datenbankschema
-- ============================================

-- Benutzer/Abonnenten Tabelle
CREATE TABLE IF NOT EXISTS subscribers (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  email TEXT NOT NULL UNIQUE,
  first_name TEXT,
  last_name TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  last_active_at TIMESTAMPTZ DEFAULT NOW(),
  is_active BOOLEAN DEFAULT TRUE,
  unsubscribed_at TIMESTAMPTZ,
  -- Eindeutiger Token für sichere Abmelde-Links (kein E-Mail in der URL)
  unsubscribe_token UUID DEFAULT gen_random_uuid() UNIQUE NOT NULL,
  metadata JSONB DEFAULT '{}'
);

-- E-Mail Log Tabelle (alle gesendeten Emails)
CREATE TABLE IF NOT EXISTS email_logs (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  subscriber_id UUID REFERENCES subscribers(id) ON DELETE CASCADE,
  email_type TEXT NOT NULL CHECK (email_type IN ('welcome', 'upsell', 'custom')),
  subject TEXT NOT NULL,
  sent_at TIMESTAMPTZ DEFAULT NOW(),
  status TEXT NOT NULL DEFAULT 'sent' CHECK (status IN ('sent', 'failed', 'bounced')),
  error_message TEXT,
  metadata JSONB DEFAULT '{}'
);

-- Indexes für Performance
CREATE INDEX IF NOT EXISTS idx_subscribers_email ON subscribers(email);
CREATE INDEX IF NOT EXISTS idx_subscribers_token ON subscribers(unsubscribe_token);
CREATE INDEX IF NOT EXISTS idx_subscribers_last_active ON subscribers(last_active_at) WHERE is_active = TRUE;
CREATE INDEX IF NOT EXISTS idx_subscribers_active ON subscribers(is_active, unsubscribed_at);
CREATE INDEX IF NOT EXISTS idx_email_logs_subscriber ON email_logs(subscriber_id);
CREATE INDEX IF NOT EXISTS idx_email_logs_type_sent ON email_logs(email_type, sent_at DESC);

-- Funktion: Benutzer als aktiv markieren
CREATE OR REPLACE FUNCTION mark_subscriber_active(subscriber_email TEXT)
RETURNS VOID AS $$
BEGIN
  UPDATE subscribers
  SET last_active_at = NOW()
  WHERE email = lower(trim(subscriber_email));
END;
$$ LANGUAGE plpgsql;

-- View: E-Mail Statistiken pro Subscriber (nützlich für Analytics)
CREATE OR REPLACE VIEW subscriber_stats AS
SELECT
  s.id,
  s.email,
  s.first_name,
  s.created_at,
  s.last_active_at,
  s.is_active,
  COUNT(el.id) AS total_emails_sent,
  COUNT(el.id) FILTER (WHERE el.email_type = 'welcome') AS welcome_count,
  COUNT(el.id) FILTER (WHERE el.email_type = 'upsell') AS upsell_count,
  COUNT(el.id) FILTER (WHERE el.status = 'failed') AS failed_count,
  MAX(el.sent_at) AS last_email_at
FROM subscribers s
LEFT JOIN email_logs el ON el.subscriber_id = s.id
GROUP BY s.id;

-- Beispieldaten (optional, zum Testen)
-- INSERT INTO subscribers (email, first_name, last_name) VALUES
--   ('max@beispiel.de', 'Max', 'Mustermann'),
--   ('anna@beispiel.de', 'Anna', 'Musterfrau');
