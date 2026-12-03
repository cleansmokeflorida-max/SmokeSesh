# Recovered Framer source: manifest

- **Source:** Framer project https://framer.com/projects/911AGkE6iErGlLW4QnRu (preview https://jazzed-try-758931.framer.app)
- **Retrieved:** 2026-12-03, read-only via the Framer MCP `api.files.read`. Nothing in Framer was modified.
- **Integrity:** the SHA-256 of each file read from Framer matches the hash Framer computed in the same session (byte-exact export).

## One deliberate change: cross-project credentials redacted
The originals connect to the shared Supabase project **"CLEAN SOCIAL"** (the SoCleanSocial brand's database; ref begins `tjufp`).
Owner rule: *do not reuse SoCleanSocial's database or credentials.*
So the repo copies replace exactly two strings:

- `__REDACTED_CLEAN_SOCIAL_SUPABASE_URL__` (the project URL)
- `__REDACTED_CLEAN_SOCIAL_PUBLISHABLE_KEY__` (the publishable key)

No other bytes changed. The unredacted originals remain in Framer.

| File | Original bytes | Original SHA-256 (matches Framer) | Repo copy SHA-256 | Redactions |
|---|---:|---|---|---|
| SmokeSeshDashboard.tsx | 222,947 | `96df199ef8adf1fa45e28d009d5a5572d7370660452c59cadcf3c18478652141` | `a998ea36f77e1a0173bcb2aeee20467beec4bc169cb9dddfb64941c27804bce0` | URL 1, key 1 |
| SmokeSeshLiveRooms.tsx | 12,657 | `ec231b4e8caa9d1201d8b293e8694b95476e068865ec4bfc01a4075c4eecaf55` | identical | 0 |
| SmokeSeshBotDirectory.tsx | 4,359 | `e0bed4fa929265c6563415bcba73e65b2eb8c4eceec4bcefd74fbe39c0d3f5b6` | identical | 0 |
| SmokeSeshConnection.ts | 261 | `f990de5753c9a02e9b0a26f8d65b7d11e78103dd813b61169512bc91c7c1e376` | `a0ce71b9cf90856ae3905160f888782de055e02265d571ddb7ecb79a671b038f` | URL 1, key 1 |

These files are an **archive**: they are not built or deployed from this repo. The new independent build lives in `src/`, `web/` and `supabase/`.
