# ADR 0001: Export a tapestry to a file, as an `export file` operation that writes a key-neutral graph document

**Status:** Accepted
**Date:** 2026-12-07
**Story:** `engineering-team/stories/firmware-from-file/1-export-a-tapestry-to-a-file.md`

## Context

The story asks for one JSON file holding a tapestry and everything beneath it. The file must:
- name no instance: the exporting instance's assistant key is replaced by a placeholder;
- carry only what another instance can use;
- come out the same each time for an unchanged tapestry;
- be produced without changing anything or sending anything anywhere.

The owner or an admin starts it from the Tapestries page, sees what the file will hold and what it leaves out, and the browser downloads it. Story 2 imports the file into an empty graph. This ADR fixes the file's format, so story 2 builds against it.

**Concepts** (handles from the local Concept Graph API on 2026-12-07; `<SBA>` is each deployment's assistant key, resolved at runtime):
- `39998:<SBA>:tapestry`: its class thread runs `IS_THE_CONCEPT_FOR` to `tapestry-superset`, and its elements are Tapestry elements.
- `39998:<SBA>:graph`: a tapestry element's stored JSON holds a top-level `graph` block (`nodes`, `relationshipTypes`, `relationships`, `imports`) beside its `tapestry` section (BIBLE §6).

**What already exists:**
- **The scope.** `src/operations/catalog/export/_scope.js` computes what lies beneath a graph element for `export nostr`. Its header says it was "written to be shared with export file (A10.35), which takes the same scope (D12)". For a graph, `scopeOf(read, { form: 'graph', key, own })` gives:
  - the element;
  - what its `graph.nodes` lists;
  - the graphs its `graph.imports` lists, to four levels and 50 graphs;
  - for each concept graph, `conceptOf`'s header, six core nodes, superset, sets to six levels, and their elements, the instance's own only.

  It also reports `not-found` and `graph-not-followed`. It doesn't gather a concept's property tree: the `Property` nodes that reach its primary property by `IS_A_PROPERTY_OF` (`rel().MEMBER`, `src/operations/catalog/graph/_concepts.js:77`).
- **A node with no signed event.** `src/operations/catalog/graph/_eventless.js` defines one:
  - an address (`uuid`), `kind` (39998 or 39999), labels from `LABELS` (`ListHeader`, `ListItem`, `ConceptHeader`, `Superset`, `JSONSchema`, `Property`, `Set`), `name`, `pubkey`, and tags;
  - `tapestryValue` is its name (design D11);
  - no `id`, and no `NostrEvent` label (D7);
  - `makeNode` gives it a fresh `tapestryKey`, and `tagRows` makes its tag nodes from tag arrays.

  Seed-firmware's target (`src/firmware/target.js`) uses the same shape: nodes by address with kind, labels, name, tags and JSON, and relationships `{ type, from, to, properties }` by address. A file in that shape is what story 2's import, and ADR graph-operations-first-slice/0043's "a source producing the same target", can write directly.
- **A read that answers with a file.** `src/operations/files.js` and `declaration.js:131–138` support it: a read declares `result: { file: { contentType } }`, its run answers `{ file: { name, size, contentType, open } }`, the HTTP route sends it as an attachment, and the CLI writes it to stdout. `lifecycle download-backup` uses it.
- **Access.** `access: 'owner-and-admins'` makes the router refuse everyone else (`declaration.js`). On the page, `useAuth().user.classification` is `'owner'` or `'admin'` (`ui/src/pages/tapestries/TapestryDetail.jsx:179–191`).
- **What a node holds.** Read from the local graph on 2026-12-07, beside the fields BIBLE §6 and §29 name:
  - node properties: `uuid`, `aTag`, `slug`, `name`, `kind`, `pubkey`, `id`, `created_at`, `tapestryKey`, `tapestryJsonUpdatedAt`, `tapestryValue`, `sentTo`, `sentIds`, `cameFrom`, `installed`;
  - relationship properties: `REFERENCES.source`, `ENUMERATES.sourcePath` and `ENUMERATES.destinationPath`;
  - tag nodes: `uuid`, `type`, `value`, `value1` to `value4`, `tapestryKey`.

  Event-less tag uuids are a hash of the address, the tag and its index (`_eventless.js:31–33`), and imported ones are `<event id>_<index>`. So tag order can't be recovered for every node.
- **Integers.** Rows come back through `src/lib/neo4j-driver.js`'s `toJS`, which loses whether a value was a Neo4j integer. Neo4j 5.26's `valueType(x)` reports it: `RETURN valueType(39998)` answers `"INTEGER NOT NULL"` on the local stack.

**Constraints:**
- the SBA key is resolved at runtime (`getOwnerAssistantPubkey`), never hardcoded (CLAUDE.md);
- no new lint or build tooling;
- ADR 0043 stays the later end state, and this book adds no signing or nostr;
- "firmware" is the only name used for this work: the team reserves another term for something different (operator, 2026-12-07).

## Options considered

### Option A: a graph document in the event-less node shape, built by a new `export file` read operation (chosen)

**Sketch.** A read operation `export file` takes `graph` (a ref to a tapestry element) and answers a JSON file. Its nodes are records in the shape `_eventless.makeNode` takes:
- the address;
- the kind;
- labels from `_eventless.LABELS`;
- the portable properties;
- tags as arrays.

Its relationships are `{ type, from, to, properties }`, by address. Tag nodes fold into their parent's `tags`. The scope is `_scope.scopeOf`, plus each concept's property tree. Every string goes through one placeholder substitution. Whatever is left out is reported in the document itself, and the page shows those reports before saving.

**Pros:**
- **Reuses tested code** for the hard parts: the scope, ref resolution, access, and file answers.
- **Story 2 has little to build.** Each node record is `makeNode`'s input, and each relationship is seed-firmware's target form, so the import is mostly "for each record, `makeNode`; then `addTags`; then link".
- **Nothing leaks by accident.** Properties and labels are kept from a list, and anything unlisted is reported.
- **It's a CLI command and a `/docs` entry for free,** like every operation.

**Cons:**
- **Tag order isn't carried.** Tags are sorted canonically. Nothing in the graph reads tags by position, so nothing depends on it.
- **It's a normalised dump, not a raw one.** A property or label outside the lists is left out rather than carried, so the firmware's authors see a report, not their data.

### Option B: a raw property dump of every node and relationship in scope

**Sketch.** Every node in scope, its tag nodes included, with all its properties minus a list of instance-only fields, and every relationship among them. Ends are file-local ids, and Neo4j's internal ids are dropped.

**Pros:** closest to "a dump", and it carries any property, known or not.

**Cons:**
- **Leaks by default.** A new instance-only property added later leaks into every file until someone adds it to the list.
- **Tag ids carry the exporting instance.** Tag-node uuids are built from event ids or the instance's addresses, which the importer would have to re-derive anyway.
- **Story 2 gets harder.** Its import becomes a generic writer that must check every label and property itself, rather than reusing `makeNode`.

### Option C: APOC's `apoc.export.json.query` writing the file on the server

**Sketch.** Run the scope as one Cypher query through `apoc.export.json.query`, which the allowlist already permits (`Dockerfile:63`), then post-process the file.

**Pros:** little code to write the file itself.

**Cons:**
- **APOC's own format.** The file carries APOC's ids and value shapes, has no placeholder, and needs a second pass to strip and rewrite. That second pass is Option A's work anyway.
- **The file lands on the server's disk,** not in the browser.
- **The scope must be one Cypher query.** It can't reuse `_scope.js`'s multi-step, capped walk.

## Decision

We chose **Option A**. It reuses the scope and operation framework already built for this purpose, keeps out by default anything not known to be portable, and produces records that story 2 can write through existing code.

1. **The operation.** `src/operations/catalog/export/file.js`:
   - `group: 'export'`, `name: 'file'`, `kind: 'read'`, `access: 'owner-and-admins'`;
   - `result: { description, file: { contentType: 'application/json' } }`;
   - served at `GET /api/tapestry/export/file?graph=<ref>`, and as the command `tapestry export file --graph <ref>`.

   Its one input is `graph`, a tapestryKey or any ref `resolve.js` reads, resolved as `export nostr`'s `refOf` does from the owner's point of view. It refuses:
   - **`bad-ref`, `unknown-ref`, `ambiguous-ref`:** as `resolve.js` defines them, including a tapestry listed on the page from the local relay that has no node in this graph;
   - **`not-a-tapestry`:** a node that isn't a tapestry element, meaning neither the class thread of `firmware.conceptUuid('tapestry')` reaches it, nor its stored JSON holds a top-level `tapestry` object and a `graph` object;
   - **`offloaded-value`:** any node in scope whose `json` tag value is an `lmdb:` pointer, naming every such node;
   - **`too-big`:** a scope over `MAX_NODES` (5,000) nodes;
   - **`no-assistant-key`:** this instance has no assistant pubkey to replace.

   Every refusal produces no file (story AC1 and AC4).
2. **The scope** (AC2) is `_scope.scopeOf(read, { form: 'graph', key, own: R.ownKeys() })`, plus each concept's property tree.
   - **Property trees:** for each `ConceptHeader` in scope, every `Property` node that reaches that header's primary property by `IS_A_PROPERTY_OF` within `MAX_DEPTH` steps (32, `src/operations/catalog/graph/_properties.js:47`), the instance's own only (`_scope.isOwn`).
   - **What's dropped:** person, tag, change-entry and placeholder nodes never enter, as `entriesOf` already rules.
   - **Reports:** `scopeOf`'s reports are carried as they are.
3. **Relationships:**
   - **Kept:** every relationship whose two ends are both in scope, except `HAS_TAG`, with its type and properties.
   - **Left-out links:** every other relationship touching a node in scope, except those to tag nodes, person nodes (`NostrUser`, so `AUTHORS` and the like) and change entries. Each is reported as `left-out-link`, naming the node in scope, the direction, the type, and the other end's address (or tapestryKey, when it has none) and name. These are the links story AC2 says are reported and not followed.
4. **A node record.** One per node in scope:

   ```json
   { "address": "39998:{{ASSISTANT_PUBKEY}}:widget", "kind": 39998,
     "labels": ["ConceptHeader", "ListHeader"],
     "properties": { "aTag": "…", "name": "widget", "slug": "widget", "tapestryValue": "widget", "pubkey": "{{ASSISTANT_PUBKEY}}" },
     "integers": [],
     "tags": [["d", "widget"], ["json", "{…}"], ["name", "widget"]] }
   ```

   - **Labels:** kept only if listed in `_eventless.LABELS`. Any other label is reported `left-out-label`, except `NostrEvent` and `TapestryNode`, which are instance-local and dropped silently.
   - **Properties:** only `aTag`, `name`, `slug`, `tapestryValue`, `content` and `pubkey` are kept. `uuid` is lifted out as `address`, and `kind` as `kind`. Everything else is left out:
     - `id`, `created_at`, `sentTo`, `sentIds` (signed-event fields);
     - `cameFrom`, `installed` (install records);
     - `tapestryKey`, `tapestryJsonUpdatedAt`, Neo4j's own ids (instance-local);
     - any property not listed above, which is reported `left-out-property` with its name and node.
   - **Integers:** `integers` names each kept property that Neo4j holds as an integer, read with `valueType(n[k]) STARTS WITH 'INTEGER'` and not guessed from the name. `kind` is always an integer and needs no entry. Relationship records carry `integers` the same way.
   - **Tags:** from the node's tag nodes, `[type, value, value1, …]` up to `value4`, with trailing nulls trimmed. `tapestryKey` and the tag uuid are dropped. Tags are sorted by type, then by their values in order, so the file is stable (AC5).
   - **JSON content:** the `json` tag's value is parsed, its `graphContext` removed (local by definition, BIBLE §21; as `export nostr` and seed-firmware's `SET_ASIDE` do), and written back with `JSON.stringify`.
   - **Nodes by other authors:** a node whose `pubkey` is neither the assistant nor empty (a tapestry may list another author's concept) is kept as it is, with its author, and reported `other-author`. The owner can see it before saving.
5. **The placeholders** (AC3, AC7). Two things in the graph belong to the exporting instance and are written as placeholders, so the importer can put its own in their place. Both are substituted in **every string of the document** (addresses, `aTag`s, property values, tag values, JSON content, relationship properties), one pass over every string rather than field by field, so no field can be missed.
   1. **Node keys in `tapestry:` links come first.** The firmware links nodes to each other by key (`tapestry:<tapestryKey>`, BIBLE §29): markdown links in content, and whole values of fields an `ENUMERATES` ends at (BIBLE §6). Keys are random per instance, so a key copied as it is names nothing on the importing instance. Each `tapestry:<key>` (the key matched case-insensitively as a v4 UUID) is handled by what that key names:
      - **A node in the file:** the key is replaced by `{{KEY:<address>}}`, the target's address as the file writes it, so `[Widget](tapestry:5f0c…)` becomes `[Widget](tapestry:{{KEY:39998:{{ASSISTANT_PUBKEY}}:widget}})`. Story 2 makes each node's fresh key and writes it in place of each `{{KEY:<address>}}`, so every link names the importing instance's copy of the same node.
      - **A node in the graph but not in the file:** left as it is, and reported **`unresolved-key-link`**, naming the node holding the link, and the target's address (or key) and name. It would name nothing after import.
      - **No node in the graph:** left as it is, and reported **`unresolved-key-link`** with no target. It is already dead here.

      Every occurrence counts, not only parsed markdown links: a key in a code span or a list of values is still a key, and pointing it at the importing instance's copy of the same node is never wrong. (`src/lib/markdownLinks.js` parses markdown because `export nostr` changes a link's form. Here only the key inside it changes.) The keys themselves appear nowhere in the file.
   2. **The assistant pubkey second.** The exporting instance's assistant pubkey (`getOwnerAssistantPubkey()`), as 64 lowercase hex characters, is replaced by `{{ASSISTANT_PUBKEY}}`. This includes the addresses just written into `{{KEY:…}}` placeholders, so a key placeholder names an address the way the rest of the file does. Story 2 substitutes in the reverse order: its own pubkey first, then each `{{KEY:<address>}}`, whose address is then the importing instance's.
   - **One form is reported but not rewritten: `encoded-key`,** a bech32 entity (`npub1`, `nprofile1`, `naddr1`, `nevent1`) that decodes to, or contains, the assistant pubkey. The firmware's authors should keep it out of the firmware; rewriting it is for a later story if it turns out to be needed.
   - **Repeatable** (AC5): a node's key and address don't change between exports, so neither do the placeholders.
