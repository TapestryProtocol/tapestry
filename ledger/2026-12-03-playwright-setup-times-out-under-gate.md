# Playwright's global setup times out while the full gate loads this 8 GiB machine, so no browser test runs

**Id:** 2026-12-03-playwright-setup-times-out-under-gate
**Type:** meta
**Opened:** 2026-12-03 (publish-switch book close, retro; publish-switch #2 review round 2, harness friction 1)
**Status:** OPEN
**Done:** —

**What was seen.** The round-2 Reviewer ran the browser specs while the full `npm test` was still running. `tests/global-setup.js:27` (`page.goto(baseURL, { waitUntil: 'networkidle' })`, 30 s timeout) timed out before any test ran, and the UI build alone took more than 10 minutes under the same load. Run again after the gate finished, the same command gave 14 passed. Nothing failed silently here (the run aborted loudly), but it cost a rebuild-and-rerun cycle, and a reader of the first output could take it for a broken spec.

**Fix shape.** One line where the review phase says how to run the gate (`engineering-team/README.md` → "Running and reading the test gate", or the review checklist's Playwright line): run `npm run test:playwright` or a named spec **after** `npm test` finishes, never alongside it, and build the UI before starting the gate. Optionally raise the global setup's `goto` timeout. Related, not the same: row `2026-11-05-playwright-skips-without-globalsetup` (a run without the global setup skips everything).

**Ports to Direction mode:** yes. Its Gate 4 and the completion judge run both gates on the same machine.

**Pointer:** `engineering-team/reviews/done/publish-switch/2-router-and-syncs-obey.md` round 2 § Quality gates (Playwright) and § Harness friction 1; `engineering-team/audits/publish-switch/audit.md` § 7.
