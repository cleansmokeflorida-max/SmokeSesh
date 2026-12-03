# SmokeSesh

A black-and-gold community, chat and creator platform. It's an independent BLACKWELL project, separate from MEGOSHOWDJ and SoCleanSocial.

> **Status: local preview, test mode.** No live billing, no live streaming, no production deployment. Every number this preview shows comes from test events, not sales.

## What works today (tested)
- **Rooms:** public rooms, and private rooms that need an **explicitly accepted invitation**. Non-members can't see, read, join, post to or stream a private room.
- **Real-time chat:** server-sent events across devices, checked in two browser contexts (desktop plus phone).
- **Safety (free for everyone):**
  - Block and report.
  - Auto-hide after 3 distinct reports.
  - Remove, restore, mute and ban, with an audit log.
  - Rate limits: 5 messages per 10 s per room and 12 per 10 s overall. A 30 s duplicate guard. Control and bidi character stripping.
  - 13+ age gate.
- **Memberships:** Community Plus ($3.99/wk or $12.99/mo) and Creator Studio ($9.99/wk or $34.99/mo), at the owner's package prices.
- **Test-mode billing:**
  - Signed, timestamped webhooks with idempotent processing.
  - Failed or canceled checkout grants nothing. A refund revokes access.
  - Cancel at period end. A 3-day grace period for failed renewals. Plan changes apply at renewal.
  - Referral and promo codes; UTM attribution.
- **First paid pilot:** the **Creator launch kit, $19** (`products/creator-launch-kit/`). The download is gated by entitlement and removed on refund.
- **Database:** the dedicated-project migration with row-level security, verified by 47 checks on PostgreSQL 16. **Not applied anywhere.**

## Run it
```bash
npm start   # http://localhost:3000  (/, /kit, /app)
npm test    # 46 tests (includes the PostgreSQL RLS suite when PostgreSQL 16 is installed)
NODE_PATH=$(npm root -g) node scripts/browser-check.mjs   # real-browser two-device check + screenshots
```
Zero npm dependencies. Node 20 or later.

## Layout
| Path | What |
|---|---|
| `src/` | `server.js` (HTTP, SSE, CSP) · `community.js` · `billing.js` · `catalog.js` · `entitlements.js` · `acquisition.js` · `auth.js` (dev only) · `ratelimit.js` · `utm.js` |
| `web/` | Landing, kit offer page, and app, using the original recovered logo and brand tokens |
| `products/creator-launch-kit/` | The paid deliverable (5 files) |
| `supabase/migrations/` | The dedicated SmokeSesh schema with RLS (not applied) |
| `test/` | Unit, HTTP end-to-end, security, accessibility and RLS tests |
| `marketing/` | Drafts: 2 organic posts, an ad script, a co-hosted event, 5 prospect routes, cross-promo. **No sends.** |
| `docs/` | Inventory, technical notes, market comparisons, streaming cost estimate, approvals, screenshots |
| `recovered/` | The untouched archive: Framer source (credentials redacted) and owner package v1 |

## Rules this repo enforces
- Separate brand, database, credentials, billing and customers. Never the CLEAN SOCIAL or SoCleanSocial project. A test scans for cross-project secrets.
- No fake users, viewers, metrics or sales.
- No promotion of controlled substances, nicotine or gambling.
- Safety and accessibility are never paywalled.
- No spending, publishing, DNS changes or customer charges without owner approval. See `docs/APPROVALS.md`.
