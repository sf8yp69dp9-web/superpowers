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
CREATE INDEX IF NOT EXISTS idx_subscribers_last_active ON subscribers(last_active_at);
CREATE INDEX IF NOT EXISTS idx_subscribers_is_active ON subscribers(is_active);
CREATE INDEX IF NOT EXISTS idx_email_logs_subscriber ON email_logs(subscriber_id);
CREATE INDEX IF NOT EXISTS idx_email_logs_type ON email_logs(email_type);
CREATE INDEX IF NOT EXISTS idx_email_logs_sent_at ON email_logs(sent_at);

-- View: Inaktive Benutzer (für Upsell)
CREATE OR REPLACE VIEW inactive_subscribers AS
SELECT
  s.*,
  MAX(el.sent_at) AS last_email_sent,
  COUNT(el.id) FILTER (WHERE el.email_type = 'upsell') AS upsell_count
FROM subscribers s
LEFT JOIN email_logs el ON el.subscriber_id = s.id
WHERE
  s.is_active = TRUE
  AND s.unsubscribed_at IS NULL
  AND s.last_active_at < NOW() - INTERVAL '30 days'
GROUP BY s.id
HAVING
  -- Kein Upsell in den letzten 14 Tagen
  MAX(CASE WHEN el.email_type = 'upsell' THEN el.sent_at END) < NOW() - INTERVAL '14 days'
  OR MAX(CASE WHEN el.email_type = 'upsell' THEN el.sent_at END) IS NULL;

-- Funktion: Benutzer als aktiv markieren
CREATE OR REPLACE FUNCTION mark_subscriber_active(subscriber_email TEXT)
RETURNS VOID AS $$
BEGIN
  UPDATE subscribers
  SET last_active_at = NOW()
  WHERE email = subscriber_email;
END;
$$ LANGUAGE plpgsql;

-- Beispieldaten (optional, zum Testen)
-- INSERT INTO subscribers (email, first_name, last_name) VALUES
--   ('max@beispiel.de', 'Max', 'Mustermann'),
--   ('anna@beispiel.de', 'Anna', 'Musterfrau');