6. **The document:**

   ```json
   { "format": "tapestry-graph-file", "formatVersion": 1, "exportedAt": "2026-12-07T…Z",
     "placeholders": { "{{ASSISTANT_PUBKEY}}": "the exporting instance's assistant pubkey, 64 hex characters",
                       "{{KEY:<address>}}": "the tapestryKey of the node in this file at <address>" },
     "root": "39999:{{ASSISTANT_PUBKEY}}:…",
     "counts": { "nodes": 0, "relationships": 0, "nodesByLabel": {}, "relationshipsByType": {} },
     "reports": [],
     "nodes": [],
     "relationships": [] }
   ```

   - **Order** (AC5):
     - nodes by `address`;
     - relationships by `from`, `type`, `to`;
     - reports by `report`, then by node, then by the rest;
     - object keys in the order shown above, and within `properties`, alphabetical.
   - **What changes between exports:** only `exportedAt`, so two exports of an unchanged tapestry differ only there.
   - **Where it says who made it:** nowhere. It names no host and no instance.
   - **The file name** is `tapestry-<slug>-<YYYY-MM-DD>.json`, where `<slug>` is the tapestry's `slug` or name, kebab-cased, with "tapestry" if it has none.
7. **Read-only** (AC6). The run uses `graph.read` only: no write path, no relay, no LMDB write and no LMDB value in the file (an `lmdb:` value is refused, never written; Amendment 1 item 1 logs the one read the scope path may make), and no change entry.
8. **The page** (AC1, AC2). `TapestryDetail.jsx` shows an **Export to file** button when `user.classification` is `'owner'` or `'admin'`.
   1. Clicking it fetches `GET /api/tapestry/export/file?graph=<the page's uuid>` and parses the answer.
   2. A dialog shows the counts by label and by type, then every report, grouped by kind: unresolved key links first, since they break once imported, then left-out links, other authors, left-out properties and labels, and encoded keys.
   3. **Save file** writes the already-fetched document to disk through a Blob and an `<a download>`, under the name the answer's `Content-Disposition` gives.
   4. **Cancel** discards it.
   5. A refusal shows its message, and nothing is saved.

   So "before the file is produced" (AC2) means before anything is written to the owner's disk. The server builds the document once, and the dialog reads its own `counts` and `reports`, so what is previewed is exactly what is saved.
