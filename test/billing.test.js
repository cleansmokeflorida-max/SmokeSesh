import { test } from 'node:test';
import assert from 'node:assert/strict';
import { TestModeBilling, GRACE_DAYS, REFERRAL_REWARD_CENTS } from '../src/billing.js';
import { TIERS, PRODUCTS, monthlyEquivalentCents, monthlySavingsPercent, publicCatalog } from '../src/catalog.js';
import { FREE_FEATURES } from '../src/entitlements.js';
import { plans as starterPlans } from '../recovered/starter-package-v1/plans.mjs';

const DAY = 864e5;
const clock = (t = Date.UTC(2026, 11, 3)) => { const c = () => c.t; c.t = t; c.advance = ms => { c.t += ms; }; return c; };
const setup = () => { const now = clock(); return { now, b: new TestModeBilling({ now }) }; };
const deliver = (b, type, data) => { const d = b.buildDelivery(type, data); return b.receiveWebhook(d.payload, d.signature); };
const buy = (b, customer, item, opts) => { const s = b.createCheckout(customer, item, opts); return { s, r: deliver(b, 'checkout.session.completed', { sessionId: s.id }) }; };

test('catalog matches the owner starter package prices exactly', () => {
  for (const p of starterPlans) {
    const tier = Object.values(TIERS).find(t => t.name === p.name);
    assert.ok(tier, `missing tier ${p.name}`);
    assert.equal(tier.prices.weekly, p.weekly);
    assert.equal(tier.prices.monthly, p.monthly);
  }
  assert.equal(PRODUCTS.creator_launch_kit.priceCents, 1900);
  assert.equal(TIERS.free.prices.monthly, 0);
  assert.equal(monthlyEquivalentCents('community_plus', 'weekly'), Math.round(399 * 52 / 12));
  assert.equal(monthlySavingsPercent('creator_studio'), Math.round(100 * (1 - 3499 * 12 / (999 * 52))));
  assert.equal(publicCatalog().liveBilling, false);
});

test('successful subscription checkout grants entitlements; free features always present', () => {
  const { b } = setup();
  assert.deepEqual(b.entitlements('alice').features.sort(), [...FREE_FEATURES].sort());
  const { r } = buy(b, 'alice', { tier: 'creator_studio', interval: 'weekly' });
  assert.equal(r.action, 'granted');
  const e = b.entitlements('alice');
  assert.equal(e.tier, 'creator_studio');
  assert.ok(e.features.includes('moderation.advanced'));
  for (const f of FREE_FEATURES) assert.ok(e.features.includes(f));
  assert.equal(b.metrics().activeSubscribers.weekly, 1);
});

test('failed and canceled checkouts grant nothing', () => {
  const { b } = setup();
  const s1 = b.createCheckout('bob', { tier: 'community_plus', interval: 'monthly' });
  assert.equal(deliver(b, 'checkout.session.payment_failed', { sessionId: s1.id }).action, 'no_entitlement');
  assert.equal(b.entitlements('bob').tier, 'free');
  // A late "completed" for a failed session must not grant access.
  assert.equal(deliver(b, 'checkout.session.completed', { sessionId: s1.id }).action, 'ignored');
  const s2 = b.createCheckout('bob', { productId: 'creator_launch_kit' });
  assert.equal(deliver(b, 'checkout.session.canceled', { sessionId: s2.id }).action, 'no_entitlement');
  assert.ok(!b.hasFeature('bob', 'download.creator_launch_kit'));
  const m = b.metrics();
  assert.equal(m.orders.failed, 1); assert.equal(m.orders.canceled, 1); assert.equal(m.grossCents, 0);
});

test('refund revokes the product download and the subscription', () => {
  const { b } = setup();
  const { s: kit } = buy(b, 'cara', { productId: 'creator_launch_kit' });
  assert.ok(b.hasFeature('cara', 'download.creator_launch_kit'));
  assert.equal(deliver(b, 'charge.refunded', { sessionId: kit.id }).action, 'revoked');
  assert.ok(!b.hasFeature('cara', 'download.creator_launch_kit'));
  const { s: sub } = buy(b, 'cara', { tier: 'community_plus', interval: 'monthly' });
  deliver(b, 'charge.refunded', { sessionId: sub.id });
  assert.equal(b.entitlements('cara').tier, 'free');
  assert.equal(b.entitlements('cara').subscription.endReason, 'refunded');
  for (const f of FREE_FEATURES) assert.ok(b.hasFeature('cara', f), `free feature ${f} must survive refund`);
  const m = b.metrics();
  assert.equal(m.grossCents, 1900 + 1299); assert.equal(m.refundedCents, 1900 + 1299); assert.equal(m.netBeforeFeesCents, 0);
});

