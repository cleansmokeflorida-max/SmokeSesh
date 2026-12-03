// Promo codes, referral codes and attribution.
export class AcquisitionEngine {
  constructor() {
    this.promos = new Map();     // code -> { pctOff, firstPeriodOnly, maxUses, uses, plans }
    this.referrals = new Map();  // code -> { ownerId, signups: [], creditCents }
    this.attribution = [];       // { customerId, source, medium, campaign, referralCode, promoCode, at }
  }

  createPromo(code, { pctOff, maxUses = Infinity, plans = ['weekly', 'monthly'] }) {
    if (!(pctOff > 0 && pctOff <= 100)) throw new Error('pctOff must be 1-100');
    const key = code.toUpperCase();
    this.promos.set(key, { code: key, pctOff, maxUses, uses: 0, plans });
    return this.promos.get(key);
  }

  // Returns the first-period price after a promo, without consuming it.
  applyPromo(code, plan) {
    if (!code) return { priceCents: plan.priceCents, promo: null };
    const promo = this.promos.get(code.toUpperCase());
    if (!promo) throw new Error('Invalid promo code');
    if (promo.uses >= promo.maxUses) throw new Error('Promo code exhausted');
    if (!promo.plans.includes(plan.id)) throw new Error('Promo not valid for this plan');
    return { priceCents: Math.round(plan.priceCents * (1 - promo.pctOff / 100)), promo };
  }

  consumePromo(code) { if (code) this.promos.get(code.toUpperCase()).uses += 1; }

  referralCodeFor(ownerId) {
    for (const r of this.referrals.values()) if (r.ownerId === ownerId) return r.code;
    const code = `SESH-${ownerId.toString().toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6)}${this.referrals.size + 1}`;
    this.referrals.set(code, { code, ownerId, signups: [], creditCents: 0 });
    return code;
  }

  // Give-a-week/get-a-week: the new member gets 50% off period one,
  // the referrer earns credit equal to one weekly pass.
  redeemReferral(code, newCustomerId, rewardCents) {
    const ref = this.referrals.get(code?.toUpperCase());
    if (!ref) throw new Error('Invalid referral code');
    if (ref.ownerId === newCustomerId) throw new Error('Cannot refer yourself');
    if (ref.signups.includes(newCustomerId)) throw new Error('Referral already used');
    ref.signups.push(newCustomerId);
    ref.creditCents += rewardCents;
    return ref;
  }

  track(customerId, { source = 'direct', medium = 'none', campaign = null, referralCode = null, promoCode = null } = {}) {
    this.attribution.push({ customerId, source, medium, campaign, referralCode, promoCode, at: new Date().toISOString() });
  }

  leaderboard() {
    return [...this.referrals.values()]
      .map(r => ({ code: r.code, ownerId: r.ownerId, signups: r.signups.length, creditCents: r.creditCents }))
      .sort((a, b) => b.signups - a.signups);
  }

  bySource() {
    const out = {};
    for (const a of this.attribution) out[a.source] = (out[a.source] || 0) + 1;
    return out;
  }
}
