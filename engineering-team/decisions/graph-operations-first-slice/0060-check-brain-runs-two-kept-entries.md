# ADR 0060: `rules check-brain` runs two kept entries, `enumerated-value-allowed` and `word-types-hold-concept-keys`

**Status:** Proposed
**Date:** 2026-12-08
**Story:** `engineering-team/stories/graph-operations-first-slice/60-check-brain-runs-two-kept-entries.md`
**Builds on:** ADR graph-operations-first-slice/0057 (the folder, the command), 0058 (the cursor's version), 0059 (the walk's `countLeftOut`, `key-shared`)
**Amends:** ADR graph-operations-first-slice/0057 Decision 1, for one file (Decision 1 below)

## Context

1. **word-types-hold-concept-keys is built, in the old rulebook.** `src/operations/rules/word-types-hold-concept-keys.js` (ADR 0047, its repair ADR 0054) has a scan over the graph, a concept or a node, and `violations` that read each node's JSON and the concepts that reach it. Its findings carry a `fix` when `rules repair` may give the node its key, else a `choice`. A finding's id hangs on the rule's name, the node, the code, the key and the concept (`_rules.js`'s `idOf`), so `rules repair` takes any finding of that name by its id.
2. **The folder stands apart from the old rulebook.** ADR 0057 Decision 1 keeps `brain-rules/` out of `src/operations/rules/`, because three readers watch that folder (its loader, the firmware's graph-rule items, the install). The test CB13 asserts no file of `brain-rules/` requires `../rules`, for the reason the folder's header gives: nothing here joins the old rulebook, its guards or an install. The point is that taking the old rulebook out shouldn't break `check-brain`.
3. **enumerated-value-allowed is a guard, with no scan.** On staging the rule is 43 lines: items `{ concept, json }`, the JSON a write is about to store, judged by `_enumerations.js`'s `enumeratedFieldsOf` and `check`. An unmerged story of the old rulebook built a scan for it: a read of the concepts with an enumerated field, starting from the `ENUMERATES`; a read of their elements a page at a time; and `judgeNodes`, which reads each node's JSON as word-types reads it and hands it to the guard's `check`. Its proofs on Neo4j 5.26 found that `F.conceptsOfNodes`, given `tapestryKey IN $keys`, was planned from every `Superset` down to every element, about 2 million db hits a page on 800,000 nodes, and 6 ms once it started from the keys.
4. **What a value must be.** `_enumerations.js`'s `REF` takes `tapestry:` and a key in lower case in the UUID's 8-4-4-4-12 form, and nothing else: no name, slug, address, `nostr:` link, bare key or key in upper case (`refOf`). `JUDGE` then asks whether the key names a `TapestryNode` that isn't a tag or a change entry, whether the source's superset reaches it by `IS_A_SUPERSET_OF*0..` then `HAS_ELEMENT`, and whether it counts from the owner's point of view (`reads.js`'s trust test). A null, and a field left out, aren't judged.
5. **Rule 12's walks wait on a ruling.** Ledger row `2026-12-03-rule-12-scan-walks-every-element` holds a cheaper read for the old rule's scan, left as it was at the answers on pull request #248.

## Options considered

### Option A — word-types: the entry requires the old rule when it runs
*Pros:* One definition of the rule, its findings, ids and repair. *Cons:* `brain-rules/` reaches into the old rulebook for one file until that rulebook goes.

### Option B — word-types: copy the rule into `brain-rules/`
*Cons:* Two definitions of about 200 lines that drift, and two kinds of id for one finding.

### Option C — word-types: move the rule into `brain-rules/` and have the old rulebook require it
*Cons:* Changes `src/operations/rules/`, which stays as it is until it is taken out (ADR 0057 Decision 1).

### For enumerated-value-allowed
Salvage the unmerged scan into `brain-rules/`, judging through the guard's `check` (chosen); or write a check of its own (two readings of one rule).

## Decision

We chose **Option A** for word-types, and the salvaged scan for enumerated-value-allowed.

### Decision 1 — word-types' entry, and the one require

`brain-rules/word-types-hold-concept-keys.js` is the entry. Its `scan` and `violations` require `../rules/word-types-hold-concept-keys` inside the call that runs them, never at load, and hand on to the old rule. This amends ADR 0057 Decision 1 for that one file: CB13 now allows exactly that file to require exactly that path, and fails on any other file of the folder that requires `../rules`, and on that file requiring anything else there. A fresh process that requires the folder loads nothing of `src/operations/rules/`. When the old rulebook is taken out, the rule's file moves into `brain-rules/` and the entry requires it there.

Findings, ids, fixes, ways on, `no-json` and `unreadable-json` are the old rule's, so `rules check-brain` and `rules check` give the same findings with the same ids over the same scope, and `rules repair --violation <id>` takes either. A finding's `fix` says what `rules repair` would do; `rules check-brain` reads only and never runs it.

### Decision 2 — word-types' scope, shared keys and counts

The old rule lists over the graph, a concept (its header, its superset and sets, the nodes its class thread reaches, its core nodes) or a node (that node). Those are the three scopes `rules check-brain` parses, so `canRun` answers null for each and a reason for anything else. Over a concept or a node the walk lists once a call and cuts, as it does for `rules check`.

