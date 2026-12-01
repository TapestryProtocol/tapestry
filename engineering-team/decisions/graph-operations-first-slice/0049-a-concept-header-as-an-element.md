# ADR 0049: `graph add-to-concept` and `remove-from-concept` take a concept header

**Status:** Accepted (pull request TapestryProtocol/tapestry#233 merged, and A10.22.a moved to `adr_accepted`, by the owner on 2026-12-01), with Amendments 1 and 2
**Date:** 2026-12-01
**Story:** `engineering-team/stories/graph-operations-first-slice/49-a-concept-header-as-an-element.md`
**Loom:** A10.22.a

## Context

Story 49 asks the two membership operations of ADR 0022 to take a concept header as `node`, so that one concept can be made an element of another with no event: vertical integration by element, in the words of David's glossary (`tapestry glossary entry` "vertical integration", david.tapestry.ninja). Its acceptance criteria are AC1 (add), AC2 (into a set), AC3 (A stays A, and A's elements don't become B's), AC4 (remove), AC5 (what stays refused, with no refusal naming update-concept for a header's memberships) and AC6 (agents, plus a recorded run of what a reinstall, an export, a restore and the derive step do with the link).

**Orientation.** The local stack's graph wasn't reachable, so the concept shapes below come from firmware v1.0.0 (`firmware/versions/v1.0.0/`) and from david.tapestry.ninja's public routes. The Tester and the Implementer re-check them on a scratch stack.

What the code does today:

1. **Where the refusal comes from.** Both operations call `M.theNode` (`src/operations/catalog/graph/_memberships.js:185`), which refuses `made-elsewhere` whenever `X.changedElsewhere` (`_elements.js:135`) finds the node looked after by another operation. A header is found two ways: by its concepts, since every header is an element of the concept-header concept (`CHANGED_ELSEWHERE`'s first row, `_elements.js:109`), or by its labels `ConceptHeader` or `ListHeader` (`CHANGED_BY_LABEL`, `_elements.js:123`). Both rows name `graph update-concept`, which is right for update-node (update-concept changes a header's names) and wrong for a membership. `say.madeElsewhere` words it (`_memberships.js:87`).
2. **The concept side.** On an add, `M.theConcept(…, { add: true })` (`_memberships.js:214`) refuses a concept whose elements another operation makes (`X.madeElsewhere`, `_elements.js:88`): the concept-header concept and the seven core-node concepts (create-concept), `set`, `property` and `graph-rule`. A removal doesn't run that check, because until now no node it accepted could be an element of those concepts.
3. **Where a section is kept.** `M.keptIn` (`_memberships.js:174`) keeps a section in the node's own JSON (`json-tag`) for one of the instance's own nodes, firmware's element files aside (`X.firmwareElementOf`), and beside the letter (`tapestryOwnSections`) for every other node. A firmware concept's header is authored by the assistant and is not an element file, so it would count as `json-tag`. That would write a section and tags into a header that a firmware reinstall rebuilds from its definition, against add-to-concept's promise that "firmware's definition is never written".
4. **A header's JSON is word-wrapper JSON.** create-concept gives a header a `word` block whose `wordTypes` are `word` and `conceptHeader`, and a `conceptHeader` section (`_concepts.js:187–193`). So B's section can sit beside it like any other section. The concept-header schema requires `conceptHeader` and sets no `additionalProperties` (`firmware/versions/v1.0.0/concepts/concept-header/json-schema.json`), so it still fits with a section added. A concept schema is judged against the node's whole tapestryJson (`_schemas.js`, ADR 0020a).
5. **Firmware already makes headers elements of other concepts.** The firmware manifest's `elements` lists `existing-nodes` with `core-node-type: concept-header`: the headers of `irish-setter` and `golden-retriever` are elements of `dog-breed`, and those of `word` and `image` are elements of `node-type` (`firmware/versions/v1.0.0/manifest.json:453–480`). Install's pass 1c wires each one with today's signing `POST /api/normalize/add-node-as-element`, with no section (`src/firmware/install.js:350–430`). `M.firmwareMemberships` (`_memberships.js:397`) knows element files and the per-concept manifests' `HAS_ELEMENT`, but not this top-level list. So once headers are accepted, remove-from-concept would take out a membership a reinstall makes again.
6. **Locks.** Each operation locks the node, then the concept's header (`add-to-concept.js:108–109`, `remove-from-concept.js:97–98`; ADR 0022 Decision 4). Until now the node was never a header, so the two locks never crossed. With headers, `add A→B` and `add B→A` at once would take them in opposite orders.
7. **A rename.** update-concept's `K.renameRows` (`_concepts.js:685`) copies the header's JSON and edits only the paths its own built JSON changes. It keeps every other section, but it leaves another concept's section holding the header's old name and slug, where `X.renamedJson` (`_elements.js:500`) would follow them for an element.
8. **Walks stop at an element.** Every class-thread read is `header -[IS_THE_CONCEPT_FOR]-> superset -[IS_A_SUPERSET_OF*]-> … -[HAS_ELEMENT]-> element` (`_elements.js:319`, `_enumerations.js:163`). The two mixed walks, the reinstall's prune (`install.js:875`) and today's `normalize` routes (`src/api/normalize/index.js:5804`, `:5911`), follow only `IS_A_SUPERSET_OF|HAS_ELEMENT`. None leaves an element through `IS_THE_CONCEPT_FOR`, so B reaching A's header never reaches A's elements (AC3), and the prune never finds a second way to a header.

## Options considered

### Option A — Let a concept header through the two operations, and close the gaps it opens

`theNode` stops refusing a node whose only reason is that it is a concept header, and says it is one. Everything else the two operations do stays as it is. Five small changes close what a header opens:

- the concept-side check also runs on a removal of a header;
- firmware's headers are kept beside, like its element files;
- firmware's own header memberships are known on removal;
- the two locks are taken in key order when the node is a header;
- update-concept's rename follows the other sections.

Pros: one way in for every membership, as the story asks. A header gets ADR 0022's tested behaviour (schema check, sets, repeats, author and firmware claims, change entries) without a copy of it. Cons: it widens a write that ADR 0022 kept narrow on purpose, so each place ADR 0022 assumed "a node is never a header" has to be found. The Context lists the five it found.

### Option B — A new pair of operations for vertical integration by element

`graph add-concept-to-concept` and `remove-concept-from-concept`, taking two concept headers and an optional set, with add-to-concept left as it is. Pros: the name matches the glossary, and ADR 0022's operations don't change. Cons: the story names add-to-concept and remove-from-concept (AC1, AC4). The new pair would repeat ADR 0022's section, schema, claim and change-entry logic, about a thousand lines, or would call into it and need the same five changes anyway. Agents would then have two ways in to one `HAS_ELEMENT`.

### Option C — Give the memberships to update-concept

That's where today's refusal points. Pros: it matches the refusal's words. Cons: update-concept changes only the instance's own, non-firmware concepts, so it refuses firmware's and other authors' headers, which story 49 takes. It also has no set, fields, schema check or claim logic, and it is a names write, not a membership write.

## Decision

We chose **Option A**. The story binds the operations, and the five gaps it opens are small, named and testable.

1. **A header is taken as `node`.** `theNode` refuses `made-elsewhere` as before, except when `changedElsewhere`'s hit is the concept-header row (`slug === 'concept-header'`, found by concept or by label). Then it returns the node with `header: true`. Core nodes, JSON schemas, properties, sets, supersets and graph rules stay refused. `lookedAfterElsewhere` is unchanged, so the rule `node-has-a-concept`'s guard still gives a header no finding. A header is always an element of the concept-header concept, and Decision 2 keeps it there, so it can't be left in no concept.

2. **A header is never taken into or out of a concept another operation makes.** On an add, the existing concept-side check refuses the concept-header concept and the core-node concepts. A removal whose node is a header runs the same `X.madeElsewhere(concept.uuid)` check and refuses `made-elsewhere`, naming `concept`. For the concept-header concept, the refusal says a header leaves it only when its concept is deleted (`graph delete-concept`, A10.17, to come). For any other, it names the operation `MADE_ELSEWHERE` gives. remove-from-concept's declaration gains that refusal's sentence.

3. **Firmware's headers are kept beside.** `keptIn` returns `beside` for a firmware concept's header (`K.isFirmware(facts.uuid)`, `_concepts.js:94`), as it does for an element file. So the section goes in `tapestryOwnSections`, the header's json tag and tags stay as firmware made them, and the answer's `keptIn` says `beside`. An instance's own header that isn't firmware's stays `json-tag`: B's section goes in its JSON, its `wordTypes` gains B's key, and it gains a `z` naming B's header (and an `n` naming the set, with `set`), as create-element's tags are. Another author's header is `beside`, as any of their nodes is.

4. **Firmware's own header memberships are firmware's.** `firmwareMemberships` gains a third source: each `existing-nodes` entry of the firmware manifest's `elements` whose `core-node-type` is `concept-header`. That adds the edge `superset-of:39998:<TA>:<parent> node:39998:<TA>:<concept>`, where `<parent>` is the category's concept slug as install derives it (`categoryToSlug`, `src/firmware/install.js:147`). So remove-from-concept refuses taking the irish-setter header out of dog-breed as `firmware-membership`, naming the manifest entry, as it refuses an element file's membership.

5. **Two headers lock in key order.** Before either lock, each operation reads the node's labels. Labels never change, and the read takes no lock. A node labelled `ConceptHeader` or `ListHeader` takes the two locks, the node and the concept's header, in tapestryKey order. Any other node keeps node, then header, as ADR 0022 Decision 4 has it. The order with update-node and delete-node is unchanged, since neither takes a header as its node.

6. **A rename follows the other sections.** `K.renameRows` also follows each section of the header's JSON other than `word` and `conceptHeader` (and never `graphContext`): its `name` where it held the old singular name, and its `slug` where it held the old slug, by the rule `X.renamedJson` applies to an element's sections. Headers kept beside are never renamed by update-concept (it refuses firmware's and other authors' concepts), so only `json-tag` headers are involved. The fields of B's section are never touched.

7. **The words.** `say.madeElsewhere` names, for a core node, `graph create-concept`, which wires a concept's core nodes when it makes the concept, not update-concept. A header no longer reaches it. The two declarations' descriptions and refusals, `MADE_ELSEWHERE_NODE` and `MADE_ELSEWHERE_ADD`, and the operations' rows in `docs/GRAPH_OPERATIONS_CATALOG.md` say that a concept header is taken, kept beside when it is firmware's or another author's, and refused into or out of the concept-header and core-node concepts. Their `/docs` entries and CLI help follow from the declarations.

8. **What happens next is recorded, not fixed (AC6).** After the operations work on a scratch stack, the Implementer runs each of these once on a header made an element of another concept, and writes what happened into this ADR as an amendment:
   - a firmware reinstall (`POST /api/firmware/install`);
   - `lifecycle seed-firmware`;
   - `export nostr` on the header (dry run, then real, to the scratch relay);
   - a backup restored on a fresh scratch instance;
   - the derive step's rebuild of the header's tapestryJson.

   Each one does it with the instance's own header, a firmware header, and a header in a set. What to expect, from the code, which the run confirms or corrects:
   - **Reinstall:** the link stays. Pass 1d links again only `NostrEvent|ListItem` nodes with a `z` naming the concept, which an event-less header isn't, so it neither adds nor needs to. The prune passes touch only firmware concepts' supersets and keep a node's only way in. Pass 1b rewrites a firmware header's json tag, but not `tapestryOwnSections`. Unconfirmed: does `tapestryOwnSections` on a firmware header survive pass 1b, as it survives for an element file (ADR 0022, AC9)?
   - **`export nostr`:** the instance's own header's letter gains the `z` (and `n`) and B's section in its JSON, the shape today's create-concept `headerTags` already signs. Another author's header is reported `not-own`, and nothing about the membership is sent. Unconfirmed: whether export signs a firmware header, which the assistant authored, again, and whether its letter then carries the section kept beside.
   - **Restore:** the whole graph comes back, so the link and the sections do too.
   - **Derive step:** the header's tapestryJson holds B's section, laid over from `tapestryOwnSections` when kept beside.

   Each surface that drops or changes the link is filed as a Loom subtask of A10.22.a. (Amendment 2, item 2: filed under A10.22 instead, since Loom makes no subtask of a subtask.) None is fixed in this story (owner, 2026-12-01).

## Consequences

- An agent can build vertical integration by element on an instance, *Irish setter is one of the dog breeds*, through the same operation that files any node. An instance's own concept can join firmware's or another author's concept, and the reverse.
- A header now has sections besides `conceptHeader`. Readers that take a header's JSON as `{ word, conceptHeader }` keep working, since they read the keys they know. A reader that iterates every section of a header would meet B's section for the first time. This ADR didn't search for one; Decision 8's run and the derive step's tests are where one would show.
- Firmware's existing header memberships (pass 1c) still have no section for their concept, so they misfit `dog-breed`'s schema, which requires `dogBreed`. add-to-concept on such a header gives it the section, kept beside (ADR 0022's "a node already in the concept whose JSON lacks the section is given it"). Firmware itself still makes them sectionless; that belongs with P-158's diagnosis, not here.
- Two refusals change their wording, and remove-from-concept gains a `made-elsewhere` case for `concept`. No refusal code is added or removed.
- Follow-ups: whatever Decision 8's run finds, as subtasks of A10.22.a (filed under A10.22: Amendment 2, item 2); opening update-node to a header's other sections (story 49, out of scope); move-element for a header.
- **Firmware reinstall required?** No. No concept definition changes.

## Implementation notes

- **`src/operations/catalog/graph/_memberships.js`**
  - `theNode(read, key)`: let a hit whose `slug` is `concept-header` through, returning `{ facts, conceptKeys, headers, header: true }`. Every other hit refuses as now.
  - `theConcept(read, key, { add, header })`: run the `X.madeElsewhere` check when `add || header`. On a removal, word it with a new `say.madeElsewhereRemove(concept, elsewhere)`: for the concept-header concept, "a header leaves it only with its concept (graph delete-concept, A10.17, to come)"; otherwise the operation `MADE_ELSEWHERE` names.
  - `keptIn(facts)`: also `beside` when `K.isFirmware(facts.uuid)`. Require `_concepts` lazily, as the file requires firmware.
  - `firmwareMemberships()`: the third source, (c), the manifest's `elements[category]['existing-nodes']` entries with `core-node-type: 'concept-header'`, into `edges` keyed `superset-of:39998:<TA>:<parentSlug> node:39998:<TA>:<entry.concept>`. Its `what` is "the firmware manifest's elements.<category> entry for <concept>, which install's pass 1c wires". Take `categoryToSlug` from one place: move it from `src/firmware/install.js:147` into `src/api/normalize/firmware.js` and export it, and have install require it from there.
  - `MADE_ELSEWHERE_NODE` / `MADE_ELSEWHERE_ADD` text, and `say.madeElsewhere` for the core-node slugs (Decision 7).
- **`add-to-concept.js` / `remove-from-concept.js`**
  - Before the locks: `MATCH (n:TapestryNode {tapestryKey: $key}) RETURN labels(n) AS labels`. When it holds `ConceptHeader` or `ListHeader`, lock `[key, inputs.concept].sort()` in that order. Otherwise lock as now.
  - Pass `header` from `theNode` to `theConcept` (remove-from-concept).
  - Descriptions and `refusals` updated (Decision 7). remove-from-concept's `made-elsewhere` `when` gains the concept case.
- **`_concepts.js` `renameRows`**: Decision 6, for the `conceptHeader` role only. Reuse `X.renamedJson`'s per-section rule; don't call it on `word`, which `diffPaths` already edits.
- **`docs/GRAPH_OPERATIONS_CATALOG.md`**: the add-to-concept and remove-from-concept rows (Decision 7).
- **Tests (Phase 3, the Tester's):** a fake-graph suite for each decision, beside story 22's (`test/operations/graph/add-to-concept*`, `remove-from-concept*`). The scratch-stack check of AC6 and Decision 8 is a live test, as story 22's AC9 was.
- **Branches:** staging only. Nothing here is a security fix; prod gets it by the usual promotion.

## Out of scope

- Tolerating a section that doesn't fit B's schema (the owner's reconciliation discussion).
- Fixing anything Decision 8's run finds.
- Changing B's fields on a header in place (update-node), and moving a header between sets (move-element).
- Firmware pass 1c's own sectionless header memberships, and today's signing `normalize` routes.
- Anything a person sees.

## Amendment 1 (2026-12-01, at test design; for the owner's approval with the test plan)

The Tester's pushback (test plan, "Open questions and pushback") found one premise wrong and three smaller points.

1. **A header isn't always in the concept-header concept, so the guard judges a header like any node.** Decision 1 said a header can't be left in no concept because it is always an element of the concept-header concept. That is false in two cases. An imported header from another author isn't one until a reinstall's pass 1d½ wires it in. Neither is a header made by today's `POST /api/normalize/create-concept`. The rule `node-has-a-concept`'s guard form skips every node `lookedAfterElsewhere` hits (`src/operations/rules/node-has-a-concept.js:67`), so such a removal passes the guard. remove-from-concept's re-check after the write then rolls it back with a message saying another write interfered, which is false. Decision:
   - The guard form skips a node only when its hit isn't the concept-header row (`hit && hit.slug !== 'concept-header'`). A removal that would leave a header in no concept but word is refused `last-concept` up front, before any write, with true words.
   - For a header, the refusal's way on reads: add it to another concept first (`graph add-to-concept`). A firmware reinstall also wires every concept header into the concept-header concept (pass 1d½). It never names `graph delete-node`, which refuses a header.
   - The guard also stays silent when the node is a header and the concept it names is one `X.madeElsewhere` names: the concept-header concept, a core-node concept, `set`, `property` or `graph-rule`. Guards answer before an operation's own checks (ADR 0028 Amendment 1), so without this, taking a header out of the concept-header concept would be answered `last-concept`, whose way on can't help, instead of Decision 2's `made-elsewhere` naming delete-concept. This is the same principle as ADR 0022 Amendment 2 item 3: the guard leaves to apply what apply refuses with better words. It is one check after `anchorOf` in the guard form.
   - The check form (no `concept`) is unchanged. It already judges every node, headers included.
   - The Tester adds a test (HA21): another author's header whose only concept is B, taken out of B, is refused `last-concept` with those words, and nothing changes.
2. **remove-from-concept's `made-elsewhere` gets a constant of its own.** `M.MADE_ELSEWHERE_REMOVE` is also move-element's published refusal (`move-element.js:183`). move-element still refuses a header and takes no `concept`, so its text stays as it is (HA20 guards it). Decision 2's concept case and Decision 7's wording go into a new `M.MADE_ELSEWHERE_FROM_CONCEPT`, used by remove-from-concept alone. `MADE_ELSEWHERE_ADD` changes as Decision 7 says.
3. **The option's name.** `theConcept` already declares a local `header`, so the Implementation notes' option is `nodeIsHeader`: `theConcept(read, key, { add, nodeIsHeader })`.
4. **Noted, no change.**
   - `irish-setter` and `golden-retriever` have manifest `elements` entries but aren't in `manifest.concepts`. `K.isFirmware` is false for their headers, so Decision 3 keeps them `json-tag`, and a fresh install's pass 1c finds no header for them. Decision 4 still counts their manifest edges (HA9, HA9b). Live check L2 records what an install does.
   - Moving `categoryToSlug` has no behaviour of its own; the suites that load the installer, and HA9b, cover it.

## Amendment 2 (2026-12-01, at implementation; for the owner's approval with the implementation) — Decision 8's live run

Run once, on 2026-12-01, on a scratch instance (`scripts/scratch-stack.sh`'s container, booted from this branch's `src/`), through loopback calls only. Three headers were watched: an own header ("teacup", later renamed "tea cup") in "cupboard"; firmware's json-data-type header in cupboard; and an own header ("saucer") in cupboard's set "top shelf".

**The environment.** This Mac's `tapestry-tapestry` image is seven months old (OPEN.md row 69). The app didn't start on it until this branch's dependencies were installed into the throwaway container (`npm ci --omit=dev` from the branch's `package.json` and lock; `ioredis` was missing). Its Neo4j layout also made `lifecycle backup` fail, so L5 couldn't run here. Both are recorded in ledger row `2026-12-01-scratch-stack-fails-on-stale-image`.

| Check | What happened |
|---|---|
| L1, the agent path | Run through the loopback routes; the external CLI's own path is HA17's, stack-free. Adds answered `added`. The own header was kept `json-tag`, the firmware header `beside`. A repeat answered `already-element`. Into the set, it was `added`. `list-elements` on cupboard gave saucer, teacup and json data type, and not teacup's own element "blue teacup". Taking a header out of the concept-header concept was `made-elsewhere` naming `concept`. A header into the superset concept, and a superset as the node, were both `made-elsewhere`. A section missing cupboard's required `description` was `invalid-fields`. A header added, then removed: `added`, `removed`, leaving cupboard, still in concept-header and word. |
| Decision 6, rename | update-concept renamed teacup to "tea cup". Cupboard's section on its header became `{ name: "tea cup", slug: "tea-cup" }`, its description unchanged. |
| L2, firmware reinstall | All three kept their links, `z` and `n` tags and sections. The firmware header's letter was signed again (new id), and the section kept beside it in `tapestryOwnSections` survived: Decision 8's open point, confirmed. |
| L3, `lifecycle seed-firmware` | Nothing changed: 287 nodes unchanged, 4 kept. All three as before. |
| L4, `export nostr` | Dry runs: the own header and the header in the set are `new`, firmware's `unchanged`, another author's `not-own`. The own header's real letter (kind 39998, d `teacup`) carries `z` naming cupboard and cupboard's section in its JSON. Firmware's header wasn't signed again, so the section kept beside it isn't sent, as the owner's claim beside another's definition never is. |
| L5, restore on a fresh instance | **Not run.** `lifecycle backup` failed on this image (`neo4j-admin database info`: no database at the path it expects). Both the link and the sections are Neo4j relationships and node properties, which a backup's dump carries whole, but that is unverified here. A subtask of A10.22 re-runs it on a current image. |
| L6, derive step | After `POST /api/tapestry-key/derive/:key`, each header's tapestryJson holds `conceptHeader`, `cupboard`, `graphContext` and `word`. Firmware's `cupboard` section is laid over from `tapestryOwnSections`. |
| L7, two adds at once | kettle → stove and stove → kettle, sent together: both `added`, one link each. |
| L8, another author's imported header | A kind-39998 event signed by a throwaway key and imported from the instance's own relay became a node labelled `ListHeader` but not `ConceptHeader`, in no concept. Added to cupboard: `added`, `beside`. Taken out: `last-concept` up front, from the rule, in Amendment 1's words. **After a firmware reinstall it was still in no concept but cupboard**, so the same removal was `last-concept` again (item 1 below). |
| L9, nothing signed | The relay had 292 events at the start and 293 after L1–L3 and L6–L8; the one added was L8's imported event, put there by hand. L4's real export signed one letter (294), by design. |

1. **Amendment 1's way-on wording was wrong for an imported header, and is corrected.** Pass 1d½ wires only nodes labelled `ConceptHeader` (`src/firmware/install.js`, "Wire ConceptHeaders as elements"). Another author's imported header is only a `ListHeader`, which `X.changedElsewhere` counts as a concept header. So "a firmware reinstall also wires every concept header into the concept-header concept" was false for it. The rule's way on, remove-from-concept's description and its catalog row now say pass 1d½ wires a header labelled `ConceptHeader`, but not one that is only a `ListHeader`. HA21's assertions still hold.
2. **Follow-ups, filed as Loom subtasks of A10.22 (A10.22.a's parent; Loom makes no subtask of a subtask):** an imported concept header is never wired into the concept-header concept, so once filed under a concept it can't leave it except into another; and L5 needs re-running on a current image.

**The owner's decision on the record (2026-12-01, review round 1, blocking 2).** The owner accepted both gaps as deviations from AC6: L1 ran through loopback calls, its external-CLI path covered by HA17 stack-free; and L5 is re-run on a current image under Loom A10.22.c. The follow-ups this amendment names are Loom A10.22.b (an imported concept header is never wired into the concept-header concept) and A10.22.c (L5's re-run). The environment defects are ledger row `2026-12-01-scratch-stack-fails-on-stale-image`.

**The owner's decision on review round 1's blocking 1 (2026-12-01).** A concept keyed `conceptHeader` other than this instance's own concept-header concept, such as another instance's brought in by import, shares a header's own `conceptHeader` section: an add merges fields into it, and a removal deletes it. The owner chose to ship story 49 with this known gap and fix it later, as Loom A10.22.d (refuse such a concept when the node is a header, on add and removal). Until then, don't add a header to, or take one out of, a concept keyed `conceptHeader`.
