import { test } from 'node:test';
import assert from 'node:assert/strict';
import { crossPromoLink, campaignLink, parseAttribution } from '../src/utm.js';
import { RateLimiter } from '../src/ratelimit.js';
import { DevAuth } from '../src/auth.js';

test('cross-promo links use the BLACKWELL UTM format and carry labels', () => {
  const l = crossPromoLink('https://socleansocial.com/', { originBrand: 'smokesesh', targetBrand: 'socleansocial', test: 'footer_family' });
  const u = new URL(l.url);
  assert.equal(u.searchParams.get('utm_source'), 'smokesesh');
  assert.equal(u.searchParams.get('utm_medium'), 'referral');
  assert.equal(u.searchParams.get('utm_campaign'), 'blackwell_smokesesh_footer_family');
  assert.equal(l.label, 'smokesesh → socleansocial');
  assert.equal(l.disclosure, null);
  assert.match(l.relatedBusinessNotice, /separate/);
  assert.equal(crossPromoLink('https://example.com', { originBrand: 'smokesesh', targetBrand: 'megoshowdj', test: 'x', relationship: 'sponsored' }).disclosure, 'Sponsored');
  assert.equal(crossPromoLink('https://example.com', { originBrand: 'smokesesh', targetBrand: 'megoshowdj', test: 'x', relationship: 'affiliate' }).disclosure, 'Affiliate link');
});

test('cross-promo links reject http, unknown brands, self-promotion and bad slugs', () => {
  const ok = { originBrand: 'smokesesh', targetBrand: 'megoshowdj', test: 't1' };
  assert.throws(() => crossPromoLink('http://example.com', ok), /https/);
  assert.throws(() => crossPromoLink('https://example.com', { ...ok, targetBrand: 'otherco' }), /Unknown/);
  assert.throws(() => crossPromoLink('https://example.com', { ...ok, targetBrand: 'smokesesh' }), /two different/);
  assert.throws(() => crossPromoLink('https://example.com', { ...ok, test: 'Bad Slug!' }), /slug/);
});

test('campaign links and attribution parsing are sanitised', () => {
  const link = campaignLink('https://example.com/kit', { channel: 'tiktok', test: 'kit_launch', content: 'post1' });
  assert.deepEqual(parseAttribution(link), { source: 'tiktok', medium: 'referral', campaign: 'blackwell_smokesesh_kit_launch', content: 'post1' });
  assert.deepEqual(parseAttribution('https://x.test/'), { source: 'direct', medium: 'none', campaign: null, content: null });
  assert.equal(parseAttribution('?utm_source=<script>alert(1)</script>').source, 'scriptalert1script');
});

test('rate limiter sliding window', () => {
  let t = 0; const rl = new RateLimiter({ limit: 2, windowMs: 1000, now: () => t });
  assert.ok(rl.hit('k').allowed); assert.ok(rl.hit('k').allowed);
  const blocked = rl.hit('k'); assert.equal(blocked.allowed, false); assert.equal(blocked.retryAfterMs, 1000);
  t = 1000; assert.ok(rl.hit('k').allowed);
  assert.ok(rl.hit('other').allowed);
});

test('dev auth: age gate, name validation, signature and expiry', () => {
  let t = 0; const a = new DevAuth({ now: () => t });
  assert.throws(() => a.signIn({ displayName: 'Ok Name', ageConfirmed: false }), e => e.status === 400);
  assert.throws(() => a.signIn({ displayName: 'x', ageConfirmed: true }), e => e.status === 400);
  const s = a.signIn({ displayName: 'Ok Name', ageConfirmed: true });
  assert.equal(a.verify(s.token), s.userId);
  assert.throws(() => a.verify(s.token.slice(0, -2) + 'xx'), e => e.status === 401);
  assert.throws(() => new DevAuth().verify(s.token), e => e.status === 401);
  t = 12 * 3600e3 + 1;
  assert.throws(() => a.verify(s.token), /expired/);
});
