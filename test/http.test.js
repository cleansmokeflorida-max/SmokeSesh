// End-to-end over real HTTP on a random local port: two signed-in "devices", realtime SSE delivery,
// private-room denial, gated downloads, test-mode checkout lifecycle and security headers.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { createApp } from '../src/server.js';

let server, base;
before(async () => {
  server = createApp({ adminToken: 'test-admin-token' });
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  base = `http://127.0.0.1:${server.address().port}`;
});
after(() => { server.closeAllConnections?.(); server.close(); });

async function call(path, { token, method = 'GET', body, headers = {} } = {}) {
  const h = { ...headers };
  if (token) h.authorization = `Bearer ${token}`;
  if (body !== undefined) h['content-type'] = 'application/json';
  const res = await fetch(base + path, { method, headers: h, body: body === undefined ? undefined : JSON.stringify(body) });
  const text = await res.text();
  let json = null; try { json = JSON.parse(text); } catch { /* not json */ }
  return { status: res.status, headers: res.headers, json, text };
}
const signIn = async name => (await call('/api/auth/dev-login', { method: 'POST', body: { displayName: name, ageConfirmed: true } })).json;

// Opens an SSE stream and resolves events as they arrive.
async function openStream(roomId, token) {
  const ctrl = new AbortController();
  const res = await fetch(`${base}/api/rooms/${roomId}/stream`, { headers: { authorization: `Bearer ${token}` }, signal: ctrl.signal });
  assert.equal(res.status, 200);
  assert.match(res.headers.get('content-type'), /text\/event-stream/);
  const reader = res.body.pipeThrough(new TextDecoderStream()).getReader();
  let buf = '';
  const next = async type => {
    for (;;) {
      let i;
      while ((i = buf.indexOf('\n\n')) >= 0) {
        const chunk = buf.slice(0, i); buf = buf.slice(i + 2);
        const ev = chunk.match(/^event: (.+)$/m)?.[1];
        const data = chunk.match(/^data: (.+)$/m)?.[1];
        if (ev === type) return JSON.parse(data);
      }
      const { value, done } = await reader.read();
      if (done) throw new Error('stream closed');
      buf += value;
    }
  };
  await next('ready');
  return { next, close: () => ctrl.abort() };
}

test('sign-in requires 13+ confirmation and a valid token', async () => {
  assert.equal((await call('/api/auth/dev-login', { method: 'POST', body: { displayName: 'Kid' } })).status, 400);
  assert.equal((await call('/api/me')).status, 401);
  assert.equal((await call('/api/me', { token: 'forged.token' })).status, 401);
  const a = await signIn('Ana');
  const me = await call('/api/me', { token: a.token });
  assert.equal(me.status, 200);
  assert.equal(me.json.user.displayName, 'Ana');
  assert.equal(me.json.entitlements.tier, 'free');
});

test('two-device authenticated chat with realtime delivery', async () => {
  const host = await signIn('Host Device');
  const guest = await signIn('Guest Device');
  const { json: { room } } = await call('/api/rooms', { token: host.token, method: 'POST', body: { name: 'Two Device Test' } });
  assert.equal((await call(`/api/rooms/${room.id}/join`, { token: guest.token, method: 'POST', body: {} })).status, 200);
  const hostStream = await openStream(room.id, host.token);
  const guestStream = await openStream(room.id, guest.token);
  const sent = await call(`/api/rooms/${room.id}/messages`, { token: guest.token, method: 'POST', body: { body: 'hello from device two' } });
  assert.equal(sent.status, 201);
  const got = await hostStream.next('message');
  assert.equal(got.message.body, 'hello from device two');
  assert.equal(got.message.authorName, 'Guest Device');
  assert.equal((await guestStream.next('message')).message.body, 'hello from device two', 'sender also receives its own message');
  await call(`/api/rooms/${room.id}/messages`, { token: host.token, method: 'POST', body: { body: 'reply from device one' } });
  assert.equal((await guestStream.next('message')).message.body, 'reply from device one');
  const history = await call(`/api/rooms/${room.id}/messages`, { token: guest.token });
  assert.deepEqual(history.json.messages.map(m => m.body), ['hello from device two', 'reply from device one']);
  hostStream.close(); guestStream.close();
});

