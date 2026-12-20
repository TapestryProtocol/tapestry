# ADR 0002: `list-elements` gives each set its lock reasons, judged in bulk by the operations' own checks

**Status:** Accepted
**Date:** 2026-12-20
**Story:** `engineering-team/stories/concept-sets-workspace/2-list-elements-lock-reasons.md`
**Amends:**
- `engineering-team/decisions/graph-operations-first-slice/0011-list-elements-and-the-read-conventions.md`, and `engineering-team/decisions/tapestry-explorer-read/0003-the-concept-page-its-reads-and-its-addresses.md` Decision 2: with `sets`, each set of an element carries two reasons, and a concept's listing carries one more field. Every other decision stands.
- `engineering-team/decisions/tapestry-explorer-change/0010-move-an-element.md` Decision 1: `list-element-moves` judges a set's firmware and author claims through the shared check of Decision 7. Its answer doesn't change.

## Context

`graph list-elements` (`src/operations/catalog/graph/list-elements.js`) pages a concept's or a set's elements, at most 200 at a time. With `sets` it runs one more statement (`setsOf`, `list-elements.js:35`) and gives each element the sets of the listed walk that hold it directly, each `{ tapestryKey, name }` (`list-elements.js:175`). Nothing in it says whether those memberships can change.

Three writes refuse a change to a membership for reasons that hold every time, whatever else the call says:

- **`remove-from-concept`** (`remove-from-concept.js:93`), in this order:
  - step 3, `M.theNode`: `tag-node`, then `made-elsewhere` for a node another operation looks after. A concept header is taken.
  - step 3, `M.theConcept`: `reserved-key` for word or graphContext. Then `made-elsewhere` when the node is a concept header and the concept's elements are made by another operation.
  - step 3, `X.whereTo`: `not-a-set` for a `set` that isn't a set or a superset with an address.
  - before its steps, the rule `node-has-a-concept` (`src/operations/rules/node-has-a-concept.js`), its guard. It steps aside exactly where steps 1–3 would refuse. Otherwise it refuses `last-concept` when no concept but word or graphContext would still reach the node once those links are gone. So in effect `last-concept` comes between step 3 and step 6.
  - step 6: `firmware-membership`, only while safety is on (`FS.firmwareLocked()`). Then `author-claim`. Both judge every link the take-out would remove (`M.waysIn` from the set and every set below it) and the concepts the node would leave.
- **`move-element`** (`move-element.js`, `apply`), in this order:
  - step 4: `tag-node`. Then `made-elsewhere` for any node another operation looks after, a concept header included.
  - step 5, `from`: `not-a-set`, then `properties-set`.
  - then `firmware-membership` and `author-claim`, over `from`'s own direct links, with no concept left.
- **`add-to-concept`**: `M.theConcept(..., { add: true })` refuses `reserved-key`, `no-superset` or `made-elsewhere` for the whole concept, through `X.addRefusalOf`, which `list-concepts`' `takes` also uses (ADR tapestry-explorer-change/0019 Decision 3).

`list-element-moves` (`list-element-moves.js:106`) already gives the move's every-time refusals for one node. It runs move-element's own helpers, but with several reads for each set (`list-element-moves.js:148-157`). A page of 200 elements would cost about 2,000 statements.

The helpers that make each judgement don't read the graph once they have their inputs:
- `M.memberRefusal`, `M.isHeaderHit`, `X.changedElsewhere`, `X.madeElsewhere`, `X.addRefusalOf`, `S.kindOf` and `M.authorClaim` work on facts already read.
- `M.firmwareMembership` reads the installed-firmware list from memory (`_memberships.js:571`).

What needs the graph is their inputs: the node read whole with its tags, the concepts reaching it, their headers, the links into it, and the sets' labels. `M.nodesWithJson` (`_memberships.js:499`) already reads many nodes with their tags in one statement. `F.conceptsOfNodes` (`_fields.js:515`) already reads many nodes' concepts in one statement, walking up from a list of keys.

