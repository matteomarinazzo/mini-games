function jsonResponse(body, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' }
  });
}

export async function onRequestPost({ request, env }) {
  let body;
  try {
    body = await request.json();
  } catch {
    return jsonResponse({ ok: false, error: 'Corps JSON invalide' }, 400);
  }

  const channelMap = {
    main: env.DISCORD_WEBHOOK_URL,
    ads: env.DISCORD_ADS_WEBHOOK_URL,
    feedback: env.DISCORD_FEEDBACK_WEBHOOK_URL
  };

  const webhookUrl = channelMap[body?.channel];
  if (!webhookUrl) {
    return jsonResponse({ ok: false, error: 'Canal Discord non configuré ou invalide' }, 400);
  }

  if (!body?.payload || typeof body.payload !== 'object') {
    return jsonResponse({ ok: false, error: 'Payload manquant' }, 400);
  }

  const upstream = await fetch(webhookUrl, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body.payload)
  });

  return jsonResponse({ ok: upstream.ok }, upstream.ok ? 200 : upstream.status);
}
