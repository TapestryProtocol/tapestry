# Review: Story 128, add-relationship's help and refusal say the type is read from `alias`

**Reviewer:** a Claude agent acting as Reviewer. It wrote none of the diff, and none of round 1's review.
**Date:** 2026-12-14
**Diff:** `git diff origin/staging...HEAD` on the story's branch (merge base `71578853f`, HEAD `eec70adbf`): the story (`15c78ca74`), the failing tests (`6a7a3cbc9`), the code (`df602dd14`), round 1's review (`c1b60c03e`), the fixes for it (`a771d0651`) and one more line in the story's Decisions (`eec70adbf`). Nine files: the story, its test plan, this review, a task note under `docs/loom/`, `add-relationship.js`, `relationship-type-allowed.js` and three test suites.

## Round 2

Round 1 asked for one change (blocking finding 1) and made three non-blocking notes. Each fix was checked here against the code it describes.

- **Finding 1, the header with no usable key.** Fixed. `relationship-type-allowed.js:21` takes a key only when it has a tapestryKey's shape, the same UUID pattern `graph create-element`'s `concept` input takes (`src/operations/catalog/graph/_nodes.js:50`), so `'{}'` is no key (`:111`). For no key, the call's `--concept` now says the header has none yet and that the owner's `lifecycle migrate --migration tapestry-keys` gives it one (`:135`). That claim holds: the migration is `access: 'owner-only'` (`src/operations/catalog/lifecycle/migrate.js:25`), and its pass sets `randomUUID()` on every node whose tapestryKey is null or `'{}'` (`runKeysPass` in `src/operations/catalog/lifecycle/_migrations.js`). The story's other claim, that `graph resolve` never lists such a node, holds too: every address and name match requires `KEYED`, which excludes null and `'{}'` (`src/operations/resolve.js:151`, `:160`, `:162`). R14 now holds both forms whole and asserts the message names no `undefined`, `null` or `{}` key. The story's Decision and the test plan's R14 say the same as the code.
- **Non-blocking 1 and 2, adopt and remove-relationship.** The story's Decisions now name both callers and say why neither needs a change.
- **Non-blocking 3, the tests after the export.** AR14 and AR15 now sit above `module.exports` (`test/operations/graph/add-relationship.test.js:327`).
- `eec70adbf` rewords the Decisions line to "changes no refusal's status or code, and no route, schema or earlier decision". True: `undeclared-type` and `reserved-type` keep their codes, and the diff adds no route or schema.

## Quality gates (run by the reviewer, not trusted)

- [ ] `npm test`: not run. A live instance runs beside the checkout on this machine, so the full gate isn't run here; the pull request's CI runs it. No `npm run gate:status` line exists for this review.
- [x] A scoped gate through the book's safe wrapper (stubbed `curl` and `docker` first on PATH, a conf path that names no file, `TAPESTRY_CONTAINER` unset), two at a time. **Run 1, six suites: `SUITES 6  FAILED 0`.** The rule's suite 14 passed, 0 failed, 0 skipped; add-relationship 15/0/0; rules-agent-through-cli 2/0/0; help-matches-answers 24/0/0; graph-rule-firmware 13 passed, 0 failed, 4 skipped (the live checks, with no container). `test/harness-lint.test.js` exits 0 under the wrapper with an empty log, as round 1 found; run again through its `run()` under the same guards: `{"pass":85,"fail":0}`.
- [x] **Run 2, `test/operations.test.js` alone**, never beside the suites under `test/operations/`: `SUITES 1  FAILED 0`, and its last line, **`operations: 3705 passed, 0 failed, 20 skipped`**, over 239 suite blocks. Among them add-relationship 15/0/0, the rule's suite 14/0/0, remove-relationship 7/0/0 and graph adopt 69/0/0, the two other callers of the message. The log has no line from the stubbed `curl` or `docker`.
- [x] `bash scripts/harness-lint.sh`: `harness-lint: clean (0 violations)`, exit 0, before this file was written.
- [x] `node src/firmware/graph-rules.js --check`: "the 12 items in firmware/active/concepts/graph-rule/elements are current", exit 0.
- [x] `git diff --stat origin/staging...HEAD -- firmware docs/GRAPH_RULES.md` prints nothing.
- _Lint, typecheck, build: not configured._

## Spec adherence

