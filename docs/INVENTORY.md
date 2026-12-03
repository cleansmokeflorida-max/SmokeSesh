# SmokeSesh inventory and audit (Day 0, 2026-12-03)

## 1. What was recovered
| Item | Status | Where |
|---|---|---|
| Framer code components (4 files, 240 KB) | Recovered byte-exact, with cross-project credentials redacted | `recovered/framer/` (see MANIFEST.md) |
| Owner's SmokeSesh package v1 (brief, starter landing page, pricing math, tests) | Imported verbatim | `recovered/starter-package-v1/` |
| Earlier BLACKWELL membership prototype (this repo, v0.1.x) | Kept | `src/`, `test/` |
| Framer canvas layout, image assets on framerusercontent.com | **Not recovered**: the container's network blocks framer.com, framerusercontent.com and *.framer.app (proxy 403) | Framer project |
| Handoff ZIPs (SmokeSesh-Claude-Handoff.zip, SmokeSesh-Claude-Package-v2.zip, SmokeSesh_ChatRoom_Handoff_v0.5.zip), README(1).md, CLAUDE_HANDOFF.md, `sql/001_smokesesh_chat.sql`, `frontend/chatApi.ts` | **Missing**: not in the package or in Framer | Owner's ChatGPT file library or original device |
| Schema and data of the `ss_*` tables | **Intentionally not touched**: they live in the CLEAN SOCIAL Supabase project | CLEAN SOCIAL project |
| Owned domain | None verified | none |

## 2. The original platform (from the source)
**Brand tokens:** gold `#E2B565`, muted `#B5AAA0`, ink `#F9F5EC`, line `#352C21`, surface `#11100F`, bg `#060606`, plus the gold gradient button `#F7DF9F → #D49D40 → #A66D26`.
The header and hero logos are embedded WebP data URIs, and there is an SVG flame emblem and an SVG gold robot guide.

**Layout:** gold header nav (Home, Live, Feed, Creators, Store), with a left sidebar (profile, nav, community topics, SmokeSesh+ promo), a central page, a right chat rail, and a guide-plus-leaderboard rail.

**Pages (16):** Discover (home), Community, Live, Watch, Feed, Reels, Bots, Rooms, Room, Games, Leaderboard, Studio, Profile, Store, Creators/Creator, CNasty (Founding Father profile).

| Feature | Storage in the original | Real multi-user? |
|---|---|---|
| Rooms, messages, replies, pins, polls, reactions, media attachments | localStorage `smokesesh_framer_preview_v1` and IndexedDB `smokesesh_local_media_v1` | No (this browser only) |
| My Clips and Reels library (YouTube, Twitch and file clips) | localStorage `smokesesh_clip_library_v1` and IndexedDB | No |
| Demo bots posting in rooms and on video comments | local timers, labeled `BOT · DEMO` | No (simulated, labeled) |
| Scripted guide ("Sesh Guide", 500 profiles) | local scripted answers, labeled | No |
| Party games (Would You Rather, trivia and others) | local | No |
| Studio camera and screen preview | getUserMedia and getDisplayMedia, local only | No broadcast |
| Live page | official Twitch player embeds of third-party creators | Third-party streams |
| Auth, profiles, member chat, presence, member feed, bot registry (10,000 labeled), SmokenTell trivia RPCs, creator claim requests | Supabase tables `ss_profiles`, `ss_rooms`, `ss_messages`, `ss_presence_sessions`, `ss_user_posts`, `ss_bot_registry`, `ss_creator_claim_requests`, and RPCs `ss_smokentell_*` | Yes, but **in the CLEAN SOCIAL project** |

## 3. Findings that change the plan
1. **Database separation violation (critical).** The original SmokeSesh reads and writes real accounts in SoCleanSocial's Supabase project.
   - The new build must use a dedicated SmokeSesh project, which needs owner approval.
   - Existing `ss_*` rows contain real user accounts and emails, so moving them needs owner approval plus a user-notice and privacy review.
   - Nothing was exported or modified.
2. **"VERIFIED ACCOUNT" overclaims.** The member feed labels every signed-in poster "VERIFIED ACCOUNT", but sign-in alone does not verify identity. The new build says **MEMBER**.
3. **Synthetic activity.** Bots, sample leaderboard names (JayStreamz and others), sample room member counts and "CONCEPT" stream cards are labeled in the original. The new build seeds **no** fake members, counts or scores.
4. **Third-party likeness.** The "Trending creators" strip uses real creators' names and Wikimedia photos (Kai Cenat, xQc, IShowSpeed and others) next to SmokeSesh branding.
   - Linking to official channels is fine, but photos beside the brand can imply endorsement.
   - The new build uses text links only, pending a rights review.
5. **Policy review.** A "🍃 SmokeTalks" topic and smoke/leaf visual effects can read as cannabis-coded, and the brief says not to promote controlled substances.
   - The new build keeps the SmokeSesh brand name but drops cannabis-coded topics and imagery.
   - Archived files are left untouched.
6. **Reserved profiles** (C Nasty "The Founding Father", LV.DON, BUDDAH) are previews with no verified identity. The new build keeps claim-by-review, with no automatic grants.

## 4. Repository visibility (resolved 2026-12-03)
GitHub reports `cleansmokeflorida-max/SmokeSesh`, `Blackwell-HQ`, `MeGoShowDj` and `SoCleanSocial` as **public**. The owner's brief asked for private repositories, and the session proxy refuses repository-settings writes. The owner then decided: **"Keep them public it's fine."**

Consequences:
- Pushing is allowed.
- Secrets, customer data and unredacted recovered credentials must never be committed.
- Recovered Framer files keep CLEAN SOCIAL values redacted; the byte-exact originals stay in Framer.
- `test/security.test.js` scans every commit candidate.