The suites run stack-free over `test/helpers/graphFake.js`, whose path fake (`test/helpers/pathCypherFake.js`) already runs those shapes: a walk up from `IN $keys`, `elementId(r)` and `labels(x)`. `list-elements-sets.test.js` ES10 counts statements per page.

One open pull request, #524 (lean answers), edits `docs/GRAPH_OPERATIONS_CATALOG.md`, `clients/cli/skill/SKILL.md` and `src/operations/reads.js`. No open A12.15 branch edits a file this ADR names.

## Options considered

### Option A — The operations' per-node helpers, element by element

Loop over the page and call, for each element, what `list-element-moves` calls for one node, plus the take-out's counterparts.

- **Pros:** exact, since these are the same helpers in the same order; very little new code.
- **Cons:** the statements grow with the page: several per element and three or more per set, about 2,000 for a page of 200. That fails AC5. Word's workspace, 2,929 elements in 15 pages, would cost tens of thousands of statements.

### Option B — Ask the operations themselves

For each membership, run story 1's dry-run take-out. For each element, run `list-element-moves`.

- **Pros:** exact by construction, with every refusal the take-out's own.
- **Cons:**
  - A write transaction and two node locks for each membership, so a page of 200 opens hundreds of transactions.
  - Each dry run holds its locks while it runs, so loading the workspace would make the owner's own writes wait.
  - A read would become a stream of writes, which also fails AC5.

### Option C — Bulk reads feeding the operations' own checks, in each operation's order

- A fixed set of statements reads every input for the whole page at once: the nodes with their tags, each node's concepts with the last link of each, the headers, the links into each node from each of its sets, and the sets.
- Then, for each membership, the remove and move reasons are worked out in JavaScript. They call the operations' own check functions in each operation's order, so no graph is read per row.
- **Pros:**
  - The statements don't grow with the page.
  - Each judgement is the operation's own function, given the inputs the operation would read.
  - `list-element-moves` can share the firmware and author check, the part that follows the safety switch, so the two reads can't drift there.
- **Cons:**
  - The order of the take-out's checks is written in a second place, beside `remove-from-concept`.
  - Its inputs are read by new bulk statements whose results must equal `M.waysIn` and `F.conceptsOfNodes` row by row.
  - Tests pin both against the operations themselves (AC2).

### Option D — One Cypher statement

- Work out every reason in Cypher.
- **Cons:** the firmware list and the concepts looked after elsewhere live in JavaScript (`installedFirmware.js`, `X.changedElsewhere`), so Cypher would have to restate them. That is the drift Option C avoids. Rejected.

## Decision

We chose **Option C**. It is the only option that keeps a page's cost fixed while each judgement stays the operation's own function.

**1. The answer.**
- With `sets`, each set an element is in carries two more fields beside `tapestryKey` and `name`:
  - **`removeRefused`**: what `remove-from-concept` refuses, every time, when it takes the element out of the listed concept with this set as `set`. One of `tag-node`, `made-elsewhere`, `reserved-key`, `not-a-set`, `last-concept`, `firmware-membership`, `author-claim`, or null.
  - **`moveRefused`**: what `move-element` refuses, every time, when it moves the element with this set as `from`, into a set that passes its checks of `to` and keeps the node's concepts (one `move-element` refuses neither `leaves-concept` nor `joins-concept` for). One of `tag-node`, `made-elsewhere`, `not-a-set`, `properties-set`, `firmware-membership`, `author-claim`, or null.
- The names follow the three operations: `remove-from-concept`, `move-element` and `add-to-concept`.
- A set with no tapestryKey (`setsByElement` answers it null) carries null for both, because no call can name it.
- **`addRefused`**, a top-level field, comes only with a concept's listing with `sets`. It says what `add-to-concept` refuses every add to that concept with: `reserved-key`, `no-superset`, `made-elsewhere`, or null. A set's listing doesn't carry it (the story's open question 3). Nor does a listing without `sets`.
- For example, one set of one element:
  ```json
  { "tapestryKey": "…", "name": "mammals", "removeRefused": "author-claim", "moveRefused": null }
  ```

