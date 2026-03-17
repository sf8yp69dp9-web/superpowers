// ============================================
// Upsell / Win-Back E-Mail Template
// ============================================

export function getUpsellEmail({ firstName, appUrl, daysSinceActive = 30 }) {
  const name = firstName || 'du';
  const greeting = firstName ? `Hey ${firstName}` : 'Hey';

  const subject = `Wir vermissen dich, ${name}! 💜`;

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
      background: linear-gradient(135deg, #f093fb 0%, #f5576c 100%);
      padding: 44px 40px 36px;
      text-align: center;
    }
    .emoji-big {
      font-size: 52px;
      display: block;
      margin-bottom: 12px;
    }
    .header h1 {
      color: #ffffff;
      font-size: 26px;
      font-weight: 700;
      letter-spacing: -0.3px;
    }
    .header p {
      color: rgba(255,255,255,0.9);
      font-size: 16px;
      margin-top: 8px;
    }
    .content {
      padding: 40px;
    }
    .content p {
      font-size: 16px;
      color: #555;
      margin-bottom: 18px;
    }
    .miss-you-box {
      background: #fff5f8;
      border: 2px dashed #f5576c;
      border-radius: 10px;
      padding: 20px 24px;
      margin: 24px 0;
      text-align: center;
    }
    .miss-you-box p {
      margin: 0;
      color: #c0334d;
      font-size: 15px;
      font-style: italic;
    }
    .features {
      margin: 24px 0;
      padding: 0;
      list-style: none;
    }
    .features li {
      padding: 10px 0;
      border-bottom: 1px solid #f0f0f0;
      font-size: 15px;
      color: #555;
      display: flex;
      align-items: center;
      gap: 10px;
    }
    .features li:last-child { border-bottom: none; }
    .features .icon { font-size: 18px; flex-shrink: 0; }
    .cta-button {
      display: inline-block;
      background: linear-gradient(135deg, #f093fb 0%, #f5576c 100%);
      color: #ffffff !important;
      text-decoration: none;
      padding: 15px 36px;
      border-radius: 8px;
      font-size: 17px;
      font-weight: 700;
      margin: 10px 0;
      text-align: center;
    }
    .cta-wrapper {
      text-align: center;
      margin: 32px 0;
    }
    .cta-sub {
      font-size: 13px;
      color: #aaa;
      margin-top: 10px !important;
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
      color: #f5576c;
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
      <span class="emoji-big">💌</span>
      <h1>${greeting}, wir vermissen dich!</h1>
      <p>Es ist eine Weile her – wir wollten einfach mal Hallo sagen.</p>
    </div>

    <div class="content">
      <p>
        Es sind schon ein paar Wochen vergangen, seit wir dich zuletzt gesehen haben.
        Wir hoffen, dass bei dir alles gut ist!
      </p>

      <div class="miss-you-box">
        <p>
          "Manchmal braucht man nur eine kleine Erinnerung –
          und wir sind hier, wenn du bereit bist." 💜
        </p>
      </div>

      <p>Damit du siehst, was sich bei uns getan hat:</p>

      <ul class="features">
        <li>
          <span class="icon">🚀</span>
          <span>Neue Features und Verbesserungen, die speziell für dich gedacht sind</span>
        </li>
        <li>
          <span class="icon">💡</span>
          <span>Frische Inhalte und hilfreiche Ressourcen warten auf dich</span>
        </li>
        <li>
          <span class="icon">🎁</span>
          <span>Überraschungen für alle, die zurückkommen – schau einfach rein</span>
        </li>
      </ul>

      <p>
        Kein Druck – wir wollten nur sichergehen, dass du weißt:
        <strong>du bist immer herzlich willkommen.</strong>
      </p>

      <div class="cta-wrapper">
        <a href="${appUrl}" class="cta-button">
          Ich komme zurück! →
        </a>
        <p class="cta-sub">Einfach klicken und weitermachen wo du aufgehört hast.</p>
      </div>

      <p style="font-size: 14px; color: #888; margin-top: 20px;">
        Liebe Grüße & bis bald,<br>
        <strong>Dein Team</strong> 🙌
      </p>
    </div>

    <div class="footer">
      <p>Du erhältst diese E-Mail, weil du dich einmal bei uns angemeldet hast.</p>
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
${greeting}, wir vermissen dich!

Es sind schon ein paar Wochen vergangen, seit wir dich zuletzt gesehen haben.
Wir hoffen, dass bei dir alles gut ist!

Was neu ist:
- Neue Features und Verbesserungen
- Frische Inhalte und hilfreiche Ressourcen
- Überraschungen für alle, die zurückkommen

Kein Druck – wir wollten nur sichergehen, dass du weißt: du bist immer herzlich willkommen.

Zurückkommen: ${appUrl}

Liebe Grüße,
Dein Team

---
Abmelden: ${appUrl}/unsubscribe
  `.trim();

  return { subject, html, text };
}
