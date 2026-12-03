# SmokeSesh test results

**Run:** 2026-12-03 · Node v22.23.5 · PostgreSQL 16.15 (local, throwaway cluster) · Chromium via Playwright
**Command:** `npm test` → **46 tests, 46 pass, 0 fail, 0 skipped** (≈1.1 s)

## Owner acceptance tests (from CLAUDE.md)
| Acceptance test | Evidence | Result |
|---|---|---|
| Two-device authenticated chat | `http.test.js` #28 (two tokens, two SSE streams, both directions) + browser check (desktop context and iPhone 13 context) | ✅ pass |
| Private room denied for non-member | `community.test.js` #19–20, `http.test.js` #29 (GET/POST/join/stream all 403, room hidden), RLS checks | ✅ pass |
| Blocked user and report behavior | `community.test.js` #22–23, `http.test.js` #30, browser report dialog, RLS checks | ✅ pass |
| Spam rate limit | `community.test.js` #24 (5 per 10 s per room, duplicate guard), `http.test.js` #30 (429 + Retry-After), RLS trigger check | ✅ pass |
| No cross-project secrets | `security.test.js` #36–38 (pattern scan of every file; no CLEAN SOCIAL ref in code) | ✅ pass |
| Accessible controls | `accessibility.test.js` #1–6 (lang, labels, alt text, single h1, WCAG AA contrast, 44 px targets, focus, reduced motion) + browser skip-link check | ✅ pass |
| Failed, canceled and refunded checkout, and entitlement revocation | `billing.test.js` #9–11, #13–15; `http.test.js` #31 (download 403 → 200 → 403 after refund); browser declined → success → refund | ✅ pass |
| Duplicate webhook delivery | `billing.test.js` #11, `http.test.js` #33 (replay → `duplicate:true`, one ledger charge), RLS unique-key check | ✅ pass |
| Streaming tests | — | ⏸ deferred (no authorized infrastructure) |

## Database row-level security (test/rls.test.js)
**47 checks passed** on PostgreSQL 16.15, run as owner, member, non-member, invitee, banned user, `anon` and `service_role`. Highlights:
- Non-member can't see, read, post to or join a private room.
- A pending invitation grants nothing. Only the invitee can accept, and only once.
- Users can't post as someone else, self-join as owner, or edit moderation flags.
- The 6th message in 10 s, and duplicates, are rejected by a trigger.
- A blocked author is hidden from the blocker only. Reports are visible only to the reporter and moderators.
- A banned user can't read or rejoin. The room owner can't be moderated.
- Slow mode and a second moderator need Creator Studio, checked in the database.
- Clients can't write orders or entitlements, or read `billing_events`. Duplicate event ids are rejected.
- Anonymous visitors have no table access.

## Browser check (scripts/browser-check.mjs)
```json
{ "consoleErrors": [], "checks": { "weeklyToggle": true, "mobileNoHorizontalScroll": true, "realtimeBtoA": true,
  "realtimeAtoB": true, "reportFromPhone": true, "declinedNoAccess": true,
  "kitDownload": "smokesesh-01-room-launch-checklist.md", "refundRemovesDownload": true, "skipLinkFirstTab": true } }
```
Screenshots: `docs/screenshots/landing-desktop.png`, `landing-mobile.png`, `kit-desktop.png`, `app-mobile-chat.png`, `app-desktop-after-purchase.png`.

## Defects found and fixed during this run
1. The server destroyed oversized uploads before replying, so clients saw a network error instead of 413. Now it drains the body and returns a clean 413.
2. The RLS suite found that `billing_events` returned 0 rows instead of denying access. Client access is now fully revoked.
3. On phones, the sticky header covered about 25% of the chat screen. It's now static under 760 px.
4. Test-side fixes: wrong leaderboard field name; the sender's own SSE echo; the security scanner matching its own pattern text.

## Full TAP summary
```
ok 1 - every page declares a language, a viewport, a title and a skip link
ok 2 - all images have alt text and intrinsic size; one h1 per page
ok 3 - every form control has a programmatic label
ok 4 - buttons have accessible names and status regions announce updates
ok 5 - brand colours meet WCAG AA contrast on the brand background
ok 6 - touch targets, visible focus and reduced motion are styled
ok 7 - catalog matches the owner starter package prices exactly
ok 8 - successful subscription checkout grants entitlements; free features always present
ok 9 - failed and canceled checkouts grant nothing
ok 10 - refund revokes the product download and the subscription
ok 11 - duplicate webhook delivery is idempotent (no double grant or double charge)
ok 12 - webhook signature, staleness and live-mode checks
ok 13 - renewal, failed renewal grace period, then lapse
ok 14 - cancel at period end keeps access until the paid period ends; plan change waits for renewal
ok 15 - processor cancellation revokes; checkout guards
ok 16 - promo and referral pricing, referral reward credit, and refund clawback
ok 17 - UTM attribution counts each paid order once by source
ok 18 - early-access drops respect the 24-hour member window
ok 19 - private room: non-member is denied reading, posting, joining and streaming
ok 20 - private room requires explicit invitation acceptance; decline and revoke keep access closed
ok 21 - public room: join, post, list; must join before posting
ok 22 - block: blocked user messages hidden from blocker in history and realtime; invites auto-declined
ok 23 - report: validation, no duplicates, auto-hide after distinct reporters, moderator review
ok 24 - spam controls: per-room rate limit, duplicate guard and recovery after the window
ok 25 - moderation: mute, ban, owner protection and audit log
ok 26 - premium moderation tools return 402 without Creator Studio; basic tools stay free
ok 27 - sign-in requires 13+ confirmation and a valid token
ok 28 - two-device authenticated chat with realtime delivery
ok 29 - private room denies a non-member over HTTP until the invitation is accepted
ok 30 - block and report over HTTP; spam rate limit returns 429 with Retry-After
ok 31 - test-mode checkout: failed, canceled, succeeded, gated download, refund revokes download
ok 32 - subscription via HTTP unlocks premium moderation (402 -> 200) and cancel keeps access
ok 33 - signed webhook endpoint: rejects bad signature, accepts valid, dedupes replay
ok 34 - security headers, CSP, body limits and JSON content-type enforcement
ok 35 - database RLS: private rooms, invitations, block/report, moderation, rate limits and billing isolation
ok 36 - no real secrets or cross-project credentials anywhere in the repository
ok 37 - SmokeSesh code never references the CLEAN SOCIAL project ref or SoCleanSocial credentials
ok 38 - recovered sources keep credentials redacted
ok 39 - .env files are ignored and only .env.example may be committed
ok 40 - web pages have no inline scripts, inline handlers or inline styles (CSP-compatible); client avoids innerHTML
ok 41 - public copy makes no fake-user, live-streaming, verified-creator or prohibited-promotion claims
ok 42 - cross-promo links use the BLACKWELL UTM format and carry labels
ok 43 - cross-promo links reject http, unknown brands, self-promotion and bad slugs
ok 44 - campaign links and attribution parsing are sanitised
ok 45 - rate limiter sliding window
ok 46 - dev auth: age gate, name validation, signature and expiry
# tests 46
# pass 46
# fail 0
# skipped 0
```

Not tested (and not claimed): live payments, production deployment, real users, streaming, email delivery.
