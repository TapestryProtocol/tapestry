# A `.env` in the repo root fails about 100 suites of a local `npm test`, and port 7778 belonging to something else fails the live ones

**Id:** 2026-12-08-local-env-file-fails-test-gate
**Type:** meta
**Opened:** 2026-12-08 (firmware-from-file #1, implementation)
**Status:** OPEN
**Done:** —

On a checkout with a `.env` file in the repo root, a plain `npm test` reported 167 failing suites. None of them came from the change under test.

- **98 suites** failed with "left process.env changed after its run", and 10 more weren't run. They added `ADMIN_PUBKEYS`, `BRAINSTORM_NEO4J_CACHE_MB`, `BRAINSTORM_NEO4J_HEAP_MB`, `BRAINSTORM_NEO4J_TX_MAX_MB`, `NEO4J_PASSWORD` and `OWNER_PUBKEY`.
  - The cause is `lib/config.js:23`, which calls `require('dotenv').config()`. That loads the `.env` into `process.env` the first time a suite loads the config.
  - The gate's hermeticity rule (test-suite-hermeticity #4) then fails every such suite.
  - CI never has a `.env`, so it never sees this.
- **Most of the rest are live-stack suites.** They aim at `http://localhost:7778` and at `docker exec tapestry`. On this machine, port 7778 is an unrelated strfry (the local tapestry panel is on 8778), so they get HTML or 200s where they expect the panel's answers.

**The workaround used:**
- Run the gate in a `git worktree` of the change, which has no `.env`.
- Set `BRAINSTORM_BASE_URL=http://localhost:1 TAPESTRY_CONTAINER=no-such-container TAPESTRY_PORT=1`.
- Run the same gate on the base commit and compare the failing suites.

**Fix shape (unchosen):**
- Have `lib/config.js` skip dotenv when the test gate runs it.
- Or have the gate snapshot and restore `process.env` around config loading.
- Or have `gate:status` warn when a `.env` is present.

The second half, live suites trusting whatever answers on 7778, may want a probe that the answering server is a Tapestry panel before treating its answer as the stack's.

**Pointer:** `lib/config.js:23`; `engineering-team/README.md` § "Running and reading the test gate"; story `engineering-team/stories/firmware-from-file/1-export-a-tapestry-to-a-file.md` (implementation, 2026-12-08)
