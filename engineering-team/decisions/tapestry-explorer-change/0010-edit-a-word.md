# ADR 0010: Edit a word, and bring its stored Tapestry JSON in line after the save

**Status:** Accepted
**Date:** 2026-12-15
**Story:** `engineering-team/stories/tapestry-explorer-change/10-edit-a-word.md`

**Decided by the owner, 2026-12-15:** as recommended, with one widening — (1) the refresh runs for every `update-node` caller (command line and agents too), not only the Explorer; (2) a line in the Fields card when the refresh could not run, worded by the designer from CH258–CH264; (3) the "fields do not fit" sentence gets its singular edit form; (4) person nodes and placeholders kept beside get no control until a design addition words them; (5) **widened:** `create-element` and `add-to-concept` declare the same after-commit refresh in this story, not a follow-up, so a word made or added in the Explorer opens with its stored JSON in line (no "no JSON" Fails mark) — the firmware is built by hand in the Explorer from 2026-12-16.

## Context

Story 10 lets the owner or an admin change a word's name, description and fields in place, on the word's page, through `update-node`. A field whose values are another concept's elements uses story 4's chooser. Story 17, "Add a field from a word", adds a row to the same form later, so this design leaves room for it.

**What binds the looks.** The design guide's subsection "Editing a word, and a new field from a word" (decisions 38 to 43, approved), the shared sections the story names, and the drawings EditFields, FieldProblems, Saved and EditWord in `product-team/guides/tapestry-explorer-wireframes-phase2/`. Decision 38: the edit keeps EditFields' looks, the card's own table, and story 15's shared-form looks (ADR 0015 Decision 12) do not reach it.

**Words.** CH3, CH15, CH16, CH17, CH21, CH22, CH26 to CH28, CH30 to CH34, CH37, CH43 to CH47, CH49, CH51 to CH54, CH64, CH250 to CH257, and X33, X83, X129, X142.

### What the code does today (this branch, `A12.8-edit-a-word` at d81678bd2)

**`update-node`** (`src/operations/catalog/graph/update-node.js`):
- It merges `fields` into one concept's section, takes out a field given as `null`, checks the section against the JSON Schema (`invalid-fields`, `value-not-allowed`, with `problems` since ADR 0004 Decision 7), and saves a misfit with `tolerate`.
- It renames only the instance's own nodes. `renamedJson` (`_elements.js:483`) changes a section's `slug` only where it held `slug(oldName)`, and its `name` only where it held the old name.
- A node that is not the instance's own is "kept beside" (`_memberships.js` `keptIn`). It is changed only in `tapestryOwnSections`. A section only its letter or firmware's file holds is refused by its kind (`not-own-node`, `firmware-node`, `person-node`, `placeholder-node`; ADR `dlist-watchlist/0002`).
- It refuses `made-elsewhere` for a concept header, a core node, a JSON Schema node, a property, a set and a graph rule. It refuses `nothing-to-change` when no name, description or fields is given. `bad-name` comes first, from `X.cleanName`, with `input: 'name'`.
- `name-in-use` carries only `input: 'name'`. It does not say which of the word's concepts holds the other element.
- It leaves the stored Tapestry JSON as it was and answers `cacheOutOfDate` (ADR `graph-operations-first-slice/0021` Decision 16).

**What the page reads.**
- The Fields card reads `list-node-fields`.
- The marks read `check-node`.
- Both read the word's Tapestry JSON from the Tapestry LMDB (`_word.js` `storedJsonOf`, PRD D61, ADR `tapestry-explorer-read/0005` and `/0006`).
- At any tier but TL1 the card shows Name and Description only (`explorerWord.js` `fieldsOf`). So the card's rows are not the form's rows.

**The derive step** (`src/lib/tapestry-derive.js`, `src/lib/derivers/word.js`):
- `deriveNode` calls the deriver, `store.put(key, data, { rebuiltFrom: 'derive:<Label>' })`, then stamps `tapestryJsonUpdatedAt`.
- `deriveWord`'s base is `getExistingWordJson`. It **prefers the LMDB entry** whenever that entry has a `word` block, and only otherwise reads the json tag. A `json` tag that is an `lmdb:` reference is resolved from the store. A tag of either form whose JSON lacks a `word` block gives the base `{}`. It then lays `tapestryOwnSections` over the base and rebuilds `graphContext`.
- So `deriveByKey` alone, run after an `update-node` of one of the instance's own words, rebuilds from its own stale entry and shows nothing new. This is OPEN.md row 139.
- The existing fix is to remove the entry, then derive: `lifecycle seed-firmware`'s `refreshCache` (`_seed.js:719`) and the publish hook (`src/api/strfry/tapestryBrainWrite.js:115`).
- On brain-fresh, Rover's entry reads `rebuiltFrom: "derive:ListItem"`, so the stamp is there to read.

**Nothing can run after the commit and before the answer.**
- Operations run through `callOperation` → `applyWrite` (`src/operations/write.js`). `apply` runs inside the transaction.
- `context.afterAnswer` runs after the response (`src/operations/index.js:157`), which is too late for a page that reads again at once.
- `import file` and `seed-firmware` derive after their commit, but each owns its own transaction.

