# Test Plan: Story 94, the graph operations' "install it first" refusals name lifecycle seed-firmware

**Story:** `engineering-team/stories/graph-operations-first-slice/94-install-refusals-name-seed-firmware.md`
**Date:** 2026-12-10

Stack-free. Each sentence is held where a suite already reaches its refusal: those suites gain an assertion on the sentence's words, next to the code and status they check today. Where no suite reaches a refusal, its operation's suite gains a case. One new suite, `test/operations/graph/install-refusals-name-seed-firmware.test.js`, holds the sweep. It is found by `test/operations.test.js` (ADR graph-operations-foundation/0001 Decision 12), so it needs no line in `test/registry.js`, and it also runs alone.

Each assertion on a sentence checks three things about the refusal's message, as the operation answered it: it contains the advice of AC1 (`Install it first with lifecycle seed-firmware, then try again.`, or for `_fields.js` `Install the firmware first with lifecycle seed-firmware, then try again.`); it does not contain `/api/firmware/install`; and the whole message is the sentence, character for character, with the address in it built from the seed's assistant key (or `39998:<assistant>:…` where the sentence says there is none). Where the suite's case already checks an address or a word the sentence names, that check stays as it is.

## The sentences and the cases that hold them

| # | Sentence | Reached by | Case |
|---|---|---|---|
| S1 | `_properties.js` `requireInstalled`, no assistant key | add-property with `TA_PUBKEY` unset | **AP12** in `test/operations/graph/add-property.test.js` gains a keyless run beside its seed with no property concept |
| S2 | `_properties.js` `requireInstalled`, no property concept | add-property on a seed with no property concept | **AP12** |
| S3 | `_elements.js` `say.notInstalled` | create-element with `TA_PUBKEY` unset | **CE31** in `create-element.test.js` |
| S4 | `_concepts.js`, no concept a new concept's nodes join | create-concept with a firmware concept taken out | **CC12** in `create-concept.test.js` |
| S5 | `_concepts.js`, no concept-header concept | create-concept with the concept-header concept taken out | **CC12** |
| S6 | `_memberships.js` `say.notInstalled({ add: true })` | add-to-concept with `TA_PUBKEY` unset | **AT44** in `add-to-concept.test.js` |
| S7 | `_memberships.js` `say.notInstalled()` | remove-from-concept with `TA_PUBKEY` unset | **RM42** in `remove-from-concept.test.js` |
| S8 | `_removal.js` `notInstalled`, no assistant key | delete-concept with `TA_PUBKEY` unset | **DC50** in `delete-concept.test.js` |
| S9 | `_removal.js` `notInstalled`, no concept-header concept | delete-concept with the concept-header concept taken out | **DC50** |
| S10 | `_fields.js` `say.notInstalled` | mark-field with no first set, and with no concept for neo4j properties | **MF7** in `mark-field.test.js` |
| S11 | `create-set.js` `notInstalled`, no assistant key | create-set with `TA_PUBKEY` unset | **CS31** in `create-set.test.js` |
| S12 | `create-set.js` `notInstalled`, no set concept superset | create-set on a seed with no set concept | **CS31** |
| S13 | `update-node.js`, no assistant key | update-node with `TA_PUBKEY` unset | **UN38** in `update-node.test.js` |
| S14 | `delete-node.js`, no assistant key | delete-node with `TA_PUBKEY` unset | **DN30** in `delete-node.test.js` |
| S15 | `_concepts.js`, no concept-header concept and no assistant key (its clause `, and the instance has no assistant key`) | create-concept with `TA_PUBKEY` unset, on the seed without the concept-header concept | **CC12**, a keyless run beside its two |

S8 and S9 reach one builder through its two callers; S11 and S12 one builder through its two causes; S6 and S7 one builder with and without `add`; S5 and S15 one sentence with and without its keyless clause. Each is asserted on its own run.

If a case named here turns out not to reach the sentence it is listed for (another refusal comes first, say), the builder adds a case to that operation's suite that does, and this table is corrected.

## The sweep

**IR1** Every `.js` file under `src/operations/catalog/graph/`, read as text, has no `/api/firmware/install`. The failure names each file and line. The suite also checks that it read at least one file, and that the folder holds the nine files of the story's table, so a move of the folder can't make it pass by reading nothing.

**IR2** The class-thread pull's refusal, run: `handlePullCommunityClassThread` in a child process, with its Neo4j reader, its importer and the firmware manifest stood in for in `require.cache`, and no community superset in the graph. It answers 400 with `success: false`, having looked for the community superset and nothing else, and its `error` is the sentence of AC4, character for character: it still names `Run firmware install first (POST /api/firmware/install)`, and says the route `which needs TAPESTRY_LOCAL_TRUST on` and that `lifecycle seed-firmware doesn't fetch the community Superset`. Its reason is the story's Decision: only the route makes the community superset that refusal reports missing.

## Criteria

| Criterion | Tests |
|---|---|
| AC1 | S1 to S15, each the whole sentence character for character (the advice, and the rest of the sentence as it was), IR1 |
| AC2 | S1 to S15, each by running the operation |
| AC3 | IR1 |
| AC4 | IR2 |
| AC5 | the diff, read at review: no `code`, `status` or `when` changes; no existing assertion removed or loosened; the protected paths untouched. No test holds the declared `when` text of any not-installed refusal: the review reads the diff for it, and that is all that keeps it. The suites named above, and `test/operations/graph/memberships-shared.test.js` (MS21 reads the declared `when` of not-installed, but not its words), pass as they did. IR2 holds the class-thread body's keys, `success` and `error` and no other. |

## Failing first

Committed before the code changes, S1 to S14, IR1 and IR2 fail (S15, added at review, fails too): each graph operation's sentence still names the route, and the class-thread sentence doesn't yet say what the route needs or why not seed-firmware.

## Runs

Each suite named above alone, then the new suite alone, then `node test/operations.test.js` once in the background. `bash scripts/harness-lint.sh`. `~/.tapestry/lmdb` must not exist after any run.
