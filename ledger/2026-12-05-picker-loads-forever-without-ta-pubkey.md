# The Tapestries concept picker shows "Loading concepts…" forever when the Tapestry Assistant's pubkey cannot be read

**Id:** 2026-12-05-picker-loads-forever-without-ta-pubkey
**Type:** bug
**Opened:** 2026-12-05 (review of the concept-picker hang hotfix, commit `84738aaad`)
**Status:** OPEN
**Done:** —

`ui/src/pages/tapestries/useConceptOptions.js` starts with `conceptsLoading` true and its effect returns early while `taPubkey` is unset. When `GET /api/assistant/pubkey` fails, `taPubkey` never arrives, so the create page stays on "Loading concepts…" with no error (reviewer's browser probe: loading shown, error not shown). Not introduced by the hotfix; the hook has behaved this way since it was written.

Fix shape: have `ConfigContext` expose that the pubkey read failed, and let the hook report an error and clear loading in that case; add a browser test that fails the pubkey read.

**Pointer:** engineering-team/reviews/tapestries/concept-picker-hang-hotfix-2026-12-05.md, non-blocking 3