**2. What `removeRefused` judges, in `remove-from-concept`'s order.** For element `e` and set `s`, the first of these that holds is the reason:

1. Step 3, the node: `M.memberRefusal(facts, hit)`, which gives `tag-node`, then `made-elsewhere`. `hit` is `X.changedElsewhere` over the headers of every concept reaching `e`, its labels and its address, as `M.lookedAfterElsewhere` gives it.
2. Step 3, the concept: for a concept's listing, the listed concept; for a set's listing, every concept whose class thread reaches the listed set. The reason holds only when it holds for each of them, so it holds whichever one a call names.
   - `reserved-key`: the concept's key, `keyOf(header, concept)` as `M.theConcept` reads it, is word's or graphContext's.
   - `made-elsewhere`: `M.isHeaderHit(hit)` and `X.madeElsewhere(concept uuid)`.
3. Step 3, the set: `not-a-set` when `s` isn't that concept's superset and `S.kindOf(s)` is `other`.
4. The guard, using the links `M.waysIn({ anchor: s, node: e })` would find:
   - `stays` is the concepts still reaching `e` through a link outside those, as `F.conceptsOfNodes(..., { without })` gives them, keeping those whose key isn't reserved.
   - `last-concept` when `stays` is empty, as `node-has-a-concept` judges it.
5. Step 6, over the same links:
   - `left` is the concepts reaching `e` now that aren't in `F.conceptsOfNodes(..., { without })`'s answer.
   - `judged` keeps the concepts whose key isn't reserved, each with its header's address.
   - Then, in order: `firmware-membership` while safety is on and `M.firmwareMembership(read, { facts, ways, left: judged })` says so; then `author-claim` when `M.authorClaim({ facts, tags, ways, left: judged })` does.

Not judged, because each depends on the graph beyond these links or on the call's other inputs, or can't happen for a listed row:
- `not-installed`;
- `unknown-*`, `not-in-class-thread` and `no-superset`;
- `other-concept`;
- `unreadable-json` (step 7), a state of the node that `update-node` fixes.

Story 1's dry run answers these.

**3. What `moveRefused` judges, in `move-element`'s order.**
1. Step 4: `tag-node`, then `made-elsewhere` whenever there is a `hit`, a concept header included: a header never moves.
2. Step 5, `from` = `s`: `not-a-set` (`S.kindOf`), then `properties-set`.
3. Then, using only `s`'s own direct links into `e`, with no concept left: `firmware-membership` while safety is on, then `author-claim`.
   - `move-element` judges these two over the concepts a move would leave. A target that leaves a concept can therefore be refused one of them for its own sake, as a move of firmware's string element out of numeric pets into lap pets is refused `firmware-membership`, because it would leave json-data-type. That refusal belongs to the target, as `leaves-concept` does, and `list-element-moves` doesn't offer such a target.

This is exactly what `list-element-moves` answers for a set row: its top-level `tag-node` and `made-elsewhere`, then its row's `refused`.

Not judged: `same-set`, `not-installed`, every check of `to`, `different-concepts`, `not-in-from`, `leaves-concept` and `joins-concept`. They depend on `to`, or can't happen (since `s` holds `e`). One consequence: a move out of a set that only word or graphContext reach is refused `different-concepts` whatever the target, and its row doesn't say so. `addRefused: reserved-key` marks such a workspace, and the epic shows no write control there.

**4. `addRefused`.**
- `X.addRefusalOf({ oKey: keyOf(header, concept), uuid: concept.uuid, hasSuperset })`: the same pieces `M.theConcept(..., { add: true })` and `list-concepts`' `takes` judge.
- Unlike the story's list, it can be `no-superset`. `add-to-concept` refuses that too, and the one shared definition gives it.

**5. The safety switch.**
- `FS.firmwareLocked()` is read once per call.
- While it is off, `M.firmwareMembership` isn't consulted and no row says `firmware-membership`; the next check stands in its place, as in both operations (ADR firmware-safety-switch/0002).

