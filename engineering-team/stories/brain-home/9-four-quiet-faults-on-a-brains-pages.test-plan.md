# Test Plan: Story 9, Four quiet faults on a brain's pages

Story: `engineering-team/stories/brain-home/9-four-quiet-faults-on-a-brains-pages.md`
Date: 2026-12-30
Status: Waiting for the owners' approval

## Coverage map

QF tests live in `test/brain-pages-quiet-faults.test.js`. All nine tests are stack-free and run real providers and page components through `test/helpers/jsxRender.js` with fake `window`, `document`, `localStorage`, timers, and `fetch`.

| Criterion | Test | What it verifies |
|---|---|---|
| AC1 | QF1 | Home, Connect, Settings, and Advanced render their usual content with zero uncaught errors when `localStorage` methods throw and when the `localStorage` property getter throws. |
| AC1 | QF2 | On Settings under both blocked-storage modes, Look, Appearance, Show advanced tools, POV, and Trust scoring method all hold their updated values within the page with zero uncaught errors. |
| AC2 | QF3 | Signed-out, guest, customer, admin, and owner visits with empty storage and default server answers (`{}` and `{ showAdvancedTools: false }`) perform zero writes to `tapestry_show_advanced_*`; `readAdvancedCache` writes nothing. |
| AC2 | QF4 | Toggling the Advanced switch ON writes `'true'` once and OFF writes `'false'` once; server sync writes only when the server answer differs from stored value; pure `syncAdvancedCache` matches the same rule. |
| AC3 | QF5 | Pressing "Look again" five times after a setup-status failure while the read is pending sends one setup-status request, keeps button markup unchanged without `disabled` or `aria-disabled`, and sends a second request only after settle. |
| AC3 | QF6 | Pressing "Look again" five times after a content failure sends one `setup-status` and one `list-wefts` request, keeps ignoring presses if `list-wefts` settles while `setup-status` is still pending, and sends one more of each after both settle. |
| AC4 | QF7 | While starting, a poll read that never answers ends at 10 seconds across four cases: honours `AbortSignal`, ignores `AbortSignal`, `res.json()` hangs, and blocked storage with unknown firmware. Each shows the failed-read message with "Look again" and leaves zero active timers. |
| AC4 | QF8 | Leaving Home during the 3 second wait clears all timers and sends no further read. Leaving Home during an in-flight poll aborts the poll, clears the 10 second limit timer, and leaves `BrainModeContext.setupError` null. Unmounting `BrainModeProvider` aborts active reads and clears their limit timers. |
| AC1, AC3, AC5 | QF9 | Source guard confirming `PovContext.jsx` has no direct unguarded `localStorage.*` call and `BrainHome.jsx` keeps both "Look again" buttons unchanged. |

## Verification

All nine tests were written and run before the fixes:

```
  FAIL  QF1: Home, Connect, Settings, and Advanced render their usual content with no errors when storage throws
        Home (methods): uncaught error(s): SecurityError
  FAIL  QF2: choices made on Settings hold within the page while storage is blocked
        (methods) mount errors: SecurityError
  FAIL  QF3: a visit that changes nothing writes zero times to tapestry_show_advanced_* for every visitor role
        guest (empty prefs): expected 0 writes to tapestry_show_advanced_*, got [{"key":"tapestry_show_advanced_4444444444444444444444444444444444444444444444444444444444444444","value":"false"}]
  FAIL  QF4: toggling Advanced writes once per change, and server sync writes only when stored value differs
        expected 0 writes on mount, got [{"key":"tapestry_show_advanced_1111111111111111111111111111111111111111111111111111111111111111","value":"false"}]
  FAIL  QF5: pressing Look again five times while setup-status is out sends exactly one read, then one more after settle
        expected 1 setup-status request across 5 presses, got 5
  FAIL  QF6: pressing Look again five times after a content failure sends one read of each kind, then one more after all settle
        expected 1 setup-status call across 5 rapid presses, got 5
  FAIL  QF7: while starting, a poll read that never answers ends at 10s with the failed state and Look again
        ignores AbortSignal: must leave starting state
  FAIL  QF8: leaving Home during starting clears timers, aborts any in-flight poll without clobbering context, and provider unmount aborts active reads
        sub-case B: leaving Home must abort in-flight starting poll
  FAIL  QF9: PovContext has no direct localStorage call and BrainHome keeps both Look again buttons unchanged
        PovContext.jsx must not call localStorage.* directly outside guarded helpers

brain-pages-quiet-faults: 0 passed, 9 failed
```

In QF7, the first sub-case (where `fetch` honours `AbortSignal` with known firmware and unblocked storage) already ended at 10 seconds because of the existing `ANSWER_LIMIT_MS` limit; the remaining sub-cases failed until `startSetupStatusRead` raced both `fetch` and `res.json()` against abort and `BrainModeContext` kept `onBrain: true` on error after having already resolved on a brain.

## Not covered

- A running brain with its graph database.
- Any real browser, phone, or screen reader.

## How to run

```
node test/brain-pages-quiet-faults.test.js
```