**The same gap elsewhere** (noted, not widened):
- `create-element` builds no Tapestry JSON. A word made in the Explorer (story 4) opens with no stored JSON, so `check-node` marks it Fails with cause `no-json`.
- `add-to-concept`, `remove-from-concept` and `move-element` answer `cacheOutOfDate` as `update-node` does.

**Principle 4 (CLAUDE.md, BIBLE §29–§30).**
- Neo4j is the self. The LMDB's cache table is subordinate, and "the cache is never the copy that counts" (ADR `tapestry-lmdb-protocol/0001` Decision 5).
- BIBLE §29 names what an LMDB entry can hold that nothing else holds:
  - an entry an earlier offload wrote, while the node's `json` tag is still an `lmdb:` reference;
  - an entry written through `POST /api/tapestry-key/:key`.
- Everything else the derive step writes can be rebuilt from the json tag, `tapestryOwnSections` and the node's properties.

**Story 15 (ADR 0015, branch `A12.6-make-a-concept`, being built), as read with `git show`.** It touches these shared pieces:
- `ChangeForm` gains `className`.
- `ChangeFailure` gains `sentence`.
- `Toast` gains `tick`, and `ToastContext` gains `at`.
- `answerOf` passes `input` and `holder` on `refused`.
- `slug` moves to `src/lib/slug.js`.
- Its Decision 12 changes `.explorer-change-form`, `.explorer-change-fields`, `.explorer-change-title` and `.explorer-change-form .explorer-change-failure`. Its uncommitted `explorer.css` diff holds these.

**Concepts touched.** Handles take the instance's assistant key, resolved at runtime and never written in code. On brain-fresh `/api/concept-graph/summaries` lists `word`, `concept-header`, `property` and `superset`, and `/neighbors` answers for `json-schema`.
- `39998:<SBA>:word`: the word edited.
- `39998:<SBA>:concept-header`: the concept seen from, whose section changes.
- `39998:<SBA>:json-schema`: its required fields and what each holds.
- `39998:<SBA>:property`: the form's fields, an enumerated one among them.
- `39998:<SBA>:superset`: the source of an ENUMERATES property.

No concept definition changes.

## Options considered

The story has three questions for the Architect: where the stored JSON is brought in line, how the page knows before any press whether "Edit" shows, and how the edit's looks stay clear of story 15. The options below are for the first two. The third has one answer (Decision 9).

### The stored JSON

**Option A: `update-node` brings it in line itself, after its commit and before its answer.**
- The write path gains a declaration hook, `afterCommit`, that `applyWrite` runs once the transaction has committed.
- `update-node`'s hook derives the word again, building its base from the graph instead of the entry, behind a guard that leaves alone any entry that may hold what the graph does not.
- Every caller gets an answer whose `cacheOutOfDate` is true only when the JSON could not be brought in line: the Explorer, the command line and agents.
- For: the page's next read sees the saved JSON. There is one round trip, and the rule lives once, on the server. It is the mechanism Loom A10.20.c ("element writes leave their node's tapestryJson up to date") can declare on each element write.
- Against: it changes `update-node` for every caller, which amends ADR 0021 Decision 16. It adds one node's derive to each call.

**Option B: a second call from the Explorer.**
- After `updated`, the page calls a new write, such as `graph refresh-cache --node`, or the old `POST /api/tapestry-key/derive/:key`.
- For: `update-node` is unchanged for the command line.
- Against:
  - There are two calls, and a refresh that fails after a save needs its own state on the page.
  - The old route has no guard, and `deriveByKey` rebuilds from the stale entry, so it shows nothing new without the same deriver change.
  - A new `refresh-cache` operation takes over a piece of A10.20.c's `cache` group before that is designed.

**Option C: the page reads the graph's JSON, not the LMDB.**
- `list-node-fields` and `check-node` read the json tag and `tapestryOwnSections` for this word.
- Against: it overturns PRD D61 and D59 (the card and the marks judge the stored Tapestry JSON). It leaves the LMDB stale for every other reader. The owner chose to bring the stored JSON in line. Rejected.

### Knowing before any press whether "Edit" shows

**Option D: a new read, `graph describe-section`.**
- It answers what `update-node` would do with a change to one concept's section of one node, and with a new name.
- It uses the operation's own building blocks, in its order: `N.whoseNode`, `M.keptIn`, `F.conceptsOfNodes`, `K.headersByKey`, `X.changedElsewhere`, `K.firmwareSetLinkOf`, `M.jsonOf` and the U1 read.
- It answers the section as `update-node` would merge into it.
- For: the page shows exactly the controls the operation allows, and fills the form from the copy that counts, the graph, not a cache that may be stale from an earlier write.
- Against: one more read on a word page for a writer, and the order of the checks is written twice. A parity suite holds the two to each other.

**Option E: work it out in the browser from `describe-node`.**
- `describe-node` already gives `keptIn`, `ownSections`, `letter`, `firmware`, `person`, `placeholder` and `partOf`.
- Against: `made-elsewhere` and firmware's set links are server rules (`changedElsewhere`, the installed-firmware list). Copying them into `explorerChange.js` is a second rulebook that drifts. `describe-node` also reads relationships and provenance the page does not need.

**Option F: move `update-node`'s steps 3 to 7 into one shared helper** that both the operation and the read call.
- For: one order, no parity suite.
- Against: it refactors the apply of a heavily used write for a read's sake. The existing suites pin every message. It could be a later clean-up, once the parity suite proves the order.

