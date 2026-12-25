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


## Amendment 2 (2026-12-23, Proposed — Refuse tapestry clashes, claims, non-tapestry roots, and firmware overwrites)

**Status:** Proposed (merging a PR carrying this amendment does not accept it; maintainers accept it in a change of its own)
**Story:** `engineering-team/stories/firmware-from-file/5-import-refuses-tapestry-clash.md`

### Why

Importing a tapestry file installs the file's own-author nodes under this instance's assistant pubkey. Without ownership checks, a second tapestry carrying a concept with the same short name (key), a file rooted at a non-tapestry node, a file altering seeded firmware or hand-made nodes, or a file restoring links between unrelated nodes could overwrite existing concepts or links and violate `concept-slug-unique` (one author holds no two concepts with the same key).

At the same time, a layered tapestry built on an installed base tapestry (exported with `graph.imports`) carries its base's nodes unchanged and must install cleanly in either order while leaving the base's nodes and base-to-base links owned solely by the base, and the base's own next version must still be taken.

### Decision

1. **Root, record, and duplicate-key checks before ownership planning.**
   - **Non-tapestry root refused (`not-a-tapestry`, HTTP 409):** a file's root counts as an existing tapestry only when the live node at that address on this instance is a tapestry (checked by the single shared `isTapestry` / `tapestryKeysAmong` / `existingTapestries` rule in `export/_scope.js`: on the class thread of `tapestry`, carrying a `z` tag naming `39998:<assistant>:tapestry`, or holding stored JSON with both a `tapestry` object and a `graph` object). A root address that is absent or holds only a bare placeholder is new and allowed. Any other existing node at the root address refuses the file in both dry run and real run, writing nothing.
   - **Installed-firmware record refused (`firmware-record`, HTTP 409):** after substituting the assistant pubkey and recomputing addresses, any file holding a node at `installedFirmware.listAddress()` (`39999:<assistant>:installed-firmware`) is refused in dry run and real run — whether or not the instance holds that record — telling the caller to export again with a current `export file`. `export file` omits `listAddress()` and reports `left-out-installed-firmware`.
   - **Duplicate concept keys by the same author within one file refused (`bad-record`, HTTP 400):** `validate` (and a post-substitution recheck) refuses any file holding two or more concept headers by the same author with the same concept key, naming the key, in dry run and real run. Two concept headers by different authors sharing one concept key are accepted. A tapestry on an instance that already holds two concepts by one author under one key exports a file that cannot be imported.