9. **The format's description** goes in `docs/TAPESTRY_GRAPH_FILE.md`:
   - every field above;
   - both placeholders, and the order a reader substitutes them in (the pubkey, then each `{{KEY:<address>}}`);
   - the property and label lists;
   - what a reader must do with `integers`;
   - the rule that a reader rejects any `formatVersion` it doesn't know.

   BIBLE §11 gets the route's row, and its export section gets one paragraph pointing at the doc.

## Consequences

- **Enables:** story 1's export, and a file story 2 can write with `_eventless.makeNode` and `addTags`, plus a relationship pass. Story 2 is left to:
  - the empty-graph rule;
  - the placeholder swap: its own pubkey, then each node's fresh key in place of `{{KEY:<address>}}`, so every `tapestry:` link names the importing instance's copy of its node;
  - the integer restore;
  - the label and type checks;
  - one transaction.

  A later "add what's missing" mode can match records by `address`.
- **Constrains:**
  - **Narrow lists of properties and labels.** A firmware node needing a property or label beyond them has it left out and reported until the lists are widened by an amendment. That is deliberate: the operator asked that nothing confusing be carried.
  - **Tag order isn't carried.**
  - **A `tapestry:` link survives only if its target is in the file.** One to a node outside the tapestry's scope is reported and dies on import; the firmware's authors fix it by bringing the target into the tapestry or dropping the link.
  - **Encoded keys stay as they were and are reported.**