## Decision

We chose **Option A** for the stored JSON and **Option D** for the page.
- A brings the stored JSON in line in the operation, once, for every caller, and builds what A10.20.c needs.
- D lets the page know without copying server rules into the browser, and fills the form from the graph.
- What we trade away:
  - `update-node` changes for the command line and agents (owner decision 1).
  - One more read on a writer's word page.
  - The check order is written twice, held together by a test.

### Decision 1: the write path runs `afterCommit`, and `update-node` declares one

- **`src/operations/write.js`.**
  - `applyWrite` takes the data `attempt` resolves. When `op.declaration.afterCommit` is a function, it then awaits `afterCommit(data, inputs, context)` and answers what that returns.
  - It runs once, after the commit that succeeded, outside the retry for a vanished node.
  - A throw from the hook is logged (`[operations] <group> <name>: work after the commit failed: …`) and the data from `apply` is answered as it was. A saved change is never answered as a failure.
  - `writeStep`, which `batch` runs, never runs it. `batch` takes no `update-node` today. A batch that takes one later must run its steps' hooks after its own commit, and the hook's comment says so.
- **`src/operations/declaration.js`.** `afterCommit`, when given, must be a function, and only a declaration with `apply` may have one. The header lists it.
- **`update-node`'s hook.**
  - It runs on `updated` and on `unchanged`, never on a refusal.
  - It calls `refreshFromGraph(inputs.node)` (Decision 2), then sets `cacheOutOfDate` and the note's cache sentence from what that answers:

| Refresh outcome | `cacheOutOfDate` | Note's cache sentence |
|---|---|---|
| `refreshed` | false | "Its stored Tapestry JSON was built again from the graph." The old "until cache rebuild (to come)" sentence goes. |
| `none` (no deriver for its labels) | apply's value | none |
| `kept` or `failed` | true | says why the stored copy was left as it was |

- **Why `unchanged` refreshes too.** A word changed by an earlier command-line call has a stale stored copy. A reader who presses "Save" after the form showed the graph's values gets `unchanged`, and the card should then agree with what the operation just confirmed.
  - The refresh writes only the store and the stamp, and records no change entry. So "the same call again changes nothing and records nothing" still holds for the graph's content.
- **`update-node`'s `description` and the header comment** say this: "after the write the derive step builds the node's stored Tapestry JSON again from the graph", the guard, and what `cacheOutOfDate` now means. `cacheOutOfDate`'s schema description becomes: whether the node's stored copy may still differ from it after this call.
- **This amends ADR `graph-operations-first-slice/0021` Decision 16** for `update-node`. That ADR is not edited; this ADR records the amendment.

### Decision 2: `refreshFromGraph(key)`, and the principle-4 guard

**Where.** It lives in `src/lib/tapestry-derive.js`, exported beside `deriveByKey`. It registers the derivers when none are registered, as `_seed.js`'s `refreshCache` does.

**The guard.** It first reads the node (`findByKey`), the values of its json tags, and the store's envelope for the key. It leaves the entry as it is, answering `kept` with a reason, when:
1. **any json tag value is an `lmdb:` reference.** The entry may be the only copy of that JSON (BIBLE §29, the offload), and a derive drops a resolved JSON that lacks a `word` block. After an `updated` of one of the instance's own words this never happens, because `update-node` writes the JSON inline (`update-node.js:418`). It can happen for a node kept beside, whose json tag `update-node` never writes.
2. **an entry exists whose `rebuiltFrom` does not start with `derive:`.** That covers `POST /api/tapestry-key/:key`, the old offload, and anything unstamped. Its content may be held nowhere in the graph.

**Otherwise it derives with `fromGraph`.**
- `deriveNode(node, { fromGraph: true })` passes the flag to the deriver.
- `deriveWord`'s `getExistingWordJson(node, { fromGraph })` skips its first branch, the store, and reads the json tag as it does today when there is no entry: the same `word`-block rule, the same `lmdb:` resolution.
- The result is exactly the entry a derive pass gives a node with no cached entry to prefer:
  - its json tag;
  - `tapestryOwnSections` laid over;
  - the `word` defaults, the install record and `graphContext` rebuilt.
- `store.put` then replaces the entry in one step. Nothing is removed first, so no reader ever finds no entry, and a derive that throws leaves the old entry in place. This is why we do not copy the remove-then-derive pattern: a failure there leaves the word with no stored JSON, and `check-node` would mark it Fails with `no-json`.
- `deriveSet` is not touched: `update-node` refuses sets.

**It answers** `{ outcome: 'refreshed' | 'kept' | 'none' | 'failed', why }`. A throw inside is caught and answered `failed`.

**Why nothing exists only in the store when it replaces the entry.** Once the guard passes, the old entry was written by the derive step, and the json tag is inline. What a derive writes is built from the json tag, `tapestryOwnSections`, the node's properties and the graph's edges. BIBLE §29 records that every section's facts are also in the graph. A section the old entry held that the graph has since dropped, such as one `remove-from-concept` took out, was a stale copy of a change the graph recorded. It was not a value found nowhere else. ADR `tapestry-lmdb-protocol/0001` Decision 5 says a derive that keeps it is wrong. So the refresh destroys nothing that exists only in the LMDB.