test('duplicate webhook delivery is idempotent (no double grant or double charge)', () => {
  const { b } = setup();
  const s = b.createCheckout('dee', { productId: 'creator_launch_kit' });
  const d = b.buildDelivery('checkout.session.completed', { sessionId: s.id });
  const first = b.receiveWebhook(d.payload, d.signature);
  const second = b.receiveWebhook(d.payload, d.signature);
  assert.equal(first.duplicate, false); assert.equal(second.duplicate, true);
  assert.equal(b.ledger.filter(e => e.type === 'charge').length, 1);
  assert.equal(b.metrics().webhookEventsProcessed, 1);
});

test('webhook signature, staleness and live-mode checks', () => {
  const { b, now } = setup();
  const s = b.createCheckout('eve', { productId: 'creator_launch_kit' });
  const d = b.buildDelivery('checkout.session.completed', { sessionId: s.id });
  assert.throws(() => b.receiveWebhook(d.payload, d.signature.replace(/v1=./, 'v1=0')), /Invalid signature/);
  assert.throws(() => b.receiveWebhook(d.payload.replace('"livemode":false', '"livemode":true '), d.signature), /Invalid signature/);
  const forged = new TestModeBilling({ now, webhookSecret: 'attacker' });
  const f = forged.buildDelivery('checkout.session.completed', { sessionId: s.id });
  assert.throws(() => b.receiveWebhook(f.payload, f.signature), /Invalid signature/);
  const live = JSON.stringify({ ...d.event, id: 'evt_live', livemode: true });
  assert.throws(() => b.receiveWebhook(live, b.sign(live)), /Live-mode/);
  now.advance(6 * 60e3);
  assert.throws(() => b.receiveWebhook(d.payload, d.signature), /Stale/);
  assert.ok(!b.hasFeature('eve', 'download.creator_launch_kit'));
});

test('renewal, failed renewal grace period, then lapse', () => {
  const { b, now } = setup();
  buy(b, 'fay', { tier: 'community_plus', interval: 'weekly' });
  now.advance(7 * DAY);
  assert.deepEqual(b.dueRenewals(), ['fay']);
  assert.equal(deliver(b, 'invoice.paid', { customerId: 'fay' }).action, 'renewed');
  assert.equal(b.entitlements('fay').tier, 'community_plus');
  now.advance(7 * DAY);
  assert.equal(deliver(b, 'invoice.payment_failed', { customerId: 'fay' }).action, 'past_due');
  assert.equal(b.entitlements('fay').tier, 'community_plus', 'access continues during grace');
  now.advance(GRACE_DAYS * DAY + 1);
  assert.equal(b.entitlements('fay').tier, 'free');
  assert.deepEqual(b.sweep(), [{ customerId: 'fay', endReason: 'payment_failed' }]);
  assert.equal(b.metrics().churned, 1);
});

test('cancel at period end keeps access until the paid period ends; plan change waits for renewal', () => {
  const { b, now } = setup();
  buy(b, 'gus', { tier: 'community_plus', interval: 'monthly' });
  const { accessUntil } = b.cancelSubscription('gus');
  assert.equal(b.entitlements('gus').tier, 'community_plus');
  assert.equal(deliver(b, 'invoice.paid', { customerId: 'gus' }).action, 'ignored');
  b.resumeSubscription('gus');
  b.scheduleChange('gus', 'creator_studio', 'monthly');
  assert.equal(b.entitlements('gus').tier, 'community_plus', 'change is not applied mid-period');
  now.t = accessUntil;
  deliver(b, 'invoice.paid', { customerId: 'gus' });
  assert.equal(b.entitlements('gus').tier, 'creator_studio');
  b.cancelSubscription('gus');
  now.advance(31 * DAY);
  assert.equal(b.entitlements('gus').tier, 'free');
  assert.equal(b.sweep()[0].endReason, 'canceled_by_member');
});

