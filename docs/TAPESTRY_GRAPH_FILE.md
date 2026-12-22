# The tapestry graph file (format `tapestry-graph-file`, version 1)

A tapestry graph file is one JSON document that holds a tapestry and everything beneath it, written so that another instance can load it. It names no instance. `export file` writes it (`GET /api/tapestry/export/file?graph=<ref>`, or `tapestry export file --graph <ref>`; the owner and admins), and the Tapestries page offers it as **Export to file** on a tapestry's page. `import file` reads it (`POST /api/tapestry/import/file`, or `tapestry import file < tapestry.json`; the owner only, since an import rewrites the owner's own nodes), and the Tapestries list offers it as **Import from file** (below, "Reading a file").

Its first use is installing firmware without nostr: a small firmware graph, authored on a clean instance and published as a tapestry, is exported to this file and imported into an instance that holds none of its nodes (book `firmware-from-file`; ADRs firmware-from-file/0001 and 0002). Firmware as signed nostr releases (ADR graph-operations-first-slice/0043) remains the later end state.

## The document

```json
{
  "format": "tapestry-graph-file",
  "formatVersion": 1,
  "exportedAt": "2026-12-08T12:00:00.000Z",
  "placeholders": {
    "{{ASSISTANT_PUBKEY}}": "the exporting instance's assistant pubkey, 64 hex characters",
    "{{KEY:<address>}}": "the tapestryKey of the node in this file at <address>"
  },
  "root": "39999:{{ASSISTANT_PUBKEY}}:tapestry-widgets-and-gadgets-1",
  "counts": { "nodes": 29, "relationships": 29, "nodesByLabel": { "ConceptHeader": 3 }, "relationshipsByType": { "CITES": 1 } },
  "reports": [],
  "nodes": [],
  "relationships": []
}
```

| Field | What it holds |
|---|---|
| `format` | Always `tapestry-graph-file`. |
| `formatVersion` | `1`. A reader rejects a version it doesn't know. |
| `exportedAt` | When the file was written (ISO 8601, UTC). The only field that differs between two exports of an unchanged tapestry. |
| `placeholders` | The two placeholders the file uses, and what each stands for. |
| `root` | The tapestry's address. |
| `counts` | How many nodes and relationships the file holds, by label and by type: the preview the page shows before saving. |
| `reports` | What the file leaves out or can't carry (below). |
| `nodes` | One record per node. |
| `relationships` | One record per relationship between two nodes of the file. |

### A node

```json
{
  "address": "39999:{{ASSISTANT_PUBKEY}}:cog-7b63bccf",
  "kind": 39999,
  "labels": ["ListItem"],
  "properties": { "name": "Cog", "pubkey": "{{ASSISTANT_PUBKEY}}", "tapestryValue": "Cog" },
  "integers": [],
  "tags": [["d", "cog-7b63bccf"], ["json", "{…}"], ["name", "Cog"], ["z", "39998:{{ASSISTANT_PUBKEY}}:gadget"]],
  "dParent": "39998:{{ASSISTANT_PUBKEY}}:gadget"
}
```

