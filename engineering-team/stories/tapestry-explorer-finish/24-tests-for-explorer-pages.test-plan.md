# Test Plan: Story 24, Tests for Explorer pages without test coverage

**Story:** `engineering-team/stories/tapestry-explorer-finish/24-tests-for-explorer-pages.md`
**Date:** 2027-01-01
**Status:** In progress

## Coverage map

| Criterion | Suite | What it checks |
|---|---|---|
| AC1, AC5 | `test/tapestry-explorer-findings.test.js` | Findings frame, reading/failed/retry/gate, unjudged/tight/broken verdicts, mode line, Check again, `BrokenEnds` rule ordering and all three end forms, worst data (120-char unbroken name, 120 ends, 7-figure counts), `WeftPanel` off/unseeded/seeded/partial/link, `DemoPanel` off/on, 3 tries including batch cleanup and leftover note, Break it/Repair, `aria-disabled` while sending, `role="alert"` on saved, `ChangeFailure` on refusal, `check-wire` refresh |
| AC2, AC5 | `test/tapestry-explorer-wefts.test.js` | Wefts reading/failed/retry/gate/off/unseeded, owner (`mayLoad: true`) vs admin (`mayLoad: false`), 5 named sections, empty vs populated groups, worst data, tapestry/local/weft/warp export busy/done/error and refresh, Load dialog validation/dry-run/tight/not-tight/50-end cap/optional preview fields/confirm/refusal/refresh |
| AC3, AC5 | `test/tapestry-explorer-health-audit-page.test.js` | All 4 sub-tab routes, single `h1`, named `nav` with 4 links and `aria-current="page"`, switching tabs, unknown sub-path redirect preserving query, 4 tapestry placeholders with nested lists and long tapestry name, tapestry not-found, graph failure with retry |
| AC4, AC5 | `test/tapestry-explorer-start.test.js` | `/explorer` GET `setup-status` once, reading status line, redirects to `/explorer/setup` for `blank`/`starting`/`configured && !installed`, redirects to `/explorer/concepts` otherwise including HTTP 500 and network failure |
| AC6 | All 4 + `test/registry.js` | Registered in `test/registry.js`; each suite verified to fail when the corresponding page behaviour is deliberately broken and then passes on the unmodified source |

## Checks only a browser can verify
- Visual layout, contrast, scrolling, and narrow-width behaviour (handled by subsequent layout work).
- Real file selection and download behaviour in browsers.
- Actual server-side Cypher and check-wire execution (covered by stack-backed e2e suites when a stack is running).
