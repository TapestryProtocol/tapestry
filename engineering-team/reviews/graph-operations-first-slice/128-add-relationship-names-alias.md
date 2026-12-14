# Review: Story 128, add-relationship's help and refusal say the type is read from `alias`

**Reviewer:** a Claude agent acting as Reviewer. It wrote none of the diff.
**Date:** 2026-12-14
**Diff:** `git diff origin/staging...HEAD` on the story's branch (merge base `71578853f`): the story (`15c78ca74`), the failing tests (`6a7a3cbc9`), the code (`df602dd14`). Eight files: the story, its test plan, a task note under `docs/loom/`, `add-relationship.js`, `relationship-type-allowed.js` and three test suites.

## Quality gates (run by the reviewer, not trusted)

- [ ] `npm test`: not run. On this Mac a live instance runs beside the checkout, so the full gate isn't run here; the pull request's CI runs it. No `npm run gate:status` line exists for this review.
- [x] A scoped gate through a safe wrapper (stubbed `curl` and `docker` first on PATH, a conf path that names no file, `TAPESTRY_CONTAINER` unset), two at a time. **Run 1, six suites: `SUITES 6  FAILED 0`.** The rule's suite 14 passed, 0 failed, 0 skipped; add-relationship 15/0/0; rules-agent-through-cli 2/0/0; help-matches-answers 24/0/0; graph-rule-firmware 13 passed, 0 failed, 4 skipped (the live checks, with no container). `test/harness-lint.test.js` exits 0 under `node <file>` but prints nothing, since it only exports `run()` (see Harness friction); run again through its `run()` under the same guards: 85 passed, 0 failed.
- [x] **Run 2, `test/operations.test.js` alone**, never beside the suites under `test/operations/`: `SUITES 1  FAILED 0`, and its last line, **`operations: 3705 passed, 0 failed, 20 skipped`**, over 239 suite blocks. Among them graph adopt 69/0/0, add-relationship 15/0/0 and the rule's suite 14/0/0 again. The log has no line from the stubbed `curl` or `docker`.
- [x] `bash scripts/harness-lint.sh`: `harness-lint: clean (0 violations)`, before this file was written.
- [x] `node src/firmware/graph-rules.js --check`: "the 12 items in firmware/active/concepts/graph-rule/elements are current", exit 0.
- [x] `git diff --stat origin/staging...HEAD -- firmware docs/GRAPH_RULES.md` prints nothing.
- [x] One probe outside the suites, for finding 1: the rule loaded with the installed-firmware module stubbed and a reader that answers the header read with a given key.
- _Lint, typecheck, build: not configured._

## Spec adherence

- [x] **AC1.** The description's new paragraph (`src/operations/catalog/graph/add-relationship.js:22`) names `alias` and `relationshipType.alias`, gives a `graph create-element` call with `--concept`, `--name` and `--fields` holding `alias`, and says the type is never read from the element's name or slug. AR14.
- [x] **AC2.** On a graph that holds the concept, the `undeclared-type` message names `relationshipType.alias` and ends with the call, the header's tapestryKey and the refused type filled in (`src/operations/rules/relationship-type-allowed.js:163`, `declareCall` at `:131`). R11 holds it whole, R13 for a mixed-case type with a digit.
- [x] **AC3.** AR15 swaps in firmware v1.0.0's own relationship type schema, takes the call from each refusal, splits it as a shell does, runs it through the harness's command line, and gets `created` with `relationshipType.alias` set, then `added` and one relationship of each type.
- [x] **AC4.** R6 and R12 are unchanged in the diff and pass; R11 still holds the `reserved-type` message whole. The no-concept branch of the message is untouched (`:164`).
- [x] **AC5.** Nothing under `firmware/` or `docs/GRAPH_RULES.md` changes; the rule's `summary` and `when` texts are unchanged; `--check` exits 0; graph-rule-firmware passes.
- [ ] **The story's Decision on a header with no tapestryKey** is built as written, but what it has the message say is not true (finding 1).
- [x] No behaviour added beyond the story, apart from one effect the story doesn't name (finding 2).

## ADR adherence

No ADR: the story's Decisions section stands in for one, as it says. Two files change in `src/`, the ones the story names. No new dependency, route, status, code or schema.

## Concept-graph integrity