- **`address`** is the node's `uuid`, `kind:pubkey:d-tag`. Every node is keyed by its address, so a later import can match what a graph already holds.
- **`kind`** is 39998 or 39999.
- **`labels`** holds only these: `ListHeader`, `ListItem`, `ConceptHeader`, `Superset`, `JSONSchema`, `Property` and `Set` (`src/operations/catalog/graph/_eventless.js`'s `LABELS`). `NostrEvent` and `TapestryNode` are dropped. Any other label is left out and reported `left-out-label`.
- **`properties`** holds only `aTag`, `content`, `name`, `pubkey`, `slug` and `tapestryValue`.
  - Dropped without a report: `uuid` and `kind` (lifted into the record), `id`, `created_at`, `sentTo`, `sentIds` (a letter's), `cameFrom`, `installed` (an install's), and `tapestryKey`, `tapestryJsonUpdatedAt` (this instance's own).
  - Any other property is left out and reported `left-out-property`.
- **`integers`** names each property in `properties` that Neo4j holds as an integer. A reader writes those back as integers, since JSON has one number type and a whole number would otherwise come back a float. An integer past JavaScript's safe range (±2^53 − 1), which no JSON number holds exactly, is left out and reported `left-out-property`.
- **`dParent`** (only on some nodes) is the address of the node whose address this node's d-tag hash was computed from. Elements, sets made by create-set, and properties have a d-tag that ends in `-<8 hex>[~n]`: `hash8` of their parent's full address, which carries the exporting instance's key (`src/lib/dtag.js`'s `childDTag`). The export finds the parent as the first address, among the file's and then the node's neighbours in the graph, whose `hash8` is that hash, so the parent may be outside the file. A node whose d-tag ends in no hash, or whose parent isn't found, has no `dParent`. A reader recomputes the d-tag under its own key from it (ADR firmware-from-file/0001 Amendment 2).
- **`tags`** are the node's tags as `[type, value, value1, …, value4]`, trailing empty values trimmed, sorted by type and then by their values as the file writes them, placeholders and all, so two instances' files of one tapestry order them alike. A `json` tag's value is its JSON without `graphContext`, which is computed from the graph and local to it (BIBLE §21).

### A relationship

```json
{ "type": "CITES", "from": "39999:{{ASSISTANT_PUBKEY}}:cog-7b63bccf", "to": "39999:{{ASSISTANT_PUBKEY}}:sprocket-cab13851", "properties": { "weight": 3 }, "integers": ["weight"] }
```

`from` and `to` are addresses of nodes in the file. `HAS_TAG` is never a relationship here: tags travel inside their node.

## The placeholders

A file names no instance. Two things in a graph belong to the instance that holds it, and the file writes each as a placeholder.

1. **`{{KEY:<address>}}`: a node's key in a link.** A node links another by its key, `tapestry:<tapestryKey>`, in markdown and as the whole value of a field (BIBLE §29). Keys are random per instance, so the file never carries the key of a node it holds. A link to a node in the file is written `tapestry:{{KEY:<that node's address>}}`, for example `[the sprocket](tapestry:{{KEY:39999:{{ASSISTANT_PUBKEY}}:sprocket-cab13851}})`. Every occurrence in every string is rewritten, not only parsed markdown links. A link to a node outside the file is left as it was and reported `unresolved-key-link`.
2. **`{{ASSISTANT_PUBKEY}}`: the assistant's pubkey.** Wherever the exporting instance's assistant pubkey appeared (addresses, `aTag`s, `pubkey`, tag values, JSON content, reports), the file holds `{{ASSISTANT_PUBKEY}}`.

**A reader substitutes them in this order:**
1. its own assistant pubkey for `{{ASSISTANT_PUBKEY}}`, everywhere;
2. then, for each node it makes, that node's new tapestryKey for each `{{KEY:<address>}}` naming its address, which now carries the reader's own key.

Each link then names the reader's copy of the same node.

## Reports

Each report has a `report` code, the `node` it is about (an address) and its `name`, and `words` saying what it means.

| `report` | Meaning |
|---|---|
| `left-out-link` | A relationship between a node in the file and one outside it. The file leaves the relationship out. It also names `direction` (`out` or `in`), `type`, and the other end as `other` (its address, or its key when it has none) and `otherName`. Links to tag nodes, person nodes and change entries are never reported. |
| `left-out-property` | A property no list above names (`property`), or one holding an integer too large to write exactly. For a relationship's property it also names the `relationship` type and the `other` end. |
| `left-out-label` | A label no list above names (`label`). |
| `other-author` | A node whose author (`author`) isn't the assistant, such as another person's concept a tapestry lists. It is kept, with its author. |
| `unresolved-key-link` | A `tapestry:<key>` link whose key names no node in the file (`key`), with its target's address (`target`) and name (`targetName`) when this graph has it. The link names nothing on an instance that imports the file. |
| `encoded-key` | A bech32 entity (`npub1…`, `nprofile1…`, `naddr1…`, `nevent1…`) that encodes the assistant's pubkey (`entity`). It isn't rewritten. |
| `no-address` | A node in scope with no address, which the file can't name. It is left out. |
| `not-found`, `graph-not-followed` | As `export nostr` reports them: an address a graph lists that no node holds, or a graph whose own lists weren't followed. |

## What the file holds

- **The tapestry's node and what its graph lists.**
- **The graphs it imports,** four levels deep and 50 graphs at most.
- **For each concept it brings:** that concept's header, core nodes, superset, sets to six levels, their elements, and its property tree (the `Property` nodes that reach the header's primary property).
- **Only the instance's own nodes,** apart from those a graph's `nodes` lists directly, which are kept whoever wrote them.
- **Every relationship between two of those nodes.**

This is `export nostr`'s scope for a graph, plus the property trees.

## When there is no file

`export file` refuses, and writes nothing, when:

| Refusal | Status | When |
|---|---|---|
| `bad-ref` | 400 | the ref is empty or holds a control character |
| `unknown-ref` | 404 | no node has the ref |
| `ambiguous-ref` | 409 | more than one node has the ref |
| `not-a-tapestry` | 400 | the ref names a node that isn't a Tapestry |
| `offloaded-value` | 409 | a node in scope keeps a value in the local value store (an `lmdb:` pointer); the refusal names each such node |
| `too-big` | 413 | the scope is over 5,000 nodes |
| `no-assistant-key` | 409 | the instance has no assistant pubkey |

## Reading a file

`import file` reads a file into an instance, all or nothing (ADR firmware-from-file/0002). An instance that already holds some of the file's own nodes, from an earlier version of the same tapestry, is updated: the file's version replaces its own (story firmware-from-file #3). The body is the file's bytes, sent as `application/octet-stream`. With `dryRun` (`?dryRun=true`, or `--dryRun`), it answers what it would do and changes nothing.

**Firmware.** Firmware reaches an instance through `lifecycle seed-firmware` (at boot or via the firmware install route). Plain `import file` does not overwrite seeded firmware nodes: any file (including firmware's own file) that would change an existing seeded firmware node is refused `held-by-another-tapestry` (HTTP 409) with nothing written. Importing firmware from a file over an existing installation requires signed files, which carry a verifiable origin. On an empty graph with no firmware installed, importing a file that holds a firmware concept's header leaves the instance `firmware-unlisted`: every graph and rules write is then refused until `lifecycle migrate --migration installed-firmware-list` installs the repo's firmware. Import into a booted instance.

**The order of work.** Steps 1–7 run alike for a dry run and a real one.
1. **Parse** the body: UTF-8 JSON, `format` `tapestry-graph-file`, `formatVersion` the number 1.
2. **Validate** it: unique addresses of the form `39998|39999:<64 hex or {{ASSISTANT_PUBKEY}}>:<d>` with a matching `kind`; labels from the list above, at least one; properties from the list above, each text, a number, true/false or a list of them; `integers` naming whole numbers; tags lists of one to six strings; relationships between addresses of the file, of an upper-case type other than `HAS_TAG`; every `{{…}}` either `{{ASSISTANT_PUBKEY}}` or `{{KEY:<an address of the file>}}`; every `dParent` an address, with no cycle; `root` an address of the file; at most 5,000 nodes.
3. **Substitute** the reader's assistant pubkey for `{{ASSISTANT_PUBKEY}}`, everywhere.
4. **Recompute** each d-tag that has a `dParent`: its prefix, then `-hash8(<the parent's address here>)`, then its `~n`. A parent in the file is recomputed first; one outside it is only substituted. So an element lands where this instance's own code looks for it.
5. **Rewrite** every whole address that moved, in every string (addresses, `from`/`to`, tags, JSON, placeholders, reports), and each moved node's own `d` tag.
6. **Key** each node: a node already here at its address keeps its key; any other gets a new one. Each `{{KEY:<address>}}` becomes that key.
7. **Check what is here** at each address of the file (the rules below), with the records of the instance's own nodes there, the relationships among the file's nodes here, the left-out links here already, and the nodes the tapestry here brings that the file no longer holds. Compare content first: an own node that would not change is never a clash. If any own node of the file would change an existing own node held by a different tapestry or belonging to no tapestry (other than a bare placeholder with no content), remove or alter a relationship touching it, add a relationship whose two ends both already exist outside this tapestry, or create, fill or re-key an own concept whose key an existing own concept outside this tapestry already holds at another address, the whole file is refused (`held-by-another-tapestry`) and nothing is written. A tapestry carried in `graph.imports` is not counted as the arriving file's own, and seeded firmware nodes are not exempt. A dry run answers here (giving the same refusal on a clash).
8. **Write,** in one transaction: the concept lock; the same check again (a node that arrived at an address of the file since refuses it, `already-here`; a clash refuses it, `held-by-another-tapestry`); the relationships the file no longer has, removed; each own node that differs, changed to the file's version; the new nodes (with no letter: no `id`, no `NostrEvent` label), each `integers` property as an integer, and their tags; the file's relationships that are missing, made, and those here whose properties differ, given the file's; the left-out links it can restore; one change entry, `import file`. A failure anywhere rolls everything back.
9. **After the commit,** each touched node's stored Tapestry JSON is rebuilt from the graph, and what landed is read back from the graph. The touched nodes are those made, those changed, and each node here at either end of a relationship added, removed or restored, each once (a relationship whose properties alone change touches neither end, and an unchanged node nothing reaches is left alone, so importing the same file twice rebuilds nothing). Each is rebuilt by `refreshFromGraph`, the guard an Explorer edit uses (story firmware-from-file #4, ADR firmware-from-file/0003): it keeps a stored entry exactly as it is when the node's json tag is an `lmdb:` pointer or the entry was not written by the derive step, since that entry may hold what the graph does not (BIBLE §29, §30). Otherwise it builds the entry from the node's json tag, not from the old entry, and replaces it in one write. The answer's `cacheRebuilt` lists the nodes rebuilt, `[{ key, name }]`; `cacheNotRebuilt` lists those it could not bring in line, `[{ key, name, outcome, why }]`, `outcome` being `kept` (left as it was, so it may show values from before the import; nothing was deleted) or `failed` (the rebuild failed and the old entry stays; saving the node once in the Explorer rebuilds it). `cacheOutOfDate` counts `cacheNotRebuilt`. A node no deriver takes is in neither list. A failed rebuild never fails the import, which has already committed.

Nothing is signed or sent to any relay.

**What is here already.** A node of the file is the instance's own when its address, once substituted, carries the instance's key.
- **An own node that would not change is never a clash:** when a file carries an installed base tapestry or shared concept with identical labels, kept properties, integers, tags and relationships among the file's nodes, those nodes are left untouched and counted unchanged, in either install order.
- **An own node that would change an existing own node outside this tapestry** refuses the whole file (`held-by-another-tapestry`, HTTP 409) and writes nothing, in both `--dryRun` and real imports (ADR firmware-from-file/0002 Amendment 2). That covers nodes belonging to a different own tapestry and standalone own nodes belonging to no tapestry (such as hand-made concepts and seeded firmware nodes), as well as removing or altering a relationship touching such a node or adding a relationship whose two ends both already exist outside this tapestry (links from the arriving tapestry's own node to an existing base node stay allowed). A tapestry carried in `graph.imports` is not counted as the arriving file's own on first or any later import, so a base is imported in its own right before a layer that brings it along can sit on it, and a layer cannot update its base; an inner part held in `graph.nodes` stays the file's own. Only bare placeholders are exempt (`NostrEvent` with no `created_at` and no real content — once filled, the node receives `created_at` and stays protected afterwards, and previously filled placeholders with content also count as live). Seeded firmware nodes have no exemption: firmware reaches an instance through `lifecycle seed-firmware` until signed files bring firmware import back. An own concept header that the file would create, fill, or re-key whose concept key matches any existing live own concept header outside this tapestry at a different address is refused the same way; re-importing or upgrading an existing concept that keeps its key is not refused over a pre-existing duplicate. Every clash is listed (never truncated) in `clashes` as `{ address, key, name, conceptKey?, reason, incomingAddress?, existingTapestry, incomingTapestry }`, where `reason` is `'address'` or `'concept-key'`, `incomingAddress` is present when `reason` is `'concept-key'`, and `existingTapestry` is `{ address, key, name }` or `null` when the existing node belongs to no tapestry.
- **An own node already at an address of the file** belonging to the same tapestry (or a bare placeholder) is changed to the file's version, keeping its key, its `created_at` (setting one when filling a bare placeholder that had none), its other properties and every relationship to a node outside the file:
  - its kept properties (the list above) become the file's, one the file doesn't list removed, except `pubkey`, which an update never touches;
  - its portable labels become the file's, one the file doesn't list removed;
  - its tag nodes are deleted and the file's written, as `lifecycle seed-firmware` rewrites a node.

  A node whose labels, kept properties and tags already equal the file's is left untouched and counted unchanged. A json tag's `graphContext` is local by definition and no file carries one, so it is set aside when comparing.
- **Another author's node already here** is the same signed node: no second one is made, the file's relationships and `{{KEY:…}}` links reach the one here, it is never changed, and it is reported `already-here-reused`.
- **Relationships between two of the file's nodes here,** at least one of them the instance's own, become exactly the file's: a missing one is added, one the file doesn't have is removed, and the rest take the file's properties. `HAS_TAG` is never touched this way. Between two of another author's nodes, a missing one is added and nothing else is changed. A relationship to a node outside the file is left alone.
- **Nothing else is deleted.** When the file's root is here already, the nodes its tapestry brings here (the scope `export file` would take of it on this instance) that the file no longer holds are kept as they are and reported `no-longer-in-file`; deleting them is left to the person.

Importing the same file twice changes nothing the second time: every own node counts unchanged, nothing is written but the change entry, and that entry counts 0 nodes added and changed and 0 relationships added and removed. A file read back into the instance that made it is the same.

**The reports of an import,** each with `report`, `node` (its address here), `name` and `words`, sorted as a file's are:

| `report` | Meaning |
|---|---|
| `link-not-restored` | A link the file reported `left-out-link` that this instance can't restore: its other end is named by a key rather than an address, or no node here holds it (`reason`). |
| `unresolved-key-link` | Carried from the file: a `tapestry:<key>` link that names no node of the file, left as it was. |
| `link-restored` | A link the file reported `left-out-link` whose other end this instance holds, such as a concept header's place among firmware's concept headers. It is made (`MERGE`, so an existing one isn't doubled), in its direction, with no properties. It is the one change the import makes to nodes it didn't create or change. A link here already is neither restored nor reported. |
| `already-here-reused` | Another author's node already here, linked to and not copied or changed (`key`). |
| `no-longer-in-file` | A node the tapestry here brings that the file no longer holds, kept as it is (`key`). |
| `other-author` | Another author's node, imported as it is, with its author. |
| `encoded-key` | Carried from the file: a bech32 entity that names the exporting instance, not this one. |

A link report whose node moved (step 4) also names `fileNode`, that node's address as the file writes it.

**The answer:** `{ dryRun, root: { address, key, name }, counts: { nodes, changed, unchanged, relationships, relationshipsRemoved, relationshipsChanged, nodesByLabel, relationshipsByType, linksRestored, reused }, changed, reports, change, landed, cacheOutOfDate, cacheRebuilt, cacheNotRebuilt }`. `counts.nodes` counts the nodes made, `changed` and `unchanged` the own nodes already here, and `relationships`, `relationshipsRemoved` and `relationshipsChanged` the relationships made, removed and given the file's properties; `nodesByLabel` and `relationshipsByType` count what is made. Reused nodes are in `counts.reused`. `changed` lists each own node the import changes: `{ address, key, name, what }`, `what` naming `labels`, `properties` and `tags` as they differ. The change entry has `nodes-added { count, nodes }`, `nodes-changed { count, nodes }`, `relationships-added { count }` and `relationships-removed { count }`, and when nonzero `relationships-changed`, `links-restored` and `nodes-reused`. `landed` (`{ nodes, relationships, nodesByLabel, relationshipsByType }`) is read back from the graph after the commit, and doesn't count restored links. A dry run has no `change`, `landed`, `cacheOutOfDate`, `cacheRebuilt` or `cacheNotRebuilt`; `cacheRebuilt` and `cacheNotRebuilt` are step 9's.

**When nothing is imported:**

| Refusal | Status | When |
|---|---|---|
| `bad-file` | 400 | the body isn't UTF-8 JSON, or its `format` isn't `tapestry-graph-file` |
| `unknown-version` | 400 | `formatVersion` isn't the number 1 |
| `bad-record` | 400 | the file contradicts itself or the format (step 2); the refusal names the first ten problems |
| `too-big` | 413 | the file holds more than 5,000 nodes |
| `too-large` | 413 | the body is past 64 MiB (the file body's own limit) |
| `wrong-content-type` | 415 | the body isn't sent as `application/octet-stream` |
| `no-assistant-key` | 409 | the instance has no assistant pubkey |
| `already-here` | 409 | a node arrived at an address of the file after the import read the graph and before it wrote; import the file again |
| `held-by-another-tapestry` | 409 | an own node of the file would change an existing own node held by a different tapestry or belonging to no tapestry (other than a bare placeholder with no content or a seeded firmware address), remove or alter a relationship touching it, add a relationship between two existing nodes outside this tapestry, or create, fill or re-key an own concept whose key an existing own concept outside this tapestry already holds at another address; `clashes` lists every clash with `address`, `key`, `name`, `conceptKey` (for concepts), `reason` (`'address'` or `'concept-key'`), `incomingAddress` (when `reason` is `'concept-key'`), `existingTapestry` (`{ address, key, name }` or `null`) and `incomingTapestry` |

An imported node has no letter, so surfaces that read the local relay, such as the Tapestries list, don't see it; the Concepts page, which reads the graph, does. An imported firmware isn't yet seen as installed by `GET /api/firmware/install-status`, which counts letters (a later story of firmware-from-file).

## Repeatable

The file is sorted:
- nodes by address;
- relationships by `from`, `type`, then `to`;
- reports by `report`, then `node`;
- each record's properties alphabetically.

Two exports of an unchanged tapestry differ only in `exportedAt`. The file is named `tapestry-<slug>-<YYYY-MM-DD>.json`, from the tapestry's slug (or its name) and the date of `exportedAt`.
