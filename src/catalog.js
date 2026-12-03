// SmokeSesh offer catalog. Prices are integer cents and are TEST HYPOTHESES (owner brief v1.0),
// not live prices. A price shown here is not recurring billing.

export const INTERVALS = Object.freeze({
  weekly: Object.freeze({ id: 'weekly', days: 7, label: 'week', perYear: 52 }),
  monthly: Object.freeze({ id: 'monthly', days: 30, label: 'month', perYear: 12 }),
});

export const TIERS = Object.freeze({
  free: Object.freeze({
    id: 'free', name: 'Free', prices: Object.freeze({ weekly: 0, monthly: 0 }),
    benefit: 'Public rooms, invited private rooms, messaging, safety tools, accessibility and basic room moderation',
  }),
  community_plus: Object.freeze({
    id: 'community_plus', name: 'Community Plus', prices: Object.freeze({ weekly: 399, monthly: 1299 }),
    benefit: 'Custom profile, saved room collections, community perks',
  }),
  creator_studio: Object.freeze({
    id: 'creator_studio', name: 'Creator Studio', prices: Object.freeze({ weekly: 999, monthly: 3499 }),
    benefit: 'Creator page, scheduled community sessions and moderation tools',
  }),
});

export const PRODUCTS = Object.freeze({
  creator_launch_kit: Object.freeze({
    id: 'creator_launch_kit', name: 'Creator launch kit', priceCents: 1900, oneTime: true,
    benefit: 'Room launch checklist, branded event schedule template and moderation checklist (digital download)',
    files: Object.freeze([
      '01-room-launch-checklist.md',
      '02-event-schedule-template.csv',
      '02-event-schedule-template.html',
      '03-moderation-checklist.md',
      'README.md',
    ]),
  }),
});

export function getTier(id) {
  const t = TIERS[id];
  if (!t) throw Object.assign(new Error(`Unknown tier: ${id}`), { status: 400 });
  return t;
}

export function getInterval(id) {
  const i = INTERVALS[id];
  if (!i) throw Object.assign(new Error(`Unknown interval: ${id}`), { status: 400 });
  return i;
}

export function getProduct(id) {
  const p = PRODUCTS[id];
  if (!p) throw Object.assign(new Error(`Unknown product: ${id}`), { status: 400 });
  return p;
}

export function priceFor(tierId, intervalId) {
  getInterval(intervalId);
  return getTier(tierId).prices[intervalId];
}

// Normalized monthly recurring revenue for one subscriber (weekly = price * 52 / 12).
export function monthlyEquivalentCents(tierId, intervalId) {
  const i = getInterval(intervalId);
  return Math.round((priceFor(tierId, intervalId) * i.perYear) / 12);
}

// Percent a subscriber saves per year by choosing monthly over weekly.
export function monthlySavingsPercent(tierId) {
  const weeklyYear = priceFor(tierId, 'weekly') * 52;
  const monthlyYear = priceFor(tierId, 'monthly') * 12;
  return weeklyYear === 0 ? 0 : Math.round(100 * (1 - monthlyYear / weeklyYear));
}

export function publicCatalog() {
  return {
    tiers: Object.values(TIERS).map(t => ({ ...t, monthlySavingsPercent: monthlySavingsPercent(t.id) })),
    products: Object.values(PRODUCTS),
    intervals: Object.values(INTERVALS),
    liveBilling: false,
    note: 'Prices are proposals under test. No live checkout is enabled.',
  };
}
