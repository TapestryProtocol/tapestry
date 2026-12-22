# ADR 0002: Import a tapestry file

**Status:** Accepted
**Date:** 2026-12-09
**Story:** `engineering-team/stories/firmware-from-file/2-import-a-tapestry-file.md`
**Amends:** ADR firmware-from-file/0001: the export records each derived d-tag's parent (Decision 4 below)

## Context

Story 1 writes a tapestry to one JSON file, `tapestry-graph-file` version 1 (`docs/TAPESTRY_GRAPH_FILE.md`). This story reads such a file into an instance that holds none of the file's own nodes, all or nothing, under that instance's key, with every link pointing at its own copies.

**Decisions taken in the story (operator, 2026-12-09):**
- Overlap with the instance's own nodes refuses the file.
- Another author's node already here is reused.
- Links the export left out are restored where the other end exists.
- Other authors' nodes import as they are.
- The Tapestries page gap stays; the round trip is proven by re-export.

**What the code offers** (all at HEAD `f2bd74fa6`, after staging was merged in):

- **A file body for operations.** A write may declare `body: { file: { contentTypes, maxBytes } }` (`src/operations/declaration.js:16-17`, `:144-153`).
  - Its inputs then come from the query string (`src/operations/http.js:82-108`), and `run` gets `context.body`, a Readable that errors `too-large` past `maxBytes` (`src/operations/files.js:34-49`).
  - The CLI feeds stdin to it (`src/operations/cli.js:122-129`). `lifecycle upload-backup` is the precedent (`upload-backup.js:30`).
  - Such an operation must use `run`, not `apply` (`declaration.js:196`), so it opens its own transaction and records its own change entry, as `lifecycle seed-firmware` and `import nostr` do.
  - `express.json({ limit: '100mb' })` is global (`bin/control-panel.js:124`). A body sent as `application/json` would be parsed before the handler reads the stream, so the file must travel as `application/octet-stream`.
  - nginx allows 100 MB (`docker/nginx.conf:6`).
- **Eventless node writes.**
  - `_eventless.makeNode(tx, …)` (`src/operations/catalog/graph/_eventless.js:58-73`) creates a node with `uuid`, `kind`, `pubkey`, `name`, `tapestryValue = name` and `created_at`, mints its key with `keyNode` (`src/lib/tapestry-key-cypher.js:21-26`, which keeps a key already set), and calls `addTags`.
  - `tagRows` keeps `value1` and `value2` but drops `value3` and `value4` (`:30-38`).
  - `LABELS` holds the seven portable labels (`:25`).
  - seed-firmware writes relationships by matching both ends on `uuid` (`lifecycle/_seed.js:644-652`).
- **Change entries.** `recordChange(tx, { at, caller, operation, changes })` (`src/operations/changes.js:~161`) makes one `GraphChange`.
- **The concept-write lock.** `_concepts.lock(tx)` (`graph/_concepts.js:664-670`) serializes concept-making writes.
- **The value store.** Eventless graph operations don't derive the LMDB copy. seed-firmware derives it after commit, as a best effort (`_seed.js:719-735`, `refreshCache`), and readers tolerate a missing entry (`_schemas.tapestryJsonOf`, `:137-145`).
- **Concepts page.** It lists any `ConceptHeader` with kind 39998 from Neo4j, eventless ones included (`ui/src/pages/concepts/ConceptList.jsx:17-18`).
- **Lifecycle restore and backup** replace the whole database and value store (`lifecycle/restore.js`, `_jobs.js:150`). They are not this.

**The address problem.** Some d-tags end in a hash of the parent node's full address, which contains the pubkey: `childDTag(name, parent) = slug(name)-hash8(parent)[~nonce]` (`src/lib/dtag.js:33-54`).
- **Which nodes:** elements (parent: their concept header), sets made by create-set (parent: the set above), and properties (parent: the property or primary property above, recursively). Headers, core nodes, firmware sets and firmware headers carry no hash.
- **Who recomputes these:**
  - `firmwareElements` / `firmwareElementOf` (`graph/_elements.js:436-466`) and the membership pass built on it (`graph/_memberships.js:516-531`);
  - `add-to-concept` (`:168`);
  - `update-node` (`:370`).