**Left alone.** The general preference for the stored entry (OPEN.md row 139) stays as it is for every other derive. This ADR fixes the one word just saved, as the story scopes it. Row 139 gains a note that `update-node` now derives with `fromGraph`.

**A race, accepted.** Two saves of one word can finish their refreshes in the other order, so the older derive's `put` can land last. That needs two writers on one word within one derive's time. The next save, or A10.20.c's cache check, puts it right.

### Decision 3: `graph describe-section`, the read the page decides by

**What it is.** A new read, `src/operations/catalog/graph/describe-section.js`, with `access: 'owner-and-admins'` (as `update-node`).
- Inputs: `node` and `concept`, both tapestryKeys and both required.
- It writes nothing, and it reads the graph, never the store.
- Its result has these keys:

| Key | What it holds |
|---|---|
| `node` | `{ tapestryKey, name, address, author, own }`. `name` is `update-node`'s old name: `tapestryValue` first, then `name`. |
| `concept` | `{ tapestryKey, name, key }` |
| `keptIn` | `'json-tag'`, `'beside'` or null |
| `whose` | `'own'`, `'author'`, `'firmware'`, `'person'` or `'placeholder'` |
| `fields` | `'yes'`, or the code `update-node` would refuse a change to the section's fields with |
| `rename` | `'yes'`, or the code it would refuse a new name with |
| `section` | the section as `update-node` merges into it (the json tag's, or the one kept beside), or null when `fields` is not `'yes'` |

- `unknown-node` and `unknown-concept` refuse, as `update-node` refuses them.

**The order is `update-node`'s, and the parity suite holds it.**

| Step | Check | Code it gives |
|---|---|---|
| 1 | the assistant key | `not-installed` |
| 3 | the node | `unknown-node` |
| 4 | another operation looks after it (`changedElsewhere`) | `made-elsewhere` |
| 4 | a new name on a node kept beside (`rename` only) | its kind's code |
| 4 | one of firmware's set links | `firmware-node` |
| 4 | no concept but word | `not-an-element` |
| 6 | the concept is reserved | `reserved-key` |
| 6 | the concept is not one of the node's | `not-its-concept` |
| 7 | the JSON can't be read | `unreadable-json` |
| 7 | the section is held only by the letter or by firmware's file | its kind's code |
| 7 | no such section | `no-section` |

- What a name or a value decides (`bad-name`, `name-in-use`, `invalid-fields`) is left to the save.
- `protected-concept` is not predicted, per design decision 3.
- `docs/GRAPH_OPERATIONS_CATALOG.md` gains its row among the reads, and its counts move by one.

### Decision 4: who sees "Edit {name}'s fields" (CH3), and the sentence in its place

`explorerChange.sectionEdit(answer, WORDS)` is pure. From `describe-section`'s answer it gives one of three results:
- **`{ control: true, form }`** when `fields === 'yes'`. `form` says:
  - whether the name is an input: `rename === 'yes'`;
  - the sentence under the title: none for `whose === 'own'`, CH21 for `author`, CH252 for `firmware`;
  - the line under a plain-text name: CH22 or CH253.
- **`{ control: false, why }`** when `fields` is `not-own-node` (CH250) or `firmware-node` (CH251), the section being held by the letter or the file.
  - `{public key}` is the author's first 8 characters and "…", in mono.
  - `{concept key}` is the concept's key, in mono.
- **`{ control: false, why: null }`** for every other code, and while the read is out or after it failed.
  - `no-section` leaves the card's X129 as it is.

Other rules:
- **The read is sent** only when `canChange('owner-and-admins', role)` holds and `seen` is set. It is sent again when `seen` changes and after each save (Decision 7). No other reader sends it, and no other reader sees a control, a disabled one included.
- **Person nodes and placeholders kept beside.** No string words them, and the story names only another author and firmware. Until owner decision 4, `sectionEdit` gives `{ control: false, why: null }` for `whose` `person` or `placeholder`.
- **Inside a tapestry**, the control shows as story 4's "New element" does. Neither story nor guide speaks to it.

### Decision 5: the form's rows and the values it opens with

`explorerChange.editRows({ properties, schema, sectionKey, section, name, slug })` is pure. Its inputs are `describe-concept`'s `properties` and `schema.document` (read once when the form opens, as ADR 0004 Decision 3 reads them) and `describe-section`'s `section` and name.

**Which rows, in which order.**
- `slug`, then `name`, then `description`, as EditWord draws them.
- Then each field the JSON Schema names in the section (`schema.properties[sectionKey].properties`), in that order, but `name`, `slug` and `description`.
- These rows come from the JSON Schema, not from the card's tier rows (`fieldsOf` shows only Name and Description below TL1). So a word with a Fails mark still edits every field.

**Each row's input** is `formFields`' entry for the field (ADR 0004 Decision 3), with three changes for an edit:
1. **Read-only rows.** The row stands as the card reads it, with no input, when:
   - the field holds an object or a list;
   - a `tapestry:` value sits in a field that is not a chooser;
   - the property's `enumerates` names no concept (a set's source).
   
   It renders with WordFields' `Value`, exported for this.
2. **A field the JSON Schema names with no property node** takes `inputOf({ name, type: fieldSchema.type }, fieldSchema)`.
3. **The caption "required" (CH16, its edit form)** stands under the field name. `name` always carries it: the operation needs a name.

