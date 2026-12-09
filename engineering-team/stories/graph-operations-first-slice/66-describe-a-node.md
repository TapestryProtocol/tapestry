# Story 66: `graph describe-node`, one node in one read

**Status:** Done
**Created:** 2026-12-09
**Type:** Feature

## Background

`graph describe-concept` (story 65) answers what a concept is. For any other node an agent still puts the picture together itself: its JSON from `graph list-elements` or a write's answer, its concepts from `graph search`, its relationships from `graph list-relationships` and its history from `graph history`, each by tapestryKey. The routes under `/api/concept-graph/node/:handle` take a nostr address only and are not in /docs. Story 65's `not-a-concept` refusal, for a node that is no concept header, names `graph list-relationships` and `graph history` because nothing better exists.

Each part of the answer already has a reader: `readNode`, `keptIn` and `jsonFrom` in `_memberships.js` read a node's JSON as the writes read it; `search.js` names the concepts whose class thread reaches a node; `conceptsReaching` in `_elements.js` and the property tree's reads in `_properties.js` say what a set or a property belongs to; `list-relationships.js` counts and pages a node's relationships; `readHistory` in `changes.js` reads its change entries. `export nostr` records where a node was sent (`sentTo`, `sentIds`, a `letter-sent` change), the import records each event it brings in, and the firmware install records `cameFrom` and `installed`.

The catalog's row for `describe-node` says "Partial" and "Nothing records where a node came from or where it was sent", which is no longer true.

## User-facing description

As an agent or the owner, I want `graph describe-node` to answer one node's fields, tags, concepts, relationships and provenance from its name, address or key, so that I know what a node is, where it came from and what is wrong with it before I write to it.

## Acceptance criteria

- [ ] **AC1: The answer.** `GET /api/tapestry/graph/describe-node?node=<ref>` answers one object: `node` (its tapestryKey, name, address, author and `own`; its `kind` as `resolve.js`'s `kindOf` names it; its labels; `hasLetter`, `person`, `placeholder`, `firmware`; and `counts`, whether the point of view counts it); the `pov` read from; `fields` (`keptIn`, `json` as the writes read it, `letter` and `ownSections` apart for a node kept beside, `cached`, `offloaded`, `problem`, and `sections` when the JSON is too large); its `tags` other than json, each with its values; its `concepts`, as `graph search` names them; `partOf`, the concepts it is a header, superset, set, property or core node of, each with how, a core node's role named as `graph describe-concept` names it; `relationships` (every one counted by type each way, and `graph list-relationships`' first 25 each way from the point of view); `provenance` (`author`, `own`, `origin`, `letter`, `cameFrom`, `installed`, `sent`, and `graph history`'s newest 5 entries that name it, each trimmed to what it did to this node); and `problems`.
- [ ] **AC2: A ref.** `node` is a ref resolved by `resolve.js`'s `refOf` from the read's point of view, of any kind: a tapestryKey is used as given, whatever the point of view; a name, slug or address that names nothing is refused `unknown-ref`, one that names more than one `ambiguous-ref` with the candidates, and an empty ref or one with a control or invisible character `bad-ref`. A tag's key names its tag.
- [ ] **AC3: A broken node is answered.** What is wrong, or worth knowing before a write, comes back in `problems`, each `{ code, message }`: `unreadable-json`, `json-too-large`, `no-concept`, `not-counted`, `person-node`, `placeholder-node`, `tag-node`, `tangled-tree`, `no-letter` and `record-too-large`. A part that can't be read is null or empty, and the rest is answered. Nothing the node holds makes the read throw.
- [ ] **AC4: Caps.** 20 labels, 100 tags, 50 concepts, 50 in `partOf`, 50 relationship types each way, 25 relationships each way, 5 change entries with 20 kinds of change each, 50 relays and 20 event ids in `sent`, 10 nodes named in a tag's report, 100 sections listed for JSON over 1,000,000 characters; 2,000 characters in a tag's type or value and in a section's key, and 10,000 in a firmware record. Each capped list or cut item says when it is cut, and where another read pages it, its description names that read.
- [ ] **AC5: Refusals.** A tapestryKey that names no node, or names a change entry, is `unknown-node` (404); for a change entry the words name `graph history`. `unknown-pov` as every read; the built-in refusals.
- [ ] **AC6: A read, and it reaches agents.** For the owner and admins; it writes nothing, records no change entry and signs nothing. The internal command `tapestry graph describe-node` and the /docs entry come from the declaration. An admin agent with its own key, through the external CLI, takes an element's address from `graph list-elements`, describes it, reads its fields, concepts, relationships and provenance (its letter, the relays it was sent to, a change by an admin), and follows `more.out` with `graph list-relationships`; it reads a node kept beside and one whose JSON doesn't parse, and a key no node has is refused. The CLI needed no change.
- [ ] **AC7: Shared, not copied.** `list-relationships`' count and page statements move to `_relationships.js`, and `list-relationships` answers exactly as before. `search.js`'s `conceptsOf` moves to `_walk.js`, and `search` answers exactly as before. `graph describe-concept`'s `not-a-concept` refusal for a plain node names `graph describe-node`. The catalog's row for `describe-node` says what the read takes and answers, and its Today cell says what export, the import and the firmware install record, and that which relay an import read an event from is not recorded. A ledger row holds finding change entries by node through an index.

## Out of scope

- Recording which relay an import read an event from, or any other new write. "Came from" stays open in part.
- An index for change entries by node. `readHistory` is used as it is; the ledger row holds the change.
- `kept` and `leftOut` for relationships, which need a trust test at every other end; `graph list-relationships` gives them.
- Paging any list here; `graph list-relationships` and `graph history` page theirs.
- Changes to the routes under `/api/concept-graph/`.

## Linked artifacts
- ADR: `engineering-team/decisions/graph-operations-first-slice/0066-describe-a-node-in-one-read.md`
- Test plan: `engineering-team/stories/graph-operations-first-slice/66-describe-a-node.test-plan.md`
- Ledger: `ledger/2026-12-09-history-by-node-reads-every-entry.md`
