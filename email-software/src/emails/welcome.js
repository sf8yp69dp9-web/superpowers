// ============================================
// Willkommens-E-Mail Template
// ============================================

// XSS-Schutz: HTML-Sonderzeichen escapen
function esc(str) {
  if (!str) return '';
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#x27;');
}

export function getWelcomeEmail({ firstName, appUrl, unsubscribeUrl }) {
  const safeName = esc(firstName);
  const greeting = safeName ? `Hallo ${safeName}` : 'Herzlich willkommen';
  const subject = `${greeting.replace(/<[^>]*>/g, '')} – schön, dass du da bist!`;
  const unsubUrl = unsubscribeUrl || `${appUrl}/unsubscribe`;

  const html = `
<!DOCTYPE html>
<html lang="de">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Willkommen</title>
  <!--[if mso]><noscript><xml><o:OfficeDocumentSettings><o:PixelsPerInch>96</o:PixelsPerInch></o:OfficeDocumentSettings></xml></noscript><![endif]-->
  <style>
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body {
      font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif;
      background-color: #f5f5f5;
      color: #333;
      line-height: 1.6;
      -webkit-text-size-adjust: 100%;
    }
    .wrapper {
      max-width: 580px;
      margin: 40px auto;
      background: #ffffff;
      border-radius: 12px;
      overflow: hidden;
    }
    .header {
      background: #667eea;
      padding: 40px 40px 30px;
      text-align: center;
    }
    .header h1 { color: #ffffff; font-size: 26px; font-weight: 700; }
    .header p { color: rgba(255,255,255,0.88); font-size: 15px; margin-top: 8px; }
    .content { padding: 40px; }
    .content p { font-size: 16px; color: #555; margin-bottom: 18px; }
    .highlight-box {
      background: #f3f0ff;
      border-left: 4px solid #667eea;
      border-radius: 0 8px 8px 0;
      padding: 16px 20px;
      margin: 24px 0;
    }
    .highlight-box p { margin: 0; color: #4a3770; font-size: 15px; }
    .cta-wrapper { text-align: center; margin: 30px 0; }
    .cta-button {
      display: inline-block;
      background-color: #667eea;
      color: #ffffff !important;
      text-decoration: none;
      padding: 14px 32px;
      border-radius: 8px;
      font-size: 16px;
      font-weight: 600;
      mso-padding-alt: 0;
    }
    .footer {
      background: #fafafa;
      border-top: 1px solid #eee;
      padding: 24px 40px;
      text-align: center;
    }
    .footer p { font-size: 13px; color: #aaa; margin-bottom: 6px; }
    .footer a { color: #667eea; text-decoration: none; }
    @media (prefers-color-scheme: dark) {
      body { background-color: #1a1a2e !important; }
      .wrapper { background: #16213e !important; }
      .content p { color: #ccc !important; }
      .highlight-box { background: #1a1a3e !important; }
      .footer { background: #0f0f23 !important; border-color: #333 !important; }
    }
    @media (max-width: 600px) {
      .wrapper { margin: 0; border-radius: 0; }
      .content { padding: 28px 24px; }
      .header { padding: 28px 24px 20px; }
    }
  </style>
</head>
<body>
  <div class="wrapper">
    <div class="header">
      <h1>${greeting}! &#127881;</h1>
      <p>Du bist jetzt dabei &#8211; wir freuen uns!</p>
    </div>
    <div class="content">
      <p>
        Wir freuen uns wirklich sehr, dich bei uns begrüßen zu dürfen.
        Deine Anmeldung war erfolgreich und du bist jetzt Teil unserer Community.
      </p>
      <div class="highlight-box">
        <p>
          &#10024; <strong>Was dich erwartet:</strong> Exklusive Inhalte, nützliche Tipps
          und Updates, die dir wirklich weiterhelfen &#8211; kein Spam, versprochen.
        </p>
      </div>
      <p>
        Nimm dir einen Moment und schau dich in Ruhe um.
        Falls du Fragen hast, sind wir jederzeit für dich da &#8211;
        einfach auf diese E-Mail antworten.
      </p>
      <div class="cta-wrapper">
        <a href="${appUrl}" class="cta-button">Jetzt loslegen &rarr;</a>
      </div>
      <p style="font-size: 14px; color: #888; margin-top: 30px;">
        Mit freundlichen Grüßen<br>
        <strong>Dein Team</strong>
      </p>
    </div>
    <div class="footer">
      <p>Du erhältst diese E-Mail, weil du dich angemeldet hast.</p>
      <p>
        <a href="${unsubUrl}">Abmelden</a> &nbsp;&middot;&nbsp;
        <a href="${appUrl}/datenschutz">Datenschutz</a>
      </p>
    </div>
  </div>
</body>
</html>`.trim();

  const text = `${greeting}!

Wir freuen uns wirklich sehr, dich bei uns begrüßen zu dürfen.

Was dich erwartet: Exklusive Inhalte, nützliche Tipps und Updates – kein Spam, versprochen.

Jetzt loslegen: ${appUrl}

Mit freundlichen Grüßen,
Dein Team

---
Abmelden: ${unsubUrl}
Datenschutz: ${appUrl}/datenschutz`;

  return { subject, html, text };
}
