// Receives trip reports from the app and keeps them in a private database (Cloudflare Worker + D1).
//   POST /v1/trips   { key, trip }   save or fix one report
//   POST /v1/delete  { key, id? }    delete one report, or every report from that phone
//   GET  /v1/export  Authorization: Bearer <READ_KEY>   every report, for testing the scores
// Nobody can read reports without READ_KEY, a secret that is never in the app or this repo.
import { cleanTrip } from '../../js/trip-format.js';

const MAX_BYTES = 16384, PER_SENDER = 20, PER_DAY = 3000, PAGE = 1000;
const KEY = /^[0-9a-f]{64}$/;

const sha = async (s) => new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)));
const hex = (b) => [...b].map((x) => x.toString(16).padStart(2, '0')).join('');
async function sameSecret(a, b) { // compares hashes, so timing says nothing about the secret
  const [x, y] = [await sha(a), await sha(b)];
  let d = 0;
  for (let i = 0; i < x.length; i++) d |= x[i] ^ y[i];
  return d === 0;
}

async function readBody(req) {
  if (Number(req.headers.get('content-length')) > MAX_BYTES) return null;
  const text = await req.text();
  if (text.length > MAX_BYTES) return null;
  try { return JSON.parse(text); } catch { return null; }
}

export default {
  async fetch(req, env) {
    const url = new URL(req.url), origin = req.headers.get('origin');
    const allowed = (env.ALLOWED_ORIGINS || '').split(/\s+/).filter(Boolean);
    const cors = origin && allowed.includes(origin)
      ? { 'access-control-allow-origin': origin, 'access-control-allow-methods': 'POST', 'access-control-allow-headers': 'content-type', 'access-control-max-age': '86400', vary: 'origin' } : {};
    const say = (status, body) => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json', 'cache-control': 'no-store', ...cors } });

    if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors });

    if (req.method === 'GET' && url.pathname === '/v1/export') {
      const given = (req.headers.get('authorization') || '').replace(/^Bearer /, '');
      if (!env.READ_KEY || !(await sameSecret(given, env.READ_KEY))) return say(401, { error: 'not allowed' });
      const after = url.searchParams.get('after') || '';
      const { results } = await env.DB.prepare('SELECT id, sender, received, body FROM trips WHERE id > ? ORDER BY id LIMIT ?').bind(after, PAGE).all();
      return say(200, { trips: results.map((r) => ({ ...JSON.parse(r.body), sender: r.sender.slice(0, 12), received: r.received })), next: results.length === PAGE ? results.at(-1).id : null });
    }

    if (req.method !== 'POST') return say(404, { error: 'not found' });
    if (!origin || !allowed.includes(origin)) return say(403, { error: 'not from the app' });
    const b = await readBody(req);
    if (!b || typeof b.key !== 'string' || !KEY.test(b.key)) return say(400, { error: 'bad request' });
    const sender = hex(await sha(b.key));

    if (url.pathname === '/v1/delete') {
      const r = typeof b.id === 'string'
        ? await env.DB.prepare('DELETE FROM trips WHERE sender = ? AND id = ?').bind(sender, b.id).run()
        : await env.DB.prepare('DELETE FROM trips WHERE sender = ?').bind(sender).run();
      return say(200, { deleted: r.meta?.changes ?? 0 });
    }

    if (url.pathname === '/v1/trips') {
      const trip = cleanTrip(b.trip);
      if (!trip) return say(422, { error: 'not a trip report' });
      const day = new Date().toISOString().slice(0, 10);
      const old = await env.DB.prepare('SELECT sender FROM trips WHERE id = ?').bind(trip.id).first();
      if (old && old.sender !== sender) return say(409, { error: 'not yours' });
      if (!old) {
        const n = await env.DB.prepare('SELECT COUNT(*) AS n, COALESCE(SUM(sender = ?), 0) AS mine FROM trips WHERE received = ?').bind(sender, day).first();
        if (n.mine >= PER_SENDER || n.n >= PER_DAY) return say(429, { error: 'too many today' });
      }
      await env.DB.prepare('INSERT INTO trips (id, sender, received, body) VALUES (?, ?, ?, ?) ON CONFLICT (id) DO UPDATE SET body = excluded.body WHERE trips.sender = excluded.sender')
        .bind(trip.id, sender, day, JSON.stringify(trip)).run();
      return say(200, { ok: true });
    }
    return say(404, { error: 'not found' });
  },
};