**6. The bulk reads, and the bound AC5 names.**
- With `sets`, after `setsOf`, the reasons read:
  - **L1**, the page's nodes read whole with their tags: `M.nodesWithJson(read, keys)`, as it is.
  - **L2**, every concept reaching each node, with the last link through which it does. This is `F.conceptsOfNodes`' statement with `elementId(r) AS rel` added to its `RETURN`.
    - A concept is in `left` exactly when every one of its links into `e` is among the links the take-out would remove.
    - That is `conceptsOfNodes(..., { without })`'s reading, since `without` tests that same last link.
  - **L3**, the headers of every concept from L2, together with the listed concept, or each concept reaching the listed set: `K.headersByKey`, once.
  - **L4**, every link into each node from each of its sets or a node below it. It walks up from the page's nodes, in L2's shape, to each set row by `IN $sets`. It is then kept to the pairs `setsOf` answered. For each pair it gives the rows `M.waysIn({ anchor: s, node: e })` gives: `from`, `uuid`, `labels` and `rel`.
  - **L5**, the page's sets read whole, for `S.kindOf`.
  - **L6**, which of them are Properties Sets: `K.isPropertiesSet`'s statement over a list.
  - **The concept.**
    - For a concept's listing: `F.conceptOf` and `S.supersetOf` of the listed concept.
    - For a set's listing: `X.conceptsReaching` of the listed set, then `F.conceptOf` and `S.supersetOf` of each concept it finds.
- **The bound.** The reasons add statements whose number doesn't depend on the page:
  - **at most 8** for a concept's listing;
  - **at most 7, plus 2 for each concept reaching the listed set**, for a set's listing.
- Every one is a read.
- An empty page reads only what `addRefused` needs: at most 3, for a concept's listing.

**7. One place for the checks.**
- A new module, `src/operations/catalog/graph/_locks.js`, holds four things:
  - the bulk reads of Decision 6;
  - the remove check of Decision 2;
  - the move check of Decision 3;
  - the claim check both end with: `firmware-membership` while safety is on, then `author-claim`.
- Each check is written as calls to the operations' own functions named above.
- `list-element-moves` replaces its firmware and author lines (`list-element-moves.js:155-157`) with the shared claim check.
  - Its `not-a-set` and `properties-set` lines (`:151-152`) stay. They call `S.kindOf` and `K.isPropertiesSet`, as `_locks.js` does.
  - Its reads, their order, its answer and its suite stay the same.
- `remove-from-concept`, `move-element` and `add-to-concept` stay the authority, and their code doesn't change. Each gains one comment, at the checks Decisions 2–4 follow, saying that `list-elements` follows them in `_locks.js`.

**8. Nothing else changes.**
- Without `sets` the answer is byte-identical to today's.
- With `sets`, these are all unchanged: every row and its order, `kept`, `leftOut`, the cursor, its scope (which already holds `sets`), `setsOf`, `setsByElement`, and each set's `tapestryKey` and `name`.
- The reasons don't read the point of view, so they are the same under `pov` owner and everyone.

**9. The declaration and its documents.**
- The `sets` input's description adds that each set says what always stops a take-out from it or a move out of it, and that a concept's listing says what stops every add.
- `ELEMENT.sets` items gain `removeRefused` and `moveRefused`, both required, each a nullable string with Decision 1's enum.
- The result gains `addRefused`, a nullable string with its enum, not required.
- The description gains one paragraph saying what each reason judges, what it doesn't, and that the firmware reason follows the safety switch.
- The /docs entry comes from the declaration.
- The catalog's `list-elements` row (§1, `docs/GRAPH_OPERATIONS_CATALOG.md:82`) names the three fields and cites this ADR.
- `SKILL.md`'s line on `list-elements` (`clients/cli/skill/SKILL.md:183`) says the same in a sentence.

