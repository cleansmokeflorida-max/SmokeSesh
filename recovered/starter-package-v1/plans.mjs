export const plans = [{"name": "Community Plus", "weekly": 399, "monthly": 1299, "benefit": "Custom profile, saved room collections, community perks"}, {"name": "Creator Studio", "weekly": 999, "monthly": 3499, "benefit": "Creator page, scheduled community sessions and moderation tools"}];
export function grossCents(plan, interval, subscribers) {
  if (!['weekly','monthly'].includes(interval)) throw new RangeError('Invalid billing interval');
  if (!Number.isSafeInteger(subscribers) || subscribers < 0 || subscribers > 1000000) throw new RangeError('Invalid subscriber count');
  if (!plan || !Number.isSafeInteger(plan[interval]) || plan[interval] < 0) throw new RangeError('Invalid plan');
  return plan[interval] * subscribers;
}
export function annualCents(plan, interval, subscribers) { return grossCents(plan,interval,subscribers) * (interval === 'weekly' ? 52 : 12); }
export function savingsPercent(plan) { return Math.round(100*(1-annualCents(plan,'monthly',1)/annualCents(plan,'weekly',1))); }
