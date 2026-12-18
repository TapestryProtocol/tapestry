# Story 1: The check wire on the write path

**Status:** In Progress (awaiting the owner's review)
**Created:** 2026-12-18
**Type:** Feature

## Background

The firmware's rules live here as JavaScript: guards in some operations, and scans in `rules check-brain`, which has no R10 or R11. Fibercode states all of R1 to R11 once, as Datalog, for any app to read. The owner chose on 2026-12-18 to port its evaluator to JavaScript and guard this app's writes with it.

## User-facing description

As the owner of an instance, I want a write that breaks a firmware rule to be refused, with the rule and the node named, so that the graph can't get worse while I mend what is already broken.

## Acceptance criteria

The refusals are in `enforce`. The default is `report` until the app runs firmware v2; decided by Vinney 2026-12-18.

- [x] Given a write that makes a concept with no superset, when it ends, then it is refused `broken-end` and nothing is kept.
- [x] Given a graph with broken ends, when a write adds none, then it passes, and the ones there are logged.
- [x] Given an element of an unusual kind under a concept, then it is allowed.
- [x] Given a batch, then it is judged once, as a whole.
- [x] Given `CHECK_WIRE` is `report`, `off` or not set, then nothing is refused.
- [x] Given no firmware to bind the rules' names to, then the write goes unchecked and a line says why.

## Concepts touched

None is changed. The rules read the firmware's concept header, relationship type, validation tool, set, word, property and JSON schema concepts.

## Out of scope

Writes outside `write.js`, retiring the older JavaScript rules, and repairing what is already broken.

## Linked artifacts

- ADR: `engineering-team/decisions/check-wire/0001-check-wire-on-the-write-path.md`
- Tests: `test/operations/checkwire.test.js`; over a real Neo4j, `scripts/measure/check-wire/run.js`