2. **Ownership and clash refusal (`held-by-another-tapestry`, HTTP 409).**
   Before writing — in step 7 (for both `--dryRun` and real imports) and again inside step 8's write transaction after taking the concept lock and checking `already-here` — `import file` determines ownership solely from what the instance holds (never from what the file says) and refuses the whole file with nothing written when any rule below is violated:
   - **Seeded firmware nodes are never a file's own:** whatever lists a seeded firmware address (from the installed-firmware list when `firmwareState()` is `'listed'`), changed or unchanged, live, missing, or bare placeholder, and whether listed by a file or made on this instance, the node remains firmware's. A file may list or carry an existing live firmware node unchanged; any file (including a firmware file, until signed files exist) that would create or fill a missing or bare-placeholder node at a seeded firmware address in state `listed`, or change a seeded firmware node or a link between two seeded firmware nodes, is refused `held-by-another-tapestry` with `firmware: true` and wording stating the node is part of the installed firmware (never "belongs to no tapestry"). Ownership walks never follow a firmware concept's sets: what a tapestry reaches only through a firmware concept's sets is not its own, while what it lists itself still is. When `firmwareState()` is `'unlisted'` or `'unread'`, `import file` refuses any change (`firmware-list-unavailable`, HTTP 409) rather than guessing; for `unread`, the refusal tells the caller to check that Neo4j is reachable and run `tapestry import file` again (or run the migration if the list is missing). Firmware changes only through `lifecycle seed-firmware`.
   - **A node already held by another tapestry on this instance never changes owner through a file:** an outer tapestry reaches an inner tapestry that is already here on its own through `graph.imports`, not by listing its concepts in `graph.nodes`. Carrying an imported base tapestry unchanged passes cleanly in either install order; modifying a node the base holds here is refused, and such a node changes only through a file of the base's own. A layer that adds an instance to a base concept can update it later only if its first version lists it, and then the base is imported first, from a file of its own. A set a layer makes under a base's concept, and a layer's concept placed below a base's, are taken with the base here or not; the set, or the concept's superset and what is below it, becomes the base's, and the answer names each in `handedOver`. From then on a later version of the layer can't change that set or put another of the base's elements that are here in it. An instance under a base's concept that the layer doesn't list is the base's too, and a later version of the layer can neither change it nor come to list it.
   - **Ownership preservation and claims are refused outright:** checked by `findOwnershipTransfers` in `src/operations/catalog/import/_ownership.js` over the virtual post-import graph, no tapestry (in the file or already on this instance) may gain a new direct hold on a node already held by another tapestry here — whether listed in `graph.nodes`, reached through a plain graph in `graph.imports`, wired into a concept structure, or brought into the tapestry thread via a restored left-out link (gathering in a set never counts as already holding a node) — and no node held before by another tapestry may change holder through a file, including through a change to what a tapestry imports. Such files are refused `held-by-another-tapestry` (`claim: true`), changed or unchanged, in dry run and real run, naming the node and the holding tapestry and advising to import that tapestry instead of listing its concept. When the node is part of the arriving tapestry's own concept and not of the holder's, the refusal says instead that the holder held it here first and has to let go of it. Importing the base tapestry in `graph.imports` and carrying its nodes unchanged is not a claim; listing a seeded firmware node unchanged is not a claim.
   - **A new node gets one holder:** a node no other tapestry holds here is refused too when two tapestries that don't import each other would hold it at once (`why: 'shared'`), and when it would go to a layer while a base it imports also holds the node and arrives in the same file (`why: 'base-first'`). With the base imported first, from a file of its own, the instance can tell which of the two brought the node.
   - **Set tags of another tapestry's node:** `graph add-to-concept` writes an `n` tag on an element naming its set. A node that isn't the file's own and differs only in `n` tags stays as it is here and is no change: the `HAS_ELEMENT` link from the set, which the file brings, says the same.
   - **Which of two tapestries here holds one node (stopgap):** read solely from what the instance holds, inside `createTieBreaker` in `src/operations/catalog/import/_ownership.js`, in this order. An outer tapestry stands for an inner one that its `graph.nodes` lists when it also directly holds all the inner one directly holds (a listing alone, core wiring links and set membership never enclose a tapestry). A node that is the tapestry itself or part of one of its own concepts is held above any listing or set membership. A tapestry that only lists a node gives way to one that has it in a set, when neither imports the other. Otherwise direct listing counts above gathering it as an instance in a set. When level, the base tapestry beats a tapestry that imports it via `graph.imports`; if neither imports the other, neither file may change the node until one lets it go (an unchanged re-import still passes).
   - **Hand-made concepts and nodes belonging to no tapestry:** changing an existing own node belonging to no tapestry (other than a bare placeholder) is refused `held-by-another-tapestry` (`existingTapestry: null`, naming "belongs to no tapestry"). Every hand-made concept belonging to no tapestry that any tapestry comes to hold unchanged (whether listed in `graph.nodes` or reached through a set, plain graph, or restored link) is listed in `takenOverConcepts` in both dry run and real run, naming the tapestry that now holds it and noting that a later version can change it; when a tapestry comes to hold only a core node, superset, set or property of it, the concept is listed with those nodes in `parts`. A concept made by hand on another instance with the same words differs in its property tree graph, whose property slugs end in a hash of an address there, so a file bringing it is refused.
   - **Concept-key clashes at another address:** creating, filling, or re-keying an own `ConceptHeader` whose concept key matches any existing live own `ConceptHeader` outside this tapestry at a different address is refused (`reason: 'concept-key'`, naming `incomingAddress`). An existing `ConceptHeader` whose concept key the file does not change is not re-checked against pre-existing duplicates at other addresses.
   - **Relationships:** a link in the file's `relationships` with at least one end among the file's own nodes (nodes owned by the root on this instance or nodes created/filled by this file, never firmware nodes) is the file's own: a layer may add, change properties on, and remove such a link in later versions. Adding, changing, or removing a link with neither end among the file's own nodes (such as between two base nodes or two firmware nodes) is refused `held-by-another-tapestry`.
   - **Left-out links (`left-out-link` reports):** a left-out link with at least one end among the file's own nodes is restored as before where this instance holds its other end. A left-out link with neither end among the file's own nodes (including between two base nodes or two firmware nodes) is never made and is reported `link-not-restored` (`reason: 'both ends belong to something else here'`), while the rest of the file is taken.
   - **All clashes listed, never truncated:** both `body.error` (ending `Nothing was imported.`) and `body.clashes` list every clash — never capped — with `{ address, key, name, conceptKey?, reason, incomingAddress?, existingTapestry, firmware?, claim?, why?, incomingTapestry }`.
   - **`--dryRun` matches real runs:** refusals, `tapestries.{added,updated}`, `takenOverConcepts`, `handedOver` and `notListed` are identical between dry runs and real runs.

3. **Reporting tapestries added and updated.**
   Both dry run and real run answers include `tapestries: { added, updated }`, naming in plain words every tapestry the file adds (not here yet or only a bare placeholder) and every tapestry here whose own nodes or links the file changes. A tapestry carried unchanged (such as an imported base or an unchanged re-import) appears in neither list.

