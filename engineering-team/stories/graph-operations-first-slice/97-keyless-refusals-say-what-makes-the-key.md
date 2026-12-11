# Story 97: The graph operations' no-assistant-key refusals say what makes the key

**Status:** Done
**Created:** 2026-12-10
**Type:** Fix

## Background

Story 94 made the graph operations' "install it first" refusals name `lifecycle seed-firmware`. Seven of them fire because the instance has no assistant key, and they call that "the firmware isn't installed". An eighth, `_fields.js`'s, fires on such an instance because the set it looks for has no address without the key:

| File | What the sentence reports |
|---|---|
| `src/operations/catalog/graph/_properties.js` (`requireInstalled`) | no assistant key, the author of every property node |
| `src/operations/catalog/graph/_elements.js` (`say.notInstalled`) | no assistant key, so no element can be made |
| `src/operations/catalog/graph/_memberships.js` (`say.notInstalled`) | no assistant key, so no membership can be judged |
| `src/operations/catalog/graph/_removal.js` (`requireInstalled`'s first cause) | no assistant key, so no node can be told apart |
| `src/operations/catalog/graph/create-set.js` (`notInstalled`, its first cause) | no assistant key, so no set can be made |
| `src/operations/catalog/graph/update-node.js` | no assistant key |
| `src/operations/catalog/graph/delete-node.js` | no assistant key |
| `src/operations/catalog/graph/_fields.js` (`say.notInstalled`, for mark-field and map-fields) | no set of neo4j properties that are also fields, which has no address with no key |

`src/operations/catalog/graph/_concepts.js`'s `lock` adds `, and the instance has no assistant key` to its "no concept-header concept" sentence on such an instance. Each of these ends `Install it first with lifecycle seed-firmware, then try again.`

Seed-firmware refuses `no-assistant` on an instance with no key, and so does `POST /api/firmware/install`, so a caller who follows the advice is refused a second time. Neither install makes a key. What makes one is how the instance was set up:

- a container: `docker/entrypoint.sh` runs `setup/create_nostr_identity.sh` at every start, and the script makes the key when secure storage has none;
- a run from a checkout: `node scripts/run-from-checkout.js up` makes it (`scripts/run-from-checkout/assistant-key.js`).

`lifecycle restore` puts a backup's key in place, but only on an instance that has a key already: the safety backup it takes first reads the instance's own key and fails with none (`src/operations/catalog/lifecycle/_jobs.js`, `readIdentity` in `_identity.js`). So it is not a way to a first key.

`lifecycle status` already says the state in its own words (`src/operations/catalog/lifecycle/status.js`): "this instance has no assistant key, so none of the … concepts of the firmware it carries … has an address here, and nothing can be installed until it has one."

An instance with no assistant key is rare. These refusals are its only explanation in the graph operations.

## User-facing description

As a person or an agent who calls a graph operation on an instance with no assistant key, I want the refusal to say that the key is missing and what makes one, so that I don't try an install that refuses me too.

## Acceptance criteria

- [x] **AC1: One sentence says what makes the key.** One constant in `src/operations/catalog/graph/` holds the sentence every keyless refusal ends with, before `Nothing changed.` where the refusal has it:

  `The assistant key is made when an instance is set up: setup/create_nostr_identity.sh makes one when a container starts with none in secure storage, and node scripts/run-from-checkout.js up makes one for each run from a checkout. lifecycle status says when an instance has none.`

- [x] **AC2: The keyless sentences say the key is missing and stop sending the caller to an install.** In each of the first seven files of the table, the keyless sentence keeps what it says now up to its first colon (what is missing and what follows from it), drops `: the firmware isn't installed. Install it first with lifecycle seed-firmware, then try again.`, and ends `.` then the AC1 sentence, then ` Nothing changed.` where it ended with it. In `_concepts.js`'s `lock`, with no assistant key, the sentence becomes `This instance has no assistant key, so the concept-header concept (39998:<assistant>:concept-header), whose header every concept write locks first, has no address here.` followed by the AC1 sentence; with a key it is as it was. In `_fields.js`'s `say.notInstalled`, with no assistant key, the sentence becomes `This instance has no assistant key, so the set of neo4j properties that are also fields, which every mark starts from, has no address here.` followed by the AC1 sentence; with a key it is as it was.
- [x] **AC3: The other causes are as they were.** The refusals these builders throw for a missing concept (`_properties.js`'s property concept, `_removal.js`'s concept-header concept, `create-set.js`'s set concept, `_concepts.js`'s concepts with a superset and its concept-header concept with a key, and `_fields.js`'s set with a key) keep their sentences, character for character, seed-firmware advice included.
- [x] **AC4: Each sentence is held by running it.** Each keyless sentence, and each kept sentence of AC3, is held whole, character for character, by a suite that reaches it by calling the operation with the assistant key unset (or the concept taken out), as story 94's cases do. A keyless sentence doesn't contain `seed-firmware`, `install it first` or `/api/firmware/install`. A test that reads the source does not count.
- [x] **AC5: No keyless refusal sends a caller to an install.** A sweep over every `.js` file under `src/operations/catalog/graph/` finds no string that names "no assistant key" and also `seed-firmware` or `Install it first`, so a keyless refusal added later can't bring the advice back. It also pins how many strings in each file hold the install advice, so advice joined on from a second string, which the first check can't see, changes a count.
- [x] **AC6: Nothing else changes.** No refusal code, status or declared `when` text changes. No suite's assertion is loosened beyond the words this story changes. Nothing under `src/firmware/`, `src/operations/rules/` or `firmware/` changes, nor `docs/GRAPH_RULES.md` or `src/operations/catalog/lifecycle/_seed.js`.

## Decisions

**Name the two ways and point to status.** The task allows either. `lifecycle status` names the state but not what makes a key, so a refusal that only pointed there would leave the caller where they started. The sentence names the two ways that make a first key, each with the file or command a caller can find, and then status, which says when an instance has none. The task also lists `lifecycle restore`; it needs a key already (Background), so the sentence leaves it out.

**One constant, nine uses.** The sentence is long and names two files and two commands. Kept once, a change to how an instance makes its key changes one line, and the AC5 sweep and AC4's whole-sentence checks catch a copy that drifts.

**The code stays `not-installed`.** A caller that branches on the code sees what it saw. The declared `when` texts that say "the firmware isn't installed" for the keyless case stay too: the task is the messages, and a `when` change shows in the catalog every client reads. The Follow-up names it.

**The concept-header sentence says why it can't be found.** With no key, the concept-header concept may be in the graph, but its address is built from the key, so the instance can't name it. Saying "this graph has no concept-header concept" is then not what the code knows.

**The fields rule passes the new words on.** `src/operations/rules/field-mark-allowed.js` refuses with `_fields.js`'s `say.notInstalled()`, so on an instance with no key the rule's refusal says what makes the key too. No file in the rules folder changes.

**A Decisions section, no ADR.** No code, status, route or earlier decision changes.

## Out of scope

- The refusal code `not-installed` and the declared `when` texts of the keyless refusals.
- Making a key from an operation. No operation makes one today.
- Refusals outside `src/operations/catalog/graph/`.

## Follow-up

- **The declared `when` texts.** `_properties.js`, `_removal.js`, `create-set.js` and `_concepts.js` declare their `not-installed` refusal with words that call a missing key "the firmware isn't installed".
- **The relationship-type-allowed rule's keyless message.** With no key, the rule's `undeclared-type` message ends with the install advice too. It sits in the protected rules folder.

## Linked artifacts

- Story 94: `engineering-team/stories/graph-operations-first-slice/94-install-refusals-name-seed-firmware.md` (its Decisions, "Change the advice, not the diagnosis", and its Follow-up)
- Test plan: `engineering-team/stories/graph-operations-first-slice/97-keyless-refusals-say-what-makes-the-key.test-plan.md`
- Review: `engineering-team/reviews/graph-operations-first-slice/97-keyless-refusals-say-what-makes-the-key.md`
