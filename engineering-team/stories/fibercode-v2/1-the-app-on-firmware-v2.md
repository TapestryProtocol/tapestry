# Story 1: The app on firmware v2

**Status:** In Progress (awaiting the owner's review)
**Created:** 2026-12-18
**Type:** Feature

## Background

Fibercode holds firmware v2 in two files: the slim `firmware-slim.warp`, what the rules need, and `brainstorm.weft`, the rest. The owner asked on 2026-12-18 for a clean stand-up seeded from it, the app enforcing its rules, and a screen for the findings; SHACL and migrations wait.

## User-facing description

As the owner of an instance, I want to start from firmware v2 and have a write that breaks its rules refused, with the rule and the node shown, so that the graph stays sound from its first day.

## Acceptance criteria

- [x] Given an empty graph, when the owner seeds it, then it holds the files' 166 nodes and 327 links with no broken end, and exports back to the same two hashes.
- [x] Given a graph that holds anything, then the seed is refused and nothing changes.
- [x] Given v2, when a concept, a set, an element or a link is made in the app, then it is kept and nothing is broken.
- [x] Given v2 and no setting, when a write would break a rule, then it is refused and nothing is kept, and the Explorer names each rule in words and links each node still in the graph.
- [x] Given a graph with broken ends, then the Findings page lists them by rule; with none, it says so.
- [x] Given v1, then nothing is refused that wasn't before.

## Out of scope

SHACL and value checks, migrating a v1 graph, and writes outside `src/operations/write.js`.

## Linked artifacts

- ADR: `engineering-team/decisions/fibercode-v2/0001-the-app-on-firmware-v2.md`
- Tests: `test/operations/firmware-v2.test.js`; on the stand-up, `test/fiber/`
- How to run it, and what doesn't work yet: `docs/fibercode-v2/README.md`
