import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createApp } from '../src/server.js';

test('HTTP API end to end', async () => {
  const srv = createApp().listen(0); await new Promise(r => srv.once('listening', r));
  const base = `http://127.0.0.1:${srv.address().port}`;
  try {
    const page = await fetch(base + '/?ref=<script>'); const html = await page.text();
    assert.match(html, /SmokeSesh Membership/); assert.doesNotMatch(html, /<script>alert|ref=<script>/);
    assert.equal((await (await fetch(base + '/api/plans')).json()).plans.monthly.priceCents, 1499);
    const post = (p, b) => fetch(base + p, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(b) });
    const r = await post('/api/subscribe', { customerId: 'x1', planId: 'monthly', promoCode: 'FIRSTSESH', utm: { source: 'tiktok' } });
    assert.equal(r.status, 201); const j = await r.json();
    assert.equal(j.membership.paidCents, 899); assert.equal(j.simulated, true); assert.ok(j.referralCode);
    const r2 = await post('/api/subscribe', { customerId: 'x2', planId: 'weekly', referralCode: j.referralCode });
    assert.equal((await r2.json()).membership.paidCents, 250);
    assert.equal((await post('/api/subscribe', { customerId: 'x3', planId: 'bogus' })).status, 400);
    const tp = await (await fetch(base + '/api/ticket-price?customerId=x1&baseCents=2000')).json();
    assert.equal(tp.priceCents, 1700);
    const m = await (await fetch(base + '/api/metrics')).json();
    assert.equal(m.activeMembers, 2); assert.equal(m.liveBilling, false);
  } finally { srv.close(); }
});
