# Story 2: Import a tapestry file

**Status:** Done
**Created:** 2026-12-09
**Type:** Feature

## Background

Story 1 writes a tapestry, and everything beneath it, to one JSON file that names no instance (`docs/TAPESTRY_GRAPH_FILE.md`). This story is its other half: an instance reads that file and ends up holding the same tapestry, under its own key, with every link between its nodes pointing at its own copies. With both halves built, the operator can test the round trip: export on one instance, import on another, compare.

The book's first use is still firmware: a small firmware graph authored on a clean instance, exported once, imported by new instances (book `engineering-team/audits/firmware-from-file/book.md`).

**Not only into an empty instance (operator, 2026-12-09).** The book's frame said import goes only into an empty graph (ratified 2026-12-07). The operator has widened that. If import only worked on a nearly empty instance, a Neo4j dump and restore would already do the job. So the import goes into an instance that already holds other things, as long as none of the file's nodes are there already. A later "add what's missing" mode, which matches nodes the instance already has, stays out of scope.

**Deliberately not nostr,** as in story 1: nothing is signed and nothing is sent to a relay. The imported nodes live in the graph, which is the instance's own self (BIBLE §30). They have no letters behind them, and nothing may treat them as rebuildable from the relay.

**Known from story 1, for this story** (epic `engineering-team/epics/firmware-from-file.md`, "To come"):
- **Element addresses.** An element's address ends in a hash computed under the exporting instance's key. This instance looks firmware elements up by recomputing that address under its own key (aburra16 on PR #270, confirmed in the code). So each imported element must end up at the address this instance would have given it, with every reference to it following.
- **Lists of integers.** The file names only single-integer properties in `integers`, so a list of whole numbers isn't named. No kept property holds one today.

Affected: the operator and the team, who move tapestries, firmware first, from one instance to another.

Tests use a small, generic dummy tapestry, never the real firmware.

## User-facing description

As the owner or an admin of a Tapestry instance, I want to pick a tapestry file from my computer, see what it will add, and import it, so that this instance holds that tapestry, with its concepts, elements and links working as if they had been made here.

## Acceptance criteria

- [ ] **AC1: Preview, then import.**
  - **Given** the owner or an admin, **when** they choose "Import from file" on the Tapestries page and pick a tapestry file, **then** they see, before anything changes:
    - what the file holds, as counts by label and by relationship type;
    - what the import would leave out or couldn't connect;
  - and they can **Import** or **Cancel**. Cancel changes nothing.
  - The same import is available from the command line, with a dry run that previews without changing anything.
- [ ] **AC2: Only the owner and admins.**
  - **Given** a visitor or a signed-in user who isn't the owner or an admin, **then** they see no import control, and the import itself is refused.
- [ ] **AC3: The same graph, under this instance's key.**
  - **Given** a file exported from instance A, **when** it is imported into instance B, **then** B holds every node and relationship the file lists.
  - Each node has the labels, properties and tags the file gives it.
  - Wherever A's assistant key stood, B's stands. Wherever an element's address ends in A's hash, it ends in the hash B would compute.
  - Properties the file names as integers are whole numbers in B's graph.
- [ ] **AC4: Links point at this instance's copies.**
  - **Given** a node whose text or field links another node in the file (`tapestry:{{KEY:<address>}}` in the file), **then** after import that link names the importing instance's copy of that node, by its new key.
  - A link the file reports as unresolved stays as it was and is reported again.
- [ ] **AC5: Nothing that's already there.**
  - **Given** an instance that already holds a node at any of the file's addresses, once its own key is substituted, **when** the import runs, **then** it is refused.
  - The refusal names those nodes, and the instance's graph is unchanged.
  - **Except another author's node already present.** That is the same signed node, so the import links to the copy already here and reports it (operator, 2026-12-09). Only an overlap with this instance's own nodes refuses the file.
- [ ] **AC6: All or nothing.**
  - **Given** a file that is malformed, of an unknown format version, or that contradicts itself, **when** the import runs, **then** it is refused with a reason and the graph is unchanged. "Contradicts itself" covers, for example, a relationship naming an address the file doesn't hold, a label the format doesn't allow, or a placeholder that doesn't resolve.
  - **Given** a failure partway through, **then** nothing the import began remains.
- [ ] **AC7: Other authors' nodes come along.**
  - **Given** a file holding another author's node (reported `other-author` on export), **then** it is imported with its author, as it is in the file, and the import's summary lists it.
- [ ] **AC8: Proof of the round trip.**
  - **Given** a tapestry exported from A and imported into B, **when** B exports the imported tapestry, **then** the two files are the same, apart from the export time and the element addresses B recomputed.
  - The import's result shows what landed, read back from B's graph.
  - The imported concepts appear on B's Concepts page.
- [ ] **AC9: Links the export left out are restored where they can be.**
  - **Given** a file whose reports list links to nodes outside the file, for example a concept header's place in firmware's list of concept headers, **when** it is imported into an instance that holds the other end once its own key is substituted, **then** that link is restored.
  - Each one this instance can't restore, because it has no such node, is reported.
  - This is how imported concepts get filed where this instance files its own (operator, 2026-12-09).
- [ ] **AC10: Nothing signed or sent, and nothing else changed.**
  - The import signs nothing and sends nothing to any relay.
  - It changes no node that was already in the graph, except to add the links AC9 restores, and those add relationships only.

## Concepts touched

- The tapestry concept, from firmware (`39998:<SBA>:tapestry`): an imported tapestry is one of its elements.
- Concept headers, supersets, sets, elements, properties and JSON schemas: what a tapestry file holds. The Architect should resolve handles against a live graph.

## Out of scope

- **Matching nodes the instance already has** ("add what's missing", or merge). A file that overlaps is refused (AC5).
- **Import from a URL** (story 4) and **install on first boot** (a later book).
- **The installed check reading the graph, and a fresh clone reporting firmware installed** (story 3).
- **Listing imported tapestries on the Tapestries page,** which reads the local relay. This gap was accepted on 2026-12-07 and confirmed by the operator on 2026-12-09. The round trip is proven by AC8 instead.
- Rewriting bech32 entities that encode a key (`encoded-key` reports).
- Signing the imported nodes or publishing them.

## Open questions

- **1. Overlap is refused (operator, 2026-12-09).** None of the file's nodes may already be in the graph; otherwise the import is refused, and names what overlaps (AC5). One case to be aware of: a tapestry that lists a firmware concept carries the exporting instance's copy of it. On an instance that has firmware installed, that address exists after the key swap, so the file is refused. *PO's recommendation:* accept that for this story; firmware files don't list firmware they don't contain.
- **2. Another author's node that's already here:** use the existing copy and report it (operator, 2026-12-09; AC5).
- **3. Links the export left out:** restore each whose other end this instance holds, and report the rest (operator, 2026-12-09; AC9).
- **4. Plain-language summary.** The import's preview and result use the same groups as the export's dialog, with what won't connect first.
- **5. Other-author nodes import as they are** (operator, 2026-12-09; AC7).

## Deviations

Logged by the Implementer (2026-12-09).

- **The concept lock is taken as `lifecycle seed-firmware` takes it, not through `_concepts.lock(tx)`.** It is the same statement on `39998:<assistant>:concept-header`. But `_concepts.lock` refuses `not-installed` when that header is absent, a code the ADR doesn't list, and that would refuse importing firmware into an instance that has none, which is the book's use. FO7's race fixture fires on this statement.
- **Link reports carry `fileNode`.** A `link-restored` or `link-not-restored` report whose node moved (Decision 4) also names `fileNode`, the node's address as the file writes it, so the operator can find it in the file. FR14 needs it: run without the field, FR14 failed on "Cog CITES Rex", because Cog's d-tag differs between the file and this instance. Documented in `docs/TAPESTRY_GRAPH_FILE.md`.
- **Another author's node arriving mid-import refuses `already-here`.** Decision 2 step 8.2 names only own nodes. If another author's node appears at a file address between the read and the write, the import refuses with "arrived since the import read the graph", rather than switching that node to reuse inside the transaction. So the write never differs from the plan the dry run answered.
- **Keys are put in after the overlap read (steps 6 and 7 swapped).** This gives the same result as minting and then replacing, and a reused node's key goes straight in.
- **`too-big` is checked before validation.** A file over `MAX_NODES` is refused `too-big` even if it is also malformed, which keeps the validator off a huge document.
- **Validation's placeholder check covers nodes and relationships, not `reports` or `placeholders`.** The `placeholders` map legitimately holds the text `{{KEY:<address>}}`.
- **A leading UTF-8 byte-order mark is tolerated** when the body is parsed.
- **`dParent` is attached in `export/file.js` only.** `export/_file.js` is unchanged: finding the parent needs the graph's neighbours, and `_file.js` reads nothing.
- **`landed.relationships`** counts relationships from a new node to a new or reused node, plus those from a reused node to a new one. That excludes restored links, as Amendment 1 item 4 asks.
- **Docs:** `docs/TAPESTRY_GRAPH_FILE.md`'s opening said a file is "imported into an empty instance". It now says "an instance that holds none of its nodes", matching this story's widened frame.

## Operator disposition (2026-12-10)

The operator closed this story after the first review, with no fix round. The feature exists so that the operator, Avi and David can share their own firmware concepts as files. The review's findings don't arise in that use. They are kept as known limits in OPEN.md row `2026-12-10-import-file-known-limits`.

The gap that does matter for that use is re-importing a newer version of something already imported. It is story 3.

## Linked artifacts
- ADR: engineering-team/decisions/firmware-from-file/0002-import-a-tapestry-file.md
- Test plan: engineering-team/stories/firmware-from-file/2-import-a-tapestry-file.test-plan.md
- Review: engineering-team/reviews/firmware-from-file/2-import-a-tapestry-file.md
