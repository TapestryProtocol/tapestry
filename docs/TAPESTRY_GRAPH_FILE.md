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
| `left-out-installed-firmware` | This instance's installed-firmware record (`39999:{{ASSISTANT_PUBKEY}}:installed-firmware`). `export file` never writes this record into a tapestry file and leaves it out with this report. |
| `left-out-link` | A relationship between a node in the file and one outside it. The file leaves the relationship out. It also names `direction` (`out` or `in`), `type`, and the other end as `other` (its address, or its key when it has none) and `otherName`. Links to tag nodes, person nodes, change entries, and the installed-firmware record are never reported. |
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

**Firmware.** Firmware reaches an instance through `lifecycle seed-firmware` (at boot or via the firmware install route). A node at a seeded firmware address is never a file's own, whatever lists it (changed or unchanged, live, missing, or bare placeholder, whether listed by a file or on this instance): a file may list or carry an existing live firmware node unchanged, while any file (including firmware's own file) that would create or fill a missing or bare-placeholder node at a seeded firmware address in state `listed`, or change a seeded firmware node or a link between two seeded firmware nodes, is refused `held-by-another-tapestry` (HTTP 409, naming it as part of the installed firmware) with nothing written. The ownership walk does not follow a firmware concept's sets. When the instance's installed-firmware list is missing (`unlisted`) or unreadable (`unread`), `import file` never guesses and refuses changes (`firmware-list-unavailable`, HTTP 409): for `unlisted` it names `tapestry lifecycle migrate --migration installed-firmware-list`, and for `unread` it tells the caller to check that Neo4j is reachable and run `tapestry import file` again (or run that migration if the list is missing). A file holding a node at the installed-firmware record address (`39999:<assistant>:installed-firmware`) is refused `firmware-record` (HTTP 409) whether or not the instance holds that record; `export file` omits that record and reports `left-out-installed-firmware`. Importing firmware from a file over an existing installation requires signed files, which carry a verifiable origin. On an empty graph with no firmware installed, importing a file that holds a firmware concept's header leaves the instance `firmware-unlisted`: every graph and rules write is then refused until `lifecycle migrate --migration installed-firmware-list` installs the repo's firmware. Import into a booted instance.

**Duplicate concept keys on export.** If a tapestry already holds two concepts by the same author under one concept key, `export file` writes what the graph holds, and `import file` refuses the exported file (`bad-record`, HTTP 400) because one file cannot hold two concept headers by the same author with the same concept key. Two concept headers by different authors sharing one concept key are accepted.

