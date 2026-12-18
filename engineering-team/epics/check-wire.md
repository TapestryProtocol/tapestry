# Epic: check-wire

**Created:** 2026-12-18
**Status:** Active

## Goal

Guard this app's graph writes with the same rulebook any other app can read: the firmware rules R1 to R11 as fibercode's `rules.dl` states them, run by fibercode's JavaScript evaluator.

## Stories

1. **The check wire on the write path** ([story](../stories/check-wire/1-check-wire-on-the-write-path.md)): every write through `src/operations/write.js`.

**To come:** the writes outside that path (listed in `src/operations/checkwire/README.md`), and retiring the JavaScript rules this makes redundant.
