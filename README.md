# SmokeSesh: Memberships and Revenue Engine (prototype)

A standalone module with no dependencies (Node 20+), built to be merged into the main SmokeSesh app.
**No real charges:** billing goes through `MockPaymentProvider` (`liveBilling: false`).

## Run
    npm test      # 10 tests
    npm start     # http://localhost:3000  (pricing page + JSON API)

## Plans (src/plans.js, placeholder prices)
| Plan | Price | Perks |
|---|---|---|
| Sesh Pass (weekly) | $4.99/wk | 5% off tickets, 24h early access |
| Sesh Club (monthly) | $14.99/mo | 15% off tickets, 72h early access, 1 guest pass/mo |

## API
- `GET /api/plans`
- `POST /api/subscribe` `{customerId, planId, promoCode?, referralCode?, utm?}`. Returns the member's own referral code.
- `POST /api/cancel` `{customerId}`. Access continues until the end of the period.
- `GET /api/ticket-price?customerId=&baseCents=`. Applies the member discount.
- `GET /api/metrics`. Active members, MRR/ARR, churn, signups by source, referral leaderboard.

## Acquisition features
- Promo codes with a percentage off, a usage cap and plan limits (seeded: `FIRSTSESH` = 40% off).
- Referrals: the friend gets 50% off their first period; the referrer gets one free week (credit applied automatically at renewal).
- UTM attribution (`?utm_source=tiktok...`) feeds the `signupsBySource` metric.
- Shareable invite links: `/?ref=CODE`.

## Before going live (needs owner authorization)
1. Replace `MockPaymentProvider` with Stripe Billing (subscriptions + webhooks).
2. Replace in-memory maps with the app's database.
3. Legal review: age gating (21+), local laws on cannabis-adjacent promotion, and auto-renewal disclosure rules.
