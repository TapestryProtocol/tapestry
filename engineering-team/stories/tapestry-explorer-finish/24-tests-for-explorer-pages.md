# Story 24: Tests for Explorer pages without test coverage

**Status:** In progress
**Created:** 2027-01-01
**Type:** Test coverage

## Background
Four areas of the Explorer have no stack-free suite covering their page files: Findings (`FindingsPage.jsx`, `BrokenEnds.jsx`, `WeftPanel.jsx`, `DemoPanel.jsx`), Wefts (`WeftsPage.jsx` and `ui/src/pages/tapestries/WeftFiles.jsx`), the Health Audit frame (`HealthAuditPage.jsx`), and the Explorer front door (`ExplorerStart.jsx`). Adding behaviour-focused suites for them before changing their markup ensures every state, link, server call, keyboard control, heading, and status announcement stays intact.

## User-facing description
As a maintainer, I want stack-free tests for Findings, Wefts, Health Audit's frame, and the Explorer start redirect so that upcoming layout and styling changes cannot silently drop behaviour or content.

## Acceptance criteria
- [ ] AC1: `test/tapestry-explorer-findings.test.js` covers `FindingsPage.jsx`, `BrokenEnds.jsx`, `WeftPanel.jsx`, and `DemoPanel.jsx` across reading, failed and retry, unjudged, tight, broken, refusal gate, numeric rule sorting, all three broken-end shapes, worst data (120-character unbroken names, 100+ ends, seven-figure counts), wefts off/unseeded/seeded/partial, and demo try/break/repair flows.
- [ ] AC2: `test/tapestry-explorer-wefts.test.js` covers `WeftsPage.jsx` and `ui/src/pages/tapestries/WeftFiles.jsx` across reading, failed and retry, refusal gate, off, unseeded, owner versus admin views, empty and populated groups, worst data, export flows (tapestry, local, weft, warp, busy, success, error), and the load dialog (invalid choice, tight preview, not-tight preview with broken-end cap, optional preview details, confirm, cancel, refusal, and list refresh).
- [ ] AC3: `test/tapestry-explorer-health-audit-page.test.js` covers `HealthAuditPage.jsx` across all four whole-graph sub-tab routes, active link marking, tab navigation, unknown sub-path redirect preserving query, all four tapestry placeholders (including 120-character unbroken tapestry name), tapestry not-found, and graph failure with retry.
- [ ] AC4: `test/tapestry-explorer-start.test.js` covers `ExplorerStart.jsx` for the reading status announcement, redirects to Set up when setup is needed, and redirects to Concepts otherwise (including failed status reads).
- [ ] AC5: Every test queries by role, accessible name, heading, link `href`, or words imported from `src/lib/explorerWords.js` (inline words only where `WeftFiles.jsx` defines them inline), with no assertions on `explorer-*` CSS class names or wrapper counts, and no assertions pinning known defects.
- [ ] AC6: All four suites are registered in `test/registry.js` and are seen to fail against deliberately broken copies of the page files before passing on the unmodified tree. No file under `ui/` or `src/` is changed.

## Concepts touched
None.

## Out of scope
- Any change to page markup, styling, words, or server code.
- End-to-end tests that require a running database or Docker.
- `TemporaryFileControls.jsx`.

## Open questions
None.

## Linked artifacts
- Test plan: [`24-tests-for-explorer-pages.test-plan.md`](./24-tests-for-explorer-pages.test-plan.md)
