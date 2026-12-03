// SmokeSesh isolated preview server (zero dependencies). Local only: no external network calls,
// no real payments, no production deploy. Run: npm start -> http://localhost:3000
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { CommunityService } from './community.js';
import { TestModeBilling } from './billing.js';
import { DevAuth } from './auth.js';
import { publicCatalog, PRODUCTS } from './catalog.js';
import { parseAttribution } from './utm.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const WEB = path.join(ROOT, 'web');
const KIT = path.join(ROOT, 'products', 'creator-launch-kit');
const TYPES = { '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
  '.svg': 'image/svg+xml', '.webp': 'image/webp', '.png': 'image/png', '.md': 'text/markdown; charset=utf-8', '.csv': 'text/csv; charset=utf-8' };
const PAGES = { '/': 'index.html', '/kit': 'kit.html', '/app': 'app.html' };
const SECURITY_HEADERS = {
  'content-security-policy': "default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' data:; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'",
  'x-content-type-options': 'nosniff',
  'referrer-policy': 'strict-origin-when-cross-origin',
  'permissions-policy': 'camera=(), microphone=(), geolocation=()',
  'cross-origin-opener-policy': 'same-origin',
};
const MAX_BODY = 64 * 1024;
const httpError = (status, message) => Object.assign(new Error(message), { status });

