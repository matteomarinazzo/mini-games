function jsonResponse(body, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' }
  });
}

export async function onRequestGet({ env }) {
  const apiKey = env.GROQ_API_KEY;
  const apiUrl = env.GROQ_URL || 'https://api.groq.com/openai/v1/chat/completions';
  if (!apiKey) {
    return jsonResponse({ error: { message: 'GROQ_API_KEY non configurée côté serveur' } }, 500);
  }

  const modelsUrl = apiUrl.replace(/\/chat\/completions$/, '/models');
  const upstream = await fetch(modelsUrl, {
    headers: { Authorization: `Bearer ${apiKey}` }
  });
  const text = await upstream.text();
  return new Response(text, {
    status: upstream.status,
    headers: { 'Content-Type': 'application/json' }
  });
}

export async function onRequestPost({ request, env }) {
  const apiKey = env.GROQ_API_KEY;
  const apiUrl = env.GROQ_URL || 'https://api.groq.com/openai/v1/chat/completions';
  if (!apiKey) {
    return jsonResponse({ error: { message: 'GROQ_API_KEY non configurée côté serveur' } }, 500);
  }

  let body;
  try {
    body = await request.json();
  } catch {
    return jsonResponse({ error: { message: 'Corps JSON invalide' } }, 400);
  }

  const upstream = await fetch(apiUrl, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiKey}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify(body)
  });

  const text = await upstream.text();
  return new Response(text, {
    status: upstream.status,
    headers: { 'Content-Type': 'application/json' }
  });
}
