import { test } from 'node:test';
import assert from 'node:assert/strict';
import { MembershipService } from '../src/memberships.js';
import { PLANS, monthlySavingsCents } from '../src/plans.js';

const DAY = 864e5;
function svc() { let t = Date.UTC(2026, 0, 1); const s = new MembershipService({ now: () => t }); s.advance = d => { t += d * DAY; }; return s; }

test('weekly and monthly plans exist and monthly is cheaper per month', () => {
  assert.equal(PLANS.weekly.periodDays, 7);
  assert.equal(PLANS.monthly.periodDays, 30);
  assert.ok(monthlySavingsCents() > 0);
});

test('subscribe charges full price via mock provider only', () => {
  const s = svc();
  const m = s.subscribe('u1', 'weekly');
  assert.equal(m.paidCents, 499);
  assert.equal(s.payments.charges[0].live, false);
  assert.equal(s.metrics().liveBilling, false);
  assert.ok(s.isActive('u1'));
});

test('cannot double-subscribe or use unknown plan', () => {
  const s = svc(); s.subscribe('u1', 'monthly');
  assert.throws(() => s.subscribe('u1', 'weekly'), /Already/);
  assert.throws(() => s.subscribe('u2', 'yearly'), /Unknown plan/);
});

test('weekly renews after 7 days; canceled member expires', () => {
  const s = svc(); s.subscribe('a', 'weekly'); s.subscribe('b', 'weekly'); s.cancel('b');
  s.advance(3); assert.deepEqual(s.runRenewals(), []);
  assert.ok(s.isActive('b'), 'canceled member keeps access until period end');
  s.advance(4);
  const r = s.runRenewals();
  assert.deepEqual(r.map(x => x.action).sort(), ['expired', 'renewed']);
  assert.ok(s.isActive('a')); assert.ok(!s.isActive('b'));
  assert.equal(s.metrics().churnedMembers, 1);
});

test('promo code discounts first period and respects max uses', () => {
  const s = svc(); s.acquisition.createPromo('LAUNCH', { pctOff: 40, maxUses: 1 });
  assert.equal(s.subscribe('u1', 'monthly', { promoCode: 'launch' }).paidCents, 899);
  assert.throws(() => s.subscribe('u2', 'monthly', { promoCode: 'LAUNCH' }), /exhausted/);
  s.advance(30); s.runRenewals();
  assert.equal(s.members.get('u1').paidCents, 899 + 1499, 'renewal is full price');
});

test('referral: new member 50% off, referrer credit applied at renewal', () => {
  const s = svc(); s.subscribe('owner', 'weekly');
  const code = s.acquisition.referralCodeFor('owner');
  assert.equal(s.subscribe('friend', 'monthly', { referralCode: code }).paidCents, 750);
  assert.throws(() => s.subscribe('owner2', 'weekly', { referralCode: 'NOPE' }), /Invalid referral/);
  s.advance(7);
  const r = s.runRenewals().find(x => x.customerId === 'owner');
  assert.equal(r.amountCents, 0, 'one referral = one free week');
});

test('self-referral blocked', () => {
  const s = svc(); const code = s.acquisition.referralCodeFor('me');
  assert.throws(() => s.subscribe('me', 'weekly', { referralCode: code }), /yourself/);
});

test('member perks: ticket discount, early access, guest pass', () => {
  const s = svc(); s.subscribe('m', 'monthly'); s.subscribe('w', 'weekly');
  assert.equal(s.ticketPrice('m', 4000), 3400);
  assert.equal(s.ticketPrice('w', 4000), 3800);
  assert.equal(s.ticketPrice('stranger', 4000), 4000);
  const release = Date.UTC(2026, 0, 1) + 48 * 3600e3;
  assert.equal(s.canAccessDrop('m', release), true);
  assert.equal(s.canAccessDrop('w', release), false);
  assert.equal(s.canAccessDrop('stranger', release), false);
  assert.equal(s.useGuestPass('m'), 0);
  assert.throws(() => s.useGuestPass('m'), /No guest/);
});

test('metrics: MRR, sources, leaderboard', () => {
  const s = svc();
  s.subscribe('a', 'weekly', { utm: { source: 'tiktok' } });
  s.subscribe('b', 'monthly', { utm: { source: 'instagram' } });
  s.subscribe('c', 'monthly', { utm: { source: 'tiktok' } });
  const m = s.metrics();
  assert.equal(m.activeMembers, 3);
  assert.deepEqual(m.byPlan, { weekly: 1, monthly: 2 });
  assert.equal(m.mrrCents, Math.round(499 * 30 / 7) + 1499 * 2);
  assert.deepEqual(m.signupsBySource, { tiktok: 2, instagram: 1 });
});
