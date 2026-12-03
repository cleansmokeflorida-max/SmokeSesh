# SmokeSesh technical notes

## Architecture (preview)
- **Runtime:** Node 20+ with zero npm dependencies. `src/server.js` serves `web/` and a JSON API on `127.0.0.1:3000`.
- **State:** in memory (`CommunityService`, `TestModeBilling`, `AcquisitionEngine`). Production moves state to the dedicated Supabase project, using the schema in `supabase/migrations/0001_smokesesh_core.sql`.
- **Auth (preview):** `DevAuth` issues HMAC-SHA256 signed tokens with a 12 h expiry. Sign-in asks only for a display name and a 13+ confirmation, never an email or password. Production uses Supabase Auth in the dedicated project.
- **Realtime:** server-sent events at `GET /api/rooms/:id/stream`. The client reads them with `fetch`, so the token goes in the `Authorization` header and never in a URL. Fan-out skips viewers who blocked the author or who lost read access (for example, after a ban). Production equivalent: Supabase Realtime with RLS.
- **Billing (test mode):** `TestModeBilling` models a processor.
  - Sessions are `cs_test_…`; webhooks are signed `t=<ts>,v1=<hmac>` with 5-minute tolerance and `livemode:false` required.
  - An idempotency map stands in for the `billing_events` unique key in the database.
  - The ledger holds `ch_test_`/`re_test_` entries.
  - `POST /api/test-mode/simulate` stands in for the processor and is available only when `testMode` is true.

## API
| Method | Path | Auth | Notes |
|---|---|---|---|
| GET | `/api/health`, `/api/catalog` | — | `liveBilling:false` |
| POST | `/api/auth/dev-login` | — | `{displayName, ageConfirmed:true}` |
| GET | `/api/me`, `/api/entitlements` | ✓ | Free features are always included |
| GET/POST | `/api/rooms` | ✓ | Create needs `{name, visibility}` (5 rooms per hour) |
| POST | `/api/rooms/:id/join` · `/leave` | ✓ | Private room → 403 without an accepted invitation |
| GET/POST | `/api/rooms/:id/messages` | ✓ | 429 with `Retry-After` when rate-limited |
| GET | `/api/rooms/:id/stream` | ✓ | SSE |
| POST | `/api/rooms/:id/invites` · GET/POST `/api/invites[/:id]` | ✓ | Invitee must answer `{accept:true\|false}` |
| POST | `/api/blocks` · DELETE `/api/blocks/:id` · POST `/api/reports` | ✓ | Free |
| GET/POST | `/api/rooms/:id/reports` · `/moderation` · `/moderation-log` · `/moderators` · `/settings` | mod/owner | 402 for premium settings without Creator Studio |
| POST | `/api/checkout` | ✓ | `{tier, interval}` or `{productId}`; plus `promoCode` or `referralCode`, and `landingUrl` for UTM |
| POST | `/api/test-mode/simulate` | ✓ | `succeeded`, `failed`, `canceled` or `refunded` (own sessions only) |
| POST | `/api/webhooks/billing` | signature | Header `x-smokesesh-signature` |
| POST | `/api/subscription/cancel` · `/resume` | ✓ | Cancel at period end |
| GET | `/api/downloads/creator-launch-kit/:file` | entitlement | Allow-listed file names only |
| GET | `/api/admin/metrics` | `x-admin-token` | Disabled unless `SMOKESESH_ADMIN_TOKEN` is set |

## Security controls
- **CSP:**
  - `default-src 'self'` with no `unsafe-inline` or `unsafe-eval`.
  - `frame-ancestors 'none'`.
  - `nosniff`, a strict referrer policy, and a permissions policy denying camera, microphone and geolocation.
- **Request handling:**
  - 64 KB body limit, drained cleanly with a 413.
  - JSON-only content type (415 otherwise).
  - 500s return a generic message.
- **Input safety:**
  - All client rendering uses `textContent`; innerHTML-style APIs are banned by a test.
  - Control and bidi-override characters are stripped from names and messages.
- **Downloads:** allow-listed file names only; path traversal returns 404.
- **Secrets:** a scan runs over every file (Supabase URLs and keys, JWTs, Stripe, Shopify, GitHub, OpenAI and AWS keys, private keys). A separate test forbids references to the CLEAN SOCIAL project ref.
- **Database:**
  - RLS on every table.
  - `security definer` helpers with a fixed `search_path`.
  - Billing tables are read-own-only; `billing_events` has no client access at all.
  - Rate limits, mutes, blocked terms and premium gates are enforced in triggers.

## Known limitations (honest)
- In-memory state resets on restart. Single process; no horizontal scaling.
- `DevAuth` is for the preview only.
- Test mode never contacts a processor. Live billing needs approval #3 and a real Stripe integration (backlog SS-14).
- Not yet ported from the original Framer build: reels, discovery, polls and guide demos (SS-17).