- **For story 2 to settle:**
  - **Element d-tags.** These end in a hash of the parent concept's address (`src/lib/dtag.js`), computed under the exporting key, so after the swap the hash doesn't match what create-element would compute locally. Story 2's ADR checks whether any code recomputes an element's d-tag to find it, and recomputes those d-tags if so.
  - **`other-author` nodes.** Whether to import them, refuse them, or skip them.
- **Follow-ups:** none required by this story. The older zip export (`/api/io/exports`) is left as it is, as the story says.
- **Firmware reinstall required?** No. No concept definition changes.

## Implementation notes

- **New file `src/operations/catalog/export/file.js`**, the declaration and `run`. Model it on `export/nostr.js`:
  - copy its `refOf` (or move it to a shared `export/_ref.js` that both require), its no-load-time-require rule (ADR graph-operations-foundation/0001 Decision 10), and its refusal phrasing ("…Nothing was exported.");
  - answer `{ file: { name, size, contentType: 'application/json', open } }`, where `open()` streams `Buffer.from(JSON.stringify(doc, null, 2) + '\n')`.
- **New file `src/operations/catalog/export/_file.js`**, pure helpers, testable without a graph:
  - `nodeRecord(row, tags, ta)`;
  - `relRecord(row)`;
  - `neutralize(value, ta, addressOfKey)`, the recursive string substitution, key links first and then the pubkey, which collects each `unresolved-key-link`;
  - `encodedKeyIn(text, ta)`, which decodes with `nostr-tools`' `nip19`;
  - `sortDoc(doc)`;
  - `fileName(name, slug, date)`.

  Export the lists `KEEP_PROPERTIES` and `DROP_PROPERTIES` (dropped silently), and `DROP_LABELS` (`NostrEvent`, `TapestryNode`). Read `_eventless.LABELS` for the labels kept.
