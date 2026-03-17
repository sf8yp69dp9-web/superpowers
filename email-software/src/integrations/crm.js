// ============================================
// Generische CRM-Integration
// ============================================
// Vorbereitet für jedes CRM mit REST-API.
// Konfiguration erfolgt über .env (siehe .env.example).
//
// Sobald du die API-Details deines CRMs hast:
//   1. CRM_API_URL in .env eintragen
//   2. CRM_API_KEY in .env eintragen
//   3. Ggf. Feldmapping in mapSubscriber() anpassen
// ============================================

const CRM_URL = process.env.CRM_API_URL;
const CRM_KEY = process.env.CRM_API_KEY;
const CRM_ENABLED = !!(CRM_URL && CRM_KEY);

if (!CRM_ENABLED) {
  console.log('ℹ️  CRM-Integration deaktiviert (CRM_API_URL / CRM_API_KEY nicht gesetzt)');
}

// ─── Feldmapping ──────────────────────────────────────────────────────────────
// Passe diese Funktion an die Feldnamen deines CRMs an.
// Beispiele:
//   HubSpot:    { properties: { email, firstname, lastname } }
//   Salesforce: { Email, FirstName, LastName }
//   Pipedrive:  { name, email: [{ value: email }] }

function mapSubscriber(subscriber) {
  return {
    email: subscriber.email,
    first_name: subscriber.first_name || '',
    last_name: subscriber.last_name || '',
    subscribed: subscriber.is_active,
    source: 'email-software',
    metadata: subscriber.metadata || {}
  };
}

// ─── HTTP-Helfer mit Retry ────────────────────────────────────────────────────

async function crmRequest(method, path, body, maxRetries = 3) {
  if (!CRM_ENABLED) return null;

  const url = `${CRM_URL.replace(/\/$/, '')}${path}`;
  const headers = {
    'Content-Type': 'application/json',
    'Authorization': `Bearer ${CRM_KEY}`
    // Falls dein CRM einen anderen Auth-Header braucht, hier anpassen:
    // 'X-API-Key': CRM_KEY,
    // 'api-key': CRM_KEY,
  };

  for (let attempt = 1; attempt <= maxRetries; attempt++) {
    try {
      const res = await fetch(url, {
        method,
        headers,
        body: body ? JSON.stringify(body) : undefined
      });

      if (!res.ok) {
        const text = await res.text().catch(() => '');
        throw new Error(`CRM ${method} ${path} → HTTP ${res.status}: ${text}`);
      }

      return res.status === 204 ? null : await res.json().catch(() => null);
    } catch (err) {
      if (attempt === maxRetries) {
        console.error(`❌ CRM-Fehler (${method} ${path}):`, err.message);
        return null; // CRM-Fehler sollen den Hauptprozess nicht blockieren
      }
      await new Promise(r => setTimeout(r, Math.pow(2, attempt) * 500));
    }
  }
}

// ─── CRM Events ───────────────────────────────────────────────────────────────

// Neuer Subscriber → CRM-Kontakt anlegen
// Passe den Pfad (/contacts) an dein CRM an
export async function crmContactCreated(subscriber) {
  if (!CRM_ENABLED) return;
  console.log(`🔗 CRM: Kontakt anlegen – ${subscriber.email}`);
  await crmRequest('POST', '/contacts', mapSubscriber(subscriber));
}

// Subscriber aktualisiert → CRM-Kontakt aktualisieren
// Viele CRMs nutzen email als Identifier im Pfad – ggf. anpassen
export async function crmContactUpdated(subscriber) {
  if (!CRM_ENABLED) return;
  console.log(`🔗 CRM: Kontakt aktualisieren – ${subscriber.email}`);
  await crmRequest('PATCH', `/contacts/${encodeURIComponent(subscriber.email)}`, mapSubscriber(subscriber));
}

// Abmeldung → CRM-Kontakt deaktivieren
export async function crmContactUnsubscribed(subscriber) {
  if (!CRM_ENABLED) return;
  console.log(`🔗 CRM: Abmeldung – ${subscriber.email}`);
  await crmRequest('PATCH', `/contacts/${encodeURIComponent(subscriber.email)}`, {
    subscribed: false,
    unsubscribed_at: new Date().toISOString()
  });
}

// E-Mail gesendet → CRM-Aktivität eintragen
// Nicht alle CRMs haben einen /activities Endpunkt – ggf. anpassen oder entfernen
export async function crmEmailSent({ subscriber, emailType, subject }) {
  if (!CRM_ENABLED) return;
  await crmRequest('POST', '/activities', {
    contact_email: subscriber.email,
    type: 'email_sent',
    email_type: emailType,
    subject,
    timestamp: new Date().toISOString()
  });
}
