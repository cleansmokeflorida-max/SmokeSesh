// Prices are in cents. Placeholder prices: change them here only.
export const PLANS = Object.freeze({
  weekly: Object.freeze({
    id: 'weekly', name: 'Sesh Pass (Weekly)', priceCents: 499, periodDays: 7,
    perks: ['5% off event tickets', '24h early access to drops', 'Member badge'],
    ticketDiscountPct: 5, earlyAccessHours: 24,
  }),
  monthly: Object.freeze({
    id: 'monthly', name: 'Sesh Club (Monthly)', priceCents: 1499, periodDays: 30,
    perks: ['15% off event tickets', '72h early access to drops', '1 free guest pass / month', 'Member badge'],
    ticketDiscountPct: 15, earlyAccessHours: 72, freeGuestPasses: 1,
  }),
});

export function getPlan(id) {
  const plan = PLANS[id];
  if (!plan) throw new Error(`Unknown plan: ${id}`);
  return plan;
}

// How much a member saves per month on monthly vs 4.3 weeks of weekly.
export function monthlySavingsCents() {
  return Math.round(PLANS.weekly.priceCents * (30 / 7)) - PLANS.monthly.priceCents;
}
