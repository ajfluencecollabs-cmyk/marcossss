export default function handler(req, res) {
  // Permanent private Telegram channel link
  const TELEGRAM_INVITE_LINK = 'https://t.me/+A4KZPsgaKuZkNGVl';

  // Handle CORS preflight if triggered from the browser
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }

  // If the frontend expects JSON (via fetch()), return the link cleanly.
  // If opened directly in the browser, perform a 302 redirect.
  const acceptHeader = req.headers.accept || '';
  if (req.method === 'POST' || acceptHeader.includes('application/json')) {
    return res.status(200).json({
      success: true,
      invite_link: TELEGRAM_INVITE_LINK,
      url: TELEGRAM_INVITE_LINK,
    });
  }

  return res.redirect(302, TELEGRAM_INVITE_LINK);
}
