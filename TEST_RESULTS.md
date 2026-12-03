# SmokeSesh Test Results

Run: 2026-12-03 · Node v22.23.5 · `npm test`

```
ok 1 - weekly and monthly plans exist and monthly is cheaper per month
ok 2 - subscribe charges full price via mock provider only
ok 3 - cannot double-subscribe or use unknown plan
ok 4 - weekly renews after 7 days; canceled member expires
ok 5 - promo code discounts first period and respects max uses
ok 6 - referral: new member 50% off, referrer credit applied at renewal
ok 7 - self-referral blocked
ok 8 - member perks: ticket discount, early access, guest pass
ok 9 - metrics: MRR, sources, leaderboard
ok 10 - HTTP API end to end
# tests 10
# pass 10
# fail 0
```

Live smoke test: POST /api/subscribe (monthly + FIRSTSESH) → paid 899¢ simulated, referral code issued; GET /api/metrics → MRR 1499¢, liveBilling false.