**Opening values come from `describe-section`**, the graph's copy:
- text as stored;
- a number as its JSON text;
- `true` and `false` as Yes and No;
- a chooser's raw value.

The form never opens from the stored Tapestry JSON. So a word whose stored copy an earlier command-line call left stale opens with the values the save merges into.

**The slug row** shows `explorerChange.editSlug(section.slug, openingName, typedName)`. While the name is unchanged, that is the section's slug, or `slugOf(name)` when it has none. During a rename it is `slugOf(typedName)` only when the section's slug equals `slugOf(openingName)`, else the section's slug unchanged. This is `renamedJson`'s rule (`_elements.js:499`). `slugOf` is `explorerChange.slugOf`, which ADR 0004's test holds to `dtag.slug`, wherever story 15 moves that.

**An enumerated field** (`input: 'chooser'`):
- The button's label is the current element's name.
- When the form opens it reads `lookup-nodes` once, for the keys of the section's whole `tapestry:` values. While that is out, the label is X145 with the key's first 8 characters, as the card shows a link it is still reading.
- A value that is not a link (X142) is its own label.
- With no value, the button reads CH257.
- Under the field name stands CH255. The button's `aria-labelledby` names the field-name id, the caption id and the value span's id, as EditWord's `ew-breed ew-breed-c ew-breed-v` do.
- "Clear {field}" (CH256) stands after the button, on the same line inside EditWord's `.ew-pair` layout, when the field holds a value and the JSON Schema does not require it. Pressing it empties the field in the form, sends nothing, and moves focus to the button.

### Decision 6: what a save sends

`explorerChange.editInputs({ node, concept, rows, opening, values, openingName, typedName, renamable, tolerate })` is pure. It gives `update-node`'s body:
- `node` and `concept`, always. `concept` is the concept seen from.
- `name`: the typed name, only when `renamable` and the typed name, cleaned as `cleanName` does, differs from `openingName`.
- `fields`, built by `editFieldsOf(rows, opening, values)`. Only rows with an input take part, and each takes one of three results:
  - **nothing**, when its value, normalized as ADR 0004's `fieldsOf` normalizes it (trimmed text, a number from full numeric text, decimals accepted, Yes and No, a chooser's value), equals the opening value as JSON. So nothing the reader did not touch is sent.
  - **`null`**, when the input was emptied, or a chooser was cleared, and the opening value was set. That takes the field out (owner decision 4 of the story), and a required one is then worded by the JSON Schema check.
  - **the normalized value**, otherwise. `description` goes in `fields` like any other field.
- **When nothing changed**, the body is `{ node, concept, fields: {} }`. `update-node` then answers `unchanged`, never `nothing-to-change`, and the operation decides as everywhere else.
- **`tolerate: true`** only from "Save anyway", which resends the last body with it.

A Yes or No once set cannot be cleared, since the radios offer no "neither". Neither the story nor the guide designs it, so it is left out (Out of scope).

### Decision 7: saving, saved, and the page shown at once

**Sending.** `useChange('/api/tapestry/graph/update-node')`. While it is out, the filled button reads CH32[0] and every control of the form is disabled.

**`updated` or `unchanged`.**
1. The form closes and focus returns to CH3.
2. The page reads again, quietly:
   - `OneWord` (WordPage.jsx) holds `version` and `refreshWord()`.
   - Raising `version` re-runs the page read without resetting `page` to `reading`.
   - `useReadOne` gains an option, `again`, a value in its effect's dependencies that re-reads and keeps the old value until the new one comes.
   - `CheckedWord`'s `check-node` read, WordFields' `list-node-fields` read and the `describe-section` read pass `again: version`.
   - So the title, the trail (through `here`), the kind line, the card and the mark change in place, with no skeleton.
3. On a rename, `PanelsContext` gains `renamed(tapestryKey, name)`. `ListPanel` shows `renames.get(row.tapestryKey) || row.name` for its rows and its snapshots, so the list panel shows the new name without reading again.
4. The toast:
   - `updated`: CH33 with `{name}` the saved name, "See the change" (CH34) to `link({ node: data.change.id })`, and "Close" (CH64).
   - `unchanged`: CH37 with "Close" alone. CH64's accessible name is its default, as story 4's CH37 toast has it.

**Why this shows the saved values.** Decision 1's hook brought the stored JSON in line before the answer came back. So the re-read `list-node-fields` and `check-node` read the saved JSON.
- Saved values show, the chosen element's name links as B12 reads it, and an emptied field reads "Not set" (X83).
- The mark judges the saved JSON, its Fails mark and reasons included after "Save anyway".
- Read again from any page, or after a restart, the stored entry on the data volume gives the same.

**When the answer says `cacheOutOfDate: true`.** The graph saved the change, but the stored copy could not be brought in line: an entry the guard kept, or a derive that failed.
- The toast still reads CH33, which is true.
- The page reads again as above, so the card shows the stored copy as it is.
- One line, which no string words yet, would say so above the card's table: owner decision 2. Until it is worded, the page shows nothing more.

### Decision 8: refusals, problems and "Save anyway"

`answerOf` is unchanged. The edit sorts its kinds:

