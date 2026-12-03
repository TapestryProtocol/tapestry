# Small edges the publish-switch reviews left open: an answer with no `localOnly`, two undocumented routes, three test gaps and some unpinned copy

**Id:** 2026-12-03-publish-switch-review-small-edges
**Type:** cleanup
**Opened:** 2026-12-03 (publish-switch book close; the non-blocking notes of reviews #1 and #2 the owner left for later)
**Status:** OPEN
**Done:** —

None blocks anything; each is a fix for the next touch of its file.

**Code**
- **`publish-signed-kind10040` answers 500 with no `localOnly`** while local-only with no `BRAINSTORM_RELAY_URL`: the script exits 0 without a `✅` line, so `src/api/export/nip85/commands/publish-signed-kind10040.js:143–156` answers "success unclear", with the note only inside `details`. Rare, since Docker instances always set the URL. Fix: treat the note as success, or add `localOnly`/`note` on that branch (review #2, non-blocking 5).
- **`kind10040.js` reads the policy after spawning the child** (`:226–231`), not "when the request arrives" (ADR 0002 § 4). The child reads its own at start, so the window is negligible (review #2, non-blocking 7).
- **`applyPublishPolicy` passes `cloneState(state)` as `prev`** (`src/api/strfry/routerConfig.js`), so a rejected re-apply's rollback would write `router-state.json` with identical content, though ADR 0002 § 2 says this path never writes it (review #2, non-blocking 8).
- **The Relays page's paused notes start hidden** until the switch's first read succeeds. If that read fails, `RelaySettings` never learns the policy, and a local-only instance's router and sync sections show no paused note.
- Two import lines from `./PublishOutsideSwitch` in `RelaySettings.jsx:6–7` could be one (review #2, non-blocking 3).

**API reference**
- `src/api/openapi.yaml` documents `localOnly`/`note` on `/api/create-and-publish-kind10040` only. `/api/publish-signed-kind10040` and `/api/publish-kind10040-event` aren't in the document at all, a gap that predates this book (review #2, non-blocking 4).

**Tests**
- **Restore has no local-only test.** AC-2 names it; its path is the same `applyConfig`. Add a restore case to R4 (review #2, non-blocking 6).
- **The `.mjs` publisher's relay narrowing** is pinned only by a source sentinel (K5) (review #2, non-blocking 6).
- **The free-slot checks pass vacuously** if the status step returns no body: `if (status.body && status.body.active)` at `test/publish-switch-uploads.test.js:409` (S2) and `:427` (S3). Assert `status.body && status.body.active === false` (review #2 round 2, non-blocking 2).
- **No test covers the switch's failed first read** (`loadFailedPrefix`).
- **The test plan's S3 line still says `409`** (`engineering-team/stories/done/publish-switch/2-router-and-syncs-obey.test-plan.md:36`). Its "Round 2" section supersedes it, but the line has no inline "replaced by" marker as the ADR's has (review #2 round 2, non-blocking 1).

**Copy no ADR pinned** (review #1 non-blocking 2, round 2 D)
- `PUBLISH_OUTSIDE_COPY.loadFailedPrefix`, and `readReason`'s fallback to `body.message`, in `ui/src/pages/settings/PublishOutsideSwitch.jsx`.
- The "this instance's publish setting couldn't be read" wording in `ui/src/pages/concepts/ConceptDetail.jsx:129–134` and `ui/src/pages/grapevine/TreasureMapRelayPresence.jsx:184–187`.
- "No BRAINSTORM_RELAY_URL is configured, so the event was sent nowhere." in `bin/brainstorm-create-and-publish-kind10040.js` and `src/algos/nip85/publish_nip85_10040.mjs` (ADR 0002 § 4 names only the note).

Record them in an ADR or test plan so a test reads them word for word, or leave them as designed error states.

**Pointer:** `engineering-team/reviews/done/publish-switch/1-owner-publish-switch.md` (round 1 non-blocking 2; round 2 D); `engineering-team/reviews/done/publish-switch/2-router-and-syncs-obey.md` (round 1 non-blocking 3–8; round 2 non-blocking 1–2); `engineering-team/audits/publish-switch/audit.md` § 6.
