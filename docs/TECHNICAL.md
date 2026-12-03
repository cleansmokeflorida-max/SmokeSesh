# SmokeSesh Technical Documentation

## Modules
- `src/plans.js`: plan catalog (prices in cents), `getPlan`, `monthlySavingsCents`.
- `src/payments.js`: `MockPaymentProvider`, which records simulated charges (`live: false`).
- `src/acquisition.js`: `AcquisitionEngine`: promo codes (pct off, max uses, plan limits), referral codes (self-referral and duplicate checks, credit), UTM attribution, leaderboard.
- `src/memberships.js`: `MembershipService`: subscribe/cancel/renew/expire, plan switching (takes effect at renewal), ticket discount, early-access gate, guest passes, metrics (MRR, ARR, churn, sources).
- `src/server.js`: `node:http` server: pricing page (HTML-escaped referral param) + JSON API.

## Data model (in-memory)
`membership = { customerId, planId, status: active|canceled|expired, autoRenew, startedAt, periodEnd, paidCents, charges[], guestPassesLeft }`

## Rules
- Promo and referral codes can't be combined. Referral = 50% off the first period; the referrer earns credit worth one weekly pass, applied at their next renewal.
- Canceled members keep access until `periodEnd`, then `runRenewals()` expires them.
- `runRenewals()` must be called by a scheduler (cron) in production.

## Known limitations
In-memory storage; no auth; `runRenewals` not scheduled; mock payments only.
