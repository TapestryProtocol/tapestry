# Story 1: Export a tapestry to a file

**Status:** Approved
**Created:** 2026-12-07
**Type:** Feature

## Background

Today an instance's firmware comes from JSON files in the repo (`firmware/`), installed by a process that signs each concept with the instance's own key. The team wants firmware to come from outside the repo: a small, carefully built graph, authored on a dedicated clean instance, saved to one file, and loaded into a new instance whose graph is empty. That is how you would flash firmware onto a chip, or install an operating system on a blank drive.

This book (`engineering-team/audits/firmware-from-file/book.md`) builds that path manually first: export from the Tapestries page (this story), import from a local file (story 2), a fresh-clone install that the instance recognizes as installed (story 3), then import from a URL such as an S3 object (story 4).

The firmware is published as a tapestry, so this story's job is to turn a tapestry, and everything beneath it, into one file another instance can load.

**Deliberately not nostr.** The file is a plain description of the graph, not signed events. No one signs it, and nothing is sent to a relay. ADR graph-operations-first-slice/0043 (firmware as signed nostr releases) remains the later end state. This book is an interim step the operator chose on 2026-12-07, and David knows about it. Don't reopen the signing questions here.

**Neutral of any one instance.** Every firmware address names the instance's assistant key (`39998:<SBA>:<slug>`), and the code looks firmware up under its own instance's key. So the file carries a placeholder wherever the exporting instance's key appeared, and the importer (story 2) puts its own key there.

Affected: the operator and the team who author the firmware and ship it to new instances.

Tests use a small, generic dummy tapestry built for the test, never the real firmware, which is still being authored. The dummy should have, for example, two made-up concepts with an element each, a set, a property, and one link to something outside the tapestry, so every criterion below is exercised.

## User-facing description

As the owner or an admin of a Tapestry instance, I want to choose a tapestry on the Tapestries page and download it, and everything beneath it, as one file that names no particular instance, so that another instance can be set up from that file.

## Acceptance criteria

- [ ] **AC1: Export downloads one file.**
  - **Given** the owner or an admin viewing a tapestry on the Tapestries page, **when** they choose Export and confirm, **then** their browser downloads one JSON file.
  - The file's name identifies the tapestry and the date.
  - The file states its format name and version.
  - Someone signed out, or signed in with neither role, sees no Export control, and a direct request to export is refused with nothing produced.
- [ ] **AC2: The file holds the tapestry and everything beneath it, and says what it left out.**
  - The file holds:
    - the tapestry's own node;
    - the nodes its graph lists;
    - the graphs it imports;
    - for each concept it brings, that concept's header, core nodes and class thread (supersets, sets, elements, properties);
    - the relationships among all of these.
  - Each node appears once.
  - A node outside that scope is not included, even when something inside links to it. Each such link is reported.
  - Before the file is produced, the exporter sees how many nodes (by label) and relationships (by type) it will hold, and every left-out link, and can cancel.
  - *(Testable: on the dummy tapestry, the file holds exactly the expected nodes and relationships, and its one outside link is reported, not followed.)*
- [ ] **AC3: The file names no instance.** The exporting instance's assistant key appears nowhere in the file: not in any address, tag value or node content. A single documented placeholder stands in every place it appeared. *(Testable: search the file for the exporting instance's key and find none. Each place it appeared holds the placeholder.)*
- [ ] **AC4: The file carries only what another instance can use.**
  - **Each node keeps:**
    - its labels;
    - its address;
    - its properties;
    - its content (including its JSON);
    - its tags.
  - **Each relationship keeps:**
    - its type;
    - its two ends;
    - its properties.
  - **Left out, because it belongs to the exporting instance alone:**
    - per-instance node keys;
    - signed-event fields (event id, signature, the record of where letters were sent);
    - firmware install records;
    - user and authorship nodes;
    - trust scores;
    - Neo4j's internal ids.
  - Values that are whole numbers in the graph are recorded so they can be restored as whole numbers.
  - If any node's content is held outside the graph (in the local value store), the export stops, names the node, and produces no file.
- [ ] **AC5: Repeatable.** Exporting the same unchanged tapestry twice produces two files identical apart from the export time.
- [ ] **AC6: Export only reads.** Exporting changes nothing in the graph and sends nothing to any relay or other service. *(Testable: the graph and the local relay are the same before and after an export.)*
- [ ] **AC7: Links between nodes survive.** The firmware links its nodes to each other by each node's local key (`tapestry:<key>`), in content and in field values. Keys are different on every instance, so the file doesn't carry them. In their place it records, for every such link, which node in the file it points at, so the importing instance can point it at its own copy of that node (story 2). A link to a node that isn't in the file is reported before saving. *(Testable: on the dummy tapestry, one element links to another by key in its content, and a field holds another element's key. The file holds none of the exporting instance's keys, and each link names its target's address. A link to a node outside the tapestry is reported.)*

## Concepts touched

The `<SBA>` below is each deployment's own assistant key, resolved at runtime and never hardcoded (CLAUDE.md).