- **Why the importer alone can't fix them:** the export replaced the exporter's pubkey with a placeholder, so the importer cannot tell which parent a hash was computed from. The exporter can, since it still has real addresses.

## Options considered

### Option A — A file-body `import file` operation; the export records each derived d-tag's parent (chosen)

**How the file arrives.** `POST /api/tapestry/import/file` with the file as an `application/octet-stream` body, and `tapestry import file < tapestry.json` from the CLI.

**What it does.** It parses and validates the file, substitutes this instance's pubkey, and recomputes each derived d-tag from the parent the export names. It then checks for overlap and writes everything in one transaction with keys minted beforehand. Last, it restores the left-out links it can and derives the value-store copies after commit.

**The export side.** Export gains one field per derived node: `dParent`, the neutral address of the node whose address its d-tag's hash was computed from.

- **Pros:**
  - Addresses come out exactly as this instance would compute them, checked by hash on the exporting side.
  - The CLI works through the existing stdin path.
  - Nothing new in the HTTP layer.
- **Cons:**
  - It touches story 1's export and format (not yet merged to staging, so still free to amend).
  - The operation manages its own transaction and change entry.

### Option B — A JSON-input `import file` operation; the importer infers parents from structure

**How the file arrives.** The whole document as a normal JSON input (`{ file: {...}, dryRun }`) through the write path with `apply`, which brings guards, the transaction and the change entry automatically.

**How addresses are fixed.** Each derived d-tag's parent is inferred from the file's own structure: an element's `z` tag, a set's incoming `IS_A_SUPERSET_OF`, a property's outgoing `IS_A_PROPERTY_OF`.

- **Pros:**
  - No change to the export.
  - The standard write path.
- **Cons:**
  - Structural inference can't be checked against the hash, so a node moved since it was made, or a name changed since, gets the wrong address silently.
  - The CLI has no way to pass a document as an input today; a flag per input is all it reads.
  - The ajv schema for a 5,000-node document runs on every call.

### Option C — Keep the exporter's d-tags

Import addresses as they are after the pubkey swap, and don't recompute anything.

- **Pros:** the simplest.
- **Cons:** it fails story AC3 ("ends in the hash B would compute"). Firmware imported this way isn't recognised as firmware: `firmwareElements` looks under B's hash.

## Decision

We chose **Option A**. It is the only option where every recomputed address is checked against its hash, and it reuses the existing file-body and stdin machinery.

### 1. The operation

**`import file`**, declared in `src/operations/catalog/import/file.js`:
- kind `write`, access owner and admins;
- route `POST /api/tapestry/import/file`;
- `body: { file: { contentTypes: ['application/octet-stream'], maxBytes: 64 MiB } }`;
- one input, `dryRun` (boolean, optional), from the query string;
- `MAX_NODES = 5000`, read through the declaration at each call so a suite can shrink it, as export does;
- uses `run`.

**Refusals,** each a JSON message, changing nothing:

| Code | Status | When |
|---|---|---|
| `bad-file` | 400 | Not UTF-8 JSON, or `format` isn't `tapestry-graph-file` |
| `unknown-version` | 400 | `formatVersion` isn't 1 |
| `bad-record` | 400 | The file contradicts itself or the format (Decision 3). The message names the first ten problems, each with its node or relationship |
| `too-big` | 413 | Built in past `maxBytes`; also more than `MAX_NODES` nodes |
| `no-assistant-key` | 409 | The instance has no assistant pubkey |
| `already-here` | 409 | One or more of this instance's own nodes is already at a file address once substituted and recomputed. Names each, up to fifty, with its key and name |

### 2. The order of work

All of steps 1–6 are pure JavaScript over the parsed document, run identically for a dry run and a real one.

