# SmokeSesh revenue strategy

All prices are **test hypotheses** from the owner's package v1.0. Nothing below is actual revenue. Actual revenue is reported only from settled, brand-scoped processor data after the owner approves live payments.

## 1. Offers (built and tested in test mode)
| Offer | Price | Who pays | What they get | Status |
|---|---:|---|---|---|
| Free | $0 | — | Public and private rooms, chat, block, report, accessibility, basic moderation | built |
| Community Plus | $3.99/wk · $12.99/mo | Members | Custom profile, saved rooms, perks, 24 h early access to drops | built (test mode) |
| Creator Studio | $9.99/wk · $34.99/mo | Creators | Creator page, scheduled sessions, advanced moderation (extra moderators, slow mode, blocked terms), analytics | built (test mode) |
| **Creator launch kit** (first pilot) | **$19 one-time** | Creators | Launch checklist, schedule template (HTML and CSV), moderation checklist | **built; ready to sell after approval** |

Monthly saves about 25% (Community Plus) and 19% (Creator Studio) compared with paying weekly for a year (calculated in `catalog.js`).

## 2. Unit economics (assumptions; verify with the chosen processor)
- A typical US card processing fee is 2.9% + $0.30 (that figure comes from a third-party summary of Patreon's processing fees; check SmokeSesh's own processor). On the $19 kit that's ≈ $0.85, leaving **≈ $18.15 contribution**. Fulfillment is a digital download, so marginal cost is ≈ $0.
- Weekly plans pay the fixed $0.30 fee 52 times a year. On Community Plus weekly that's ≈ $15.60/yr in fixed fees, versus $3.60/yr on monthly. Promote monthly as the default (the landing page already defaults to it).
- Streaming costs about $31–36 per active room per month (`docs/STREAMING_COST_ESTIMATE.md`). That's why streaming stays deferred until Creator Studio revenue covers it.

## 3. Three new revenue opportunities (new ideas, not yet built)
| # | Idea | How it makes money | Cost to start | First test |
|---|---|---|---|---|
| 1 | **Room Template Marketplace** | Creators sell their own room packs (rules, prompt decks, schedule themes) to other creators. SmokeSesh takes 10% (matching Discord and Patreon creator cuts) | Low: reuses kit delivery and entitlements | List 3 owner-made packs at $5–9, then invite 2 creators to list theirs (seller-rights confirmation required) |
| 2 | **Labeled sponsored community nights** | Brands sponsor a creator's scheduled session. Clearly labeled "Sponsored"; SmokeSesh keeps a 15% booking fee. Brand-safety rules exclude drugs, nicotine, gambling and alcohol | $0; manual booking | One sponsor pitch per creator who has run 3+ sessions |
| 3 | **Done-for-you room launch ($79)** | A 45-minute setup call: room, rules, schedule, moderator onboarding. Includes the kit | Owner time only | Offer to the first 5 kit buyers; aim for 1 booking |

Also queued: gift memberships ("gift a week of Community Plus") and a moderator-training mini-course.

## 4. 5× / 10× growth policy
There is **no measured baseline yet**: zero real orders and zero real subscribers. Under BLACKWELL rules, a 5× or 10× claim needs a positive measured baseline, so this document reports absolute targets only:
- **Pilot target (first 30 days after approval):** at least 1 paid kit order, at least 5 creator conversations, at least 1 Creator Studio trial that converts. Real data only.
- Once a baseline exists (for example N kit orders per week), 5× and 10× plans will be written against that number, by channel and campaign.

## 5. Reporting (from `billing.metrics()` today, real processor data later)
Gross, refunded, net before fees, paid/failed/canceled/refunded orders, active weekly and monthly subscribers, MRR, churn, paid orders by `source/medium/campaign`, and the referral leaderboard. The test-mode output carries `live:false` and a "not sales" note.

## 6. BLACKWELL fund
Only authorized, settled surplus (after refunds, fees, fulfillment, overhead, taxes, obligations and reserves) can count toward the BLACKWELL fund (RTX 5090 workstation goal). Current settled surplus: **$0** (no live sales). Nothing is transferred without the owner's consent.
