# Cross-promotion plan (SmokeSesh ↔ other BLACKWELL businesses)

Format: `utm_source=<origin>`, `utm_medium=referral`, `utm_campaign=blackwell_<origin>_<test>`. Links are generated with `src/utm.js#crossPromoLink`, which labels each one with source → target and adds "Sponsored" or "Affiliate link" when that applies.

| Placement | Link | Label | Status |
|---|---|---|---|
| SmokeSesh landing → SoCleanSocial | `https://socleansocial.com/?utm_source=smokesesh&utm_medium=referral&utm_campaign=blackwell_smokesesh_footer_family` | smokesesh → socleansocial · separate business | in preview (not published) |
| SmokeSesh landing → MEGOSHOWDJ | disabled until the owner verifies the URL | smokesesh → megoshowdj · separate business | blocked (approval #7) |
| Co-hosted event (see `CO_HOSTED_EVENT.md`) | one link per brand with its own campaign id | labeled per brand | draft |

Rules:
- No silent redirects.
- No shared customer lists.
- No merged analytics.
- Each brand counts only its own orders. A referred order is attributed once, to the brand that took the payment.
