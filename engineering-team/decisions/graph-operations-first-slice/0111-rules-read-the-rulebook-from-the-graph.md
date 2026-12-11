# ADR 0111: The rules group reads the rulebook from the graph

**Status:** Proposed
**Date:** 2026-12-10
**Story:** `engineering-team/stories/graph-operations-first-slice/111-rules-read-the-rulebook-from-the-graph.md`
**Rulings:** the owner ruled on 2026-12-11: Decision 5 is accepted, and Decision 7's three edits are accepted and built in this story. See "The owner's rulings" below.
**Builds on:** ADR graph-operations-first-slice/0080 (the installed-firmware reader, its kernel table, `ensure`), 0093 (`callOperation` loads the reader for four groups; the fakes and the harness), 0096 (`concepts()`, `basis()`), 0050 (what a check didn't run), 0051 (`rules list-rules`), 0037 (seed-firmware, the installed-firmware graph), 0043 (firmware ships as pinned releases)

## Context

1. **The reader.** `src/lib/installedFirmware.js` loads a snapshot with two reads, F1 (the relationship-type concept's elements) and F2 (the installed-firmware graph), and answers synchronous getters from it. `callOperation` calls its `ensure` before every operation of the groups `graph`, `rules`, `import` and `export` (ADR 0093 Decision 1). ADR 0080 Decision 1 left the rulebook to a later story, to be added to the reader's exports.
2. **The rulebook today.** `src/operations/catalog/rules/_rules.js` reads the folder `concepts/graph-rule/elements` under the firmware's folder, which it finds through the files module (`bookDir`). `bookItems(dir)` answers `[{ number, name, status, json }]`, one per file, and `rulebook()` keeps the first non-empty read for the life of the process. Firmware 1.0.0 holds twelve rule files, 49,268 bytes in all.
3. **Who calls it.**
   - `inOrder(rules)`, which sorts a check's rules by their number.
   - `rules check`, for `notRun` and `complete` (`coverageOf`).
   - `rules list-rules`, through `bookItems(bookDir())`, for each rule's number and words.
   - `lifecycle/_seed.js`'s `rulesCheck`, which calls `X.rulebook()` synchronously for the numbers in `leftOut`. That file is protected. `leftOut` is empty today: three rules have a scan and `SEED_RULES` names all three.
4. **`installed` in `rules list-rules`.** `installedOf` asks `src/firmware/element-sync.js` what the next firmware install would find for each rule's file: `same`, `differs`, `missing` or `blocked`. It requires the files module for the graph-rule concept's address and the assistant's key.
5. **The graph holds the rulebook.** Each rule is an element of the graph-rule concept, whose header is at `39998:<assistant>:graph-rule`, a kernel slug. Today's install makes or updates each element from its file, and names the node with the rule's name. seed-firmware writes them too and names each in the installed-firmware graph. An element's JSON has a `graphRule` section with `name`, `number`, `status` and the words.
6. **Anyone's letter can join the concept.** `import nostr` records any author's element whose `z` tag names the concept (ADR 0080 Context 4). The owner's own elements of the concept are signed by the assistant, as firmware's are.
7. **The protected rule.** `src/operations/rules/relationship-type-allowed.js` reads the files in two places: `firmwareTypes()` reads the manifest, the relationship-type element files and `allRelationshipTypes()`, once per process, and `declaredTypes()` takes three names from `relAlias`. `conceptHandle()` writes `39998:<assistant>:relationship-type` out. Another unmerged story changes the `undeclared-type` message in the same file. The owner has not ruled that this story may edit the file.
8. **Two more protected rules reach the files through a helper.** `property-has-one-parent.js` calls `K.isFirmware`, and `word-types-hold-concept-keys.js` calls `K.firmwareNodeAddresses()` and `K.isFirmware`, for a finding's `firmware` mark. Those helpers are in `src/operations/catalog/graph/_concepts.js` and stay on the files until the story that moves what firmware made (ADR 0093 Decision 3). A probe on this branch, with the firmware folder set to an empty one:
   - `rules check` for `set-has-a-parent` over `classThreadSeed.js`'s `ruleGraph()` answers 200 with its violations;
   - `rules check` for `property-has-one-parent` over `propertyParentsGraph.js`'s graph answers 500, "Firmware manifest not found";
   - `rules check` for `word-types-hold-concept-keys` over `wordTypesGraph.js`'s graph answers the same 500.
9. **The brain rules** reach `K.isFirmwareNode` when they write a finding's way on. `rules check-brain` holds no rulebook of the old kind and calls neither `rulebook()` nor `inOrder`.
10. **The allowed list** in `test/operations/firmware-files-readers.test.js` holds 19 files. Three are this story's: `rules/_rules.js`, `rules/list-rules.js` and `src/operations/rules/relationship-type-allowed.js`. `src/firmware/element-sync.js` is on it as today's install's.
11. **Tests pinned to two reads.** `test/operations/graph/names-from-reader.test.js` counts the load's reads in GN7, GN8 and GN14, and `test/operations/graph-fake.test.js` GF1 compares the fakes over F1 and F2.
12. **Three questions the epic left open** apply here: whether `element-sync.js` is edited, where the mark check for seed-firmware's record lives, and whether `rules list-rules`' `installed` column and `graph link-set`'s `pruned` stay.

## Options considered

### Where the rulebook's read lives

- **In `_rules.js`, with a load of its own.** The rules group would hold a second snapshot with its own freshness rule, and its own copy of the test for which elements are firmware's. `_seed.js` calls `rulebook()` outside any rules operation, so the load would also need a caller there. Rejected.
- **In the reader, loaded only when a caller asks for it.** The snapshot would have two states, with and without rules, and two callers that overlap would want different loads. Rejected for the extra states.
- **In the reader, as a third read of every load.** Chosen (Decision 1). One snapshot and one freshness rule. The cost is one more read per load, of about 49 KB on firmware 1.0.0, beside F2's 409 KB.

### What answers with no rule in the graph

- **A table of the twelve rules in code.** It would copy `docs/GRAPH_RULES.md` into a second place, and the rules' code can't carry their numbers, since that folder is protected. Rejected.
- **Nothing.** Chosen (Decision 2). The operations already answer a rulebook that can't be read: `bookRead: false`, `notRun` with no numbers, `complete: false`.

### `installed` in `rules list-rules`

- **Keep the comparison with the files.** `list-rules.js` then stays on the allowed list. Rejected.
- **Keep the key and answer null always.** A key that says nothing. Rejected.
- **Give the key a new meaning: whether the element is as seed-firmware installed it,** from the node's own record and `_seed.js`'s `contentOf`. It needs each element's name and tags, answers null on every instance today's install wrote, and repeats what `graph describe-node` says under `provenance.installed`. Kept as the fallback if the owner wants the key.
- **Take the key out.** Chosen (Decision 5, accepted by the owner on 2026-12-11).

## Decision

### Decision 1. The reader loads the rulebook, as a third read

`src/lib/installedFirmware.js`'s load runs one more statement after F1 and F2. **F3**, with `handle` the graph-rule concept's address by the kernel's rule and the names the kernel's, as in F1:

```
MATCH (h:NostrEvent|TapestryNode {uuid: $handle}) WHERE h:ConceptHeader
MATCH (h)-[:INIT]->(:Superset)-[:PROP*0..]->()-[:TERM]->(e)
WITH DISTINCT e
OPTIONAL MATCH (e)-[:TAG]->(t:NostrEventTag {type: 'json'})
RETURN e.uuid AS address, e.pubkey AS author, e.name AS name, t.value AS json
```

It is F1's statement with one more column. F1's text is not changed, since tests hold it.

The reader gains one export, `graphRules()`. It answers an array ordered by name, each entry `{ address, name, number, status, json }`:

- `json`: the element's JSON, read through the store when its tag is an `lmdb:` reference, when it is an object with a `graphRule` section that is an object. Otherwise null.
- `name`: `graphRule.name` when it is a non-empty string. Otherwise the node's `name`, trimmed, when that is a non-empty string.
- `number`: `graphRule.number` when it is an integer, else null. `status`: `graphRule.status` when it is a string, else null.

This is what `bookItems(dir)` answers for a file, with the node's name in place of the file's name.

**Which elements are the rulebook's.** The reader's test for the relationship types (ADR 0080 Decision 3), without the kernel's slugs, since the kernel holds no rule names:

- with an installed list, an element whose address the list names;
- with no list, or one that can't be read, an element whose `author` is the assistant.

Any other element is ignored without a report. With no list, the owner's own element of the graph-rule concept counts as a rule of the book, because nothing in the graph tells it from firmware's. It shows in `rules list-rules` and in `notRun` as `no-code`, which is true of it.

**What the load reports,** in `problems()`:

- `unreadable-rule`: a rulebook element whose JSON gives no `graphRule` section. It stays in the answer by its node's name, with `json`, `number` and `status` null. One with no name either is left out.
- `duplicate-rule`: two rulebook elements with one name. The one with the lower address is used, and the message names both.

**Before the first load, with no assistant key, and when the graph holds no rule,** `graphRules()` answers `[]`. A failed load keeps the snapshot it had, rules included (ADR 0093 Decision 1).

The getters still run no statement. `callOperation` is not edited: the rules group is already one of its four.

### Decision 2. `rulebook()` answers from the reader, and the folder readers go

In `src/operations/catalog/rules/_rules.js`:

- `rulebook()` answers the reader's `graphRules()` as `[{ number, name, status }]`. It stays exported and synchronous, and never throws. Its process-long copy goes: it reads the snapshot at each call, so a rule added to the graph is in the next check after the reader's next load.
- `bookDir()`, `bookItems(dir)` and `readBook(dir)` are removed, with the `fs` require. Nothing under `src/` reads a folder of rule files after this story. `path` stays for `coverageOf`.
- `inOrder`, `coverageOf` and `completeOf` are not edited.

`_seed.js`'s `rulesCheck` keeps calling `X.rulebook()`, twice: for `leftOutOf`, and through `judgeNodes`, whose `inOrder` puts the install's rules in the rulebook's order. That order decides `rulesCheck.first`, the first 20 findings by rule. Lifecycle is not one of the four groups `callOperation` loads the reader for, so with no load the rulebook would be `[]` and the rules would run by name; and a server's snapshot from before the install would not hold the rule elements the install just wrote.

**Amended in review round 1 (finding 1).** `seed-firmware.js` loads the reader itself, after its write and before `rulesCheck`: it calls `invalidate()`, then `ensure` over the graph, so the snapshot holds the rulebook the install just wrote. The install's three rules then run as at the base, by number: set-has-a-parent (6), property-has-one-parent (11), word-types-hold-concept-keys (12), and `leftOutOf` gets the numbers too. A load that fails is let go: the rules then run on the last snapshot, or by name with none, and `rulesCheck` reports what its own reads meet. The edit is four lines beside the call of `rulesCheck`; `_seed.js` is not edited.

### Decision 3. `rules check` reads the same book

`check.js`'s code is unchanged apart from its description. What its answer says follows the graph:

- `notRun` names the rules of the graph's rulebook that didn't run, with the graph's numbers, and any the code holds beside them.
- `complete` is true on the last page only when the graph's rulebook gave a rule, every rule on it ran and nothing went unjudged.
- The rules run in the order of the graph's numbers, then by name. With no rulebook in the graph they run by name.

The description's third paragraph says the rulebook is the graph-rule concept's elements in this instance's graph, that firmware 1.0.0's holds twelve, and that with none in the graph `notRun` holds only the rules the code holds, with no numbers.

### Decision 4. `rules list-rules` answers the graph's words

`list-rules.js`'s `run` becomes: `book` is the reader's `graphRules()`, and the answer is `{ bookRead: book.some((r) => r.json), rules: listed({ book, loaded: loadRules().rules }) }`. It makes no read of its own. `installedOf` goes, with the requires of the files module, `src/firmware/element-sync.js`, `../../graph` and `_elements.js`.

- Each rule's `number`, `status`, `says`, `kind`, `refusesOrReports`, `enforcedBy` and `source` are the graph element's. An owner who edits a rule's element sees the edit here.
- `bookRead` is whether any rule of the rulebook could be read from the graph.
- A rule the code holds and the graph doesn't is listed with `number` null and no words, as a rule the book lacks is today.
- A rule with no code whose element is missing from the graph is not listed, since nothing names it.
- With no assistant key the answer holds the code's rules alone and `bookRead: false`. Today it holds the files' words there.

The description says the rules come from the graph-rule concept's elements in this instance's graph, which firmware installs, and drops the paragraph on `installed`.

**Amended in review round 1 (finding 2): a graph that can't be read fails the operation.** Before this story the operation's own read failed over such a graph, and it answered 500. Now it reads nothing itself, and `callOperation`'s load lets a failed load go, leaving the last snapshot, or none. So `run` looks at the reader's `problems()` first: while the last load failed (`load-failed`, which the next good load clears), it throws, and the answer is 500 `failed`, naming the failure. Of the two ways to treat a snapshot older than the failed load, saying so in the answer or refusing it, this takes refusing: `bookRead` false keeps one meaning, the graph holds no readable rule, and an answer never presents an older rulebook as the graph's. The description says it fails when the graph can't be read. `docs/GRAPH_OPERATIONS_CATALOG.md`'s row for `list-rules` says the same.

### Decision 5. `installed` leaves `rules list-rules`

**This decision takes a key out of an operation's answer, so it was the owner's to accept. The owner accepted it on 2026-12-11.**

`installed` goes from each rule's entry, from `RULE.required` and from `listed`'s arguments.

- Its meaning was what the next firmware install would find when it compared the rule's file with the graph. The operation no longer reads the file, and the words it answers are the graph's, so there is nothing left for it to compare.
- What an install would change is the install's to say: `lifecycle seed-firmware` names each node it keeps or changes, and `graph describe-node` answers a node's `provenance.installed`.
- If the owner wants the key kept, the fallback is the third option above: `same` when the element is as seed-firmware installed it, `differs` when it was edited since, null with no record. That adds a read to the operation and a call into `_seed.js`'s `contentOf`.

### Decision 6. The epic's open questions, for this story

- **`src/firmware/element-sync.js` stays unedited.** `list-rules.js` stops requiring it, and after this story `src/firmware/install.js` is its only caller under `src/`. It stays on the allowed list as today's install's and leaves with it.
- **The mark check is copied, never exported from `_seed.js`.** This story adds no second copy. The reader's copy (ADR 0080 Decision 8), pinned to `_seed.js`'s `seeded` by a test, already says whether the graph holds a list, and F3's test of which elements count uses that answer. `_seed.js` is not edited and gains no export. With Decision 5 accepted, no node's own `installed` record is read here.
- **`installed` in `rules list-rules`:** it goes, as Decision 5 says.
- **`pruned` in `graph link-set`:** this story doesn't reach it. It is one of the three things `firmwareLinks()` in `_sets.js` answers, worked out from the firmware's files, and that function stays on the allowed list for the story that moves what firmware made. **A proposal for the owner, to rule on with that story:** `pruned` names the supersets that today's install's prune pass covers. It describes what a rerun of that install would do, and the installed list records no such thing, so it stays while that install is the install and leaves with it.

### Decision 7. The protected rule reads the reader

**Written as a proposal for the owner, since `src/operations/rules/` is protected. The owner accepted all three edits on 2026-12-11, and this story builds them. No message text in the file changes.**

Three edits, by the line numbers of the branch's base. None touches the messages in `violations` (lines 147 to 168), which the other unmerged story changes.

**(a) Lines 58 to 82, `firmwareReserved` and `firmwareTypes()`,** become:

```js
/** { alias: what makes it } for every relationship type the installed firmware declares, from the reader's snapshot. */
function firmwareTypes() {
  const out = {};
  for (const data of Object.values(require('../../lib/installedFirmware').relationshipTypes())) {
    const rt = data && data.relationshipType;
    if (!rt || typeof rt.alias !== 'string' || !rt.alias) continue;
    out[rt.alias] = FIRMWARE_MADE[rt.alias] || BY_CATEGORY[rt.category] || 'firmware';
  }
  return out;
}
```

Why: this is the read of the firmware's folder that keeps the file on the allowed list. The reader answers the same fourteen types on firmware 1.0.0. The once-per-process copy goes, so a type the installed firmware adds is reserved after the reader's next load.

**(b) Lines 116 to 119, the top of `declaredTypes()`,** become:

```js
  const { INIT, PROP, TERM } = require('../../lib/installedFirmware').rel();
```

Why: the three class-thread names are the last use of the files module in the file.

**(c) Lines 92 to 96, the body of `conceptHandle()`,** become:

```js
  return require('../../lib/installedFirmware').conceptAddress(CONCEPT_SLUG);
```

Why: the function writes the slug-and-address rule out, which belongs in the reader's `KERNEL` alone. `conceptAddress` answers null with no assistant key, as the function does today. This edit is not needed for the allowed list and can be ruled on apart from (a) and (b).

The header comment's line that says the reserved types are read from the active firmware's relationship type elements would say they come from the installed firmware, through the reader.

**What it changes.** Nothing on firmware 1.0.0. Elsewhere:

- With no installed list, the reader counts a firmware relationship type only when the kernel holds its slug (ADR 0080 Decision 3). A type a later firmware adds beyond the fourteen would be reserved only once a list names its element. The files reserve it today whether or not it is installed.
- When the graph's firmware element holds another alias, that alias is the reserved one.

**Who loads the reader for it.** The rule runs in the guards of `graph add-relationship` and `graph remove-relationship`, both graph operations, so `callOperation` has loaded the reader. A caller that reaches the rule with no load gets the kernel's fourteen.

**What still reads the files after this story:**

- `property-has-one-parent.js` and `word-types-hold-concept-keys.js`, through `_concepts.js`'s `isFirmware` and `firmwareNodeAddresses` (Context 8). They need no edit in the protected folder. They follow when the story that moves what firmware made changes `_concepts.js`.

### Decision 8. The allowed list holds 16

`test/operations/firmware-files-readers.test.js`'s list goes from 19 to 16. Off it: `src/operations/catalog/rules/_rules.js`, `src/operations/catalog/rules/list-rules.js` and, with Decision 7 accepted, `src/operations/rules/relationship-type-allowed.js`.

A new check, FL6, holds that no file under `src/operations/catalog/rules/` or `src/operations/rules/` requires the files module or anything under `src/firmware/`.

As first written, before the ruling, the list held 17, with `relationship-type-allowed.js` on it and FL6 holding the files module inside its `firmwareTypes` and `declaredTypes`.

### Decision 9. The fakes run F3, and the harness gives a suite firmware 1.0.0's rulebook unless it seeds its own

- **The fakes.** `graphFake.js`'s read of a concept's declared elements already answers the columns F3 returns, `name` among them. One test holds that it and the Cypher engine answer F3 with the same rows.
- **The helper.** `test/helpers/installedFirmwareGraph.js` gains `RULES`, the twelve rules of firmware 1.0.0 as `{ number, name, status }`, written out there; `ruleJson(rule)`, the JSON of a rule's element; `seedRulebook(state, opts)`, which puts the elements under the graph-rule concept in a state; and `rulebookRows(ta)`, the rows F3 answers for the twelve. A test holds `RULES` to `docs/GRAPH_RULES.md` through `test/helpers/rulebook.js`.
- **The harness.** Its quiet read (ADR 0093 Decision 5) answers F3 with `rulebookRows(ta)` when the graph fake's own answer to F3 is empty. So every suite that runs over a graph with no graph-rule element keeps the numbers and the order it has today, and no seed changes. A scenario with `rulebook: 'graph'` gets the fake's rows alone, and so does one with `firmwareLoad: 'through-graph'`.
- **Tests that count the load's reads** count three.

## Consequences

- **Enables:** `rules list-rules`, `graph add-relationship` and `graph remove-relationship` answer with no firmware folder. `rules check` takes its numbers, its order and its `notRun` from the installed firmware. A hand-built firmware's rules show without a code change, once its elements are in the graph.
- **Costs:**
  - One more read in every load of the reader, for every group that loads it and for the routes that call `ensure`: about 49 KB on firmware 1.0.0, at most once in five seconds a process.
  - The rulebook an instance answers is as old as its installed firmware. A rule file added to the code shows with no number until its element is installed.
  - With no installed list, the owner's own element of the graph-rule concept counts as a rule of the book.
  - The harness answers a rulebook that the test graph doesn't hold. One option turns that off.
- **Changes an answer?** Yes.
  - `rules list-rules` loses `installed` (Decision 5). Over a graph that can't be read it answers 500, as before, and also when only the reader's last load failed (Decision 4, review round 1). Its words are the graph's. With no assistant key, or no rule in the graph, `bookRead` is false where the files made it true.
  - `rules check`'s `notRun`, `complete` and order follow the graph's rulebook. On an instance whose install ran with the files it carries, they are what they were.
  - The reader's `problems()` gains `unreadable-rule` and `duplicate-rule`.
  - `relationship-type-allowed` reserves the types the reader answers, after each load, with the graph's aliases (Decision 7). On firmware 1.0.0 these are the fourteen the files declare.
- **Firmware reinstall required?** No.
- **Not done here, said plainly:** `rules check` and `rules check-brain` don't yet pass their whole suites with no firmware folder. A finding of `property-has-one-parent` or `word-types-hold-concept-keys`, and a brain rule's way on, reach `_concepts.js`'s helpers for what firmware made, which read the files (Context 8 and 9). That is the other story's, and it is the epic's condition for this one that this story can't meet alone.
- **Not checked, for the build:**
  - whether any suite beyond those in Context 11 counts the reader's reads;
  - the plan Neo4j picks for F3, which has F1's shape.

## The owner's rulings (2026-12-11)

- **Decision 5 is accepted.** `installed` leaves `rules list-rules`. The fallback, a key read from seed-firmware's record, is not built.
- **Decision 7 is accepted, all three edits.** `firmwareTypes()` reads the reader's `relationshipTypes()`, `INIT`, `PROP` and `TERM` come from the reader's `rel()`, and `conceptHandle()` answers the reader's `conceptAddress`. No message text in the file changes, since another unmerged branch changes the `undeclared-type` message. Nothing else under `src/operations/rules/` changes.
- So the allowed list holds 16 (Decision 8), and `graph add-relationship` and `graph remove-relationship` answer with no firmware folder.

## Amendment (rebase over story 101)

Story 101 merged first. It takes set-has-a-parent out of `rules check` and `rules repair` through `RETIRED`, a list held in `_rules.js`, and this story takes each rule's number, order and status from the graph. The two readings fit together, since the graph's rulebook says what the rules are, and the list in code says which loaded rule a check skips. So set-has-a-parent stays in `notRun` with the graph's number and the reason `retired`, and `rulesAsked`, `coverageOf` and `listed` keep their `retired` argument, with `listed` reading it beside the graph's book. AC7's probe ran a check of set-has-a-parent, which a check now refuses. With the firmware folder empty, the two rules a check still runs read the files when they find a violation (RB21), so RB19 runs every rule the check can run over a graph where neither finds one, and holds that `notRun` gives the graph's numbers. AC7's clause that such a check answers its violations waits on the story that moves `isFirmware` off the files. The other tests that named set-has-a-parent in a check now name word-types-hold-concept-keys, and RB14b orders property-has-one-parent before it.

## Out of scope

- Any edit under `src/firmware/`, `firmware/` or to `src/operations/catalog/lifecycle/_seed.js`, or to `docs/GRAPH_RULES.md`. Under `src/operations/rules/`, any edit but Decision 7's three.
- `isFirmware`, `firmwareNodeAddresses`, `firmwareElements`, `firmwareLinks` and `firmwareMemberships`, and `pruned` with them.
- `seed-firmware.js` beyond the reader's load before `rulesCheck` (Decision 2, review round 1).
- `rules repair` and `rules check-brain`, whose code is not edited.
- Showing the reader's `problems()` in `rules list-rules`.