### Departures from the story, ratified by David at this ADR's gate on 2026-12-20 (the `last-concept` one by Amendment 1, at the tests gate)

- **Four codes beyond the story's lists.** These are `tag-node` and `not-a-set` for both reasons, `reserved-key` for removes, and `no-superset` for adds.
  - Each reason is the first refusal the operation gives, in the operation's order. Leaving these out would mean either naming a later code than the one the operation gives, which breaks AC2, or answering null and offering a control that always fails.
  - On word, for instance, a take-out is refused `reserved-key` before `author-claim` is ever judged.
  - `tag-node` and `not-a-set` don't occur on a graph the operations built.
- **`last-concept` is judged** (Amendment 1), though the story put it out of scope. The rule refuses it before step 6, so a row can't give `firmware-membership` or `author-claim` correctly without judging it first. It needs no statement of its own.
  - So the story's AC1 example holds for an element in two concepts, such as one also in pet. Taking another author's element out of its only concept is refused `last-concept`.
- **The field names** are `removeRefused`, `moveRefused` and `addRefused`, after the operations, instead of "take-out" and "move".
- **The catalog row is in §1, not §2.** The story's AC7 is corrected at this gate.

## Consequences

- Loom A12.16.d–g can hide every control the operations always refuse, from one call per page. An agent can learn a concept's locked memberships without trying each change.
- A page with `sets` costs at most 8 more statements, each bounded by the page's own nodes and their neighbours, never a walk of the whole graph. On staging's millions of nodes, the cost stays the page's.
- The reasons are a snapshot. A write between the read and a click can still make the operation refuse, and the workspace shows that refusal as it does today.
- The take-out's order of checks now lives in two places, `remove-from-concept.js` and `_locks.js`. AC2's tests compare them on every code, and the comment of Decision 7 points from one to the other. A later change to the take-out's checks must change `_locks.js` too, or those tests fail.
- `list-element-moves` and `list-elements` can no longer disagree about a set's firmware and author claims.
- #524 edits the catalog and `SKILL.md`. Whichever of the two lands second merges those lines.
- **Firmware reinstall required?** No. No concept definition changes.

## Implementation notes

**`src/operations/catalog/graph/_locks.js`** (new). It opens nothing when it loads, as its siblings do. Exports:

- `nodeRefusals(facts, hit)` → `{ remove, move }`:
  - `remove` is `M.memberRefusal(facts, hit)`;
  - `move` is `tag-node` for a `NostrEventTag`, else `made-elsewhere` when `hit`, else null.
- `conceptRemoveRefusal({ oKey, uuid, nodeIsHeader })` → `reserved-key`, `made-elsewhere` or null, as `M.theConcept`'s steps without `add`.
- `async claimRefusal({ facts, tags, ways, left, locked })` → `{ code, author }` or null:
  - `firmware-membership` when `locked` and `M.firmwareMembership` says so, awaited only when `locked`; then `author-claim` when `M.authorClaim` says so.
  - `author` is `authorClaim`'s, as `list-element-moves` answers it; null for `firmware-membership`.
- `async removeRefusal({ facts, tags, setNode, isSuperset, ways, stays, left, locked })` → `not-a-set`, `last-concept` when `stays` is empty, `claimRefusal`'s code with `left`, or null. These are Decision 2's items 3–5.
- `async moveRefusal({ facts, tags, setNode, propertiesSet, ways, locked })` → `not-a-set`, `properties-set`, or `claimRefusal`'s code with no concept left, or null.
- `async lockReasons(read, { concept, set, held })` → `{ reasons, addRefused }`:
  - `held` is `setsByElement`'s map.
  - `reasons` is a `Map(element → Map(setKey → { removeRefused, moveRefused }))`.
  - `addRefused` is `undefined` for a set's listing.
  - It runs Decision 6's statements, each only when it has keys to read, and composes the checks above, in order, for each pair.

**`_memberships.js`**: export `keyOf`. Nothing else changes.

