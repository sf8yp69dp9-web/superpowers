# 📧 Email Software mit Supabase

Automatisiertes E-Mail-System mit Willkommens- und Upsell-E-Mails, gespeichert in Supabase.

## Features

- **Willkommens-E-Mail** – Freundlich, warm, kein Spam-Gefühl
- **Upsell / Win-Back E-Mail** – "Wir vermissen dich" für inaktive Nutzer
- **Supabase** als Datenbank (Subscriber, E-Mail-Logs)
- **Cron Job** – Automatischer täglicher Upsell-Versand (10:00 Uhr)
- **REST API** – Einfache Integration in bestehende Apps
- **Abmelde-Link** – DSGVO-konform in jeder E-Mail

## Setup

### 1. Installation

```bash
cd email-software
npm install
```

### 2. Umgebungsvariablen

```bash
cp .env.example .env
# .env mit eigenen Werten befüllen
```

| Variable | Beschreibung |
|---|---|
| `SUPABASE_URL` | Deine Supabase Projekt-URL |
| `SUPABASE_SERVICE_KEY` | Service Role Key (nicht anon key!) |
| `SMTP_HOST` | SMTP Server (z.B. `smtp.gmail.com`) |
| `SMTP_PORT` | SMTP Port (`587` für TLS) |
| `SMTP_USER` | SMTP Benutzername / E-Mail |
| `SMTP_PASS` | SMTP Passwort / App-Passwort |
| `EMAIL_FROM_NAME` | Absendername |
| `EMAIL_FROM_ADDRESS` | Absender-E-Mail |
| `APP_URL` | URL deiner App (für Links in E-Mails) |
| `UPSELL_DAYS_INACTIVE` | Ab wie vielen Tagen = inaktiv (Standard: 30) |

### 3. Datenbank einrichten

Das Schema in Supabase SQL Editor ausführen:

```bash
node src/scripts/setupDb.js  # Zeigt das Schema an
```

Dann den Inhalt von `supabase/schema.sql` im [Supabase Dashboard](https://app.supabase.com) unter **SQL Editor** ausführen.

### 4. Server starten

```bash
npm start       # Produktion
npm run dev     # Entwicklung (mit Hot-Reload)
```

## API Endpunkte

### `POST /api/subscribe`
Neuen Subscriber anlegen + Willkommens-E-Mail senden.

```json
{
  "email": "max@beispiel.de",
  "firstName": "Max",
  "lastName": "Mustermann"
}
```

### `POST /api/welcome`
Willkommens-E-Mail manuell (erneut) senden.

```json
{ "email": "max@beispiel.de" }
```

### `POST /api/upsell`
Upsell-E-Mail an einen Subscriber senden.

```json
{ "email": "max@beispiel.de" }
```

### `POST /api/upsell/batch`
Upsell-E-Mails an alle inaktiven Subscriber senden.

```json
{
  "daysInactive": 30,
  "limit": 100
}
```

### `DELETE /api/unsubscribe`
Subscriber abmelden.

```json
{ "email": "max@beispiel.de" }
```

### `GET /api/status`
Health Check.

## CLI Skripte

```bash
# Willkommens-E-Mail manuell senden
npm run send:welcome -- max@beispiel.de "Max" "Mustermann"

# Upsell-Batch manuell starten
npm run send:upsell -- 30 100

# Datenbankverbindung testen
npm run setup:db
```

## Datenbankstruktur

```
subscribers
  id, email, first_name, last_name
  created_at, last_active_at
  is_active, unsubscribed_at

email_logs
  id, subscriber_id, email_type
  subject, sent_at, status, error_message
```

## E-Mail Anbieter (SMTP)

| Anbieter | Host | Port |
|---|---|---|
| Gmail | smtp.gmail.com | 587 |
| Mailgun | smtp.mailgun.org | 587 |
| Resend | smtp.resend.com | 465 |
| Brevo (Sendinblue) | smtp-relay.brevo.com | 587 |
