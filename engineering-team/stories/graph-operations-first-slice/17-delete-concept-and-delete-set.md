# Story 17: `graph delete-concept` and `graph delete-set` — delete a concept or a set that nothing depends on, after a preview, with everything that goes kept in the change entry

**Status:** Done
**Created:** 2026-12-02
**Type:** Feature
**Loom:** A10.17 — https://loom.brainstorm.world/t/A10.17

## Background

Loom's A10.17 asks for two graph writes (catalog §2):

- **`graph delete-concept`:** "Remove a concept and its core nodes", refusing "while the concept has elements or sets".
- **`graph delete-set`:** "Delete an empty set", refusing "while the set has elements or sets".

Done, for Loom, is when "each is declared once; answers at `/api/tapestry/graph/<operation>` for the owner and admins; has its internal CLI command and /docs entry made from the declaration; has a test for each thing it refuses or reports; and an agent has used it through the external CLI."

Today a concept made by mistake stays. `graph delete-node` refuses a concept's header and core nodes and names this operation. `graph update-concept` changes a concept's names, and never its address, its key or its tapestryKey.

Seven facts shape the story. The counts are from one hosted instance, read on 2026-12-02 with 180 concepts of its own, firmware's included.

- **An empty concept still has links.** 103 of the 180 have no elements. Other nodes link to 87 of those by declared types, such as a kind-of type. 137 have their superset under another concept's. A delete that any link stops would need each link taken out by hand first.
- **Whose link it is.** A relationship `graph add-relationship` made records no author. The node at each end does.
- **What a concept is made of.** Its header and seven core nodes (`graph create-concept`), and the property nodes under its primary property (`graph add-property`). All of them are elements of firmware's concepts.
- **What depends on a concept besides its elements.** A field of another concept can take its allowed values from this one's elements (`ENUMERATES`). Another concept can point at it as the shared definition it wires to (a `b` tag). A graph element, such as a tapestry, can list its nodes by address. A field elsewhere can hold a reference to one of its nodes, `tapestry:<tapestryKey>`.
- **No tag is found by its value.** No index covers a tag's type and value, so no operation scans tags for an address (ADR graph-operations-first-slice/0022 Amendment 2, item 4).
- **What a delete leaves.** The change entry keeps a deleted node whole (ADR graph-operations-first-slice/0026). No operation reads an entry back into the graph yet. A letter already sent stays on its relays, since `export retract` (A10.34.a) isn't built: 75 of the 180 concepts have one.
- **Memo #126 on A10.17** asks that each node removed get one `node-deleted` change, so delete-node's repeat finds it and one undo can cover all three operations.

## User-facing description

As an admin agent, or the owner, I want to see what deleting a concept or a set would take with it and what stands in the way, and then delete it whole, so that a wrong concept can be taken out without leaving half of it behind.

As the owner, I want a delete stopped by anything that depends on the concept, and by anything that is someone else's, so that nothing outside the concept breaks or disappears by accident.

As the owner, I want everything that went kept in the change entry, so that a mistake can be seen and put back by hand.

## Acceptance criteria

- [ ] **AC1 — Delete a concept whole.** Given the owner or an admin is signed in, when they call `POST /api/tapestry/graph/delete-concept` with `concept`, the tapestryKey of the header of one of this instance's own concepts that nothing depends on, then its header, its core nodes and its property nodes are gone, each with its tags and its relationships. Its place under other concepts, its memberships and its field marks go with it. No other node is deleted. The answer gives `outcome: deleted`, the nodes that went with their roles, the relationships that ended at other nodes, and the change entry. A concept that lacks a core node other than its superset, or has two of one, is deleted with the parts it has, and the answer says which were missing or doubled.
- [ ] **AC2 — Safe to repeat, and one at a time.** The same call again deletes nothing, records nothing and answers `already-gone`, with the entry that records the deletion. A `concept` that names no header, and whose deletion no entry records, is refused (`unknown-concept`). Two calls at once delete once. A write that joins something to the concept while it is being deleted either commits first and stops the delete, or fails: the delete never leaves an element, a set or a link whose concept is gone.
- [ ] **AC3 — Never another's, firmware's, or one the server needs.** Refused, with nothing changed: a concept any of whose nodes isn't this instance's own (`not-own-node`, `person-node`, `placeholder-node`); a firmware concept (`firmware-concept`); a concept the server finds by its name (`name-keyed`); one with a part that is another concept's too, or isn't the kind of node its wiring says (`shared-part`); and one with no superset, so whether it has elements can't be told (`no-superset`).
- [ ] **AC4 — What always stops it.** Refused, with nothing changed, naming how many and the first five, and the way on:
  - elements, sets, or another concept under it (`not-empty`);
  - a field whose allowed values are its elements, a field elsewhere whose value names one of its nodes, a graph element that lists one of its nodes, or another concept that points at it as a shared definition (`in-use`);
  - another author's letter that points at one of its nodes (`claimed`).
