# Test Plan: Story 117, the list-misfits measurement container's stop removes only its own container

**Story:** `engineering-team/stories/graph-operations-first-slice/117-the-measurement-container-stop-removes-only-its-own.md`
**Date:** 2026-12-10

Stack-free and docker-free. One new suite, `test/measure-container-stop.test.js`, one line in `test/registry.js`. Each case writes a stand-in `docker` (a bash script) into a temporary folder first on `PATH`. The stand-in appends each call's arguments to a log, answers `inspect` from an environment variable (a label value, `none` for a container with no label, or `missing` for no container), and answers `logs` with a `Started.` line so `start` returns at once.

| Case | What it holds | Why it fails before the change |
|---|---|---|
| **MC1** [AC1] | `start`'s `docker run` carries `--label tapestry.measure=list-misfits`, and `start` exits 0. | `start` sets no label. |
| **MC2** [AC2] | `stop` on a container with the label runs `docker rm -f <name>`, prints that it was removed, exits 0. | Passes before and after: today's removal stays. |
| **MC3** [AC2] | `stop` with no container of that name runs no `rm`, says nothing was there, exits 0. | `stop` runs `rm -f` whatever is there, and exits 1 under `set -e` when nothing is. |
| **MC4** [AC2] | `stop` on a container with no label, or another label, runs no `rm`, names the container on stderr, exits 1. | `stop` removes it. |
| **MC5** [AC3] | The README says `stop` removes only a container `start` made. | The README doesn't say so. |

## Run

- `node test/measure-container-stop.test.js`
- `bash scripts/harness-lint.sh`, and `node test/no-password-on-a-shell-command-line.test.js` (the shell sweep reads every script)
