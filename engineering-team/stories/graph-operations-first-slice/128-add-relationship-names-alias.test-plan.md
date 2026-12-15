# Test Plan: Story 128, add-relationship's help and refusal say the type is read from `alias`

**Story:** `engineering-team/stories/graph-operations-first-slice/128-add-relationship-names-alias.md`
**Date:** 2026-12-14

Stack-free. Two suites change and one gains a line:

- The rule's own suite, `test/operations/rules/relationship-type-allowed.test.js`, runs the rule in a child process over the graph `test/helpers/graphOpsSuite.js` seeds. Its child now also answers, for each case, the tapestryKey of the relationship type concept's header, so the suite checks a message holding that key character for character.
- `test/operations/graph/add-relationship.test.js` reads the declaration, and drives the operations through the harness's command line over the graph `test/helpers/createElementGraph.js` seeds, whose relationship type concept is given firmware v1.0.0's own JSON schema (`firmware/versions/v1.0.0/concepts/relationship-type/json-schema.json`), which has no `alias` property.
- `test/operations/help-matches-answers.test.js`'s HM2 lists the example's `fields` JSON as code, beside the JSON it already lists.

## Cases

R11 (changed) The `undeclared` case, `MENTIONS` on a graph that has the concept, answers one `undeclared-type` violation whose message is, character for character:

`MENTIONS isn't a relationship type this graph declares. Declare it first, as an element of the relationship type concept (<HANDLE>) with relationshipType.alias MENTIONS in its json, then add relationships of it: graph create-element --concept <KEY> --name 'mentions' --fields '{"alias":"MENTIONS"}'`

with `<HANDLE>` the concept's address and `<KEY>` its header's tapestryKey, as the child reports it. The `reserved:HAS_ELEMENT` message stays held whole, as it was.

R13 (new, edge case) A type in mixed case with a digit, `Part_Of_2`, answers the call with `--name 'part of 2'` and `--fields '{"alias":"Part_Of_2"}'`: the alias is the type as given, and only the name is lowered.

R14 (new, edge case; changed in review round 1) When the concept's header has no tapestryKey, and when it holds only the `'{}'` placeholder, the message still names `relationshipType.alias` and the address, and its `--concept` is `<its header's tapestryKey: it has none yet, and the owner's lifecycle migrate --migration tapestry-keys gives it one>`, never `undefined`, `null` or `{}`.

R6, R12 (unchanged) The message for a graph with no relationship type concept, with and without the assistant key, held whole as before.

AR14 (new) The declaration's description names `alias`, `relationshipType.alias`, a `graph create-element` call with `--concept`, `--name` and `--fields` whose JSON holds `"alias"`, and says the type is never read from the element's name or slug.

AR15 (new) Over createElementGraph's seed with firmware v1.0.0's relationship type schema: the owner's command `graph add-relationship` of `MENTIONS`, and of `Part_Of_2`, from rover to lucky, each exits 1 refused `undeclared-type`. The call at the end of each message is split as a shell splits it, at spaces outside single quotes, and run through the command line as written: each exits 0 and answers `created`, an element whose `relationshipType.alias` is the type. The same two add-relationship commands then exit 0 and answer `added`, and the graph holds one relationship of each type from rover to lucky.

HM2 (one line) The example's `fields` JSON, `{"alias": "HAS_BREED", "description": "a pet to its breed"}`, joins the short list of code the walk doesn't read as a shape.

graph-rule-firmware (unchanged suite) The generated graph-rule elements still match the rule modules' `summary` and `when` texts.

## Criteria

| Criterion | Tests | Test file | Level |
|---|---|---|---|
| AC1 | AR14 | `test/operations/graph/add-relationship.test.js` | unit (declaration) |
| AC2 | R11, R13 | `test/operations/rules/relationship-type-allowed.test.js` | unit (rule in a child) |
| AC3 | AR15 | `test/operations/graph/add-relationship.test.js` | integration (harness command line over the fake graph) |
| AC4 | R6, R12, R11's reserved-type half | `test/operations/rules/relationship-type-allowed.test.js` | unit |
| AC5 | `test/graph-rule-firmware.test.js`; `node src/firmware/graph-rules.js --check`; `git diff --stat origin/staging...HEAD -- firmware docs/GRAPH_RULES.md` prints nothing | | gate and diff |

## Edge cases

- [ ] A type in mixed case with a digit (R13, AR15): the alias is the type as given.
- [ ] A header with no tapestryKey, or the `'{}'` placeholder (R14): the call says it has none yet, and which migration gives it one.
- [ ] A schema with no `alias` property, as firmware v1.0.0's is (AR15): the call still fits, since the schema doesn't forbid other properties.

## Failing first

Committed before the code changes: R11, R13, R14, AR14 and AR15 fail (the message and the description don't name `alias`, and the message has no call). R6, R12, HM2 and graph-rule-firmware pass from the start: they hold what the story keeps.

Confirmed on 2026-12-14 at commit 6a7a3cbc9, through a local runner that stubs `docker` and `curl`:

```
operations: rule relationship-type-allowed: 11 passed, 3 failed, 0 skipped   (R11, R13, R14)
operations: graph add-relationship: 13 passed, 2 failed, 0 skipped           (AR14, AR15)
operations: help matches answers: 24 passed, 0 failed, 0 skipped
```

## Runs

Through a local runner, which stubs `docker` and `curl` and points the conf at nothing: the rule's suite, add-relationship's, rules-agent-through-cli, help-matches-answers, graph-rule-firmware and harness-lint together, then `test/operations.test.js` alone. `node src/firmware/graph-rules.js --check`. `bash scripts/harness-lint.sh`. The whole gate runs in CI.
