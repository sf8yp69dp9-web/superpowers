-- ============================================
-- Email Software - Supabase Datenbankschema
-- DSGVO-konform (Stand: 2026)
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

  -- Double Opt-In
  is_confirmed BOOLEAN DEFAULT FALSE,
  confirmed_at TIMESTAMPTZ,
  confirmation_token UUID DEFAULT gen_random_uuid() UNIQUE NOT NULL,

  -- Abmeldung
  unsubscribed_at TIMESTAMPTZ,
  unsubscribe_token UUID DEFAULT gen_random_uuid() UNIQUE NOT NULL,

  -- DSGVO: Einwilligung dokumentieren
  consent_given_at TIMESTAMPTZ DEFAULT NOW(),
  consent_source TEXT DEFAULT 'api',    -- 'web_form', 'api', 'import'
  consent_version INTEGER DEFAULT 1,    -- Version des Datenschutztexts
  consent_ip TEXT,                      -- IP-Adresse bei Anmeldung (optional)

  -- DSGVO: Löschung (Anonymisierung statt Hard-Delete für Audit-Integrität)
  anonymized_at TIMESTAMPTZ,

  metadata JSONB DEFAULT '{}'
);

-- E-Mail Log Tabelle
CREATE TABLE IF NOT EXISTS email_logs (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  subscriber_id UUID REFERENCES subscribers(id) ON DELETE SET NULL,
  email_type TEXT NOT NULL CHECK (email_type IN ('welcome', 'confirmation', 'upsell', 'custom')),
  subject TEXT NOT NULL,
  sent_at TIMESTAMPTZ DEFAULT NOW(),
  status TEXT NOT NULL DEFAULT 'sent' CHECK (status IN ('sent', 'failed', 'bounced')),
  error_message TEXT,
  metadata JSONB DEFAULT '{}'
);

-- DSGVO Audit-Log (alle datenschutzrelevanten Aktionen)
CREATE TABLE IF NOT EXISTS gdpr_audit_log (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  subscriber_id UUID,                   -- Kein FK – bleibt auch nach Löschung erhalten
  subscriber_email_hash TEXT,           -- Gehashte E-Mail (für Audit ohne PII)
  action TEXT NOT NULL,                 -- 'consent_given', 'confirmed', 'unsubscribed',
                                        -- 'data_exported', 'data_deleted', 'email_sent'
  performed_at TIMESTAMPTZ DEFAULT NOW(),
  ip_address TEXT,
  details JSONB DEFAULT '{}'
);

-- Indexes
CREATE INDEX IF NOT EXISTS idx_subscribers_email ON subscribers(email) WHERE anonymized_at IS NULL;
CREATE INDEX IF NOT EXISTS idx_subscribers_token ON subscribers(unsubscribe_token);
CREATE INDEX IF NOT EXISTS idx_subscribers_confirmation ON subscribers(confirmation_token);
CREATE INDEX IF NOT EXISTS idx_subscribers_active ON subscribers(is_active, is_confirmed) WHERE anonymized_at IS NULL;
CREATE INDEX IF NOT EXISTS idx_subscribers_last_active ON subscribers(last_active_at) WHERE is_active = TRUE AND is_confirmed = TRUE;
CREATE INDEX IF NOT EXISTS idx_email_logs_subscriber ON email_logs(subscriber_id);
CREATE INDEX IF NOT EXISTS idx_email_logs_type_sent ON email_logs(email_type, sent_at DESC);
CREATE INDEX IF NOT EXISTS idx_gdpr_audit_subscriber ON gdpr_audit_log(subscriber_id);
CREATE INDEX IF NOT EXISTS idx_gdpr_audit_action ON gdpr_audit_log(action, performed_at DESC);

-- Funktion: Subscriber anonymisieren (DSGVO-konformes Löschen)
-- Bewahrt Audit-Trail, entfernt alle personenbezogenen Daten
CREATE OR REPLACE FUNCTION anonymize_subscriber(target_id UUID)
RETURNS VOID AS $$
BEGIN
  UPDATE subscribers SET
    email = 'deleted-' || target_id::text || '@anonymized.local',
    first_name = NULL,
    last_name = NULL,
    consent_ip = NULL,
    metadata = '{}',
    is_active = FALSE,
    anonymized_at = NOW()
  WHERE id = target_id;
END;
$$ LANGUAGE plpgsql;

-- Funktion: Alte E-Mail-Logs bereinigen (Datenhaltungsfrist)
CREATE OR REPLACE FUNCTION cleanup_old_email_logs(retention_months INTEGER DEFAULT 12)
RETURNS INTEGER AS $$
DECLARE
  deleted_count INTEGER;
BEGIN
  DELETE FROM email_logs
  WHERE sent_at < NOW() - (retention_months || ' months')::INTERVAL;
  GET DIAGNOSTICS deleted_count = ROW_COUNT;
  RETURN deleted_count;
END;
$$ LANGUAGE plpgsql;

-- Funktion: Subscriber als aktiv markieren
CREATE OR REPLACE FUNCTION mark_subscriber_active(subscriber_email TEXT)
RETURNS VOID AS $$
BEGIN
  UPDATE subscribers
  SET last_active_at = NOW()
  WHERE email = lower(trim(subscriber_email))
    AND anonymized_at IS NULL;
END;
$$ LANGUAGE plpgsql;

-- View: E-Mail Statistiken pro Subscriber (nur aktive, nicht anonymisierte)
CREATE OR REPLACE VIEW subscriber_stats AS
SELECT
  s.id,
  s.email,
  s.first_name,
  s.created_at,
  s.last_active_at,
  s.is_active,
  s.is_confirmed,
  s.consent_given_at,
  s.consent_source,
  COUNT(el.id) AS total_emails_sent,
  COUNT(el.id) FILTER (WHERE el.email_type = 'upsell') AS upsell_count,
  COUNT(el.id) FILTER (WHERE el.status = 'failed') AS failed_count,
  MAX(el.sent_at) AS last_email_at
FROM subscribers s
LEFT JOIN email_logs el ON el.subscriber_id = s.id
WHERE s.anonymized_at IS NULL
GROUP BY s.id;