- `39998:<SBA>:tapestry`: **Tapestry** (the concept whose elements are exported).
- `39998:<SBA>:graph`: **Graph** (a tapestry element's graph block lists nodes, relationship types, relationships and imports; BIBLE §6).
- `39998:<SBA>:concept-header`, `39998:<SBA>:superset`, `39998:<SBA>:concept-graph`, `39998:<SBA>:core-nodes-graph`: **the core-node concepts** (what "a concept and its class thread" brings).
- `39998:<SBA>:word`: **Word** (node content is word-wrapper JSON; BIBLE §8).

## Out of scope

- **Importing the file:** story 2. That includes the empty-graph rule, putting the local key in place of the placeholder, and a later "add what's missing" mode for a graph that isn't empty. This story only has to keep that mode possible, which it does by keying every node by its address.
- **Making the instance read imported firmware as installed:** story 3.
- **Import from a URL:** story 4.
- **Installing automatically on first start:** a later book.
- **Signing, nostr events, a release pin, a checksum or a signature on the file:** see ADR 0043.
- **Authoring the real firmware.** The team builds it separately, on a dedicated clean instance.
- **Exporting other kinds of scope** (a single concept, everything, a hand-picked selection). Only a tapestry is exported.
- **The older zip export** (`/api/io/exports`). Leave it as it is. Whether to retire it is decided after story 2.
- **The Tapestries page listing tapestries from the local relay.** That is an accepted gap for this book, ratified 2026-12-07.

## Open questions

None. Resolved at intake, 2026-12-07:
- the owner and admins may export;
- the file downloads in the browser;
- the book frame is confirmed;
- the key is replaced by a placeholder;
- the strfry-reading gap is accepted;
- the real firmware is authored on a clean instance, and tests use dummy data;
- links between nodes, made by each node's local key, must still work after import (operator, 2026-12-08: the firmware uses them);
- "firmware" is the only name used for this work; the team reserves another term for something different.

## Deviations

Logged by the Implementer, 2026-12-08:
- **A test the Tester wrote was corrected.** EF10 (no-assistant-key) faked away only the assistant's secret key, but this export reads only the public key (`getOwnerAssistantPubkey`, ADR Decision 5). The run now also gets `TA_PUBKEY: ''`, so the instance truly has no assistant pubkey.
- **The test graph engine gained `valueType`** (`test/helpers/cypherEngine.js`), as the test plan foresaw. The engine keeps every number as a JavaScript number, so it reads a whole number as INTEGER. Real Neo4j 5.26 has `valueType` built in.
- **The root's JSON is read inline, not through `_scope.jsonOf`,** so the not-a-tapestry check never reads the local value store. `jsonOf` stays unexported. Following an imported graph's lists (`scopeOf`) may still read a graph's offloaded JSON from the value store, read-only, before the offloaded-value refusal fires.
- **`refOf` is copied from export nostr, not moved** to a shared `_ref.js`. The ADR allows either, and copying leaves export nostr untouched.
- **offloaded-value covers any `lmdb:` value,** in any property or tag of a node in scope, not only the `json` tag. The refusal also lists each node, by tapestryKey, address and name.
- **A node in scope with no address is left out and reported `no-address`.** The ADR is silent on this, and the file names every node by its address.
- **The helpers' names differ from the ADR's sketch:** `linkKeys` and `encodedKeysIn` in `export/_file.js`. The report fields are as `docs/TAPESTRY_GRAPH_FILE.md` lists them, and the browser spec's mock already matches them.
- **The file's slug** comes from the tapestry's JSON (`tapestry.slug`) first, then its name.
- **The dialog lives in `ui/src/pages/tapestries/ExportToFile.jsx`,** with the button, not in a separate `ExportToFileDialog.jsx` as the ADR named it.

Logged by the Implementer, round 2 (review round 1, 2026-12-08):
- **Integers from the real driver are converted.** The fix is `plainValue` in `export/_file.js`, used for every kept property and `kind`. An integer past the safe range is left out and reported `left-out-property` (ADR Amendment 1, item 2).
- **Tags are sorted again as the file writes them,** after the placeholders replaced keys and the assistant's pubkey (operator, 2026-12-08). Two instances' files of one tapestry then order them alike.
- **The local value store read** on the scope path is ratified as a logged exception (ADR Amendment 1, item 1).
- **Not addressed this round** (review findings, non-blocking):
  - the encoded-key check skips relationship properties;
  - a root tapestry whose own JSON is offloaded is refused `not-a-tapestry`, not `offloaded-value`;
  - a quadratic lookup in `file.js`, fine at the 5,000-node cap.

## Linked artifacts
- ADR: engineering-team/decisions/firmware-from-file/0001-export-a-tapestry-to-a-file.md
- Test plan: engineering-team/stories/firmware-from-file/1-export-a-tapestry-to-a-file.test-plan.md
- Review: engineering-team/reviews/firmware-from-file/1-export-a-tapestry-to-a-file.md (round 1: CHANGES_REQUESTED)