- **Reads, all parameterised:**
  - the scope's node rows (`uuid`, `kind`, `labels(n)`, `properties(n)`, and `[k IN keys(n) WHERE valueType(n[k]) STARTS WITH 'INTEGER']`);
  - their tag nodes (`type`, `value`, `value1`…`value4`);
  - the relationships (`a.tapestryKey`, `type(r)`, `b.tapestryKey`, `properties(r)`, integer keys, and for an end outside scope its `uuid`, `name` and labels);
  - for the key links: `addressOfKey` is built from the scope's own rows (`tapestryKey` → `uuid`), and each key linked to but not in it is looked up once, by `tapestryKey`, for its `uuid` and name to report.

  Batch by 500 keys, as `_scope.js` does. Only `rel()`'s checked type names reach Cypher's text.
- **Property trees:** a small `propertyTreeOf(read, headerKeys, own)` in `_file.js` or `_scope.js`. If it goes in `_scope.js`, keep `export nostr`'s scope unchanged: `scopeOf` doesn't call it.
- **`not-a-tapestry`:** reuse `_scope.isGraphElement`'s class-thread query with `firmware.conceptUuid('tapestry')`, and fall back to the stored JSON's top-level `tapestry` and `graph` objects (`_scope.jsonOf`, which `_scope.js` must add to its exports; it is defined there but not exported today).
- **The catalog:** the operation registers through the existing catalog walk (`src/operations/index.js` / `walk.js`). Check that `routeTable.js` and the generated `/docs` pick it up, as they did for `export nostr`.
- **UI:** `ui/src/pages/tapestries/TapestryDetail.jsx` gets the button and a small `ExportToFileDialog.jsx` beside it. The pure parts (grouping reports, reading the file name from `Content-Disposition`) go in a `.mjs` helper, as `tapestryRows.mjs` does, so they're testable in node.
- **Docs:** `docs/TAPESTRY_GRAPH_FILE.md` (new); a BIBLE §11 route row and a §6 pointer; and update `docs/GRAPH_OPERATIONS_CATALOG.md`'s `export file` row to say it's built for a tapestry scope.
- **Branch:** `feat/firmware-from-file`, off `staging`. No other live branch needs a port: this is a new feature, not a fix.
- **Tests** are the Tester's (Phase 3). They need the generic dummy tapestry the story describes, built through the graph operations on the test stack, never the real firmware. That tapestry has two made-up concepts with an element each, a set, a property, and one outside link, plus nodes that exercise `offloaded-value`, `other-author`, an extra property and an integer relationship property. For the key links: one element's content links to the other concept's element by `tapestry:<key>` in markdown, a field holds another element's `tapestry:<key>` as its whole value, and one link points at a node outside the tapestry.