**`list-elements.js`**:
- After `setsByElement` (`:176`), call `L.lockReasons`. Give each set its two fields.
- For a concept's listing, put `addRefused` in the answer, also when the page is empty.
- Update the declaration as Decision 9 says.
- Update the header comment with this story and ADR.

**`list-element-moves.js`**:
- `:155-157` become one call to `L.claimRefusal({ facts, tags, ways, left: [], locked: firmwareLocked })`. The row is `refused: code` with `author` from the answer, as now.
- Everything else stays, its `firmwareLocked` read (`:137`) and its ways read (`:153-154`) included.

**Statement shapes.**
- L2: `F.conceptsOfNodes`' unfiltered statement, with `elementId(r) AS rel`.
- L4:
  ```
  MATCH (e:TapestryNode)
  WHERE e.tapestryKey IN $keys AND NOT e:GraphChange
  MATCH (e)<-[r:<TERM>]-(x:TapestryNode)<-[:<PROP>*0..]-(s:TapestryNode)
  WHERE s.tapestryKey IN $sets AND NOT x:GraphChange
  RETURN DISTINCT e.tapestryKey AS element, s.tapestryKey AS anchor, x.tapestryKey AS from, x.uuid AS uuid, labels(x) AS labels, elementId(r) AS rel
  ```
- L5: `MATCH (n:TapestryNode) WHERE n.tapestryKey IN $sets AND NOT n:GraphChange RETURN n.tapestryKey AS key, n`, built into `S.nodeOf`'s shape.
- L6: `MATCH (h:TapestryNode)<-[:<PROPERTIES>]-(ps:TapestryNode) WHERE ps.tapestryKey IN $sets RETURN DISTINCT ps.tapestryKey AS key`.
- Relationship types come from `types()` and `K`'s `rel()`, as their siblings take them, never from input.
- If the path fake doesn't run one of these, extending `test/helpers/pathCypherFake.js` is the Tester's, in Phase 3.

**Docs:** the catalog row and `SKILL.md`, as Decision 9 says. `src/operations/reads.js` isn't touched (#524).

**Tests (Phase 3's).** The story's AC1–AC7 hold as written, with the departures above. AC2's graphs need each code that occurs on a graph the operations built. AC2 compares each reason with story 1's dry-run take-out, with `move-element`, and with `list-element-moves`. AC3 flips the switch through `test/helpers/firmwareSafetyFlip.js`. AC5 compares the statements for a page of 1 and a page of 200.

## Out of scope

- Per-set add refusals, and `add-to-concept`'s per-node refusals.
- The workspace's controls (Loom A12.16.d–g).
- Naming a claim's author in `list-elements`. `list-element-moves` still does.
- Points of view other than owner and everyone.
- Making the three writes call `_locks.js`. Their code stays theirs.

## Amendment 1 (Test Design, 2026-12-20)

**What the Tester found.** The take-outs this ADR's suite tries are refused `last-concept` far more often than any reason Decision 2 named. Three examples:
- taking `peerCached`, another author's element in beagle alone, out of beagle's superset;
- taking `fwInteger` out of json-data-type's superset;
- taking `peerShared` out of `sharedSet`, which pet and gadget both reach.

The rule `node-has-a-concept` runs as the take-out's guard, before its step 6. It steps aside only where steps 1–3 would refuse. As first written, Decision 2 would have answered `author-claim` or `firmware-membership` for those rows, codes the take-out never gives for them.

**What changes.**
1. Decision 2 judges the guard as item 4, between the set and step 6: `last-concept` when no concept but word or graphContext would still reach the node. It reads that from L2 and L3, the same statements the step-6 checks read, so the bound is unchanged.
2. Decision 1's `removeRefused` can be `last-concept`.
3. Decision 3 says which targets the move reason speaks for: those that keep the node's concepts. `move-element` judges firmware and author claims over the concepts a move would leave, so a target that leaves one can be refused for its own sake. That is the target's refusal, as `leaves-concept` is, and `list-element-moves` already reads it so.

**Ratified** by David at the tests gate, with the test plan that holds it.
