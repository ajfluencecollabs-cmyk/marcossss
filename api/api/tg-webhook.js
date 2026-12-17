export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(200).send('OK');
  }

  const TG_BOT_TOKEN = process.env.TG_BOT_TOKEN;
  const META_PIXEL_ID = process.env.META_PIXEL_ID;
  const META_CAPI_TOKEN = process.env.META_CAPI_TOKEN;
  const REDIS_URL = process.env.UPSTASH_REDIS_REST_URL;
  const REDIS_TOKEN = process.env.UPSTASH_REDIS_REST_TOKEN;

  try {
    const update = req.body || {};
    const joinReq = update.chat_join_request;

    if (!joinReq) {
      return res.status(200).json({ ok: true });
    }

    const chatId = joinReq.chat.id;
    const userId = joinReq.from.id;
    const inviteLink = joinReq.invite_link?.invite_link || '';

    // 1. Auto-approve the user into the channel immediately
    await fetch(`https://api.telegram.org/bot${TG_BOT_TOKEN}/approveChatJoinRequest`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        chat_id: chatId,
        user_id: userId
      })
    });

    // 2. Look up tracking data from Upstash Redis
    let tracking = {};
    if (inviteLink && REDIS_URL && REDIS_TOKEN) {
      const redisResp = await fetch(
        `${REDIS_URL}/get/${encodeURIComponent(inviteLink)}`,
        {
          headers: { Authorization: `Bearer ${REDIS_TOKEN}` }
        }
      );
      const redisData = await redisResp.json();
      if (redisData?.result) {
        tracking = JSON.parse(redisData.result);
      }
    }

    // 3. Fire server-side Subscribe event to Meta Conversions API
    const eventTime = Math.floor(Date.now() / 1000);
    const capiPayload = {
      data: [
        {
          event_name: 'Subscribe',
          event_time: eventTime,
          action_source: 'website',
          event_source_url: tracking.event_source_url || undefined,
          user_data: {
            client_ip_address: tracking.client_ip_address || undefined,
            client_user_agent: tracking.user_agent || undefined,
            fbp: tracking.fbp || undefined,
            fbc: tracking.fbc || (tracking.fbclid ? `fb.1.${eventTime}.${tracking.fbclid}` : undefined)
          }
        }
      ]
    };

    await fetch(
      `https://graph.facebook.com/v21.0/${META_PIXEL_ID}/events?access_token=${META_CAPI_TOKEN}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(capiPayload)
      }
    );

    return res.status(200).json({ ok: true });
  } catch (err) {
    return res.status(200).json({ ok: false, error: err.message });
  }
}
