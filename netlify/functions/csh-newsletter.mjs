import { createHmac } from 'node:crypto';

const origin = 'https://consumersupporthelp.com';
const endpoint = 'https://app.emgloop.com/api/intakes/csh-newsletter';
export const config = { path: '/api/csh-newsletter', rateLimit: { windowLimit: 8, windowSize: 60, aggregateBy: ['ip', 'domain'] } };

function reply(request, status, accepted) {
  const headers = { 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex', 'X-Content-Type-Options': 'nosniff' };
  if (request.headers.get('accept')?.includes('application/json')) return Response.json({ accepted }, { status, headers });
  const message = accepted ? 'Your newsletter signup was received.' : 'Your signup was not saved. Please return to the homepage and try again.';
  return new Response('<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Newsletter signup | Consumer Support Help</title></head><body><main><h1>' + message + '</h1><p><a href="/">Return to Consumer Support Help</a></p></main></body></html>', { status, headers: { ...headers, 'Content-Type': 'text/html; charset=utf-8' } });
}

export default async function signup(request) {
  const url = new URL(request.url);
  if (request.method !== 'POST') return reply(request, 405, false);
  if (url.pathname !== '/api/csh-newsletter' || url.origin !== origin || request.headers.get('origin') !== origin) return reply(request, 403, false);
  if (!request.headers.get('content-type')?.startsWith('application/x-www-form-urlencoded')) return reply(request, 415, false);
  if (Number(request.headers.get('content-length')) > 2048) return reply(request, 413, false);
  const raw = await request.text();
  if (Buffer.byteLength(raw) > 2048) return reply(request, 413, false);
  const fields = new URLSearchParams(raw);
  const email = (fields.get('email') || '').trim().toLowerCase();
  if (fields.get('website') || fields.get('consent') !== 'yes' || email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return reply(request, 400, false);
  const secret = process.env.LOOP_CSH_NEWSLETTER_SIGNUP_SECRET;
  if (!secret) return reply(request, 503, false);
  const body = JSON.stringify({ email, consent: true, sourcePath: '/' });
  const stamp = String(Math.floor(Date.now() / 1000));
  const signature = createHmac('sha256', secret).update(stamp + '.' + body).digest('hex');
  try {
    const response = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Loop-Signup-Timestamp': stamp, 'X-Loop-Signup-Signature': signature },
      body, redirect: 'error', signal: AbortSignal.timeout(10000),
    });
    if (response.ok && (await response.json()).accepted === true) return reply(request, 200, true);
    return reply(request, response.status === 400 ? 400 : 503, false);
  } catch { return reply(request, 503, false); }
}
