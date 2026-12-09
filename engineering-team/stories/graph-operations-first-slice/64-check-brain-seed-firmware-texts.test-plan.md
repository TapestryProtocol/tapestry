# Test Plan: Story 64, `rules check-brain` says what each form of `lifecycle seed-firmware` puts back

**Story:** `engineering-team/stories/graph-operations-first-slice/64-check-brain-seed-firmware-texts.md`
**ADR:** `engineering-team/decisions/graph-operations-first-slice/0064-check-brain-seed-firmware-texts.md`
**Date:** 2026-12-09

Stack-free, in story 57's suite, `test/operations/rules/check-brain.test.js`. The tests that already make each case (CB4, CB7, CB24, CB31, CB33, CB40, CB47, CB51, CB58, CB59, CB63) record the text they meet by its kind of case; CB66 reads them.

| Criterion | Tests |
|---|---|
| AC1 | **CB66** each kind of case met once, and its text names its form: a plain run (a node gone), `--take` naming the node (an edited node), `--takeAll` with a plain run leaving it out (a link or membership taken out), no run (a link added since; the supersets the install leaves out); R5's `not-a-set` and R6 name a plain run for a link whose other end is gone too; each `--takeAll` in `src/operations/brain-rules/` is followed by "(it also rewrites every firmware node edited since)", fourteen of them, and the description says what else `--takeAll` does |
| AC2 | **CB24** R2's way on with ρ's concept missing names a plain run, `--take` and `--takeAll`. **CB47** R5's `superset-not-in-superset-concept` firmware text names `--takeAll` and says no run puts the install's leftovers there; three new firmware cases, tag's header with no superset, web-of-trust's with two, an element of firmware's in σ that is no set, each with its own text; `no-superset` and `superset-not-in-superset-concept` each say no run takes out what was added since. **CB66** the rest, and the shared cannot-run of R3, R4, R5, R7 and R9 |
| AC3 | **CB58** R4's and R7's `validates-many` firmware texts as before. **CB63** `tapestry-link-names-a-node`'s as before. **CB66** R0's `no-node` |
| AC4 | **CB66** no text in `src/operations/brain-rules/` or `check-brain.js` says "install the firmware again". Put back by hand, the old R9 text and the old cannot-run reason each fail CB66 |
| AC5 | **CB11** the fingerprint still holds `brain-rules-7`. Every other test of the suite passes unchanged, but CB24's and CB47's pins of the old wording. `git diff` names no file in the paths AC5 lists |

Not covered here: a live instance. What each form puts back was run by hand on a throwaway Neo4j 5.26 with firmware v1.0.0; ADR 0064's section Measured says what that showed.
