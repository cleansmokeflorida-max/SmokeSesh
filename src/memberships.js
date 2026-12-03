import { getPlan, PLANS } from './plans.js';
import { MockPaymentProvider } from './payments.js';
import { AcquisitionEngine } from './acquisition.js';

const DAY = 24 * 60 * 60 * 1000;
export const REFERRAL_DISCOUNT_PCT = 50;

export class MembershipService {
  constructor({ payments = new MockPaymentProvider(), acquisition = new AcquisitionEngine(), now = () => Date.now() } = {}) {
    this.payments = payments; this.acquisition = acquisition; this.now = now;
    this.members = new Map(); // customerId -> membership
  }

  subscribe(customerId, planId, { promoCode, referralCode, utm } = {}) {
    if (!customerId) throw new Error('customerId required');
    const existing = this.members.get(customerId);
    if (existing && this.isActive(customerId)) throw new Error('Already an active member');
    if (promoCode && referralCode) throw new Error('Use either a promo code or a referral code, not both');
    const plan = getPlan(planId);

    let { priceCents } = this.acquisition.applyPromo(promoCode, plan);
    if (referralCode) {
      this.acquisition.redeemReferral(referralCode, customerId, PLANS.weekly.priceCents);
      priceCents = Math.round(plan.priceCents * (1 - REFERRAL_DISCOUNT_PCT / 100));
    }
    const charge = this.payments.charge({ customerId, amountCents: priceCents, description: `${plan.name} - first period` });
    this.acquisition.consumePromo(promoCode);
    this.acquisition.track(customerId, { ...utm, referralCode, promoCode });

    const start = this.now();
    const m = { customerId, planId, status: 'active', autoRenew: true, startedAt: start,
      periodEnd: start + plan.periodDays * DAY, paidCents: priceCents, charges: [charge.id], guestPassesLeft: plan.freeGuestPasses || 0 };
    this.members.set(customerId, m);
    return m;
  }

  isActive(customerId) {
    const m = this.members.get(customerId);
    return !!m && m.status !== 'expired' && this.now() < m.periodEnd;
  }

  cancel(customerId) {
    const m = this.#get(customerId);
    m.autoRenew = false; m.status = 'canceled'; // keeps access until periodEnd
    return m;
  }

  // Bill every auto-renewing member whose period has ended; expire the rest.
  runRenewals() {
    const results = [];
    for (const m of this.members.values()) {
      if (this.now() < m.periodEnd || m.status === 'expired') continue;
      if (!m.autoRenew) { m.status = 'expired'; results.push({ customerId: m.customerId, action: 'expired' }); continue; }
      const plan = getPlan(m.planId);
      const ref = this.acquisition.leaderboard().find(r => r.ownerId === m.customerId);
      let amount = plan.priceCents;
      // Apply referral credit earned by this member.
      if (ref && ref.creditCents > 0) {
        const r = this.acquisition.referrals.get(ref.code);
        const used = Math.min(r.creditCents, amount);
        r.creditCents -= used; amount -= used;
      }
      const charge = this.payments.charge({ customerId: m.customerId, amountCents: amount, description: `${plan.name} - renewal` });
      m.periodEnd += plan.periodDays * DAY; m.paidCents += amount; m.charges.push(charge.id);
      m.guestPassesLeft = plan.freeGuestPasses || 0;
      results.push({ customerId: m.customerId, action: 'renewed', amountCents: amount });
    }
    return results;
  }

  switchPlan(customerId, newPlanId) {
    const m = this.#get(customerId); getPlan(newPlanId);
    m.planId = newPlanId; // takes effect at next renewal
    return m;
  }

  ticketPrice(customerId, baseCents) {
    if (!this.isActive(customerId)) return baseCents;
    const plan = getPlan(this.members.get(customerId).planId);
    return Math.round(baseCents * (1 - plan.ticketDiscountPct / 100));
  }

  canAccessDrop(customerId, publicReleaseAt) {
    if (this.now() >= publicReleaseAt) return true;
    if (!this.isActive(customerId)) return false;
    const plan = getPlan(this.members.get(customerId).planId);
    return this.now() >= publicReleaseAt - plan.earlyAccessHours * 60 * 60 * 1000;
  }

  useGuestPass(customerId) {
    const m = this.#get(customerId);
    if (!this.isActive(customerId) || m.guestPassesLeft < 1) throw new Error('No guest passes left');
    m.guestPassesLeft -= 1; return m.guestPassesLeft;
  }

  metrics() {
    const active = [...this.members.values()].filter(m => this.isActive(m.customerId));
    const mrrCents = active.filter(m => m.autoRenew).reduce((sum, m) => {
      const p = getPlan(m.planId); return sum + Math.round(p.priceCents * (30 / p.periodDays));
    }, 0);
    const collectedCents = this.payments.charges.reduce((s, c) => s + c.amountCents, 0);
    return {
      activeMembers: active.length,
      byPlan: Object.fromEntries(Object.keys(PLANS).map(id => [id, active.filter(m => m.planId === id).length])),
      mrrCents, arrCents: mrrCents * 12, collectedCents,
      churnedMembers: [...this.members.values()].filter(m => m.status === 'expired').length,
      signupsBySource: this.acquisition.bySource(),
      referralLeaderboard: this.acquisition.leaderboard().slice(0, 10),
      liveBilling: false,
    };
  }

  #get(customerId) {
    const m = this.members.get(customerId);
    if (!m) throw new Error('Not a member');
    return m;
  }
}