export function createApp({
  now = () => Date.now(), auth = new DevAuth({ now }), billing = new TestModeBilling({ now }),
  community, adminToken = process.env.SMOKESESH_ADMIN_TOKEN || null, testMode = true,
} = {}) {
  community ||= new CommunityService({ now, hasFeature: (uid, f) => billing.hasFeature(uid, f) });
  if (!billing.acquisition.promos.has('FOUNDINGCREATOR')) {
    billing.acquisition.createPromo('FOUNDINGCREATOR', { pctOff: 25, maxUses: 50, items: ['creator_launch_kit'] });
  }
  const staticFiles = new Map();
  for (const dir of ['', 'assets']) {
    const abs = path.join(WEB, dir);
    if (!fs.existsSync(abs)) continue;
    for (const f of fs.readdirSync(abs)) if (TYPES[path.extname(f)] && f !== 'index.html') staticFiles.set(`/${dir ? dir + '/' : ''}${f}`, path.join(abs, f));
  }

  const send = (res, status, body, headers = {}) => {
    res.writeHead(status, { ...SECURITY_HEADERS, 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', ...headers });
    res.end(typeof body === 'string' ? body : JSON.stringify(body));
  };
  // Reads at most MAX_BODY bytes. Oversized bodies are drained (not buffered) so the client still gets a clean 413.
  const readRaw = req => new Promise((resolve, reject) => {
    if (Number(req.headers['content-length']) > MAX_BODY) { req.resume(); return reject(httpError(413, 'Request too large')); }
    let size = 0, tooBig = false; const chunks = [];
    req.on('data', c => { size += c.length; if (size > MAX_BODY) tooBig = true; else chunks.push(c); });
    req.on('end', () => (tooBig ? reject(httpError(413, 'Request too large')) : resolve(Buffer.concat(chunks).toString('utf8'))));
    req.on('error', reject);
  });
  const readJson = async req => {
    if (!/^application\/json/.test(req.headers['content-type'] || '')) throw httpError(415, 'Content-Type must be application/json');
    const raw = await readRaw(req);
    try { return raw ? JSON.parse(raw) : {}; } catch { throw httpError(400, 'Invalid JSON'); }
  };
  const userFrom = (req, url) => {
    const h = req.headers.authorization || '';
    const token = h.startsWith('Bearer ') ? h.slice(7) : url.searchParams.get('token');
    const id = auth.verify(token);
    if (!community.users.has(id)) throw httpError(401, 'Sign in required');
    return id;
  };

  const server = http.createServer(async (req, res) => {
    const url = new URL(req.url, 'http://localhost');
    const p = url.pathname;
    try {
      if (req.method === 'GET' && (PAGES[p] || staticFiles.has(p))) {
        const file = PAGES[p] ? path.join(WEB, PAGES[p]) : staticFiles.get(p);
        res.writeHead(200, { ...SECURITY_HEADERS, 'content-type': TYPES[path.extname(file)], 'cache-control': 'no-cache' });
        return fs.createReadStream(file).pipe(res);
      }
      if (!p.startsWith('/api/')) return send(res, 404, { error: 'Not found' });

      if (req.method === 'GET' && p === '/api/health') return send(res, 200, { ok: true, testMode, liveBilling: false });
      if (req.method === 'GET' && p === '/api/catalog') return send(res, 200, publicCatalog());

      if (req.method === 'POST' && p === '/api/auth/dev-login') {
        const b = await readJson(req);
        const s = auth.signIn(b);
        community.registerUser({ id: s.userId, displayName: s.displayName });
        return send(res, 201, { token: s.token, user: { id: s.userId, displayName: s.displayName }, devOnly: true });
      }

      if (req.method === 'POST' && p === '/api/webhooks/billing') {
        const raw = await readRaw(req);
        return send(res, 200, billing.receiveWebhook(raw, String(req.headers['x-smokesesh-signature'] || '')));
      }

      if (req.method === 'GET' && p === '/api/admin/metrics') {
        if (!adminToken || req.headers['x-admin-token'] !== adminToken) throw httpError(403, 'Forbidden');
        return send(res, 200, billing.metrics());
      }

      // ---------- everything below requires sign-in ----------
      const uid = userFrom(req, url);
      let m;

      if (req.method === 'GET' && p === '/api/me') {
        return send(res, 200, { user: community.users.get(uid), entitlements: billing.entitlements(uid),
          referralCode: billing.acquisition.referralCodeFor(uid), blocked: community.blockedUsers(uid) });
      }
      if (p === '/api/rooms' && req.method === 'GET') return send(res, 200, { rooms: community.listRooms(uid) });
      if (p === '/api/rooms' && req.method === 'POST') return send(res, 201, { room: community.createRoom(uid, await readJson(req)) });

      if ((m = p.match(/^\/api\/rooms\/([\w-]+)\/(join|leave|messages|stream|invites|reports|moderation|moderation-log|moderators|settings)$/))) {
        const [, roomId, action] = m;
        if (action === 'join' && req.method === 'POST') return send(res, 200, community.joinRoom(uid, roomId));
        if (action === 'leave' && req.method === 'POST') return send(res, 200, community.leaveRoom(uid, roomId));
        if (action === 'messages' && req.method === 'GET') return send(res, 200, { messages: community.listMessages(uid, roomId, { limit: Number(url.searchParams.get('limit')) || 50 }) });
        if (action === 'messages' && req.method === 'POST') return send(res, 201, { message: community.postMessage(uid, roomId, (await readJson(req)).body) });
        if (action === 'stream' && req.method === 'GET') {
          const unsubscribe = community.subscribe(uid, roomId, ev => res.write(`event: ${ev.type}\ndata: ${JSON.stringify(ev)}\n\n`));
          res.writeHead(200, { ...SECURITY_HEADERS, 'content-type': 'text/event-stream', 'cache-control': 'no-store', connection: 'keep-alive' });
          res.write('retry: 3000\nevent: ready\ndata: {}\n\n');
          const beat = setInterval(() => res.write(': keep-alive\n\n'), 25_000);
          req.on('close', () => { clearInterval(beat); unsubscribe(); });
          return;
        }
        if (action === 'invites' && req.method === 'POST') return send(res, 201, { invitation: community.invite(uid, roomId, (await readJson(req)).inviteeId) });
        if (action === 'reports' && req.method === 'GET') return send(res, 200, { reports: community.listReports(uid, roomId) });
        if (action === 'moderation' && req.method === 'POST') return send(res, 200, { logEntry: community.moderate(uid, roomId, await readJson(req)) });
        if (action === 'moderation-log' && req.method === 'GET') return send(res, 200, { log: community.moderationLog(uid, roomId) });
        if (action === 'moderators' && req.method === 'POST') { const b = await readJson(req); return send(res, 200, community.setModerator(uid, roomId, b.userId, b.enabled !== false)); }
        if (action === 'settings' && req.method === 'POST') {
          const b = await readJson(req); const out = {};
          if (b.slowModeMs !== undefined) Object.assign(out, community.setSlowMode(uid, roomId, b.slowModeMs));
          if (b.blockedTerms !== undefined) Object.assign(out, community.setBlockedTerms(uid, roomId, b.blockedTerms));
          return send(res, 200, out);
        }
      }
      if (p === '/api/invites' && req.method === 'GET') return send(res, 200, { invitations: community.listInvitations(uid) });
      if ((m = p.match(/^\/api\/invites\/([\w-]+)$/)) && req.method === 'POST') return send(res, 200, { invitation: community.respondToInvitation(uid, m[1], (await readJson(req)).accept) });
      if (p === '/api/blocks' && req.method === 'POST') return send(res, 200, community.block(uid, (await readJson(req)).targetId));
      if ((m = p.match(/^\/api\/blocks\/([\w-]+)$/)) && req.method === 'DELETE') return send(res, 200, community.unblock(uid, m[1]));
      if (p === '/api/reports' && req.method === 'POST') { const b = await readJson(req); return send(res, 201, { report: community.report(uid, b.messageId, b.reason, b.details) }); }

      if (p === '/api/checkout' && req.method === 'POST') {
        const b = await readJson(req);
        const item = b.productId ? { productId: b.productId } : { tier: b.tier, interval: b.interval };
        const utm = b.landingUrl ? parseAttribution(b.landingUrl) : undefined;
        return send(res, 201, { session: billing.createCheckout(uid, item, { promoCode: b.promoCode || undefined, referralCode: b.referralCode || undefined, utm }), testMode: true });
      }
      if (p === '/api/test-mode/simulate' && req.method === 'POST') {
        if (!testMode) throw httpError(404, 'Not found');
        const { sessionId, outcome } = await readJson(req);
        const s = billing.sessions.get(sessionId);
        if (!s || s.customerId !== uid) throw httpError(404, 'Session not found');
        const type = { succeeded: 'checkout.session.completed', failed: 'checkout.session.payment_failed',
          canceled: 'checkout.session.canceled', refunded: 'charge.refunded' }[outcome];
        if (!type) throw httpError(400, 'outcome must be succeeded, failed, canceled or refunded');
        const d = billing.buildDelivery(type, { sessionId });
        return send(res, 200, { result: billing.receiveWebhook(d.payload, d.signature), entitlements: billing.entitlements(uid), testMode: true });
      }
      if (p === '/api/subscription/cancel' && req.method === 'POST') return send(res, 200, billing.cancelSubscription(uid));
      if (p === '/api/subscription/resume' && req.method === 'POST') return send(res, 200, billing.resumeSubscription(uid));
      if (p === '/api/entitlements' && req.method === 'GET') return send(res, 200, billing.entitlements(uid));

      if ((m = p.match(/^\/api\/downloads\/creator-launch-kit\/([\w.-]+)$/)) && req.method === 'GET') {
        if (!billing.hasFeature(uid, 'download.creator_launch_kit')) throw httpError(403, 'Purchase the Creator launch kit to download this file');
        const name = m[1];
        if (!PRODUCTS.creator_launch_kit.files.includes(name)) throw httpError(404, 'File not found');
        res.writeHead(200, { ...SECURITY_HEADERS, 'content-type': TYPES[path.extname(name)] || 'application/octet-stream',
          'content-disposition': `attachment; filename="smokesesh-${name}"`, 'cache-control': 'private, no-store' });
        return fs.createReadStream(path.join(KIT, name)).pipe(res);
      }
      return send(res, 404, { error: 'Not found' });
    } catch (e) {
      const status = e.status || 500;
      if (status === 500) console.error(e);
      const headers = e.retryAfterMs ? { 'retry-after': String(Math.ceil(e.retryAfterMs / 1000)) } : {};
      return send(res, status, { error: status === 500 ? 'Internal error' : e.message, retryAfterMs: e.retryAfterMs, feature: e.feature }, headers);
    }
  });
  server.services = { community, billing, auth };
  return server;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const port = Number(process.env.PORT) || 3000;
  createApp().listen(port, '127.0.0.1', () => console.log(`SmokeSesh preview (TEST MODE, local only): http://localhost:${port}`));
}
