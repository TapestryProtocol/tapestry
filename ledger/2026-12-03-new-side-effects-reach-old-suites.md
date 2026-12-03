# An ADR gave an existing handler a new side effect, and no phase checked the suites that already call that handler

**Id:** 2026-12-03-new-side-effects-reach-old-suites
**Type:** meta
**Opened:** 2026-12-03 (publish-switch book close, retro; publish-switch #2 review round 1, harness friction 1)
**Status:** OPEN
**Done:** —

**What was seen.** ADR `publish-switch/0002` § 2 made `handlePutPublishPolicy` (story 1's handler) start a router re-apply after it answers: read `/var/lib/brainstorm/router-state.json`, write `/etc/strfry-router-tapestry.config`, run `supervisorctl restart strfry-router`. Story 1's suite, `test/publish-switch-owner.test.js`, already called that handler for real in a child process and redirected only the settings file. The ADR's Phase-3 note kept that suite's exact-body checks ("the router re-apply is observed separately") but never asked what its PUTs now did. Neither the test plan nor the Implementer looked.

On this Mac and on CI the router's files are absent, so the re-apply failed quietly and the suite stayed green, 29/0. Where the files exist (inside the `tapestry` container, or a bare-metal install, where `docker exec tapestry npm test` is a documented practice) the review's simulation showed the suite writing an uploading router config under its temporary policy and restarting the live router three times. On a local-only instance, running the gate would briefly have opened the very uploads the story closed. The fix was a `require.cache` stub plus test E6 (ADR 0002 Amendment 1 item 2).

**Sibling, not the same row.** OPEN.md row `2026-11-29-tester-census-misses-old-sentinels` is about old suites that pin a *shape* the ADR changes, and they fail loudly. This class stays green: the old suite's assertions still hold, and the harm is a side effect on whatever machine runs it.

**Fix shape.** One census line, in `engineering-team/templates/adr.md` (Implementation notes) or `workflows/3-test-design.md`: when an ADR adds a side effect to an existing function (a write, a spawn, a restart, a network call), `git grep` the function's callers in `test/` and list each with how it is isolated from the new effect. The census step row `2026-11-29-tester-census-misses-old-sentinels` proposes could carry both. It is a harness-definition path, so the change owes a CHANGELOG row.

**Ports to Direction mode:** yes, unchanged. A gate judge reading counts would have seen 29/0 too.

**Pointer:** `engineering-team/reviews/done/publish-switch/2-router-and-syncs-obey.md` round 1 § Blocking 1 and § Harness friction 1; `engineering-team/decisions/done/publish-switch/0002-uploads-run-download-only-while-local-only.md` Amendment 1 item 2; `engineering-team/audits/publish-switch/audit.md` § 7.
