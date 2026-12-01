# A Tester's throwaway fix was run only against its own suite, so a suite an acceptance criterion names failed first in Implementation

**Id:** 2026-12-01-tester-fix-probe-own-suite-only
**Type:** meta
**Opened:** 2026-12-01 (owner-assistant #8 review, harness friction)
**Status:** OPEN
**Done:** —

At Test Design for owner-assistant #8, the Tester checked the new tests against a throwaway fix and its mutants, running only the new suite. AC-6 also named the appearance suites, and the fix's stylesheet change failed three of them (OPEN.md row `2026-12-01-appearance-suites-freeze-stylesheet`). Implementation found it, and the story went back to Test Design for an amendment and an owner decision.

Workflow 3 has no mutant or throwaway-fix step at all. Trying a fix is the Tester's own practice, so nothing says which suites that try should cover.

Fix shape: one line in `engineering-team/workflows/3-test-design.md` (or `roles/tester.md`): when the Tester tries a throwaway fix, run it against every suite an acceptance criterion names, not only the new one. It is a harness-definition path, so the change owes a CHANGELOG row.

**Pointer:** `engineering-team/reviews/owner-assistant/8-let-setup-reach-the-owners-own-assistant-offer.md` (harness friction); the story's Deviations; the test plan's § Amendment.