1. **Read the body** to a Buffer, then parse it.
2. **Validate** (Decision 3).
3. **Substitute the pubkey.** Every string's `{{ASSISTANT_PUBKEY}}` becomes this instance's pubkey (`getOwnerAssistantPubkey()`, never a literal).
4. **Recompute derived d-tags** (Decision 4). The result is a map from each file address to its address here.
5. **Rewrite addresses.** Every string in the document has each changed address replaced by its new one: addresses, `from`/`to`, tag values, JSON content, `{{KEY:…}}` placeholders, reports. A replacement matches only a whole address, never the front of a longer one: the next character may not be one of `[A-Za-z0-9~_-]`.
6. **Mint keys and substitute them.** Mint a key for each node (`crypto.randomUUID()`), then replace each `{{KEY:<address>}}` with `<the node's new key>`. After this, no `{{` placeholder may remain, apart from text the file reported as unresolved.
7. **Check overlap** (Decision 5), in a read. A dry run stops here and answers the plan (Decision 8).
8. **Write, in one `graph.writeTransaction`:**
   1. take `_concepts.lock(tx)`;
   2. check overlap again inside the transaction, refusing `already-here` if something arrived since;
   3. create the nodes (Decision 6);
   4. create the file's relationships;
   5. restore left-out links (Decision 7);
   6. record one change entry (Decision 9).

   Any throw rolls everything back.
9. **After commit,** derive each new node's value-store copy as a best effort (`deriveByKey`, as `_seed.refreshCache` does). Count failures as `cacheOutOfDate` in the answer, since readers tolerate a missing entry. Then read the new nodes back for the result (Decision 8).

### 3. Validation (`bad-record`)

A file is refused unless all of the following hold:
- **Nodes:** each node has a unique `address` of the form `39998|39999:<pubkey or {{ASSISTANT_PUBKEY}}>:<d>`, with its `kind` equal to the address's kind.
- **Labels:** each is in `_eventless.LABELS`, and there is at least one.
- **Properties:** keys only from export's `KEEP_PROPERTIES`; values strings, numbers, booleans or lists of them. Each name in `integers` is a property holding a whole number within the safe range.
- **Tags:** each is a list of strings, at most six long.
- **Relationships:** `from` and `to` are addresses in the file; `type` matches `^[A-Z][A-Z0-9_]*$` and isn't `HAS_TAG`; properties are as for nodes.
- **Placeholders:** every `{{…}}` in any string is `{{ASSISTANT_PUBKEY}}` or `{{KEY:<an address in the file>}}`.
- **Parents:** every `dParent` names an address, in the file or not, with no cycle among them.
- **Size:** `root` is an address in the file, and there are no more than `MAX_NODES` nodes.

### 4. Derived d-tags (this amends ADR 0001)

**Export** (`export/file.js`, while building records). For each node whose d-tag matches `^(.*)-([0-9a-f]{8})(~\d+)?$`:
- the candidates are every address in the file, plus every address one relationship away from the node in the graph (either direction, any type, so a parent outside the file counts);
- the first candidate whose `hash8` (`src/lib/dtag.js`) equals the captured hash is recorded as `dParent: <neutral address>`;
- with none, there is no field and the d-tag stays as it is.

The neutral pass rewrites `dParent` like every other string. `NODE_RECORD_KEYS` gains the optional `dParent`, and `docs/TAPESTRY_GRAPH_FILE.md` documents it. The format stays version 1, since nothing outside this branch has written a file.

**Import.** Nodes with a `dParent` are handled parents first. Each new d-tag is the old prefix, then `-hash8(<parent's address here>)`, then the old `~nonce` suffix. The parent's address here is its file address substituted, and recomputed if it has a `dParent` itself. A parent outside the file is only substituted. The new address is `<kind>:<pubkey>:<new d>`.
- For another author's node, the parent's pubkey isn't the placeholder, so the hash comes out the same.
- For the instance's own, it comes out as this instance would compute it.

### 5. Overlap and other authors

A node record is **own** when its address's pubkey, after substitution, is this instance's. Otherwise it is **another author's**.

**One read checks every final address:**
```
UNWIND $addresses AS a
MATCH (n:NostrEvent|TapestryNode {uuid: a})
RETURN a, n.tapestryKey, coalesce(n.tapestryValue, n.name)
```
(using the `tapestry_node_uuid` index).
- **Any own address found** refuses the file `already-here`. A bare placeholder node counts too; a later merge mode may fill those.
- **Another author's address found** is reused: no node is made, its relationships attach to the node already there, and it is reported `already-here-reused`. Its key is used for that node's `{{KEY:…}}` links, replacing the one minted in step 6.

### 6. Writing nodes