| What came back | What the edit shows |
|---|---|
| `fields` (`invalid-fields`, `value-not-allowed`) | ChangeFailure: CH43, then CH44[0] with the count and `{name}`, or for one field the singular edit form (owner decision 3), then "Save anyway" (CH46). The problem lines stand under their inputs by `problemTargets` and `problemLine`, as story 4 builds them. Focus goes to the first input with a problem. "Save anyway" resends with `tolerate: true`. |
| `refused` with code `bad-name` | CH254 under the Name input, which takes `aria-invalid` and names the line by `aria-describedby`. Focus goes to it. No panel and no "Save anyway". The code alone decides, so this does not wait on story 15's `input` in `answerOf`. |
| `refused` with code `name-in-use` | The panel's title "{name} keeps its name" and its sentence CH49. `{concept}` is the name of the concept whose tapestryKey the refusal's `concepts` names (below), and `{new name}` is the typed name. |
| `refused` with code `not-own-node` | CH43 and CH51, with the author's short key. Only a race reaches it, since the read said `fields: 'yes'`. |
| `held` | CH43 and CH47, `{concept}` the concept seen from |
| `unreached` | CH43, CH52 and "Try again" (X33), which resends the same body |
| any other `refused` | CH43, CH54 and CH53 with the code alone |

- **Everything typed stays**, whatever came back.
- **No page shows** the operation's message.
- **The server change for CH49.** `update-node`'s `name-in-use` throw adds `concepts: [c]`, the tapestryKey of the concept where the name is in use. `Refusal` already copies `concepts` (`refusal.js:42`). The `error` text and status don't change, and the description gains one clause.
- **ChangeFailure** gains `onSaveAnyway`: with `kind === 'fields'`, it renders CH46 as a secondary button after the sentence, as FieldProblems draws it. It needs `sentence`, which story 15 adds: if story 15 has not landed, this story adds it with 15's name and shape (a string with `**` marks, through `boldWords`).
- **Room for story 17.** A `lead` sentence before the refusal's own (CH269) is story 17's to add. Nothing here closes it off.

### Decision 9: the edit's looks keep EditFields', out of story 15's reach

