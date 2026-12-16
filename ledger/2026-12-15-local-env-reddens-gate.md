# A local .env in the main checkout turns about a hundred test suites red, so a gate run there can't be read alone

**Id:** 2026-12-15-local-env-reddens-gate
**Type:** meta
**Opened:** 2026-12-15 (tapestry-explorer-change, review 1 of "make a new element")
**Status:** OPEN
**Done:** —

The repository ignores `.env` (`.gitignore`), and a developer's main checkout may hold one. The full gate (`npm test`) loads it, and the suite-environment check then fails 104 suites with "left process.env changed": every suite that reads the environment sees values it did not set. The same suites pass in a clean worktree of the same commit (`suite-env-changes` 18 passed, 0 failed there).

So a Reviewer in the main checkout cannot read a gate run on its own. The review of "make a new element" needed a second full run on a clean worktree of the base commit, about 15 minutes more, to tell this story's failures from the environment's.

The fix shape, for the owner to choose: the gate runs with `.env` ignored (a flag in the runner, or `dotenv` loaded only by the processes that need it); or the README's "Running and reading the test gate" tells a Reviewer to run the gate in a clean worktree; or the gate's status line names the `.env` it found, so a reader knows to discount those failures.

**Pointer:** `engineering-team/reviews/tapestry-explorer-change/4-make-a-new-element.md`, "Gate results"; `engineering-team/README.md`, "Running and reading the test gate".