**The order of work.** Steps 1–7 run alike for a dry run and a real one.
1. **Parse** the body: UTF-8 JSON, `format` `tapestry-graph-file`, `formatVersion` the number 1.
2. **Validate** it: unique addresses of the form `39998|39999:<64 hex or {{ASSISTANT_PUBKEY}}>:<d>` with a matching `kind`; no two concept headers by the same author sharing one concept key within the file (different authors may share a concept key); labels from the list above, at least one; properties from the list above, each text, a number, true/false or a list of them; `integers` naming whole numbers; tags lists of one to six strings; relationships between addresses of the file, of an upper-case type other than `HAS_TAG`; every `{{…}}` either `{{ASSISTANT_PUBKEY}}` or `{{KEY:<an address of the file>}}`; every `dParent` an address, with no cycle; `root` an address of the file; at most 5,000 nodes.
3. **Substitute** the reader's assistant pubkey for `{{ASSISTANT_PUBKEY}}`, everywhere.
4. **Recompute** each d-tag that has a `dParent`: its prefix, then `-hash8(<the parent's address here>)`, then its `~n`. A parent in the file is recomputed first; one outside it is only substituted. So an element lands where this instance's own code looks for it.
5. **Rewrite** every whole address that moved, in every string (addresses, `from`/`to`, tags, JSON, placeholders, reports), and each moved node's own `d` tag. Recheck same-author duplicate concept keys after substitution, and refuse `firmware-record` (HTTP 409) if any node lands at the instance's installed-firmware record address (`39999:<assistant>:installed-firmware`).
6. **Key** each node: a node already here at its address keeps its key; any other gets a new one. Each `{{KEY:<address>}}` becomes that key.
7. **Check what is here** at each address of the file (the rules below), with the records of the instance's own nodes there, the relationships among the file's nodes here, the left-out links here already, and the nodes the tapestry here brings that the file no longer holds. If the file's `root` address already holds a live node here that is not a tapestry, refuse `not-a-tapestry` (HTTP 409). Ownership is read from what the instance holds, never from the file. If any tapestry in the file or already on this instance would gain a new direct hold on a node already held by another tapestry (whether listed in `graph.nodes`, reached through a plain graph in `graph.imports`, wired into a concept structure, or brought into the tapestry thread via a restored left-out link, even unchanged), if the holder of any existing node held by another tapestry would change, if a node no other tapestry holds here would get two holders at once or go to a layer whose base arrives in the same file, if any own node of the file would create or fill a missing or bare-placeholder node at a seeded firmware address in state `listed`, if any own node of the file would change an existing own node outside this tapestry's own nodes (held by another tapestry, part of the installed firmware, or belonging to no tapestry, other than a bare placeholder), if the file would add, change or remove a relationship with neither end among the file's own nodes, or if it would create, fill or re-key an own concept whose key an existing own concept outside this tapestry already holds at another address, the whole file is refused (`held-by-another-tapestry`) and nothing is written. A dry run answers here (giving the same refusal on a clash, and the same `tapestries`, `takenOverConcepts` and `handedOver` on success).
8. **Write,** in one transaction: the concept lock; the same check again (a node that arrived at an address of the file since refuses it, `already-here`; a clash refuses it, `held-by-another-tapestry`); the relationships the file no longer has, removed; each own node that differs, changed to the file's version; the new nodes (with no letter: no `id`, no `NostrEvent` label), each `integers` property as an integer, and their tags; the file's relationships that are missing, made, and those here whose properties differ, given the file's; the left-out links it can restore; one change entry, `import file`. A failure anywhere rolls everything back.
9. **After the commit,** each touched node's stored Tapestry JSON is rebuilt from the graph, and what landed is read back from the graph. The touched nodes are those made, those changed, and each node here at either end of a relationship added, removed or restored, each once (a relationship whose properties alone change touches neither end, and an unchanged node nothing reaches is left alone, so importing the same file twice rebuilds nothing). Each is rebuilt by `refreshFromGraph`, the guard an Explorer edit uses (story firmware-from-file #4, ADR firmware-from-file/0003): it keeps a stored entry exactly as it is when the node's json tag is an `lmdb:` pointer or the entry was not written by the derive step, since that entry may hold what the graph does not (BIBLE §29, §30). Otherwise it builds the entry from the node's json tag, not from the old entry, and replaces it in one write. The answer's `cacheRebuilt` lists the nodes rebuilt, `[{ key, name }]`; `cacheNotRebuilt` lists those it could not bring in line, `[{ key, name, outcome, why }]`, `outcome` being `kept` (left as it was, so it may show values from before the import; nothing was deleted) or `failed` (the rebuild failed and the old entry stays; saving the node once in the Explorer rebuilds it). `cacheOutOfDate` counts `cacheNotRebuilt`. A node no deriver takes is in neither list. A failed rebuild never fails the import, which has already committed.

Nothing is signed or sent to any relay.