Before handing a page to the old rule, the entry reads, in one `UNWIND` by key on `TapestryNode`, which keys more than one node that isn't a tag or a change entry holds. Each such key is left unjudged, `key-shared`, and not handed on: the old rule reads one row a key and would judge whichever came last. This is R1's reading (ADR 0059 Decision 2); which node the key names is R0's question. It costs one read a page.

`countLeftOut`, over the graph only: `no-key`, each node a class thread reaches (`(h)-[:IS_THE_CONCEPT_FOR]->(:Superset)-[:IS_A_SUPERSET_OF*0..]->()-[:HAS_ELEMENT]->(e)`, `h` a `ConceptHeader` or `ListHeader`, as the old scan reads it) that isn't a tag or a change entry and that the old scan can't list: no label `TapestryNode`, or a `tapestryKey` that isn't text other than `''`. One read, from every node, with an `EXISTS` up the class thread for each that has no key. A key of `'{}'` is listed by the old scan, so it isn't counted; when nodes share it, it is `key-shared`.

### Decision 3 — enumerated's scan, from the unmerged story

`brain-rules/enumerated-value-allowed.js`, requiring nothing of `src/operations/rules/`. Over the graph, a read of the concepts with an enumerated field, from the `ENUMERATES` (`ENUMERATED`), then their elements, the walk down pruned by `WITH DISTINCT s`, from `after`, ordered by key and cut to the page (`ELEMENTS`); with no concept, nothing after the first read. Over a concept, the same reads for that concept, when it is one of them; over a node, that node, with no read. Both reads are the unmerged story's text; they live in this file, since no other code reads them. The page's clauses and the cut of a listed scope are small copies of the old rulebook's `pageClauses` and `pagedKeys`, which are pure.

### Decision 4 — enumerated's judging: the guard's check

For a page: the enumerated concepts (`ENUMERATED` again); for each key, the nodes on it and the enumerated concepts that reach each, in one read that starts from the keys by `TapestryNode` and walks up (Context 3); for each such concept, `E.enumeratedFieldsOf`, the guard's first read; the owner's point of view; the nodes' JSON; then `E.check`, the guard's own check, given every node's JSON for every reaching concept. A key on more than one node is `key-shared`. The JSON read and `viewOf` are a copy of the old word-types rule's (its json tag, the owner's sections kept beside it laid over, two that differ not guessed between); the copy also catches a store that throws, as `unreadable-json`, where the old rule's would throw.

`E.check` gains two options, both off unless asked for: `headers`, a Map it fills with the headers it reads and reads none already there, so the finding names its concept with no read of its own; and `codes`, which adds each bad value's reason, `not-a-reference`, `names-no-node`, `not-in-source` or `not-counted`, as `reasons`. The guard asks for neither, so it refuses what it refused with the same findings.

### Decision 5 — enumerated's findings and the way on

One finding for each node, concept and field: `value-not-allowed`, about `{ kind: node, key }`, with `key` the field's place (`bot.team.lead`), `concepts` the concept, `node` the node, the guard's message (each value and why), no fix. A field judged at two supersets is one finding, its messages one after the other, each source once. The id hangs on the node, the code, the field and the concept, not the values, so it holds while the field stays wrong.

`choice.why`: `rules check-brain` only reports, and which element a value means is the owner's to say. `choice.wayOn`: first by the node, by the first that fits:

- one of firmware's own (`isFirmwareNode`): its JSON is firmware's; install the firmware again;
- the instance's own: `graph update-node --fields` with a reference;
- another author's node whose concept's section is kept beside it (`tapestryOwnSections`): `graph update-node` changes that section;
- another author's node whose letter holds the section: `graph update-node` refuses it; its author's next letter, or `graph unenumerate`;

then a sentence for each reason the finding holds, in this order: `not-a-reference` (`graph resolve`), `names-no-node`, `not-in-source` (`graph add-to-concept`), `not-counted`.

The answer's fields don't change: no `details`. The message names each value and why.

### Decision 6 — enumerated's counts and scope

`countLeftOut`, over the graph only: `no-key`, each element of an enumerated concept that `ELEMENTS` can't list (no `TapestryNode`, or a key that isn't text other than `''`), tags and change entries aside. One read for the concepts, one for the count. `canRun` answers null over the graph, a concept or a node.

### Decision 7 — The cursor

`CURSOR_VERSION` goes to `brain-rules-4`.

## Consequences

- `rules check-brain` runs six rules; nine answer `not-built`. Over a concept or a node it runs the two kept entries, and R0, R1, R2 and R8 are `cannot-run`.
- `brain-rules/` requires one file of the old rulebook, at run time. Taking the old rulebook out moves that file into `brain-rules/`; CB13 fails on any other require.
- word-types costs what it costs in `rules check`, plus one read a page for shared keys and one count a check. Its scan walks every element of every concept on each read (Context 5), and its judging read is `F.conceptsOfNodes` with `IN $keys` (Context 3). This story changes neither; Measured says what they cost.
- `enumerated-value-allowed`'s check and guard share one reading; a change to `check` changes both.
- `_enumerations.js`'s `check` takes two options the guard doesn't use.
- An enumerated finding's values and reasons are in its message, not in a field of their own.
- A node whose JSON the old word-types rule reads from a store that throws fails the call, as it does in `rules check`.

## Measured

To come.
