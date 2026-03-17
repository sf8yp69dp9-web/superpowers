// ============================================
// Double Opt-In Bestätigungs-E-Mail
// ============================================

function esc(str) {
  if (!str) return '';
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#x27;');
}

export function getConfirmationEmail({ firstName, confirmUrl, appUrl }) {
  const safeName = esc(firstName);
  const greeting = safeName ? `Hallo ${safeName}` : 'Hallo';
  const subject = 'Bitte bestätige deine E-Mail-Adresse';

  const html = `
<!DOCTYPE html>
<html lang="de">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>E-Mail bestätigen</title>
  <style>
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body {
      font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Arial, sans-serif;
      background-color: #f5f5f5;
      color: #333;
      line-height: 1.6;
      -webkit-text-size-adjust: 100%;
    }
    .wrapper {
      max-width: 560px;
      margin: 40px auto;
      background: #ffffff;
      border-radius: 12px;
      overflow: hidden;
    }
    .header {
      background: #3b82f6;
      padding: 36px 40px;
      text-align: center;
    }
    .header h1 { color: #ffffff; font-size: 24px; font-weight: 700; }
    .header p { color: rgba(255,255,255,0.88); font-size: 15px; margin-top: 8px; }
    .content { padding: 40px; }
    .content p { font-size: 16px; color: #555; margin-bottom: 18px; }
    .notice {
      background: #eff6ff;
      border-left: 4px solid #3b82f6;
      border-radius: 0 8px 8px 0;
      padding: 14px 18px;
      margin: 20px 0;
      font-size: 14px;
      color: #1d4ed8;
    }
    .cta-wrapper { text-align: center; margin: 32px 0; }
    .cta-button {
      display: inline-block;
      background-color: #3b82f6;
      color: #ffffff !important;
      text-decoration: none;
      padding: 14px 36px;
      border-radius: 8px;
      font-size: 16px;
      font-weight: 600;
    }
    .url-fallback {
      margin-top: 16px;
      font-size: 13px;
      color: #888;
      word-break: break-all;
    }
    .footer {
      background: #fafafa;
      border-top: 1px solid #eee;
      padding: 20px 40px;
      text-align: center;
    }
    .footer p { font-size: 12px; color: #aaa; }
    @media (max-width: 600px) {
      .wrapper { margin: 0; border-radius: 0; }
      .content { padding: 28px 20px; }
      .header { padding: 28px 20px; }
    }
  </style>
</head>
<body>
  <div class="wrapper">
    <div class="header">
      <h1>&#9993; E-Mail bestätigen</h1>
      <p>Ein Klick genügt – dann bist du dabei!</p>
    </div>
    <div class="content">
      <p>${greeting},</p>
      <p>
        du hast dich soeben angemeldet. Um deine Anmeldung abzuschließen
        und E-Mails von uns zu erhalten, bestätige bitte deine E-Mail-Adresse:
      </p>

      <div class="cta-wrapper">
        <a href="${confirmUrl}" class="cta-button">E-Mail-Adresse bestätigen</a>
        <p class="url-fallback">
          Falls der Button nicht funktioniert, kopiere diesen Link:<br>
          <a href="${confirmUrl}" style="color:#3b82f6;">${confirmUrl}</a>
        </p>
      </div>

      <div class="notice">
        &#128274; Dieser Link ist 48 Stunden gültig. Falls du dich nicht angemeldet hast,
        kannst du diese E-Mail ignorieren.
      </div>

      <p style="font-size: 14px; color: #888; margin-top: 24px;">
        Mit freundlichen Grüßen,<br>
        <strong>Dein Team</strong>
      </p>
    </div>
    <div class="footer">
      <p>Du erhältst diese E-Mail, weil jemand mit dieser Adresse eine Anmeldung versucht hat.</p>
      <p style="margin-top:4px;">Falls das nicht du warst, ignoriere diese E-Mail einfach.</p>
    </div>
  </div>
</body>
</html>`.trim();

  const text = `${greeting},

du hast dich soeben angemeldet. Bitte bestätige deine E-Mail-Adresse:

${confirmUrl}

Dieser Link ist 48 Stunden gültig.
Falls du dich nicht angemeldet hast, ignoriere diese E-Mail.

Mit freundlichen Grüßen,
Dein Team`;

  return { subject, html, text };
}