test('processor cancellation revokes; checkout guards', () => {
  const { b } = setup();
  buy(b, 'hal', { tier: 'creator_studio', interval: 'monthly' });
  assert.throws(() => b.createCheckout('hal', { tier: 'community_plus', interval: 'weekly' }), e => e.status === 409);
  assert.equal(deliver(b, 'customer.subscription.deleted', { customerId: 'hal' }).action, 'revoked');
  assert.equal(b.entitlements('hal').tier, 'free');
  assert.throws(() => b.createCheckout('hal', { tier: 'free', interval: 'weekly' }), e => e.status === 400);
  assert.throws(() => b.createCheckout('hal', { tier: 'gold', interval: 'weekly' }), e => e.status === 400);
  buy(b, 'hal', { productId: 'creator_launch_kit' });
  assert.throws(() => b.createCheckout('hal', { productId: 'creator_launch_kit' }), e => e.status === 409);
});

test('promo and referral pricing, referral reward credit, and refund clawback', () => {
  const { b, now } = setup();
  b.acquisition.createPromo('FOUNDINGCREATOR', { pctOff: 25, maxUses: 1, items: ['creator_launch_kit'] });
  const { s: p } = buy(b, 'ivy', { productId: 'creator_launch_kit' }, { promoCode: 'foundingcreator' });
  assert.equal(p.amountCents, 1425);
  assert.throws(() => b.createCheckout('jo', { productId: 'creator_launch_kit' }, { promoCode: 'FOUNDINGCREATOR' }), /promo/i);
  assert.throws(() => b.createCheckout('jo', { productId: 'creator_launch_kit' }, { promoCode: 'X', referralCode: 'Y' }), e => e.status === 400);

  const code = b.acquisition.referralCodeFor('ivy');
  assert.throws(() => b.createCheckout('ivy', { tier: 'community_plus', interval: 'weekly' }, { referralCode: code }), /own|self/i);
  const { s: ref } = buy(b, 'jo', { tier: 'community_plus', interval: 'weekly' }, { referralCode: code });
  assert.equal(ref.amountCents, Math.round(399 * 0.5));
  assert.equal(b.acquisition.leaderboard()[0].ownerId, 'ivy');
  // Referrer's credit is spent on their own renewal.
  buy(b, 'ivy', { tier: 'community_plus', interval: 'weekly' });
  now.advance(7 * DAY);
  const r = deliver(b, 'invoice.paid', { customerId: 'ivy' });
  assert.equal(r.creditUsedCents, REFERRAL_REWARD_CENTS);
  assert.equal(r.amountCents, 0);
  // Refunding the referred order claws back the referral (no double counting).
  const { s: ref2 } = buy(b, 'kai', { productId: 'creator_launch_kit' }, { referralCode: code });
  deliver(b, 'charge.refunded', { sessionId: ref2.id });
  assert.equal(b.acquisition.leaderboard()[0].signups, 1);
});

test('UTM attribution counts each paid order once by source', () => {
  const { b } = setup();
  const utm = { source: 'tiktok', medium: 'referral', campaign: 'blackwell_smokesesh_launch' };
  const s = b.createCheckout('lu', { productId: 'creator_launch_kit' }, { utm });
  const d = b.buildDelivery('checkout.session.completed', { sessionId: s.id });
  b.receiveWebhook(d.payload, d.signature); b.receiveWebhook(d.payload, d.signature);
  const m = b.metrics();
  assert.equal(m.paidOrdersBySource['tiktok/referral/blackwell_smokesesh_launch'], 1);
  assert.equal(m.live, false);
  assert.match(m.note, /not sales/);
});

test('early-access drops respect the 24-hour member window', () => {
  const { b, now } = setup();
  const release = now() + 48 * 3600e3;
  buy(b, 'mo', { tier: 'community_plus', interval: 'monthly' });
  assert.equal(b.canAccessDrop('mo', release), false);
  now.advance(25 * 3600e3);
  assert.equal(b.canAccessDrop('mo', release), true);
  assert.equal(b.canAccessDrop('nobody', release), false);
  now.t = release;
  assert.equal(b.canAccessDrop('nobody', release), true);
});
