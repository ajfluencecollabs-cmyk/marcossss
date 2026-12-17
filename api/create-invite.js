export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const TG_BOT_TOKEN = process.env.TG_BOT_TOKEN;
  const TG_CHANNEL_ID = process.env.TG_CHANNEL_ID;
  const REDIS_URL = process.env.UPSTASH_REDIS_REST_URL;
  const REDIS_TOKEN = process.env.UPSTASH_REDIS_REST_TOKEN;

  if (!TG_BOT_TOKEN || !TG_CHANNEL_ID) {
    return res.status(500).json({ error: 'Missing TG_BOT_TOKEN or TG_CHANNEL_ID in Vercel' });
  }

  try {
    const { fbclid, fbp, fbc, event_source_url, user_agent } = req.body || {};
    const client_ip_address =
      (req.headers['x-forwarded-for'] || '').split(',')[0].trim() ||
      req.socket?.remoteAddress ||
      '';

    const tgResp = await fetch(
      `https://api.telegram.org/bot${TG_BOT_TOKEN}/createChatInviteLink`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          chat_id: TG_CHANNEL_ID,
          creates_join_request: true,
          name: `ad_${Date.now()}`
        })
      }
    );

    const tgData = await tgResp.json();
    if (!tgData.ok || !tgData.result?.invite_link) {
      return res.status(500).json({ error: 'Telegram API error', details: tgData });
    }

    const invite_link = tgData.result.invite_link;

    if (REDIS_URL && REDIS_TOKEN) {
      const payload = JSON.stringify({
        fbclid: fbclid || '',
        fbp: fbp || '',
        fbc: fbc || '',
        event_source_url: event_source_url || '',
        user_agent: user_agent || '',
        client_ip_address
      });

      await fetch(
        `${REDIS_URL}/set/${encodeURIComponent(invite_link)}/${encodeURIComponent(payload)}/EX/86400`,
        {
          method: 'GET',
          headers: { Authorization: `Bearer ${REDIS_TOKEN}` }
        }
      ).catch(() => {});
    }

    return res.status(200).json({ invite_link });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
}
