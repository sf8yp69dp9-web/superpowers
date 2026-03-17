// ============================================
// Upsell / Win-Back E-Mail Template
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

export function getUpsellEmail({ firstName, appUrl, unsubscribeUrl }) {
  const safeName = esc(firstName);
  const greeting = safeName ? `Hey ${safeName}` : 'Hey';
  const subject = `Wir vermissen dich${safeName ? `, ${firstName}` : ''}!`;
  const unsubUrl = unsubscribeUrl || `${appUrl}/unsubscribe`;

  const html = `
<!DOCTYPE html>
<html lang="de">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Wir vermissen dich!</title>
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
      background: #e84393;
      padding: 44px 40px 36px;
      text-align: center;
    }
    .emoji-big { font-size: 48px; display: block; margin-bottom: 12px; }
    .header h1 { color: #ffffff; font-size: 24px; font-weight: 700; }
    .header p { color: rgba(255,255,255,0.9); font-size: 15px; margin-top: 8px; }
    .content { padding: 40px; }
    .content p { font-size: 16px; color: #555; margin-bottom: 18px; }
    .miss-you-box {
      background: #fff0f6;
      border: 2px dashed #e84393;
      border-radius: 10px;
      padding: 20px 24px;
      margin: 24px 0;
      text-align: center;
    }
    .miss-you-box p { margin: 0; color: #b03070; font-size: 15px; font-style: italic; }
    .features { margin: 24px 0; padding: 0; list-style: none; }
    .features li {
      padding: 10px 0;
      border-bottom: 1px solid #f0f0f0;
      font-size: 15px;
      color: #555;
    }
    .features li:last-child { border-bottom: none; }
    .cta-wrapper { text-align: center; margin: 32px 0; }
    .cta-button {
      display: inline-block;
      background-color: #e84393;
      color: #ffffff !important;
      text-decoration: none;
      padding: 15px 36px;
      border-radius: 8px;
      font-size: 16px;
      font-weight: 700;
      mso-padding-alt: 0;
    }
    .cta-sub { font-size: 13px; color: #aaa; margin-top: 10px !important; }
    .footer {
      background: #fafafa;
      border-top: 1px solid #eee;
      padding: 24px 40px;
      text-align: center;
    }
    .footer p { font-size: 13px; color: #aaa; margin-bottom: 6px; }
    .footer a { color: #e84393; text-decoration: none; }
    @media (prefers-color-scheme: dark) {
      body { background-color: #1a1a2e !important; }
      .wrapper { background: #16213e !important; }
      .content p { color: #ccc !important; }
      .miss-you-box { background: #2a0a1a !important; border-color: #b03070 !important; }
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
      <span class="emoji-big" role="img" aria-label="Brief">&#128140;</span>
      <h1>${greeting}, wir vermissen dich!</h1>
      <p>Es ist eine Weile her &#8211; wir wollten einfach mal Hallo sagen.</p>
    </div>
    <div class="content">
      <p>
        Es sind schon einige Wochen vergangen, seit wir dich zuletzt gesehen haben.
        Wir hoffen, dass bei dir alles gut ist!
      </p>
      <div class="miss-you-box">
        <p>
          &#8220;Manchmal braucht man nur eine kleine Erinnerung &#8211;
          und wir sind hier, wenn du bereit bist.&#8221; &#128156;
        </p>
      </div>
      <p>Damit du siehst, was sich bei uns getan hat:</p>
      <ul class="features">
        <li>&#128640;&nbsp; Neue Features und Verbesserungen, die speziell für dich gedacht sind</li>
        <li>&#128161;&nbsp; Frische Inhalte und hilfreiche Ressourcen warten auf dich</li>
        <li>&#127873;&nbsp; Überraschungen für alle, die zurückkommen &#8211; schau einfach rein</li>
      </ul>
      <p>
        Kein Druck &#8211; wir wollten nur sichergehen, dass du weißt:
        <strong>du bist immer herzlich willkommen.</strong>
      </p>
      <div class="cta-wrapper">
        <a href="${appUrl}" class="cta-button">Ich komme zurück! &rarr;</a>
        <p class="cta-sub">Einfach klicken und weitermachen wo du aufgehört hast.</p>
      </div>
      <p style="font-size: 14px; color: #888; margin-top: 20px;">
        Liebe Grüße &amp; bis bald,<br>
        <strong>Dein Team</strong> &#128588;
      </p>
    </div>
    <div class="footer">
      <p>Du erhältst diese E-Mail, weil du dich einmal bei uns angemeldet hast.</p>
      <p>
        <a href="${unsubUrl}">Abmelden</a> &nbsp;&middot;&nbsp;
        <a href="${appUrl}/datenschutz">Datenschutz</a>
      </p>
    </div>
  </div>
</body>
</html>`.trim();

  const text = `${greeting}, wir vermissen dich!

Es sind schon einige Wochen vergangen, seit wir dich zuletzt gesehen haben.
Wir hoffen, dass bei dir alles gut ist!

Was neu ist:
- Neue Features und Verbesserungen
- Frische Inhalte und hilfreiche Ressourcen
- Überraschungen für alle, die zurückkommen

Kein Druck – du bist immer herzlich willkommen.

Zurückkommen: ${appUrl}

Liebe Grüße,
Dein Team

---
Abmelden: ${unsubUrl}
Datenschutz: ${appUrl}/datenschutz`;

  return { subject, html, text };
}
