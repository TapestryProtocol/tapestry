# `npm test -- --label <text>` is silently ignored, so a run meant to be labelled records `label: null`

**Id:** 2026-11-29-gate-ignores-label-flag
**Type:** meta
**Opened:** 2026-11-29 (story `owner-assistant` #2, round-2 review, harness friction)
**Status:** OPEN
**Done:** —

`test/test.js:22` starts the gate with `label: process.env.GATE_LABEL` and reads no command-line argument. `engineering-team/README.md` § "Running and reading the test gate" says to tag a run with `GATE_LABEL=<who-or-what> npm test`, and reading by label is `npm run gate:status -- --label <text>`. The flag form works for `gate:status`, so it looks as if it should work for `npm test` too. It doesn't, and nothing says so: in story `owner-assistant` #2 the session's three gate runs and the round-2 reviewer's run all passed `-- --label …`, and every record has `label: null` (for example `20261129T043306Z-89137-934c`). No harm here, since each was quoted by run id, but on a checkout shared with another session `gate:status -- --label` would find none of them, and the newest run could be someone else's.

Fix shapes: `test/test.js` reads `--label <text>` as well as `GATE_LABEL`, or warns about any argument it doesn't read; or the brief templates that tell a role to run the gate spell out `GATE_LABEL=<label> npm test`.

**Pointer:** `engineering-team/reviews/owner-assistant/2-mint-the-owners-own-tapestry-assistant-and-route-the-owner-to-it.md` § Round 2, Harness friction; `test/test.js:22`; `engineering-team/README.md` § "Running and reading the test gate".
