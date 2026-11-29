# The Tester's Phase 3 census can miss existing sentinels that pin the shapes a story changes, so their re-aims land in Phase 4

**Id:** 2026-11-29-tester-census-misses-old-sentinels
**Type:** meta
**Opened:** 2026-11-29 (story `owner-assistant` #2, Loom G5.9.b; its review, harness friction 1)
**Status:** OPEN
**Done:** —

Story `owner-assistant` #2 renamed what two readers hand on: the identification-tags page's `targetPubkey` became `user.ownAssistantPubkey`, and the attention hub handed the Trusted Content check `assistantPubkey: workPubkey`. Two older suites pinned the old shapes in source: `test/assistant-identification-tags-page.test.js` S2 and `test/assistant-shared-categories.test.js` S4. The Tester's Phase 3 census did not find them, and the test plan said "No existing suite is re-aimed". They failed only when the Implementer ran the gate. The re-aims then landed in Phase 4 as their own commit (`d23726fd3`), where `engineering-team/templates/adr.md:37` puts them in Phase 3.

What would have found them: before writing the plan, grep `test/` for each literal shape the ADR changes (field names, argument shapes, function names, answer strings), and list every hit in the plan as "re-aimed" or "unaffected, because …". The round-1 Tester did this for the review's fixes (no re-aim needed: `test/setup-create-account.test.js` S1 and S2 still hold).

Fix shape: one census step in `engineering-team/workflows/3-test-design.md` and the test-plan template's "Where the tests live" section. Both are harness-definition paths, so the change owes a CHANGELOG row.

**Pointer:** `engineering-team/reviews/owner-assistant/2-mint-the-owners-own-tapestry-assistant-and-route-the-owner-to-it.md` § Harness friction 1; commit `d23726fd3`.