test('private room denies a non-member over HTTP until the invitation is accepted', async () => {
  const owner = await signIn('Owner');
  const outsider = await signIn('Outsider');
  const { json: { room } } = await call('/api/rooms', { token: owner.token, method: 'POST', body: { name: 'VIP Lounge', visibility: 'private' } });
  await call(`/api/rooms/${room.id}/messages`, { token: owner.token, method: 'POST', body: { body: 'members only' } });
  for (const [path, method, body] of [[`/api/rooms/${room.id}/messages`, 'GET'], [`/api/rooms/${room.id}/messages`, 'POST', { body: 'let me in' }],
    [`/api/rooms/${room.id}/join`, 'POST', {}], [`/api/rooms/${room.id}/stream`, 'GET']]) {
    const r = await call(path, { token: outsider.token, method, body });
    assert.equal(r.status, 403, `${method} ${path}`);
    assert.ok(!r.text.includes('members only'));
  }
  assert.ok(!(await call('/api/rooms', { token: outsider.token })).json.rooms.some(r => r.id === room.id));
  const inv = (await call(`/api/rooms/${room.id}/invites`, { token: owner.token, method: 'POST', body: { inviteeId: outsider.user.id } })).json.invitation;
  assert.equal((await call(`/api/rooms/${room.id}/messages`, { token: outsider.token })).status, 403);
  const accepted = await call(`/api/invites/${inv.id}`, { token: outsider.token, method: 'POST', body: { accept: true } });
  assert.equal(accepted.json.invitation.status, 'accepted');
  assert.equal((await call(`/api/rooms/${room.id}/messages`, { token: outsider.token })).json.messages[0].body, 'members only');
});

test('block and report over HTTP; spam rate limit returns 429 with Retry-After', async () => {
  const a = await signIn('Blocker'); const b = await signIn('Spammer');
  const { json: { room } } = await call('/api/rooms', { token: a.token, method: 'POST', body: { name: 'Safety Room' } });
  await call(`/api/rooms/${room.id}/join`, { token: b.token, method: 'POST', body: {} });
  const m = (await call(`/api/rooms/${room.id}/messages`, { token: b.token, method: 'POST', body: { body: 'buy followers now' } })).json.message;
  const rep = await call('/api/reports', { token: a.token, method: 'POST', body: { messageId: m.id, reason: 'spam' } });
  assert.equal(rep.status, 201);
  assert.equal((await call(`/api/rooms/${room.id}/reports`, { token: a.token })).json.reports.length, 1);
  assert.equal((await call(`/api/rooms/${room.id}/reports`, { token: b.token })).status, 403);
  await call('/api/blocks', { token: a.token, method: 'POST', body: { targetId: b.user.id } });
  assert.equal((await call(`/api/rooms/${room.id}/messages`, { token: a.token })).json.messages.length, 0);
  let last;
  for (let i = 0; i < 6; i++) last = await call(`/api/rooms/${room.id}/messages`, { token: b.token, method: 'POST', body: { body: `flood ${i}` } });
  assert.equal(last.status, 429);
  assert.ok(Number(last.headers.get('retry-after')) >= 1);
});

test('test-mode checkout: failed, canceled, succeeded, gated download, refund revokes download', async () => {
  const u = await signIn('Buyer');
  const dl = '/api/downloads/creator-launch-kit/01-room-launch-checklist.md';
  assert.equal((await call(dl, { token: u.token })).status, 403);
  const start = async () => (await call('/api/checkout', { token: u.token, method: 'POST', body: { productId: 'creator_launch_kit', landingUrl: 'http://x/kit?utm_source=instagram&utm_medium=referral&utm_campaign=blackwell_smokesesh_kit1' } })).json.session;
  const sim = async (sessionId, outcome) => (await call('/api/test-mode/simulate', { token: u.token, method: 'POST', body: { sessionId, outcome } })).json;
  const s1 = await start(); assert.equal(s1.amountCents, 1900); assert.equal(s1.live, false);
  assert.equal((await sim(s1.id, 'failed')).result.action, 'no_entitlement');
  assert.equal((await call(dl, { token: u.token })).status, 403);
  const s2 = await start();
  assert.equal((await sim(s2.id, 'canceled')).result.action, 'no_entitlement');
  assert.equal((await call(dl, { token: u.token })).status, 403);
  const s3 = await start();
  assert.equal((await sim(s3.id, 'succeeded')).result.action, 'granted');
  const file = await call(dl, { token: u.token });
  assert.equal(file.status, 200);
  assert.match(file.headers.get('content-disposition'), /attachment/);
  assert.match(file.text, /Room launch checklist/);
  assert.equal((await call('/api/downloads/creator-launch-kit/..%2F..%2Fpackage.json', { token: u.token })).status, 404);
  assert.equal((await call('/api/downloads/creator-launch-kit/secret.txt', { token: u.token })).status, 404);
  const other = await signIn('Not Buyer');
  assert.equal((await call('/api/test-mode/simulate', { token: other.token, method: 'POST', body: { sessionId: s3.id, outcome: 'refunded' } })).status, 404, 'cannot touch another customer session');
  assert.equal((await sim(s3.id, 'refunded')).result.action, 'revoked');
  assert.equal((await call(dl, { token: u.token })).status, 403);
  const metrics = await call('/api/admin/metrics', { headers: { 'x-admin-token': 'test-admin-token' } });
  assert.equal(metrics.json.live, false);
  assert.equal(metrics.json.orders.refunded, 1);
  assert.equal((await call('/api/admin/metrics')).status, 403);
});