The guide's decision 38 is binding. Story 15's Decision 12 changes rules that all hang off `.explorer-change-form`, `.explorer-change-fields`, `.explorer-change-title` and `.explorer-change-form .explorer-change-failure`. So **the edit uses none of those four classes**, whichever story lands first.
- **`ChangeForm.jsx` gains `layout`**: `'box'` by default, today's markup, untouched; or `'table'` for the edit.
  - The `table` layout renders `form.explorer-edit-form` with no box and no `.explorer-change-fields` wrapper.
  - Its head is `div.explorer-edit-head`: an `h2` in the look `h4` (CH15[1]), then the sentence under the title (Decision 4's `form`).
  - Then the `failure` slot, then the children (the table), then `div.explorer-edit-foot`. The foot holds the filled button (CH26[2]) and Cancel (CH27), and two slots empty in story 10: `footEnd` at the right end for story 17's CH4, and `footNote` under the buttons for CH275 and CH276.
  - The behaviour is shared and unchanged: Enter in a one-line input submits, Cancel asks nothing, Esc does nothing, `busy`, `locked` and `submitShown`.
  - Story 15 adds `className` to the same component, and whichever lands second keeps both props.
- **`FieldInput.jsx` exports `FieldControl`**: the control, CH28's hint and the problem lines, without the label wrapper. FieldInput renders it under its label as today, so story 4 to 6's screens don't change.
  - A new `EditRow` in `EditWordFields.jsx` renders `<tr><th scope="row">` with the field name in mono, `label`-linked, and its caption (CH16's edit form, or CH255), then `<td>` with the `FieldControl`.
  - Yes and No in a row group as `role="radiogroup"`, named by the `th`'s label id.
- **The table** is the card's own `table.explorer-field-list`, so it keeps the card's rules: hairlines, `th` 30 %, padding, and stacking under 1024 px (`explorer.css:1050–1094`). An `explorer-edit-table` class sets `white-space: normal` on its cells.
- **New CSS, in one block** (`.explorer-fields-head`, `.explorer-fields-why`, `.explorer-edit-*`, tokens only), built to EditWord.dc.html's own CSS:
  - the reading head with CH3 (the `div` holding `#ew-fields`, its inline style);
  - CH250 and CH251 (the `p` after it, in state 4);
  - the edit head (the `div` holding `#ew-title`);
  - the panel (the `role="alert"` `div`, which FieldProblems.dc.html draws the same);
  - inputs (`.inp`) and the text area (its inline style);
  - the button and "Clear" pair (`.ew-pair`);
  - lines (`.ew-line`);
  - the foot (the `div` after the table);
  - the `@media (max-width: 1023px)` block. EditWord's `.ew-narrow` draws the same rule on a class.
  
  The Implementer copies the values from those places and compares each state in Light, Dark and at 760 px before handing over.
- **Classes already in `explorer.css` to watch** (searched before naming):
  - `.explorer-fields > h2` pads the title, and it is no longer a direct child once the head row wraps it.
  - `.explorer-fields .explorer-field-note` adds side padding, so the CH250 and CH251 line takes `.explorer-fields-why`, not `.explorer-field-note`.
  - `.explorer-fields .explorer-failure` already has the panel's margin from the drawing.
  - `.explorer .explorer-input` is muted ground and `--input-w`, so `.explorer-edit-form .explorer-input` sets the drawing's `.inp`.
- **The page parts.**
  - **`WordFields.jsx`** gets a head row with "Fields" and CH3 (when `sectionEdit` gives `control`), the CH250/CH251 line, the `describe-section` read, and the open state `{ seen }`.
  - The form is open only while `open.seen === seen`. So changing "Seen from" closes it and drops its changes, asking nothing, and focus stays on the switch (guide decision 40).
  - While open, the card renders `EditWordFields` in place of its reading content.
  - **`EditWordFields.jsx`** (new) holds the edit: the `describe-concept` read, the rows, the `lookup-nodes` read, the name input or plain name, the save, the panel and the toast.

### Decision 10: the words

`src/lib/explorerWords.js` gains, quoted from the words file:
- CH3, CH21, CH22, CH33, CH46, CH49 and CH51;
- CH250 to CH257;
- CH16, as `["· required", "required"]`: its two forms in the words file's cell. FieldInput moves to `CH16[0]`.

It also gains the edit form of CH44one, once worded (owner decision 3). `test/tapestry-explorer-lib.test.js`'s words check takes the new rows.

### Asked of the owner

Each is numbered as the decisions above cite it, with the recommendation first.

1. **The stored JSON brought in line for every caller of `update-node`.** Recommended: yes, as Decision 1 builds it. The command line and agents get the same honest answer the Explorer gets, and A10.20.c reuses the mechanism. The alternative is an opt-in input that only the Explorer sends, which keeps ADR 0021 Decision 16 unchanged for everyone else.
2. **A line in the Fields card when the save answers `cacheOutOfDate: true`.** Recommended: one sentence, worded in the design flow with an id from story 10's range (CH258 to CH264), standing above the card's table until the page next reads. A candidate in the words file's voice: "Your change to {name} is saved in the graph. The Explorer could not build the Tapestry JSON of {name} again, so this card still shows {name}'s fields as they were." The alternative is to fill the card from `describe-section` in that case, which mixes two sources on one card.
3. **The singular of CH44 for an edit.** CH44one has only the new-element form. Recommended: "1 field does not fit the JSON Schema of the concept **{concept}**. Under that field is what the JSON Schema requires. Change the field and save again, or save {name} now anyway and fix the field later.", as CH44's edit form in the singular.
4. **Person nodes and placeholders kept beside.** Recommended: no control until a design addition words them. The alternative is CH21 and CH22 with the key the node carries, which says "made by" of an import.
5. **The same gap after `create-element` and `add-to-concept`.** Recommended: a small follow-up story right after this one, declaring the same `afterCommit` on both, rather than widening story 10. A word made in the Explorer then opens with its stored JSON and no `no-json` Fails mark.

## Consequences

- **What this enables.**
  - A word saved in the Explorer shows its saved values at once, and stays so after a restart.
  - Every `update-node` caller now gets a stored copy in line, unless the guard keeps an entry that may hold what the graph does not.
  - `afterCommit` plus `refreshFromGraph` is the mechanism Loom A10.20.c can declare on `create-element`, `add-to-concept`, `remove-from-concept` and `move-element`.
  - `describe-section` gives agents and the command line "can I change this section?" before writing.
- **The same gap elsewhere stays open** (noted, not widened):
  - a word made by `create-element` has no stored Tapestry JSON until something derives it. Its page marks it Fails (`no-json`) until it is first edited, when this story's refresh builds it;
  - the other element writes still answer `cacheOutOfDate`.
  
  Each is one `afterCommit` line (owner decision 5).
- **What it constrains.**
  - `update-node` now derives one node per call: more time per call, and a write to the store and the stamp.
  - Tests that assert `cacheOutOfDate === true` or "cache rebuild" in `update-node`'s note change meaning. Among them are `test/operations/graph/update-node.test.js` (around line 311) and `update-node-beside.test.js`. They are the Tester's to re-aim in Phase 3. Those suites run over `graphFake`, and `refreshFromGraph` reads through `neo4j-driver`, so the harness stubs it as other suites stub `tapestry-store`.
  - A test comparing a whole `name-in-use` body must allow `concepts`.
  - The check order now lives in `update-node` and in `describe-section`. A change to one without the other fails the parity suite.
- **Docs.**
  - `docs/GRAPH_OPERATIONS_CATALOG.md` gets `update-node`'s row and the new `describe-section` row.
  - BIBLE §29 "What an instance does today" gains one sentence: `update-node` derives the node it changed after its commit, from the graph, unless the guard keeps the entry.
  - OPEN.md row 139 gets its note.
- **The order story 15 and story 10 land in.**
  - If story 15 lands first, story 10 uses its `sentence` on ChangeFailure and adds `layout` beside its `className` on ChangeForm. Its shared CSS changes do not reach the edit.
  - If story 10 lands first, it adds `sentence` with 15's shape. Story 15's rebase keeps `layout`, and keeps its CSS changes on the four shared classes only.
  - Nothing in story 10 needs `Toast`'s `tick`, `ToastContext`'s `at`, or `answerOf`'s `input` and `holder`.
- **Firmware reinstall required?** No. No concept definition changes.

## Implementation notes

**Server**
- `src/operations/write.js`: `applyWrite` awaits `decl.afterCommit(data, inputs, context)` after the commit, logging a throw and answering `apply`'s data then. The header gains step 6.
- `src/operations/declaration.js`: validate `afterCommit` (Decision 1).
- `src/lib/derivers/word.js`: `getExistingWordJson(node, { fromGraph } = {})`, and `deriveWord` passes `ctx.fromGraph`. The header names this ADR.
- `src/lib/tapestry-derive.js`: `deriveNode` passes `ctx` through as it does now. Add and export `refreshFromGraph(tapestryKey)` (Decision 2), whose guard reads the json tags with one `runCypher` from the node's element id and reads the envelope with `store.get`.
- `src/operations/catalog/graph/update-node.js`:
  - `afterCommit`;
  - `cacheOutOfDate`'s description and the note;
  - the `description` paragraph on the cache;
  - `concepts: [c]` on `name-in-use`;
  - the header comment.
- `src/operations/catalog/graph/describe-section.js`: new (Decision 3).
- `src/operations/openapi.js`: confirm that the new read and `name-in-use`'s `concepts` appear. `REFUSAL_SCHEMA` already has `concepts`.
- `docs/GRAPH_OPERATIONS_CATALOG.md`, BIBLE §29 and OPEN.md row 139, as above.

**Shared rules** (`src/lib/explorerChange.js`, pure, zero requires):
- `sectionEdit`, `editRows`, `editSlug`, `editFieldsOf` and `editInputs`;
- a `shortKey(pubkey)` for "{first 8}…".

The header lists them under "Story tapestry-explorer-change #10".

**Page** (`ui/src/pages/explorer/`)
- `EditWordFields.jsx`, new (Decisions 5 to 9).
- `WordFields.jsx`: the head row and CH3, `describe-section`, the CH250/CH251 line, the open state, `Value` exported, and `again`.
- `WordPage.jsx`: `version` and `refreshWord`, the quiet re-read, and `role` and `refreshWord` in the outlet context. The `role` comes from ExplorerPage's context.
- `WordOverview.jsx`: pass `role`, `refreshWord` and `version` to WordFields.
- `readAll.js`: `useReadOne`'s `again` option.
- `ChangeForm.jsx`: `layout`, `footEnd` and `footNote`.
- `FieldInput.jsx`: export `FieldControl`.
- `ChangeFailure.jsx`: `onSaveAnyway`, and `sentence` if story 15 has not landed.
- `PanelsContext.jsx` and `ListPanel.jsx`: `renamed`.
- `explorer.css`: the block of Decision 9.
- `src/lib/explorerWords.js`: Decision 10.

**For story 17**
- `EditWordFields` takes rows after the field rows (`extraRows`), and runs a step before `update-node` in its save. Story 17's `add-property` goes there.
- `ChangeForm`'s `footEnd` and `footNote` take CH4 and its sentences.
- ChangeFailure takes a `lead`.
- The form can redraw from a new `describe-concept` answer, keeping typed values and order, with ADR 0006's `keepOrder`.

**Tests** belong to Phase 3. The Tester will want:
- **`refreshFromGraph`.**
  - Each guard case: an `lmdb:` json tag, a non-`derive:` entry, no entry, and a `derive:` entry.
  - The `fromGraph` base for an own word and for a word kept beside.
  - That a stale entry's section the graph no longer holds is gone after it.
  - That a throw leaves the old entry.
- **`update-node`.** `cacheOutOfDate` false after a refresh, and true with a kept entry. The hook runs on `unchanged` and not on a refusal. A hook throw still answers the saved data. `name-in-use`'s `concepts`.
- **`describe-section`.**
  - Each code.
  - The parity suite: for each fixture node and concept, `fields: 'yes'` exactly when `update-node` with a real field change refuses by none of those codes, and otherwise the same code. Likewise for `rename`.
- **The lib functions** of Decision 5 and 6, the words check, and a page suite.
- **The page suite** covers:
  - EditWord states 1 to 4 and FieldProblems;
  - Saved and its toast;
  - the card and mark after the save with no reload;
  - a rename in the title, trail, kind line and list panel;
  - "Seen from" closing the form;
  - focus;
  - Light, Dark and 760 px.
- **To verify at Test Design:**
  - What `describe-concept` reports for firmware's own form of an enumerated field (a link into the JSON Schema node). If `enumerates` is null there, the edit gives it a text input as story 4 does, not the read-only row AC2 asks for. Then `describe-section` should name such fields (from `_enumerations.js`'s `schemaFieldsOf`).

**Branch.** Only `staging`, through `A12.8-edit-a-word`. No other long-lived branch serves the Explorer.

## Out of scope

- "Add a field to {concept}" and the new field's rows (story 17). Story 10's form foot has no CH4.
- Bringing the stored JSON in line after any write but `update-node`, and the general preference of the derive step for its stored entry (OPEN.md row 139, Loom A10.20.c).
- A `cache` operation group (`cache get`, `check`, `rebuild`).
- Clearing a Yes or No once set. The chooser over the whole graph (A12.10).
- Renaming another author's word or a firmware element, and changing a section their letter or file holds.
- Words for a person node or a placeholder kept beside (owner decision 4).
- Signing or sending the change. Seeing another writer's change while the form is open.