- [x] Handles stay in `kind:pubkey:slug` form; the message names the concept by its address and the call by its header's tapestryKey, as `graph create-element` takes it.
- [x] No concept definition changes, so no firmware reinstall.
- [x] The rule reads the graph through the reader it is given, as before.

## Things tests can't catch

- [x] No secrets, debug logging or commented-out code.
- [x] Quoting. `type` reaches the rule only after `TYPE_PATTERN` (`^[A-Za-z][A-Za-z0-9_]{0,63}$`) on add-relationship and remove-relationship; adopt passes the constant `SOURCED_FROM`. So the single-quoted `--name` and `--fields` can't be broken by the type. A real tapestryKey matches `KEY_PATTERN` (a UUID), so it needs no quotes.
- [ ] A header whose tapestryKey is missing or the placeholder `'{}'` (finding 1).
- [x] No concurrency change: the header read is one more column on the read the rule already made.

## House rules check

- [x] Concept Graph API authority respected.
- [x] No new lint, typecheck or build tooling.

## Findings

### Blocking

1. **`src/operations/rules/relationship-type-allowed.js:109` and `:132`: the message for a header with no usable tapestryKey is wrong in both of its cases.**
   - `:109` takes any non-empty string as the key, so a header whose tapestryKey is the placeholder `'{}'` gets `--concept {}`. The probe gives, for a header read answering key `'{}'`: `graph create-element --concept {} --name 'mentions' --fields '{"alias":"MENTIONS"}'`. `graph create-element`'s `concept` input is `KEY_PATTERN`, so the call is refused as written. The rest of the code base reads `'{}'` as no key: `src/operations/resolve.js:151` (`KEYED`), `src/lib/tapestry-key-cypher.js:24`, `src/operations/brain-rules/r1.js:29`, and the tapestry-key status route counts it as uninitialized.
   - `:132`, for a header with no key, says `graph resolve --ref <address> gives it`. It doesn't: `graph resolve` never lists a node with no tapestryKey or with `'{}'` (`src/operations/resolve.js:23`; the address match at `:159` requires `KEYED`). An agent that follows the message gets an empty list. And while the header has no key, no `graph create-element` call can name the concept at all, since the input takes only a key.
   - This is the failure the story exists to fix, a refusal that sends its reader the wrong way, on the branch the story added for it. The story's Decisions paragraph (story line 31) and the test plan's R14 (test plan line 22) carry the same claim, so R14 holds the false text whole.
   - Asked change: read the key as the code base does, a string that isn't `'{}'`. For a header with no key, say what is true: the concept's header has no tapestryKey yet, so nothing can name it as `--concept` until it has one. Name the operation that gives it one only after checking it does; `lifecycle migrate`'s `tapestry-keys` migration ("Give every node a tapestryKey", `src/operations/catalog/lifecycle/_migrations.js:766-767`) looks like that operation, but this review didn't run it. Fix the story's Decision and R14 to match, and add a case for `'{}'` beside R14.

### Non-blocking

1. **`src/operations/catalog/graph/_adopt.js:100`: `graph adopt`'s `not-set-up` reason now carries the call too.** Adopt runs this rule on `SOURCED_FROM` and puts its message in `missing`, so an instance without that type now reads `... can't be used: SOURCED_FROM isn't a relationship type ... : graph create-element --concept <key> --name 'sourced from' --fields '{"alias":"SOURCED_FROM"}'`. That is useful, and adopt's tests match the reason by pattern (`test/operations/graph/adopt.test.js:283-284`), so they still pass. The story doesn't mention it; worth a line in its Background or Out of scope so the next reader isn't surprised.
2. **`graph remove-relationship` gets the same refusal.** Removing a relationship of an undeclared type now ends with a call to declare it and "add relationships of it". The wording was already there before this story; the call makes it more pointed. A later story could give remove-relationship its own wording.
3. **`test/operations/graph/add-relationship.test.js:254`: AR14 and AR15 are added after `module.exports = { run };`.** It works, since `test()` registers at load and `run` is called later, but the suite's other tests sit above the export. Moving the export below them would read more plainly.

### Harness friction

1. The book's safe wrapper runs each suite as `node <file>`. `test/harness-lint.test.js` only exports `run()` and has no `require.main` block, so under the wrapper it runs no test and exits 0 with an empty log. The gate runs it through `run()`, so CI is unaffected, but a wrapper run of it proves nothing; it had to be run again through `run()` here.

## Verdict
**CHANGES_REQUESTED**