- [x] **AC1.** The description's new paragraph (`src/operations/catalog/graph/add-relationship.js:22`) names `alias` and `relationshipType.alias`, gives a `graph create-element` call with `--concept`, `--name` and `--fields` holding `alias`, and says the type is never read from the element's name or slug. The example's `description` field is one firmware v1.0.0's relationship type schema declares, and that schema sets no `additionalProperties`, so `alias` fits beside it. AR14.
- [x] **AC2.** On a graph that holds the concept, the `undeclared-type` message names `relationshipType.alias` and ends with the call, the header's tapestryKey and the refused type filled in (`src/operations/rules/relationship-type-allowed.js:166`, `declareCall` at `:134`). R11 holds it whole, R13 for a mixed-case type with a digit.
- [x] **AC3.** AR15 swaps in firmware v1.0.0's own relationship type schema (the same file `firmware/active` points to), takes the call from each refusal, splits it as a shell does, runs it through the harness's command line, and gets `created` with `relationshipType.alias` set, then `added` and one relationship of each type.
- [x] **AC4.** R6 and R12 are unchanged in the diff and pass; R11 still holds the `reserved-type` message whole. The no-concept branch of the message is untouched (`:167`).
- [x] **AC5.** Nothing under `firmware/` or `docs/GRAPH_RULES.md` changes; the rule's `summary` and `when` texts are unchanged; `--check` exits 0; graph-rule-firmware passes.
- [x] The story's Decisions are built as written, the header with no key included.
- [x] No behaviour beyond the story: the two other callers that now show the call are named in its Decisions.

## ADR adherence

No ADR: the story's Decisions section stands in for one, as it says. Two files change in `src/`, the ones the story names. No new dependency, route, status, code or schema.

## Concept-graph integrity

- [x] Handles stay in `kind:pubkey:slug` form; the message names the concept by its address and the call names it by its header's tapestryKey, as `graph create-element` takes it.
- [x] No concept definition changes, so no firmware reinstall.
- [x] The rule reads the graph through the reader it is given, as before.

## Things tests can't catch

- [x] No secrets, debug logging or commented-out code.
- [x] Quoting. `type` reaches the rule only after `TYPE_PATTERN` on add-relationship and remove-relationship, and adopt passes the constant `SOURCED_FROM`, so the type can't break the single-quoted `--name` and `--fields`. A key that passes `KEY` is a UUID and needs no quotes.
- [x] A header key of any other shape. The writers this review checked give a tapestryKey from `randomUUID()` (the migration, and `keyNode` in `src/lib/tapestry-key-cypher.js`) or, in the firmware install, only after the same UUID test (`src/firmware/install.js:1024`). See non-blocking 3.
- [x] No concurrency change: the header read is one more column on the read the rule already made.

## House rules check

- [x] Concept Graph API authority respected.
- [x] No new lint, typecheck or build tooling.

## Findings

### Blocking

None.

### Non-blocking

1. **`src/operations/rules/relationship-type-allowed.js:21`: `KEY` copies `KEY_PATTERN`.** The same pattern is exported by `src/operations/catalog/graph/_nodes.js:50`, which another module in `src/operations/rules/` already requires and which `src/firmware/install.js:43` builds its own test from. Building `KEY` from it would keep the rule's test and create-element's input from drifting apart.
2. **Two types that differ only in case get the same call's name.** `TYPE_PATTERN` allows mixed case and the rule compares aliases as given, so `Mentions` and `MENTIONS` are two types. With `MENTIONS` declared by its call (`--name 'mentions'`), the call for `Mentions` also names `'mentions'`, and `graph create-element` answers `already-exists` with `fields.alias` in `differs`, so the call doesn't declare `Mentions`. The story's Out of scope names the near case, an element with the name but no `alias`; one more clause there would cover this one.
3. **`:135` for a key of another shape.** A header whose tapestryKey is a string that is neither a UUID nor `'{}'` gets the "none yet" call, and the tapestry-keys migration would leave that key alone (it replaces only null and `'{}'`). This review found no writer in `src/` that makes such a key, so it is unlikely; it matters only if one is added.

### Harness friction

1. As in round 1: the book's safe wrapper runs each suite as `node <file>`, and `test/harness-lint.test.js` exports only `run()` with no `require.main` block, so under the wrapper it runs no test and exits 0 with an empty log. It was run again through `run()` here. CI runs it through `run()`, so the gate is unaffected.

## Verdict
**PASS**

## On PASS (same commit)
- [x] Story `**Status:**` flipped to `Done` in place.
- [ ] Completion detection: left to the caller, recorded outside this file.