## Out of scope

- The import, the empty-graph rule and the placeholder swap on import (story 2).
- Reading imported firmware as installed (story 3), and import from a URL (story 4).
- Rewriting bech32 entities that encode the key. They're reported here; whether to rewrite them waits until firmware needs them.
- Signing, a checksum, or a signature on the file (ADR graph-operations-first-slice/0043).
- Scopes other than a tapestry (a single node, a concept graph on its own, everything).
- Retiring the older zip export.

## Amendment 1 (2026-12-08, review round 1; ratified by the operator)

**Item 1: a read of the local value store, on a path that refuses.**
- Decision 7 says the export does no LMDB read. One read happens: following an imported graph's lists, the shared scope reader (`_scope.scopeOf`, through `jsonOf`) may resolve that graph's offloaded JSON from the tapestry value store.
- The read is read-only. A scope holding an `lmdb:` value is then refused `offloaded-value`, so no file is ever written from a resolved value.
- The operator ratified this as a logged exception rather than reworking the shared scope reader.
- Decision 7 now reads "no LMDB write, and no LMDB value in the file".

**Item 2: integers past the safe range.**
- Decision 4's integers come from the driver as its Integer objects whenever they sit inside a map, which is how the export reads properties.
- The export converts each to a plain number.
- One past JavaScript's safe range (±2^53 − 1) can't be written exactly as a JSON number. It is left out and reported `left-out-property`, never rounded.


## Amendment 2 (2026-12-09, story firmware-from-file #2)

**Each derived d-tag's parent is recorded** (ADR firmware-from-file/0002 Decision 4).
- **Which nodes.** A node whose d-tag ends in `-<8 hex>[~n]`: elements, sets made by create-set, and properties. That hash is taken over the full address of the node it was made under, so the address includes the exporting instance's key.
- **How the parent is found.** The export takes the first address, among the file's addresses and the node's neighbours in the graph, whose `hash8` equals that hash.
- **What is recorded.** That address goes in the node's record as `dParent`, neutralized like every other string. The importer uses it to recompute the d-tag under its own key.
- **Format version.** It stays 1: no file has been written outside this branch.
