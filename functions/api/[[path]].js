const encoder = new TextEncoder();
const json = (data, status = 200, headers = {}) => new Response(JSON.stringify(data), {
  status,
  headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store', ...headers }
});

async function sign(value, secret) {
  const key = await crypto.subtle.importKey('raw', encoder.encode(secret),
    { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const bytes = new Uint8Array(await crypto.subtle.sign('HMAC', key, encoder.encode(value)));
  return [...bytes].map(b => b.toString(16).padStart(2, '0')).join('');
}
function equal(a, b) {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}
async function loggedIn(request, env) {
  const match = (request.headers.get('Cookie') || '').match(/(?:^|;\s*)session=(\d+)\.([a-f0-9]{64})/);
  return !!match && Number(match[1]) > Date.now() &&
    equal(match[2], await sign('session:' + match[1], env.SESSION_SECRET));
}
const cookie = (value, age) =>
  `session=${value}; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=${age}`;

export async function onRequest({ request, env, params }) {
  const path = (params.path || []).join('/');
  const method = request.method;

  if (!env.SITE || !env.ADMIN_USER || !env.ADMIN_PASSWORD || !env.SESSION_SECRET)
    return json({ error: 'Cloudflare bindings/secrets set nahi hain' }, 500);

  if (method !== 'GET' && request.headers.get('Origin') !== new URL(request.url).origin)
    return json({ error: 'Invalid origin' }, 403);

  if (method === 'GET' && path === 'content')
    return json(await env.SITE.get('content', 'json'));

  if (method === 'GET' && /^image\/[a-f0-9-]{36}$/.test(path)) {
    const file = await env.SITE.get(path, 'arrayBuffer');
    if (!file) return new Response('Not found', { status: 404 });
    return new Response(file, { headers: {
      'Content-Type': 'image/jpeg',
      'Cache-Control': 'public, max-age=31536000, immutable',
      'X-Content-Type-Options': 'nosniff'
    }});
  }

  if (method === 'POST' && path === 'login') {
    const key = 'fail:' + (request.headers.get('CF-Connecting-IP') || 'local');
    const fails = Number(await env.SITE.get(key)) || 0;
    if (fails >= 5) return json({ error: '15 minute baad try karein' }, 429);

    const body = await request.json().catch(() => null);
    const [u1, u2, p1, p2] = await Promise.all([
      sign(String(body?.username || ''), env.SESSION_SECRET), sign(env.ADMIN_USER, env.SESSION_SECRET),
      sign(String(body?.password || ''), env.SESSION_SECRET), sign(env.ADMIN_PASSWORD, env.SESSION_SECRET)
    ]);
    const userOk = equal(u1, u2), passOk = equal(p1, p2);
    if (!userOk || !passOk) {
      await env.SITE.put(key, String(fails + 1), { expirationTtl: 900 });
      return json({ error: 'Username ya password galat hai' }, 401);
    }
    const expires = String(Date.now() + 8 * 60 * 60 * 1000);
    const token = expires + '.' + await sign('session:' + expires, env.SESSION_SECRET);
    return json({ ok: true }, 200, { 'Set-Cookie': cookie(token, 28800) });
  }

  if (method === 'POST' && path === 'logout')
    return json({ ok: true }, 200, { 'Set-Cookie': cookie('', 0) });

  if (!await loggedIn(request, env)) return json({ error: 'Login required' }, 401);

  if (method === 'GET' && path === 'me') return json({ ok: true });

  if (method === 'PUT' && path === 'content') {
    const text = await request.text();
    if (text.length > 100000) return json({ error: 'Content bahut bada hai' }, 413);
    let data;
    try { data = JSON.parse(text); } catch { return json({ error: 'Invalid data' }, 400); }
    if (!data || !['services', 'projects', 'socials'].every(k => Array.isArray(data[k])))
      return json({ error: 'Invalid data' }, 400);
    await env.SITE.put('content', JSON.stringify(data));
    return json({ ok: true });
  }

  if (method === 'POST' && path === 'image') {
    if (request.headers.get('Content-Type') !== 'image/jpeg')
      return json({ error: 'Invalid image' }, 415);
    const file = await request.arrayBuffer();
    if (!file.byteLength || file.byteLength > 3000000)
      return json({ error: 'Image 3 MB se kam honi chahiye' }, 413);
    const name = 'image/' + crypto.randomUUID();
    await env.SITE.put(name, file);
    return json({ url: '/api/' + name });
  }

  return json({ error: 'Not found' }, 404);
}
