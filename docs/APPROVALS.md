# Owner approval requests — SmokeSesh

Nothing below has been done. Each item waits for the owner's explicit yes.

| # | Request | Why | Cost | Status |
|---|---|---|---|---|
| 1 | Create a **dedicated SmokeSesh Supabase project** and apply `supabase/migrations/0001_smokesesh_core.sql` | The original Framer build stores SmokeSesh data in the CLEAN SOCIAL project, which breaks separation. The new schema is tested locally (47 RLS checks) | Supabase free tier to start; paid only if usage grows | pending |
| 2 | **Migrate `ss_*` tables out of CLEAN SOCIAL** into the dedicated project | Separate databases, customers and analytics per brand | Time only | pending (needs #1) |
| 3 | Open a **SmokeSesh-only Stripe account** (or approved equivalent) and give test keys through the environment's secret settings, never in chat or code | Needed for real checkout. Today's billing is a test-mode simulation | Processor fees per sale only | pending |
| 4 | Approve **publishing the Creator launch kit** at $19, with the 14-day refund policy as written | First paid pilot; no infrastructure needed | $0 upfront | pending |
| 5 | Approve **posting the two organic drafts** and **contacting the five prospect routes** in `marketing/` | Organic acquisition; no paid ads | $0 | pending |
| 6 | Approve a **preview host** (for example a free static/Node host) for the local preview | Lets creators try it. Will not replace any existing site | $0 tier | pending |
| 7 | Confirm the **MEGOSHOWDJ public URL** for cross-promotion | No verified URL exists, so the link stays disabled until confirmed | $0 | pending |
| 8 | **Streaming cap** (see `STREAMING_COST_ESTIMATE.md`) | Deferred until Creator Studio has paying users | Suggested ≤$50/month cap | deferred |
| 9 | **Rights to the creator likenesses** in the original Framer build | Third-party creator images were found; they are not used in the new UI | — | pending |

Resolved: repository visibility. On 2026-12-03 the owner said "Keep them public it's fine". Repositories stay public, and no secrets are ever committed (enforced by `test/security.test.js`).