**What is here already.** A node of the file is the instance's own when its address, once substituted, carries the instance's key.
- **The root must be a tapestry here (or new).** A file's root counts as an existing tapestry only when the live node at that address on this instance is a tapestry (on the class thread of `tapestry`, carrying a `z` tag naming `39998:<assistant>:tapestry`, or holding stored JSON with both a `tapestry` object and a `graph` object). A root address that is absent or holds only a bare placeholder is new and allowed; any other existing node at the root address refuses the file (`not-a-tapestry`, HTTP 409). Today, the same root address counts as the same tapestry; this is a stopgap replaced by signed files, where the maker's key signs the file and the instance verifies the signature.
- **A node already held by another tapestry on this instance is never the file's own,** whatever the file lists, changed or unchanged. Ownership is read from what the instance holds, never from what the file says.
  - **Layered tapestries:** an outer tapestry reaches an inner tapestry that is already here on its own through `graph.imports`, not by listing its concepts in `graph.nodes`. Carrying an imported base tapestry unchanged passes cleanly in either install order; the nodes the base holds here change only through a file of the base's own. A layer that adds an instance to a base concept can update it later only if its first version lists it, and then the base is imported first, from a file of its own. An instance the layer doesn't list is taken, and it is the base's: a later version of the layer can neither change it nor come to list it. The answer's `notListed` names it when the base is here already. When the same file brings the base, it names none, since the file doesn't show which nodes under the base's concept are the layer's. A layer may make a set under a base's concept, put the base's elements in it, or place its own concept below a base's: the file is taken with the base here or not, and the set, or the concept's superset and what is below it, belongs to the base from then on (the answer's `handedOver` names each). So a later version of the layer can't change that set, and can't put another of the base's elements that are here in it; only a file of the base's own can.
  - **Ownership preservation and claims are refused outright:** no node held by another tapestry here may change owner through an arriving file. If any tapestry (in the file or already on this instance) would gain a new direct hold on a node already held by another tapestry — whether listed in `graph.nodes`, reached through a plain graph in `graph.imports`, wired into a concept structure, or brought into the tapestry thread via a restored left-out link (gathering in a set never counts as already holding a node) — or if the holder of any existing node held by another tapestry would change, the file is refused (`held-by-another-tapestry`, HTTP 409) even when the node is unchanged, naming the node and holding tapestry and advising to import that tapestry instead of listing its concept, or, when the node is part of the arriving tapestry's own concept, saying that the other tapestry held it here first and has to let go of it. (Listing a seeded firmware node unchanged is not a claim; firmware nodes follow the firmware rule above.)
  - **A new node gets one holder.** A node no other tapestry holds here is refused the same way when two tapestries would hold it at once and neither imports the other (the clash's `why` is `shared`; naming the other in `graph.imports` settles it), and when it would go to a layer while a base the layer imports also holds it and arrives in the same file (`why` is `base-first`; importing the base from a file of its own first lets the instance tell which of the two brought the node).
  - **When two tapestries here hold one node,** the holder is read from the graph's structure, in this order:
    1. An outer tapestry stands for an inner one it encloses: its `graph.nodes` lists the inner one, and it also holds, by its own lists and concepts, all that the inner one holds that way. Listing alone, a core link or membership of a set never encloses a tapestry.
    2. A node that is a tapestry itself, or part of one of its own concepts (the header, a core node, the superset, a set, a property), is held by that tapestry above any other that lists it or has it in a set.
    3. A tapestry that only lists a node gives way to one that has it in a set, when neither imports the other.
    4. Otherwise listing a node counts above having it in a set.
    5. When level, a base counts above a tapestry that imports it, directly or through others. If neither imports the other, neither file may change the node until one lets it go (an unchanged re-import still passes).

    This order is a stopgap, replaced by a record of which tapestry brought each node. Until then the instance goes by structure alone: a node that a layer lists is the layer's even when its base has it in a set, and where two tapestries that don't import each other list the same node or import the same concept graph, a file that would leave them level is refused.
  - **Five orders in which a base doesn't keep a node.** With the base imported first, no other tapestry's file changes the nodes it brought. In these five, something else arrives before the base, or before the version of the base that has the node. No node is lost in any of them.

    | What arrives first | What a person sees | The way back |
    |---|---|---|
    | A layer that lists a node only a later version of its base brings | The base's version that brings the node is taken, and `handedOver` names the node as the layer's. The base's next change to it is refused | Import a version of the layer that doesn't list the node, then the base again |
    | A tapestry that shares a node or a concept graph with the base, where neither imports the other | The second to arrive is refused, also when it is the base (`why` is `shared`) | The first tapestry's maker lets go of the node; import that version, then the base |
    | A layer whose file lists a node of the base and leaves out the base's tapestry node | The base's first version is taken, and `handedOver` names the node as the layer's. The base's next change to it is refused | Import a version of the layer that carries the base's tapestry node and doesn't list the base's node, then the base |
    | Another tapestry whose file carries a node of the base | The base is refused (`why` is `held`), naming the tapestry that has to let go of the node | Import a version of the other tapestry that doesn't hold the node, then the base. If the other file changed the node, left out links between the base's nodes, or placed the node among its own, the base can stay refused until the node or link is put right here by hand |
    | Another tapestry that lists the base and all it holds | The base's first version is taken, and `handedOver` names each node as the other's. The base's next change to them is refused | Import a version of the other tapestry that doesn't list them, then the base |

    A record of which tapestry brought each node would settle these too.
  - **On firmware.** Firmware that `lifecycle seed-firmware` installed counts as here: which nodes are firmware's is read from the graph and the installed-firmware list, whatever brought them. A tapestry that places its own elements and sets under firmware's concepts is taken, whether or not `graph.imports` names firmware, and later versions change what it lists. Firmware is no tapestry's, so an element or set under a firmware concept that the tapestry doesn't list belongs to no tapestry, and a later version that changes it is refused. The import takes it and names it in `notListed`. What to do: add the node to `graph.nodes` and leave it unchanged, export and import that version, then change it in the version after. A version that lists it and changes it at once is refused. Each element is listed for itself; listing a set doesn't list the elements in it. `graph create-element` and `graph create-set` don't add anything to a tapestry's `graph.nodes`. An element of another tapestry that `export file` wrote along with its concept is named too while that tapestry isn't here, and is better left unlisted.
- **An own node that would change an existing own node outside the file's own nodes** refuses the whole file (`held-by-another-tapestry`, HTTP 409) and writes nothing, in both `--dryRun` and real imports (ADR firmware-from-file/0002 Amendment 2). That covers nodes held by another tapestry, nodes at seeded firmware addresses (named as part of the installed firmware, including missing or bare-placeholder seeded addresses in state `listed`), and standalone own nodes belonging to no tapestry (such as hand-made concepts; for these the refusal says which version to import first). Only bare placeholders are exempt (`NostrEvent` with no `created_at`, no `name`, no `tapestryValue`, no `content`, and no `HAS_TAG` tag nodes — once filled, the node receives `created_at` and stays protected afterwards). Every hand-made concept belonging to no tapestry that a tapestry comes to hold unchanged (listed or gathered into its scope) is named in `takenOverConcepts` in both dry run and real run, naming the tapestry that now holds it and noting that a later version can change it; when a tapestry comes to hold only a core node, superset, set or property of such a concept, the concept is named with those nodes in `parts`. The same concept made by hand on two instances isn't the same content: the property tree graph names its properties by slugs that end in a hash of an address here, so a file that brings a concept made by hand here with the same words is refused, naming the property tree graph. An own concept header that the file would create, fill, or re-key whose concept key matches any existing live own concept header outside this tapestry at a different address is refused the same way; re-importing or upgrading an existing concept that keeps its key is not refused over a pre-existing duplicate. Every clash is listed (never truncated) in `clashes` as `{ address, key, name, conceptKey?, reason, incomingAddress?, existingTapestry, firmware?, claim?, why?, incomingTapestry }`, where `reason` is `'address'` or `'concept-key'`, `incomingAddress` is present when `reason` is `'concept-key'`, and `existingTapestry` is `{ address, key, name }` or `null` when the existing node belongs to no tapestry or is part of the installed firmware.
- **An own node already at an address of the file** owned by the same tapestry (or a bare placeholder) is changed to the file's version, keeping its key, its `created_at` (setting one when filling a bare placeholder that had none), its other properties and every relationship to a node outside the file:
  - its kept properties (the list above) become the file's, one the file doesn't list removed, except `pubkey`, which an update never touches;
  - its portable labels become the file's, one the file doesn't list removed;
  - its tag nodes are deleted and the file's written, as `lifecycle seed-firmware` rewrites a node.

  A node that isn't the file's own and differs only in its `n` tags, which name the sets it is an element of, is left as it is here and counted unchanged: the `HAS_ELEMENT` link from the set says the same, and the file brings it.

  A node whose labels, kept properties and tags already equal the file's is left untouched and counted unchanged. A json tag's `graphContext` is local by definition and no file carries one, so it is set aside when comparing.
- **Another author's node already here** is the same signed node: no second one is made, the file's relationships and `{{KEY:…}}` links reach the one here, it is never changed, and it is reported `already-here-reused`.
- **Relationships between two of the file's nodes here:** a relationship with at least one end among the file's own nodes (nodes owned by the root on this instance or nodes created/filled by this file, never firmware nodes) is the file's own — a layer may add it, change its properties, and remove it in a later version. Adding, changing, or removing a relationship with neither end among the file's own nodes (such as between two base nodes or two firmware nodes) is refused `held-by-another-tapestry` (HTTP 409). `HAS_TAG` is never touched this way. Between two of another author's nodes, a missing one is added and nothing else is changed. A relationship to a node outside the file is left alone.
- **Nothing else is deleted.** When the file's root is here already, the nodes its tapestry brings here (the scope `export file` would take of it on this instance) that the file no longer holds are kept as they are and reported `no-longer-in-file`; deleting them is left to the person.

Importing the same file twice changes nothing the second time: every own node counts unchanged, nothing is written but the change entry, and that entry counts 0 nodes added and changed and 0 relationships added and removed. A file read back into the instance that made it is the same.

**The reports of an import,** each with `report`, `node` (its address here), `name` and `words`, sorted as a file's are:

| `report` | Meaning |
|---|---|
| `link-not-restored` | A link the file reported `left-out-link` that this instance did not restore: neither end belongs to the file's own nodes (`both ends belong to something else here`), its other end is named by a key rather than an address, or no node here holds it (`reason`). The rest of the file is still taken. |
| `unresolved-key-link` | Carried from the file: a `tapestry:<key>` link that names no node of the file, left as it was. |
| `link-restored` | A link the file reported `left-out-link` with at least one end among the file's own nodes whose other end this instance holds, such as a concept header's place among firmware's concept headers. It is made (`MERGE`, so an existing one isn't doubled), in its direction, with no properties. A link here already is neither restored nor reported. |
| `already-here-reused` | Another author's node already here, linked to and not copied or changed (`key`). |
| `no-longer-in-file` | A node the tapestry here brings that the file no longer holds, kept as it is (`key`). |
| `other-author` | Another author's node, imported as it is, with its author. |
| `encoded-key` | Carried from the file: a bech32 entity that names the exporting instance, not this one. |

