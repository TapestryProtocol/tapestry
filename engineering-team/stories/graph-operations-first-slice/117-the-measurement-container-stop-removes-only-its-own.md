# Story 117: The list-misfits measurement container's stop removes only its own container

**Status:** Done
**Created:** 2026-12-10
**Type:** Fix (one measurement script)

## Background

Story 91 added `scripts/measure/list-misfits/container.sh`, which starts and removes the throwaway `neo4j:5.26` container its measurement runs on. Its `stop` runs `docker rm -f "$NAME"`, where `NAME` is `MEASURE_CONTAINER` or, left unset, `list-misfits-measure`. So a `stop` run without the name, or with a name that belongs to another container, removes that container, whatever started it and whatever it holds. On 2026-12-10 a cleanup run without the name removed a `list-misfits-measure` container a measurement had left behind.

## User-facing description

As someone running the measurement, or cleaning up after one, I want `stop` to remove only a container that `start` made, and to say so when the name is something else, so that a cleanup never takes a container I didn't mean.

## Acceptance criteria

- [x] **AC1: start marks its container.** `start` runs the container with the label `tapestry.measure=list-misfits`.
- [x] **AC2: stop removes only a marked container.** `stop` reads the named container's label. With the label it removes the container and says so, as today. With no container of that name it removes nothing, says so and exits 0. With a container of that name and no such label it removes nothing, names the container and why on stderr, and exits 1. When docker can't answer, as when it can't be reached, it removes nothing, gives docker's error on stderr and exits 1. It asks about containers only (`docker container inspect`), never an image, network or volume of that name. A failed removal exits non-zero without saying the container was removed.
- [x] **AC3: The README says so.** The measurement's README says `stop` removes only a container `start` made, names the label, and says how to remove by hand a container made before the label.
- [x] **AC4: Held by tests, with no docker.** A new suite, `test/measure-container-stop.test.js`, runs the script with a stand-in `docker` first on `PATH` and holds AC1 to AC3: what the stand-in was asked to run, the one `inspect` included, and what the script printed and exited with.

## Decisions

**A label, not a name pattern.** A name is chosen by whoever runs the script, so it can't tell whose container it is; a label is set by `start` alone. **No ADR:** nothing is chosen between that another story rests on.

## Out of scope

- The measurement itself and its other scripts.

## Linked artifacts

- Test plan: `engineering-team/stories/graph-operations-first-slice/117-the-measurement-container-stop-removes-only-its-own.test-plan.md`
- Story 91 and ADR graph-operations-first-slice/0091 (Decision 6), which made the script.
