# The tapestry graph file (format `tapestry-graph-file`, version 1)

A tapestry graph file is one JSON document that holds a tapestry and everything beneath it, written so that another instance can load it. It names no instance. `export file` writes it (`GET /api/tapestry/export/file?graph=<ref>`, or `tapestry export file --graph <ref>`; the owner and admins), and the Tapestries page offers it as **Export to file** on a tapestry's page.

Its first use is installing firmware without nostr: a small firmware graph, authored on a clean instance and published as a tapestry, is exported to this file and imported into an empty instance (book `firmware-from-file`; ADR firmware-from-file/0001). Firmware as signed nostr releases (ADR graph-operations-first-slice/0043) remains the later end state.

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
  "tags": [["d", "cog-7b63bccf"], ["json", "{…}"], ["name", "Cog"], ["z", "39998:{{ASSISTANT_PUBKEY}}:gadget"]]
}
```

- **`address`** is the node's `uuid`, `kind:pubkey:d-tag`. Every node is keyed by its address, so a later import can match what a graph already holds.
- **`kind`** is 39998 or 39999.
- **`labels`** holds only these: `ListHeader`, `ListItem`, `ConceptHeader`, `Superset`, `JSONSchema`, `Property` and `Set` (`src/operations/catalog/graph/_eventless.js`'s `LABELS`). `NostrEvent` and `TapestryNode` are dropped. Any other label is left out and reported `left-out-label`.
- **`properties`** holds only `aTag`, `content`, `name`, `pubkey`, `slug` and `tapestryValue`.
  - Dropped without a report: `uuid` and `kind` (lifted into the record), `id`, `created_at`, `sentTo`, `sentIds` (a letter's), `cameFrom`, `installed` (an install's), and `tapestryKey`, `tapestryJsonUpdatedAt` (this instance's own).
  - Any other property is left out and reported `left-out-property`.
- **`integers`** names each property in `properties` that Neo4j holds as an integer. A reader writes those back as integers, since JSON has one number type and a whole number would otherwise come back a float. An integer past JavaScript's safe range (±2^53 − 1), which no JSON number holds exactly, is left out and reported `left-out-property`.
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

## Repeatable

The file is sorted:
- nodes by address;
- relationships by `from`, `type`, then `to`;
- reports by `report`, then `node`;
- each record's properties alphabetically.

Two exports of an unchanged tapestry differ only in `exportedAt`. The file is named `tapestry-<slug>-<YYYY-MM-DD>.json`, from the tapestry's slug (or its name) and the date of `exportedAt`.
