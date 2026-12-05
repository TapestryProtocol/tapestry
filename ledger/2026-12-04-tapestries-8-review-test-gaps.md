# Story tapestries #8 passed review with three test gaps and two small tidy-ups left open

**Id:** 2026-12-04-tapestries-8-review-test-gaps
**Type:** cleanup
**Opened:** 2026-12-04 (tapestries #8 review, book graph-only-concepts-in-tapestries)
**Status:** OPEN
**Done:** —

From the review of `tapestries` #8 (PASS). The code is right in each place; the tests or docs do not pin it.

- **AC3's last clause has no kept assertion.** "Its per-concept detail views open" is not asserted in `tests/brainstorm/tapestry-graph-only-concepts.spec.js` G3 (`:202–212`); a reviewer probe showed it holds. Add a click on the member and an assertion that its Overview opens without the "Not in the graph" notice.
- **Two fixtures cannot tell right from wrong** in `test/graph-only-concepts-in-tapestries.test.js`. P3's key-form needle equals the lower-cased label form, so dropping `oKeys` from the search text still passes. Every fixture has `oSlugs.singular` equal to its d-tag, so deriving `conceptGraphSlug` from the d-tag passes P1 and P9. Add a fixture whose key differs from its label, and one whose `oSlugs.singular` differs from its d-tag (the live `nostr-event-tag` case).
- **The test plan's browser command needs `--workers=1` on this 8 GiB machine**: default workers gave 24 page-load timeouts of 45 while another session's gate ran; one worker gave 45 of 45 (`8-graph-only-concepts-in-tapestries.test-plan.md`, "How to run").
- **`src/api/openapi.yaml`**: the `/api/concept-graph/concept-headers` entry sits directly under the `# Calculation History` banner comment. Move it above the banner.

**Pointer:** engineering-team/reviews/done/tapestries/8-graph-only-concepts-in-tapestries.md, non-blocking 2, 3, 7 and harness friction 3