One `UNWIND` statement per batch of 500. Per node:
```
CREATE (n:<labels>)
SET n = $props, n.uuid, n.kind, n.tapestryKey = <minted>, n.created_at = <now, seconds>
```
then `keyNode('n')`, which adds `TapestryNode` and keeps the minted key.
- Labels differ per node, so either group the batches by label set, or write the first label in the `CREATE` and the rest with `apoc.create.addLabels` if APOC is present here. The Implementer checks which; grouping by label set needs nothing extra.
- Properties named in `integers` are sent as `neo4j.int(v)`; every other number is sent as the driver sends it, a float.
- There is no `id` and no `NostrEvent` label: the node has no letter (BIBLE §30).

**Tags.** `MATCH (n:TapestryNode {tapestryKey: x.key}) UNWIND x.tags AS t CREATE (n)-[:HAS_TAG]->(tn:NostrEventTag {uuid, type, value}) SET tn.value1..value4` plus `keyNode('tn')`.
- The tag uuid is as `_eventless.tagRows` computes it, from the new address.
- It writes `value3` and `value4` too, which `tagRows` drops.
- Write it as a new helper in `import/_file.js` or by widening `tagRows`, whichever leaves `makeNode`'s other callers unchanged.

**Relationships.** By batch:
```
UNWIND $rows AS x
MATCH (a:TapestryNode {tapestryKey: x.from})
MATCH (b:TapestryNode {tapestryKey: x.to})
CREATE (a)-[r:<type>]->(b)
SET r = x.props
```
- Group the batches by type.
- Count each batch's created rows; a shortfall throws, which rolls back.

### 7. Restoring left-out links

**Which reports.** Each `left-out-link` report in the file whose `other` is an address.
- After Decisions 3–5 its `other` is an address here.
- If a node at that address exists in the graph and isn't one the import made, the link is restored in its direction: `MERGE (a)-[r:<type>]->(b)`, so an existing link isn't doubled.
- It is reported `link-restored`.

**Reported `link-not-restored`, with the reason:**
- a report whose other end is a key rather than an address;
- a report whose other end isn't here.

These relationships carry no properties: the export reported none. This is the one change the import makes to nodes it didn't create (story AC10).

### 8. The answer

`{ dryRun, root: { address, key, name }, counts, reports, change, cacheOutOfDate, landed }`:
- **`root`:** the tapestry's address here, the key it was given (or would be given), and its name.
- **`counts`:** `{ nodes, relationships, nodesByLabel, relationshipsByType, linksRestored, reused }`.
- **`reports`,** sorted as export sorts them:
  - `unresolved-key-link`, carried from the file and substituted;
  - `link-not-restored`;
  - `link-restored`;
  - `already-here-reused`;
  - `other-author`, for each imported node of another author's;
  - `encoded-key`, carried, saying it names the exporting instance.
- **`change`:** the change entry (absent in a dry run).
- **`landed`:** read back after commit. These are counts by label and type over the new keys, from the graph, not from the plan. The story's "read back from B's graph" is this.

A dry run answers everything but `change`, `landed` and `cacheOutOfDate`.

### 9. The change entry

`operation: 'import file'`, with these changes:
- `nodes-added { count, nodes: [keys] }`;
- `relationships-added { count }`;
- `links-restored { count }`, when nonzero;
- `nodes-reused { count, nodes }`, when nonzero.

### 10. The page

**The button.** On the Tapestries list page (`ui/src/pages/tapestries/Index.jsx`), an **Import from file** button appears for the owner and admins (classification `owner` or `admin`), next to New tapestry.