4. **Shared bare-placeholder rule.**
   A bare placeholder is a node labelled `NostrEvent` with `created_at IS NULL`, no non-empty `name`, no non-empty `tapestryValue`, no non-empty `content`, and zero `HAS_TAG` tag nodes (`isBarePlaceholder` and `barePlaceholderCypher` in `export/_scope.js`, shared across every reader in `import/`, `export/`, `graph/`, and `brain-rules/`). Filling a bare placeholder sets `created_at` (`coalesce(n.created_at, createdAt)`) and leaves it protected afterwards. Another author's nodes (`author !== assistant`) are never clash-checked and remain reused untouched (`already-here-reused`).

5. **Boundaries and stopgaps.**
   - **Same root address counts as the same tapestry (stopgap):** today, a file carrying the same `root` address as an existing tapestry on the instance updates that tapestry's own nodes (naming the updated tapestry in `tapestries.updated` in dry run and real run). Signed files — where the maker's key signs the file and the instance verifies the signature — will replace this stopgap.
   - **The holder read from structure (stopgap):** deciding which of two tapestries holds a node by what it is to each and by `graph.imports` order is a stopgap. A record of which tapestry brought each node will replace it. Structure alone gives a node that a layer lists to the layer, even when its base has the node in a set, and can't choose between two tapestries that don't import each other and list the same node or import the same concept graph. In the second case the file that would leave them level is refused; in the first the answer names the node in `handedOver`.
   - **Five orders in which a base doesn't keep a node:** in each, something else arrives before the base, or before the base's version that has the node. (1) A layer lists a node that only a later version of the base brings: the layer holds it. (2) Two tapestries that don't import each other share a node or a concept graph: the second is refused, also when it is the base. (3) A layer's file lists the base's node and leaves out the base's tapestry node: the layer holds it. (4) Another tapestry carries a node of the base: the base is refused. (5) Another tapestry lists the base and all it holds: the other holds it all. In 1, 3 and 5 the base's file is taken, `handedOver` names each such node on every import of the base as long as it is so, and the base's next change to it is refused. In all five the way back is a version of the other tapestry's file that lets go of the node, then the base's file. In 4 the node or a link may also need putting right here by hand, when the other file changed it, left out links between the base's nodes, or placed it among its own. No node is lost. The record that replaces this stopgap would settle them.
   - **Tapestries on firmware:** firmware counts as here by the graph and the installed-firmware list, whatever brought it, and is no tapestry's. A tapestry with its own elements and sets under firmware's concepts is taken, and later versions change what it lists. One it doesn't list belongs to no tapestry: a later version that changes it is refused until a version that lists it unchanged has been imported, and the refusal says so.
   - **Nodes the tapestry doesn't list:** the import takes them and names each in `notListed`, a warning. It names every own node of the file that no tapestry holds afterwards (`holder` null), on every import while that is so, and every node made by the import under a concept of a tapestry already here (`holder` is that tapestry). Firmware's nodes are never named. When the base arrives in the same file, a layer's unlisted element can't be told from the base's own, and none is named.
   - **Nodes shared directly by two unrelated tapestries:** when two tapestries that do not import each other both hold the same node directly, neither file may change the node until one lets it go; an unchanged re-import still passes.
   - **Nodes dropped by an earlier upgrade (`no-longer-in-file`):** once dropped from a tapestry's scope, a node belongs to no tapestry; bringing it back changed is refused `409` (`existingTapestry: null`), while bringing it back unchanged passes `200`.
   - **Form differences count as a change:** content comparison compares serialized kept properties and exact stored `json` tag strings (minus `graphContext`).
   - **Unreadable tapestry JSON:** a tapestry whose `json` tag cannot be parsed or whose `lmdb:` target is missing lists no nodes in `scopeOf`, matching `graph list-tapestries`.

### Consequences

- Two different tapestries cannot overwrite or claim each other's concepts on import while the instance can tell from its structure which holds them, and an import cannot overwrite hand-made concepts or seeded firmware nodes.
- Layered tapestries carrying an installed base unchanged import cleanly in either install order; layers may add, update, and remove their own links to base nodes while base nodes and base-to-base links remain protected on first and every later import. A layer's nodes that become its base's are named when that happens, in the layer's first version and its next alike. A set a layer makes under its base's concept can then change only through the base's file.
- Non-tapestry roots, installed-firmware records, and duplicate concept keys within one file are refused cleanly before writes.
- Every reader of the bare-placeholder rule (`isBarePlaceholder` and `barePlaceholderCypher`) agrees on the same nodes.
- **Stopgaps:** (1) same root address counting as the same tapestry, replaced by signed files; (2) resolving two tapestries holding one node from graph structure (a concept's own parts, then what a tapestry lists, then what its sets hold; a base above its layers; level, neither), replaced by a record of which tapestry brought each node.
- **Firmware reinstall required?** No. No concept definitions change.