A link report whose node moved (step 4) also names `fileNode`, that node's address as the file writes it.

**The answer:** `{ dryRun, root: { address, key, name }, tapestries: { added, updated }, takenOverConcepts, handedOver, notListed, counts: { nodes, changed, unchanged, relationships, relationshipsRemoved, relationshipsChanged, nodesByLabel, relationshipsByType, linksRestored, reused }, changed, reports, change, landed, cacheOutOfDate, cacheRebuilt, cacheNotRebuilt }`. `tapestries.added` and `tapestries.updated` name in plain words every tapestry the file adds or updates (an unchanged carried base is in neither). `takenOverConcepts` names every hand-made concept belonging to no tapestry that a tapestry comes to hold through the file, whole or in part (`parts`: `{ address, key, name, part }`), noting that a later version can change it. `handedOver` names every node that a tapestry of the file holds and that belongs to another tapestry from this import on: `{ address, key, name, from, to, words }`, where only the file of `to` can change the node later. A layer's first version and its next version name the same nodes, and a second import of the same file doesn't name them again. The exception is a holder that is neither in the file nor imported by the file's tapestry (as when a base arrives and another tapestry holds its node): every import names it as long as it is so, because the file's next change to that node will be refused. `notListed` is a warning, and the file is taken all the same. It names every node of the file that its tapestry can't change later because `graph.nodes` doesn't list it: `{ address, key, name, holder, words }`. With `holder` null the node belongs to no tapestry, and every import names it as long as that is so. Otherwise `holder` is a tapestry already here, under whose concept this import made the node. `words` says what to do. Firmware's nodes are never named. `counts.nodes` counts the nodes made, `changed` and `unchanged` the own nodes already here, and `relationships`, `relationshipsRemoved` and `relationshipsChanged` the relationships made, removed and given the file's properties; `nodesByLabel` and `relationshipsByType` count what is made. Reused nodes are in `counts.reused`. `changed` lists each own node the import changes: `{ address, key, name, what }`, `what` naming `labels`, `properties` and `tags` as they differ. The change entry has `nodes-added { count, nodes }`, `nodes-changed { count, nodes }`, `relationships-added { count }` and `relationships-removed { count }`, and when nonzero `relationships-changed`, `links-restored` and `nodes-reused`. `landed` (`{ nodes, relationships, nodesByLabel, relationshipsByType }`) is read back from the graph after the commit, and doesn't count restored links. A dry run has no `change`, `landed`, `cacheOutOfDate`, `cacheRebuilt` or `cacheNotRebuilt`; `cacheRebuilt` and `cacheNotRebuilt` are step 9's.

