# Test Plan: Story 117, the list-misfits measurement container's stop removes only its own container

**Story:** `engineering-team/stories/graph-operations-first-slice/117-the-measurement-container-stop-removes-only-its-own.md`
**Date:** 2026-12-10

Stack-free and docker-free. One new suite, `test/measure-container-stop.test.js`, one line in `test/registry.js`. Each case writes a stand-in `docker` (a bash script) into a temporary folder first on `PATH`. The stand-in appends each call's arguments to a log, answers `container inspect` from an environment variable (a label value, `none` for a container with no label, `missing` for no container, `down` for a docker it can't reach), fails `rm -f` when asked to, and answers `logs` with a `Started.` line so `start` returns at once.

| Case | What it holds | Why it fails before the change |
|---|---|---|
| **MC1** [AC1] | `start`'s `docker run` has `--label tapestry.measure=list-misfits`, and `start` exits 0. | `start` sets no label. |
| **MC2** [AC2] | `stop` on a container with the label runs `docker rm -f <name>`, prints that it was removed, exits 0. | Passes before and after: today's removal stays. |
| **MC3** [AC2] | `stop` with no container of that name runs no `rm`, says nothing was there, exits 0. | `stop` runs `rm -f` whatever is there, and exits 1 under `set -e` when nothing is. |
| **MC4** [AC2] | `stop` on a container with no label, or another label, runs no `rm`, names the container on stderr, exits 1. | `stop` removes it. |
| **MC5** [AC3] | The README says `stop` removes only a container `start` made, names the label, says `stop` keeps any container without it, and says how to remove an older one by hand. | The README doesn't say so. |
| **MC6** [AC2] | `stop` when docker can't be reached runs no `rm`, gives docker's error and the name on stderr, exits 1. | `stop` runs `rm -f`, and exits 1 with docker's own error. Added after review. |
| **MC7** [AC2] | `stop` whose `docker rm` fails exits non-zero and doesn't print removed. | Added after review. |

MC2, MC3 and MC4 also hold the one `inspect` the script makes: `docker container inspect`, of the named container, reading the `tapestry.measure` key. MC3 holds that stderr is quiet when there is no container. MC1 holds that `--label` comes before the image.

## Run

- `node test/measure-container-stop.test.js`
- `bash scripts/harness-lint.sh`, and `node test/no-password-on-a-shell-command-line.test.js` (the shell sweep reads every script)
