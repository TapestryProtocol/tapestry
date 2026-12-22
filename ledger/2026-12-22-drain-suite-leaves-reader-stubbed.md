# The refused-upload drain suite leaves the installed-firmware reader stubbed, so check-brain fails after it in one process

**Id:** 2026-12-22-drain-suite-leaves-reader-stubbed
**Type:** bug
**Opened:** 2026-12-22 (firmware-safety-switch #4, A12.15.d, Implementation)
**Status:** OPEN
**Done:** —

`test/operations/refused-upload-drain.test.js:245-247` replaces `installedFirmware.ensure` with `async () => {}` so its fixture graph operations never open Neo4j, and nothing puts the original back. Run in the same process after it, `test/operations/rules/check-brain.test.js` fails 66 of its 66 cases. That happens when `node test/operations.test.js` runs every suite under `test/operations/` in one process; the run for story 4 gave 4123 passed and 70 failed, 66 of them check-brain.

The gate is unaffected: the gate runner expands `operations.test.js=operations` into one process per suite, and check-brain passes 66/66 there and alone. So CI stays green, and only a by-hand run of `test/operations.test.js` shows the failures, which look like a real check-brain break.

**Fix shape:** keep the original `ensure` before the stub and put it back where the suite tears down its app server (its `finally` at about line 654), as the suite already does for `BRAINSTORM_CONF_PATH` and `TAPESTRY_SETTINGS_PATH`. A run of just those two suites in one process reproduces it.

**Pointer:** `test/operations/refused-upload-drain.test.js:245-247`; the reproduction was the server implementer's two-suite run for story 4.