**When nothing is imported:**

| Refusal | Status | When |
|---|---|---|
| `bad-file` | 400 | the body isn't UTF-8 JSON, or its `format` isn't `tapestry-graph-file` |
| `unknown-version` | 400 | `formatVersion` isn't the number 1 |
| `bad-record` | 400 | the file contradicts itself or the format (step 2), including two or more concept headers by the same author sharing a concept key; the refusal names the first ten problems |
| `too-big` | 413 | the file holds more than 5,000 nodes |
| `too-large` | 413 | the body is past 64 MiB (the file body's own limit) |
| `wrong-content-type` | 415 | the body isn't sent as `application/octet-stream` |
| `no-assistant-key` | 409 | the instance has no assistant pubkey |
| `already-here` | 409 | a node arrived at an address of the file after the import read the graph and before it wrote; import the file again |
| `not-a-tapestry` | 409 | the file's root address already holds a live node on this instance that is not a tapestry |
| `firmware-record` | 409 | the file holds a node at the address of this instance's installed-firmware record (`39999:<assistant>:installed-firmware`); export the tapestry again with a current `export file` |
| `firmware-list-unavailable` | 409 | the instance's installed-firmware list is missing or unreadable and the file would change an existing own node or relationship |
| `held-by-another-tapestry` | 409 | an own node of the file would change an existing own node held by a different tapestry, part of the installed firmware, or belonging to no tapestry (other than a bare placeholder), a tapestry in the file claims a node already held by another tapestry here (even unchanged), a node would get two holders at once, the file would add, change or remove a relationship with neither end among its own nodes, or it would create, fill or re-key an own concept whose key an existing own concept outside this tapestry already holds at another address; `clashes` lists every clash with `address`, `key`, `name`, `conceptKey` (for concepts), `reason` (`'address'` or `'concept-key'`), `incomingAddress` (when `reason` is `'concept-key'`), `existingTapestry` (`{ address, key, name }` or `null`), `firmware` (when part of installed firmware), `claim` (when claiming a node another tapestry holds), `why` (of a claim: `'held'`, `'shared'` or `'base-first'`) and `incomingTapestry` |

An imported node has no letter, so surfaces that read the local relay, such as the Tapestries list, don't see it; the Concepts page, which reads the graph, does. An imported firmware isn't yet seen as installed by `GET /api/firmware/install-status`, which counts letters (a later story of firmware-from-file).

## Repeatable

The file is sorted:
- nodes by address;
- relationships by `from`, `type`, then `to`;
- reports by `report`, then `node`;
- each record's properties alphabetically.

Two exports of an unchanged tapestry differ only in `exportedAt`. The file is named `tapestry-<slug>-<YYYY-MM-DD>.json`, from the tapestry's slug (or its name) and the date of `exportedAt`.
