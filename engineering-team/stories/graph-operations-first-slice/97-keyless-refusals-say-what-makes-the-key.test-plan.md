# Test Plan: Story 97, the graph operations' no-assistant-key refusals say what makes the key

**Story:** `engineering-team/stories/graph-operations-first-slice/97-keyless-refusals-say-what-makes-the-key.md`
**Date:** 2026-12-10

Stack-free. Story 94's suites already reach each of these refusals and hold its sentence whole. Those assertions change to the new words; nothing else in them loosens. The sweep goes in story 94's suite, `test/operations/graph/install-refusals-name-seed-firmware.test.js`, beside its own.

Each keyless assertion checks, on the refusal the operation answered: the code `not-installed` and status 409 as today; the message is the AC2 sentence, character for character, ending with the AC1 sentence (and ` Nothing changed.` where the sentence has it); and it contains none of `seed-firmware`, `Install it first`, `/api/firmware/install`. The expected sentence is built in the test from the AC1 sentence as the test writes it out, not read from the source constant, so a change to the constant fails the test.

## The sentences and the cases that hold them

| # | Sentence | Reached by | Case |
|---|---|---|---|
| K1 | `_properties.js`, no assistant key | add-property with `TA_PUBKEY` unset | **AP12** in `add-property.test.js` |
| K2 | `_elements.js` `say.notInstalled` | create-element with `TA_PUBKEY` unset | **CE31** in `create-element.test.js` |
| K3 | `_memberships.js` `say.notInstalled({ add: true })` | add-to-concept with `TA_PUBKEY` unset | **AT44** in `add-to-concept.test.js` |
| K4 | `_memberships.js` `say.notInstalled()` | remove-from-concept with `TA_PUBKEY` unset | **RM42** in `remove-from-concept.test.js` |
| K5 | the same, through move-element | move-element with `TA_PUBKEY` unset | **ME44** in `move-element.test.js` gains the whole-sentence check |
| K6 | `_removal.js`, no assistant key | delete-concept with `TA_PUBKEY` unset | **DC50** in `delete-concept.test.js` |
| K7 | the same, through delete-set | delete-set with `TA_PUBKEY` unset | **DS25** in `delete-set.test.js` gains the whole-sentence check |
| K8 | `create-set.js`, no assistant key | create-set with `TA_PUBKEY` unset | **CS31** in `create-set.test.js` |
| K9 | `update-node.js`, no assistant key | update-node with `TA_PUBKEY` unset | **UN38** in `update-node.test.js` |
| K10 | `delete-node.js`, no assistant key | delete-node with `TA_PUBKEY` unset | **DN30** in `delete-node.test.js` |
| K11 | `_concepts.js` `lock`, no assistant key | create-concept with `TA_PUBKEY` unset | **CC12** in `create-concept.test.js` |

The kept sentences of AC3 stay held where story 94 holds them: S2 in AP12, S4 and S5 (with a key) in CC12, S9 in DC50, S12 in CS31, and S10 in MF7. Their assertions don't change, and each still passes.

If a case named here doesn't reach the sentence it is listed for, the builder adds one to that operation's suite that does, and corrects this table.

## The sweep

**KR1** Every `.js` file under `src/operations/catalog/graph/`, read as text: no string literal or template that contains `no assistant key` also contains `seed-firmware` or `Install it first`. The failure names each file and line. It checks that it read the folder's files and found at least eight literals that name `no assistant key`, so a move or a rewording that hides them can't make it pass by finding nothing.

**KR2** The AC1 sentence appears once in the folder's source, in one constant, and each of the files of the story's table and `_concepts.js` uses that constant (read as text: the name appears in each). This holds the "one constant" Decision.

## Criteria

| Criterion | Tests |
|---|---|
| AC1 | K1 to K11 (the sentence, whole), KR2 |
| AC2 | K1 to K11, by running each operation |
| AC3 | AP12 (S2), CC12 (S4, S5), DC50 (S9), CS31 (S12), MF7 (S10), unchanged and passing |
| AC4 | K1 to K11 |
| AC5 | KR1 |
| AC6 | the diff, read at review: no `code`, `status` or `when` change; protected paths untouched; the touched suites pass |

## Failing first

Committed before the code changes, K1 to K11, KR1 and KR2 fail: every keyless sentence still says "the firmware isn't installed" and names seed-firmware, and there is no constant.

## Runs

Each suite named above alone, `test/operations/graph/install-refusals-name-seed-firmware.test.js` alone, `test/operations/graph/memberships-shared.test.js` alone, then `node test/operations.test.js` once in the background. `bash scripts/harness-lint.sh`. `~/.tapestry/lmdb` must not exist after any run.
