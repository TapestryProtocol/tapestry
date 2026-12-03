# BIBLE's API reference has no `/api/publish-policy`, and ADR `event-tagging/0002` still reads as the current fail-open design

**Id:** 2026-12-03-publish-policy-missing-from-bible
**Type:** docs
**Opened:** 2026-12-03 (publish-switch book close)
**Status:** OPEN
**Done:** —

The publish-switch book rewrote the operator and developer docs (`docs/CONFIGURATION.md`, `docs/DEVELOPMENT.md`, `OPERATIONS.md` § 9.0, `deploy/RUNBOOK.md`) and `src/api/openapi.yaml`, but not BIBLE or the ADR it superseded in part. Three decisions:

- **BIBLE's API tables.** BIBLE lists the router routes (`router-toggle`, `router-restart`, BIBLE.md:596–600) and `/api/settings` (`:669–671`) but has no row for `GET`/`PUT /api/publish-policy`. Its router rows don't say a build obeys local-only (`pausedByLocalOnly`), and its `/api/settings` rows don't say `publishPolicy` is refused for everyone. Decide whether BIBLE should carry them (it does carry comparable owner-only routes).
- **ADR `event-tagging/0002` has no back-pointer.** ADR `publish-switch/0001` says it "supersedes in part" event-tagging/0002 (the fail-open, once-per-page browser read, and "a user-facing toggle is out of scope"), but `engineering-team/decisions/event-tagging/0002-global-publish-gate.md` has no "Superseded in part by" line, so it still reads as current. The same edit could fix the stale "no server external publish exists" sentence that `assistant-profile` audit § 6 item 16 carries.
- **OPEN.md row 252's premise has changed.** It says "the guard fails open, so nothing looks wrong". The browser now fails closed, and `docs/DEVELOPMENT.md` now leads with the switch, but the compose-overlay problem the row describes still stands. Worth a dated note on the row.

**Pointer:** `engineering-team/decisions/done/publish-switch/0001-the-owners-switch-lives-in-settings-json.md` (header and Consequences); `engineering-team/audits/publish-switch/audit.md` § 6.
