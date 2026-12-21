# An ADR's file list left out the operator and developer docs that described the behavior it changed, so they shipped contradicting the code

**Id:** 2026-12-03-adr-file-list-misses-docs
**Type:** meta
**Opened:** 2026-12-03 (publish-switch book close, retro; publish-switch #1 review round 1, blocking 1)
**Status:** OPEN
**Done:** —

**What was seen.** ADR `publish-switch/0001` changed the publish policy's read order and turned the browser from fail-open to fail-closed. Its Implementation notes listed every code file but no doc, so the Implementer followed it exactly and left seven passages saying the opposite: `docs/CONFIGURATION.md` (read order, "fails open"), `docs/DEVELOPMENT.md`, `OPERATIONS.md` § 9.0 and `deploy/RUNBOOK.md:25`. The dangerous one was DEVELOPMENT.md: on a box where the owner's switch had been used, a developer following it would set the environment variable, believe their dev key was kept off public relays, and publish to them. The review blocked on it, and round 1's fix rewrote the passages.

Story 2's ADR learned from it and named its docs ("drop the 'Not yet' lines"), so the lesson held within this book. Nothing in the harness carries it to the next one.

**Fix shape.** One line in `engineering-team/templates/adr.md` § Implementation notes: "Docs: `git grep` the names this ADR changes (env variables, routes, settings keys, behavior words such as 'fails open') across `docs/`, `OPERATIONS.md`, `BIBLE.md` and `deploy/`, and list each passage to update, or say none." A harness-definition path, so the change owes a CHANGELOG row.

**Recurred 2026-12-20 (book `node-reduction-checklist`, audit § 7 F2 and F9).** ADR `node-reduction/0001`'s Implementation notes named the catalog but not two more docs that a new operation changes. One was `clients/cli/skill/SKILL.md`, which must name every catalog operation or `help-matches-answers` HM23 fails. The Implementer found that one red and logged a deviation. The other was `docs/STACK.md`'s built-count line, which no suite reads, so it shipped stale (row `2026-12-13-stack-md-built-count-unchecked`). For an ADR that adds an operation, the fix shape's grep would be for the operation count and the catalog's name, across `docs/` and `clients/`.

**Ports to Direction mode:** yes. A design judge can only check the list it is given.

**Pointer:** `engineering-team/reviews/done/publish-switch/1-owner-publish-switch.md` round 1 § Blocking 1; commit `db67f7f16`; `engineering-team/audits/publish-switch/audit.md` § 7.
