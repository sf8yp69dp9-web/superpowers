// ============================================
// Willkommens-E-Mail Template
// ============================================

export function getWelcomeEmail({ firstName, appUrl }) {
  const name = firstName || 'du';
  const greeting = firstName ? `Hallo ${firstName}` : 'Herzlich willkommen';

  const subject = `${greeting} – schön, dass du da bist! 👋`;

  const html = `
<!DOCTYPE html>
<html lang="de">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${subject}</title>
  <style>
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body {
      font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif;
      background-color: #f5f5f5;
      color: #333;
      line-height: 1.6;
    }
    .wrapper {
      max-width: 580px;
      margin: 40px auto;
      background: #ffffff;
      border-radius: 12px;
      overflow: hidden;
      box-shadow: 0 2px 12px rgba(0,0,0,0.08);
    }
    .header {
      background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
      padding: 40px 40px 30px;
      text-align: center;
    }
    .header h1 {
      color: #ffffff;
      font-size: 28px;
      font-weight: 700;
      letter-spacing: -0.5px;
    }
    .header p {
      color: rgba(255,255,255,0.85);
      font-size: 16px;
      margin-top: 8px;
    }
    .content {
      padding: 40px;
    }
    .content p {
      font-size: 16px;
      color: #555;
      margin-bottom: 20px;
    }
    .highlight-box {
      background: #f8f4ff;
      border-left: 4px solid #764ba2;
      border-radius: 0 8px 8px 0;
      padding: 16px 20px;
      margin: 24px 0;
    }
    .highlight-box p {
      margin: 0;
      color: #4a3770;
      font-size: 15px;
    }
    .cta-button {
      display: inline-block;
      background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
      color: #ffffff !important;
      text-decoration: none;
      padding: 14px 32px;
      border-radius: 8px;
      font-size: 16px;
      font-weight: 600;
      margin: 10px 0;
      text-align: center;
    }
    .cta-wrapper {
      text-align: center;
      margin: 30px 0;
    }
    .footer {
      background: #fafafa;
      border-top: 1px solid #eee;
      padding: 24px 40px;
      text-align: center;
    }
    .footer p {
      font-size: 13px;
      color: #999;
      margin-bottom: 6px;
    }
    .footer a {
      color: #764ba2;
      text-decoration: none;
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
      <h1>${greeting}! 🎉</h1>
      <p>Du bist jetzt dabei – wir freuen uns!</p>
    </div>

    <div class="content">
      <p>
        Wir freuen uns wirklich sehr, dich bei uns begrüßen zu dürfen.
        Deine Anmeldung war erfolgreich und du bist jetzt Teil unserer Community.
      </p>

      <div class="highlight-box">
        <p>
          ✨ <strong>Was dich erwartet:</strong> Exklusive Inhalte, nützliche Tipps
          und Updates, die dir wirklich weiterhelfen – kein Spam, versprochen.
        </p>
      </div>

      <p>
        Nimm dir einen Moment und schau dich in Ruhe um.
        Falls du Fragen hast, sind wir jederzeit für dich da – einfach antworten
        auf diese E-Mail.
      </p>

      <div class="cta-wrapper">
        <a href="${appUrl}" class="cta-button">
          Jetzt loslegen →
        </a>
      </div>

      <p style="font-size: 14px; color: #888; margin-top: 30px;">
        Mit freundlichen Grüßen<br>
        <strong>Dein Team</strong>
      </p>
    </div>

    <div class="footer">
      <p>Du erhältst diese E-Mail, weil du dich angemeldet hast.</p>
      <p>
        <a href="${appUrl}/unsubscribe">Abmelden</a> &nbsp;·&nbsp;
        <a href="${appUrl}/datenschutz">Datenschutz</a>
      </p>
    </div>
  </div>
</body>
</html>
  `.trim();

  const text = `
${greeting}!

Wir freuen uns wirklich sehr, dich bei uns begrüßen zu dürfen.

Was dich erwartet: Exklusive Inhalte, nützliche Tipps und Updates – kein Spam, versprochen.

Jetzt loslegen: ${appUrl}

Mit freundlichen Grüßen,
Dein Team

---
Abmelden: ${appUrl}/unsubscribe
  `.trim();

  return { subject, html, text };
}