- [ ] **AC5 — Plain links go only when asked.** A link of any other type between one of its nodes and another node is refused (`still-linked`), until the caller passes `withLinks: true`. Then each such link goes with it. `withLinks` changes nothing in AC3 and AC4.
- [ ] **AC6 — A preview.** With `dryRun: true` the call changes and records nothing. It answers `would-delete` with what the same call would take, or `blocked` with every reason in AC4 and AC5 at once, each with its way on and whether `withLinks` clears it. AC3's refusals stop a dry run as they stop the call.
- [ ] **AC7 — The entry holds it all.** One change entry records the delete: one `concept-deleted` change that names the concept and its nodes, and one `node-deleted` change for each node, the node as it was, as delete-node records one. Each relationship is in the entry once. The graph as it was can be rebuilt from the entry alone.
- [ ] **AC8 — Letters and caches stay, and it says so.** Nothing is signed or sent. The answer names each deleted node's letter, says that importing it makes the node again, and names the nodes whose cached JSON stays until `cache rebuild`. It names this instance's own relationship elements that still record a link that went.
- [ ] **AC9 — Delete a set.** `POST /api/tapestry/graph/delete-set` with `set` does the same for one of this instance's own sets: gone with its tags, its links to its parents and its memberships. It refuses a set with elements or sets in it (`not-empty`), and AC4's and AC5's other reasons where they apply to a set; a node that isn't a set, a concept's superset and properties set among them (`not-a-set`); another's set (AC3's codes); and one of firmware's sets (`firmware-node`). It repeats, previews, records and reports as delete-concept does.
- [ ] **AC10 — A bound.** A delete that would remove more than 10,000 relationships, tags' included, is refused (`too-many-relationships`), as delete-node refuses one.
- [ ] **AC11 — It reaches agents.** Both are declared once, so each has its route, its internal CLI command and its /docs entry. An agent uses both through the external CLI. The catalog's rows, and the refusals in delete-node and remove-from-concept that say "to come", say they are built.

## Concepts touched

- Any of the instance's own concepts (deleted), and any set of its own (deleted).
- `39998:<SBA>:concept-header` and the core-node concepts (read): the memberships that go.
- `39998:<SBA>:graph` (read): the elements whose JSON lists nodes by address.
- `39998:<SBA>:relationship` (read): the relationship elements that name a deleted node.
- No firmware concept's definition changes, and no firmware reinstall is needed.

## Out of scope

- **Deleting the elements, sets or concepts under a concept** with it, and any forced form past AC3 and AC4. An agent takes each out first, through the operation the refusal names.
- **Undo.** No operation puts an entry's nodes back. AC7 keeps what one needs.
- **Retracting a letter:** `export retract` (A10.34.a).
- **Many concepts in one call.** An agent loops, with a dry run of each.
- **Tags that name a deleted address with no relationship in the graph,** such as a legacy element's `z` tag that nothing wired. No index finds them (the fifth fact).
- **References in text,** such as a `tapestry:` link in a description, which rule 9 reports and never refuses; and a relationship element by another author that names a deleted node, which makes no link in the graph.
- **Cleanup:** finding malformed concepts and tapestries is `rules check` (A10.31), a separate pull request.
- Merging to staging, and deploying, which wait for the owner's OK.

## Open questions

Asked of Avi on 2026-12-02, and answered:

1. **How strict is a delete?** *Resolved: anything that depends on the concept stops it, and plain links go only when the caller asks (`withLinks`).* The other choices were to stop at every link, or to delete whatever is there.
2. **One pull request or two?** *Resolved: deleting first, cleanup second.*

For David, at review:

3. **Who may call it?** Proposed: the owner and admins, `withLinks` included, as delete-node.
4. **Is an own concept whose header is the owner's key's deletable?** Proposed: yes, as delete-node counts a node as the instance's own.

## Deviations

- **AC11 no longer names BIBLE.** It lists no operation of the graph group, `delete-node` among them.
- **delete-node shares only the code that makes its record** (`_removal.js`'s `recordsOf`). Its reads and its delete stay its own, so its suite passes unchanged (40 of 40).
- **The messages keep the task's id,** "(A10.17)", and lose "to come", since delete-node's suite asks for it.

## Evidence

### The suites (2026-12-02)

Run on a Mac with every service endpoint dead. No full `npm test` ran here, since this machine runs other Tapestry instances.
- **Every file under `test/operations/`:** 121 of 121 files, 1,636 passed, 0 failed, 20 skipped (the live ones), on `3700fa7c8`.
- **The new suites:** delete-concept 57, delete-set 31, an agent through the external CLI 2. The Tester wrote the first 86 from the ADR, without reading the code. The last 4 came from the final review.
- **Broken on purpose,** in a scratch copy, the code fails the suites: 36 ways in the final review, of which 7 got through, and 9 ways after the fixes, none of which did.

### On Neo4j 5.26.10 (2026-12-02)

A throwaway database alone, from a local image, with this story's seed loaded (4,540 nodes) and the operations called in the same process. It had no relay, no web server and no firmware install. The scratch stack below has those. Run twice, before and after the final review's fixes; the second run is the one below. Two changes came after it: the label the firmware concepts are found by was changed and then changed back, and one test was added.
- **Two writes at once, each paused at a chosen statement,** 116 runs, with the graph checked after each for elements of no concept, sets with no parent, tags of nothing, stray locks and half-deleted concepts: none found.
  - delete-concept beside create-element, create-set, link-set both ways, add-relationship to four of its nodes, remove-relationship, add-property, enumerate, add-to-concept three ways, update-concept and another delete-concept: 76 runs.
  - delete-set beside create-element, move-element, create-set, link-set, unlink-set, add-relationship and another delete-set: 28 runs.
  - The same with 120 links on the header, the superset and the JSON schema: 9 runs.
  - A forced deadlock with add-to-concept: 3 runs. Neo4j stopped add-to-concept's first try, and it was then refused.
- **The entry alone rebuilt** lamp, drum, cup, flute and tray (8 to 14 nodes) exactly, 5 of 5. Each dry run had answered what the delete then took.
- **A delete took 49 to 88 ms.**
- **EXPLAIN** of the 24 statements a delete runs: one scan of every node, in `K.headersByKey` (ledger). The firmware concepts' addresses were scanned by label, since this database lacked the index `tapestry_node_uuid`, which the control panel makes when it starts. The statements name the label it is on.
- **Confirmed:** link-set answered `already-linked` and add-relationship `already-there` for a node deleted meanwhile (ledger row `2026-12-02-link-writes-misreport-vanished-node`).

### On a scratch stack (2026-12-02, after the merge)

A throwaway instance on staging's `e2cc19b51`, from a local image at `3cfcc763a` with `e2cc19b51`'s `src/` mounted, capped at 2.4 GB. 43 checks, 0 failed. It is removed.
- **A delete took what its dry run listed,** and the graph lost exactly that many nodes. Each thing tried that should stop a delete did: a concept under it, a plain link, an element, a set, and a firmware concept.
- **A firmware reinstall (L6)** left the deleted concept and set gone, and no concept came or went.
- **Backup and restore (L7), on the same instance.** A backup from before a delete brought the concept back, every part the same. One from after it kept the concept gone, its entry whole, and a repeat `already-gone`.
- **A lettered concept (L8),** made by today's create-concept: deleted, with its 8 letters named, and the relay held as many events of its author as before.
- **Found: a concept brought back from its letters comes back unwired.** `import nostr` of the header's letter, or of all eight, made the nodes with new tapestryKeys and none of the wiring. delete-concept then refuses `no-superset`. `POST /api/normalize/skeleton`, which that refusal names, wired it (it signs letters), and it then deleted clean.
- **An admin agent through nginx and the external CLI (L9)** previewed, was refused `not-empty`, deleted the set and then the concept, each recorded as its own. Someone not signed in got 401.
- **`rules check`** named the ten rules it doesn't run (story 50). It found 6 things in firmware's own concepts before the reinstall and 0 after, so they came with the first install.

Not run: a hosted instance, a restore on a second machine (L7's fresh stack), and an instance with a web of trust.

## Linked artifacts
- ADR: `engineering-team/decisions/graph-operations-first-slice/0017-delete-concept-and-delete-set.md`
- Test plan: `engineering-team/stories/graph-operations-first-slice/17-delete-concept-and-delete-set.test-plan.md`
- Review: `engineering-team/reviews/graph-operations-first-slice/17-delete-concept-and-delete-set.md`