test('subscription via HTTP unlocks premium moderation (402 -> 200) and cancel keeps access', async () => {
  const u = await signIn('Creator');
  const { json: { room } } = await call('/api/rooms', { token: u.token, method: 'POST', body: { name: 'Creator Room' } });
  assert.equal((await call(`/api/rooms/${room.id}/settings`, { token: u.token, method: 'POST', body: { slowModeMs: 5000 } })).status, 402);
  const s = (await call('/api/checkout', { token: u.token, method: 'POST', body: { tier: 'creator_studio', interval: 'weekly' } })).json.session;
  assert.equal(s.amountCents, 999);
  await call('/api/test-mode/simulate', { token: u.token, method: 'POST', body: { sessionId: s.id, outcome: 'succeeded' } });
  assert.equal((await call(`/api/rooms/${room.id}/settings`, { token: u.token, method: 'POST', body: { slowModeMs: 5000 } })).status, 200);
  const c = await call('/api/subscription/cancel', { token: u.token, method: 'POST', body: {} });
  assert.equal(c.json.renews, false);
  assert.equal((await call('/api/entitlements', { token: u.token })).json.tier, 'creator_studio');
});

test('signed webhook endpoint: rejects bad signature, accepts valid, dedupes replay', async () => {
  const billing = server.services.billing;
  const u = await signIn('Hook');
  const s = (await call('/api/checkout', { token: u.token, method: 'POST', body: { productId: 'creator_launch_kit' } })).json.session;
  const d = billing.buildDelivery('checkout.session.completed', { sessionId: s.id });
  const post = sig => fetch(`${base}/api/webhooks/billing`, { method: 'POST', headers: { 'x-smokesesh-signature': sig, 'content-type': 'application/json' }, body: d.payload }).then(r => r.json().then(j => ({ status: r.status, j })));
  assert.equal((await post('t=1,v1=' + '0'.repeat(64))).status, 400);
  assert.equal((await post(d.signature)).j.duplicate, false);
  assert.equal((await post(d.signature)).j.duplicate, true);
  assert.equal(billing.ledger.filter(e => e.sessionId === s.id).length, 1);
});

test('security headers, CSP, body limits and JSON content-type enforcement', async () => {
  const page = await call('/');
  assert.equal(page.status, 200);
  const csp = page.headers.get('content-security-policy');
  assert.match(csp, /default-src 'self'/); assert.match(csp, /frame-ancestors 'none'/);
  assert.ok(!/unsafe-inline|unsafe-eval/.test(csp));
  assert.equal(page.headers.get('x-content-type-options'), 'nosniff');
  for (const p of ['/kit', '/app', '/styles.css', '/app.js', '/landing.js', '/assets/original-header-logo.webp']) assert.equal((await call(p)).status, 200, p);
  assert.equal((await call('/../package.json')).status, 404);
  assert.equal((await call('/api/health')).json.liveBilling, false);
  const u = await signIn('Limits');
  const big = await fetch(`${base}/api/rooms`, { method: 'POST', headers: { authorization: `Bearer ${u.token}`, 'content-type': 'application/json' }, body: JSON.stringify({ name: 'x'.repeat(70_000) }) });
  assert.equal(big.status, 413);
  const form = await fetch(`${base}/api/rooms`, { method: 'POST', headers: { authorization: `Bearer ${u.token}`, 'content-type': 'text/plain' }, body: 'name=x' });
  assert.equal(form.status, 415);
  const bad = await fetch(`${base}/api/rooms`, { method: 'POST', headers: { authorization: `Bearer ${u.token}`, 'content-type': 'application/json' }, body: '{nope' });
  assert.equal(bad.status, 400);
});
