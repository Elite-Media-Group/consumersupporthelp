import { createHmac } from 'node:crypto';

const origin = 'https://consumersupporthelp.com';
const endpoint = 'https://app.emgloop.com/api/intakes/consumer-support-help';
const reply = (status, data) => Response.json(data, { status, headers: { 'Cache-Control': 'no-store' } });

export default async (request) => {
  if (request.method !== 'POST') return reply(405, { accepted: false });
  const siteOrigin = new URL(request.url).origin;
  if (request.headers.get('origin') !== siteOrigin ||
      (process.env.CONTEXT === 'production' && siteOrigin !== origin)) {
    return reply(403, { accepted: false });
  }
  const secret = process.env.LOOP_CSH_LEAD_SECRET;
  if (!secret) return reply(503, { accepted: false });
  const body = await request.text();
  if (Buffer.byteLength(body) > 4096) return reply(413, { accepted: false });
  const timestamp = String(Math.floor(Date.now() / 1000));
  const signature = createHmac('sha256', secret).update(timestamp + '.' + body).digest('hex');
  try {
    const response = await fetch(endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Loop-Lead-Timestamp': timestamp,
        'X-Loop-Lead-Signature': signature,
      },
      body,
      redirect: 'error',
      signal: AbortSignal.timeout(10000),
    });
    if (response.ok && (await response.json()).accepted === true) return reply(200, { accepted: true });
    return reply([400, 409].includes(response.status) ? response.status : 503, { accepted: false });
  } catch {
    return reply(503, { accepted: false });
  }
};