**The component.** `ImportFromFile.jsx`, plus a pure helper `importFile.mjs` (the route, the request, and report groups in the order of `exportFile.mjs`'s `REPORT_GROUPS`):
1. **Pick.** A hidden `<input type="file" accept=".json,application/json">` opens the file picker.
2. **Preview.** It POSTs the chosen file's bytes (a Blob, `Content-Type: application/octet-stream`) to `…/import/file?dryRun=true`. The dialog (`role="dialog"`, reusing the `tsm-*` styles) then shows the counts and the report groups, with `link-not-restored` and `unresolved-key-link` first, and **Import** and **Cancel**.
3. **Import.** Import POSTs the same bytes without `dryRun`.
4. **Result.** The result shows `landed`, the root's name and key, and a link to the Concepts page.
5. **Refusal.** A refusal shows its message, with nothing to import.

### 11. Docs

- **`docs/TAPESTRY_GRAPH_FILE.md`** gains:
  - `dParent`;
  - a "Reading a file" section with the order of work above, the overlap rule and the reports.
- **BIBLE §11** gets the route's row, and §6 a sentence beside export file's.
- **`docs/GRAPH_OPERATIONS_CATALOG.md`** gets the import group's `file` row, and its "At a glance" count goes up by one. The Tester re-aims the count pins: `declare-shared` DS14, `enumerate` EN29, `mark-field` MF15, `list-misfits` LM23.

## Consequences

**Enables:**
- the round trip, export on A and import on B, for the operator's end-to-end test;
- the book's story 3, a fresh clone whose firmware came from a file. Imported firmware elements sit at the addresses `firmwareElements` computes;
- a later "add what's missing" mode, which can reuse steps 1–6 and change only Decision 5.

**Constrains:**
- **Overlap is all or nothing.** A tapestry listing a firmware concept can't be imported where firmware is installed (story open question 1).
- **No letters.** Imported nodes have no letters. Surfaces that read the relay won't see them: the accepted gap.
- **Exporters must be current.** A file exported before this ADR has no `dParent`, so its derived d-tags keep the exporter's hash. No such file exists outside this branch.
- **Lists of integers** are written back as floats (epic note). No kept property holds one.
- **The installed check doesn't see it.** `GET /api/firmware/install-status` counts only nodes with a `NostrEvent` label, so imported firmware doesn't read as installed. That is story 3's work.

**Follow-ups:** story 3 (the installed check reads the graph); a merge mode; the Tapestries page reading the graph.

**Firmware reinstall required?** No. No concept definitions change.

## Implementation notes

**`src/operations/catalog/import/file.js`.** The declaration and `run`.
- Model the file body on `lifecycle/upload-backup.js` and the transaction and change entry on `lifecycle/seed-firmware.js` and `_seed.js:700-710`.
- No requires at load beyond what the declaration needs (ADR graph-operations-foundation/0001 Decision 10).
- Refusal wording ends "Nothing was imported."

**`src/operations/catalog/import/_file.js`.** The pure parts, each exported for unit tests:
- `parseFile(buffer)` → doc or refusal;
- `validate(doc)` → a list of problems;
- `substitutePubkey(doc, ta)`;
- `recomputeAddresses(doc)` → `Map(fileAddress → hereAddress)`;
- `rewriteAddresses(doc, map)`;
- `mintKeys(doc)` and `substituteKeys(doc, keyOf)`;
- `plan(doc, existing)` → `{ own overlap, reused, toCreate, rels, restores }`;
- `answerOf(…)`.

Reuse export's `_file.js` helpers (`mapStrings`, `sortKeys`, `KEEP_PROPERTIES`, the report sort) by requiring them.

**`src/operations/catalog/export/_file.js` and `file.js`.** Add `dParent` (Decision 4). The neighbour addresses come from one more read over the scope's keys:
```
UNWIND $keys AS k
MATCH (n:TapestryNode {tapestryKey: k})--(m)
WHERE m.uuid IS NOT NULL
RETURN k, collect(DISTINCT m.uuid)
```

**HTTP query coercion.** `dryRun` arrives as the string `"true"` from the query. Check whether the query source coerces booleans (`src/operations/inputs.js`). If it doesn't, declare `dryRun` as `enum: ['true', 'false']` and say why in a comment.

**The UI.** `ui/src/pages/tapestries/ImportFromFile.jsx` and `importFile.mjs`, with `Index.jsx` showing the button.

**Tests** are the Tester's. They need:
- the dummy tapestry exported by story 1's fixtures and imported into a second world whose assistant key differs;
- the round-trip comparison (story AC8);
- each refusal;
- the overlap and reuse cases;
- the restore of links to the second world's firmware nodes;
- a guard that every recomputed element address equals `firmwareElements`-style `childDTag(name, 39998:<B>:<slug>)`.

## Out of scope

- Merge mode, URL import, install-on-boot, and the installed check (story 3).
- Tapestries-page listing.
- Rewriting encoded keys.
- Signing or publishing imported nodes.
- APOC: not required. Decision 6 works with label-grouped batches alone.

## Amendment 1 (2026-12-09, Test Design questions, ruled by the Architect)

1. **A node's `d` tag follows its new address.** When Decision 4 recomputes an address, Decision 2's step 5 also rewrites that node's own `d` tag value to the new d-tag. A `d` tag holds the bare d-tag, not a whole address, so the whole-address rewrite alone would miss it. Without this, a letter later built from the node's tags would land at the old address.
2. **The catalog's planned import row named `file`, "Record a file … as a node", is renamed `resource`.** Its "Today" column is `create-resource`. This operation takes the name `file`, alongside `export file`. Decision 11's count of 68 stands: one new row.
3. **Two refusals, two codes.**
   - **A body past `maxBytes`** is the built-in `too-large` (413), which the operation can't rename.
   - **More than `MAX_NODES` nodes** is `too-big` (413).

   Both are listed, and both end "Nothing was imported." where the operation writes the words.
4. **Smaller points, settled as the test plan chose:**
   - `landed` has the shape the test plan gives it, and doesn't count restored links. Those are in `counts.linksRestored`.
   - A dry run that finds an overlap is refused `already-here`, as the real import would be.
   - `counts.nodes` counts nodes created. Reused nodes are in `counts.reused`, and are reported once, as `already-here-reused`, not also as `other-author`.
   - `kind` and `created_at` are stored as `_eventless.makeNode` stores them, so an imported node is indistinguishable from one made here.


## Amendment 2 (2026-12-21, Proposed — Refuse a clash with another tapestry or hand-made own node)

**Status:** Proposed (merging a PR carrying this amendment does not accept it; maintainers accept it in a change of its own)
**Story:** `engineering-team/stories/firmware-from-file/5-import-refuses-tapestry-clash.md`

### Why

Story 3 allowed an import to overwrite any of this instance's own nodes already at an address in the file, on the assumption that an address already held here came from an earlier version of the *same* tapestry. When a second, different tapestry brings a concept with the same short name (key) — and therefore the same address under this instance's assistant pubkey — or collides with a hand-made concept that belongs to no tapestry, that assumption silently overwrites the existing concept and its core nodes, breaking rule `concept-slug-unique` (one author holds no two concepts with the same key).

At the same time, a tapestry built on top of an installed base tapestry (exported with `graph.imports`) carries its base's nodes unchanged; refusing unchanged nodes breaks layered tapestries and makes imports depend on install order.

### Decision

1. **New refusal: `held-by-another-tapestry` (HTTP 409).**
   Before writing — in step 7 (for both `--dryRun` and real imports) and again inside step 8's write transaction after taking the concept lock and checking `already-here` — `import file` computes the plan (`look` + `plan`) and checks whether any own node of the file would clash with an existing own node outside this tapestry's own scope (`selfScope`). If one or more clashes exist, the import refuses the whole file and writes nothing: no node, relationship, tag or change entry is created or modified.
   - **A node that would not change is never a clash.** Content is compared first via `plan` (`differences(n, recordHere)`, plus `relsRemoved` and `relsChanged` touching an own node, plus any added relationship `rels` whose two ends both already exist outside `selfScope` as non-placeholders with at least one end our own). An address clash is raised only when the import would actually change that node, remove or alter a relationship touching it, or add a relationship between two existing nodes outside `selfScope`. A link from a node belonging to the arriving tapestry (new, newly filled from a bare placeholder, or in `selfScope`) to an existing base node stays allowed. A file that carries an installed base tapestry whole and unchanged — or lists an identical concept — imports cleanly in either order, in dry run and for real. On the first import of a layered tapestry over an installed base, any modification to the base (node content, removed/changed link, or added link between two base nodes) is refused; see the open boundary below for subsequent re-imports once the layer itself is installed.
   - **Hand-made own nodes and concepts belonging to no tapestry are protected too.** If the import would change an own node outside `selfScope` that belongs to no tapestry (and is neither a bare placeholder nor seeded firmware), it is refused with `existingTapestry: null` and wording stating the node belongs to no tapestry. Likewise, if the file would create an own `ConceptHeader`, fill a bare placeholder as one, or change an existing node's concept key to a key already held by any live own `ConceptHeader` outside `selfScope` at a different address (whether belonging to another tapestry or to no tapestry), it is refused so the import never introduces a duplicate concept key. An existing `ConceptHeader` whose concept key the file does not change is not re-checked against pre-existing duplicates at other addresses, so re-importing or upgrading a tapestry still succeeds even if a duplicate key was already present in the graph.
   - **All clashes listed, never truncated.** Both the error message (ending `Nothing was imported.`) and the structured `clashes` array on the refusal body (copied by `src/operations/refusal.js`) list every clash — whether one or fifty or more — naming:
     - `address`: the clashing address already held here;
     - `key`: the existing node's `tapestryKey`;
     - `name`: the existing node's name (or the arriving node's when the graph holds none);
     - `conceptKey`: for a `ConceptHeader` or `ListHeader`, the concept key (`oKeys.singular`, derived via `graph/_concepts.js`'s `derivedOf`);
     - `reason`: `'address'` (own node at an address the import would change outside `selfScope`, or touch via a removed, changed, or both-outside-`selfScope` added link) or `'concept-key'` (own `ConceptHeader` the file would create, fill, or re-key whose concept key is already held by an existing own `ConceptHeader` outside `selfScope` at a different address);
     - `incomingAddress`: present when `reason` is `'concept-key'`, naming the arriving concept header's address;
     - `existingTapestry`: `{ address, key, name }` of the tapestry holding the node, or `null` when the existing node belongs to no tapestry;
     - `incomingTapestry`: `{ address, name }` of the arriving file's root tapestry.
   - **`--dryRun` gives the exact same refusal** and writes nothing.

2. **How ownership and the two exemptions are recognised from the graph.**
   - **Existing own tapestries in the graph:** every live own `TapestryNode` (matching `export/_scope.js`'s `isOwn`) reached on the firmware `tapestry` concept's class thread (`graph/_walk`), carrying a `z` tag naming `39998:<assistant>:tapestry`, or carrying a `json` tag whose parsed object holds both a `tapestry` object and a `graph` object (`export/file.js`'s `isTapestry` rule).
   - **Nodes belonging to a tapestry `T`:** the exact scope `export file` (and `import file`'s `droppedOf`) computes for `T` on this instance via `export/_scope.js` (`scopeOf` plus own `propertyTreesOf`).
   - **Same tapestry and its nested sub-tapestries:** when the incoming file's `root` address is already in the graph, its current scope `selfScope` is computed the same way. Own nodes in `selfScope` belong to the *same* tapestry (re-import or upgrade behaves as in story 3). Any own tapestry whose root address lies inside `selfScope` is treated as part of `selfScope` rather than a separate tapestry. When both an enclosing tapestry `T_outer` and an internal sub-tapestry `T_inner` hold a clashing node, the clash is attributed once to `T_outer`.
   - **Exemption 1 — bare placeholders:** a node carrying label `NostrEvent` with `created_at IS NULL` **and no real content** (none of the Tapestry content labels `ListHeader`, `ListItem`, `ConceptHeader`, `Superset`, `JSONSchema`, `Property`, `Set`; no `name`, `tapestryValue`, or `content`; and no `HAS_TAG` tag nodes), shared via `export/_scope.js`'s `isBarePlaceholder`. When `import file` fills a bare placeholder, `updateNodes` sets `created_at` (`coalesce(n.created_at, createdAt)`) while keeping any existing `created_at` untouched. Because `isBarePlaceholder` also checks content, placeholders that were already filled before `created_at` was set count as live nodes too: they stay protected against overwriting, participate in concept-key checks, and appear in tapestry scopes (`scopeOf` `graph`) and `export file` (`export nostr --everything` still filters `NostrEvent` nodes with null `created_at`, which newly filled placeholders no longer have). Bare placeholders continue to be filled in and keep their `tapestryKey`.
   - **Exemption 2 — seeded firmware addresses:** nodes whose addresses are listed in `39999:<assistant>:installed-firmware`'s `graph.nodes` (excluding `installedFirmware.references`, plus `installed-firmware` itself), read only when that node carries `lifecycle seed-firmware`'s mark (`n.installed` parses as a JSON object and its `json` tag — resolved through LMDB if offloaded — holds an `installedFirmware` object, matching `lifecycle/_seed.js`'s `installedGraphOf` and `lib/installedFirmware.js`'s `listOf`). Hand-made concepts are never in that list. **Scope of this exemption:** the check matches by address only and does not inspect whether the arriving file is a firmware release. Any tapestry file — not only a firmware file — may overwrite a seeded firmware address (including hand edits made to a seeded firmware concept) while no tapestry yet holds that node. A different-address `concept-key` collision is still refused, and once any tapestry installs and holds that node, it is protected by that tapestry's scope.
   - **Other authors unchanged:** a node whose address carries another author's pubkey (`author !== assistant`) is never checked for clashes and is still reused untouched (`already-here-reused`).

3. **Remaining boundaries and open questions.**
   - **Open boundary — re-importing an already-installed layered tapestry over a separately installed base:** once a layered tapestry whose `graph.imports` includes an installed base has been imported once, its `export file` scope (`selfScope`) includes the base's nodes, because the graph does not yet record whether a tapestry inside `graph.imports` was installed independently or is an internal sub-tapestry (such as an inner sub-listing shipped inside one release). A second import of that already-installed layer with an altered base node — or re-importing an older layer file after the base was upgraded — currently finds the base in `selfScope` and updates it (`200`) rather than refusing (`409`). Closing this requires deciding how the graph marks an independently installed tapestry root.
   - **Same root address counts as one (including hand-crafted non-tapestry roots):** the file's `root` address determines `selfScope`, so an unrelated file carrying the same root address as an installed tapestry — or a hand-crafted file whose `root` is a hand-made concept's own concept graph (`export file` never writes such a file) — treats that root's scope as `selfScope` rather than a clash.
   - **Nodes dropped by an earlier upgrade (`no-longer-in-file`) leave that tapestry's scope:** once dropped from a tapestry's `graph.nodes` / `graph.imports`, they are no longer attributed to that tapestry; they become standalone own nodes belonging to no tapestry. Bringing a dropped node back changed in a later version of the original tapestry is now refused `409` (`existingTapestry: null`) — a case that succeeded (`200`) before this change (bringing it back unchanged still passes `200`).
   - **Tapestries that already shared nodes before this change stay shared:** if two tapestries already held the same own node in both scopes before this change, re-importing either finds that node in its own `selfScope` and can update it.
   - **Form differences count as a change:** content comparison compares serialized kept properties (including `pubkey` when present vs omitted, even though `updateNodes` does not modify `pubkey`) and exact stored `json` tag strings (including JSON key order). A hand-edited file that alters only JSON key order or omits `pubkey` on a base node counts as changing that node and is refused. Files written by `export file` preserve both.
   - **Legacy unseeded instances without `installed-firmware`:** on an instance whose firmware was installed without `lifecycle seed-firmware`'s marked `installed-firmware` list, the graph holds no list separating firmware nodes from hand-made concepts; run `lifecycle migrate --migration installed-firmware-list` before importing firmware from a file over it.
   - **Unreadable tapestry JSON:** a tapestry whose `json` tag cannot be parsed or whose `lmdb:` target is missing lists no nodes in `scopeOf`, matching `graph list-tapestries`.
   - **Fast path:** when no own node would change, no relationships among held own nodes would be removed or changed, no added relationship connects two existing non-placeholder nodes with an own end, and no arriving own concept header that would be created, filled, or re-keyed shares a concept key with an existing own concept header at a different address, no tapestry scopes are scanned.

### Consequences

- Two different tapestries can no longer silently overwrite each other's concepts on import, and an import can no longer overwrite hand-made concepts belonging to no tapestry.
- Layered tapestries carrying an installed base whole and unchanged import cleanly in either install order; on the first import of a layer, modifying a base node, removing or altering a base link, or adding a link between two base nodes is refused, while linking from the layer's own node to a base node stays allowed. Re-importing an already-installed layer over an independent base remains an open boundary until the graph marks independently installed roots.
- Bare placeholders filled by an import receive `created_at` and stay protected afterwards (and nodes filled before this change are also treated as live via `isBarePlaceholder`); seeded firmware addresses remain updatable by any file until held by a tapestry.
- **Stopgaps:** none. Ownership uses `export/_scope.js`; placeholder and seeded-firmware recognition use the codebase's existing graph markers.
- **Firmware reinstall required?** No. No concept definitions change.
