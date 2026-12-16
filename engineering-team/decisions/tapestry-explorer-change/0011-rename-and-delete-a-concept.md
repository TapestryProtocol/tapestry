# ADR 0011: Rename a concept, and delete one

**Status:** Accepted
**Date:** 2026-12-15
**Story:** `engineering-team/stories/tapestry-explorer-change/11-rename-and-delete-a-concept.md`

**Decided by the owner, 2026-12-15:** as recommended — (1) a concept whose JSON stores no concept key offers only the Plural in the rename form, with one line saying why (words from CH303–CH309); a graph-operations follow-up makes `update-concept` pin the old key on a rename, after which the full rename returns everywhere; (2) the designer adds the missing word forms (the one-item forms of CH293, CH295, CH296, "1 concept"/"{n} concepts", and the CH281 form where the slug follows the name but the key does not) before Test Design; (3) no tick on the "Nothing changed" toasts CH286 and CH299.

## Context

Story 11 (Loom A12.13) puts "Rename {concept}" (CH12) and "Delete {concept}…" (CH13) at the right end of a concept's title row (P5). The rename form sends `update-concept`. The delete opens story 7's confirm card, filled from `delete-concept`'s dry run, and then sends the delete.

**What binds.**
- The story's ten criteria.
- The design guide's subsection "Renaming and deleting a concept (A12.13)", decisions 44 to 48 (approved 2026-12-15).
- Words CH12, CH13, CH16, CH27, CH32, CH34, CH43, CH47, CH50, CH52 to CH60, CH64, CH122 to CH125, CH142, CH280 to CH302, X33, and story 15's CH144, CH148, CH149, CH153, CH154.
- The drawing `product-team/guides/tapestry-explorer-wireframes-phase2/RenameDeleteConcept.dc.html`, eleven states, Light, Dark and 760 px.

Every look in this ADR points at that drawing's CSS and does not restate it (ledger `2026-12-15-restated-design-loses-details`).

**The base.** This branch is 11 commits behind `nousclawds4/staging`. Those 11 commits are story 7, "Delete a node" (pull request #485, ADR 0007), merged at `88d68a728`. Story 15, "Make a concept" (ADR 0015, branch `A12.6-make-a-concept`), is being built and is not merged. Story 7's pieces were read from staging (`git show nousclawds4/staging:<path>`). Story 15's were read from its ADR and from the work in progress in the main checkout.

### What the two operations do

**`update-concept`** (`src/operations/catalog/graph/update-concept.js`):
- **Inputs.** `concept` (the header's tapestryKey), `name`, `plural`, `slug`, `description`. This story sends `name` and `plural` only.
- **Answers.** `updated` or `unchanged`, with `concept` (names, slug, key), `changed`, `letterOutOfDate` and `change`.
- **Refusals, in order:**
  - `nothing-to-change`, `bad-name` (with `input`), `unknown-concept` (404);
  - `not-own-concept`: the header's author is not the instance's assistant, so the owner's own key is refused too;
  - `firmware-concept`, `firmware-slug`;
  - `name-keyed`, only when the singular changes: the plural of a name-keyed concept may change;
  - `key-in-use`, only for a header whose JSON holds no `oKeys`. It carries `input: 'name'`. The holder stands only in the message.
- **No dry run.**

**`delete-concept`** (`delete-concept.js`, `_removal.js`):
- **Inputs.** `concept`, `dryRun`, `withLinks`. This story never sends `withLinks` (decision 19).
- **Whose concepts.** It takes the instance's own: the parts' authors may be the assistant, the owner, or none (`N.refuseUnlessOwn`).
- **What it refuses, dry run included:** `not-own-node`, `person-node`, `placeholder-node`, `firmware-concept`, `name-keyed`, `shared-part`, `no-superset`, `too-many-relationships`.
- **A dry run** answers `would-delete` or `blocked`, each with:
  - `nodes`: every part, `{ role, tapestryKey, name, address, author, own, hasLetter }`. The roles are `conceptHeader`, the seven core roles, and `property`;
  - `relationships`: each one that ends at a node that stays, in story 7's shape;
  - `counts.tags`: a count, where `delete-node`'s answer has a field `tags`;
  - `reasons`: each `{ code, kind, count, nodes, message }`. `kind` is one of `elements`, `sets`, `concepts` (these three are `not-empty`), `enumerates`, `shared-definition`, `listed`, `field-value`, `not-checked` (these five are `in-use`), `letters` (`claimed`) and `links` (`still-linked`);
  - `letters`.
- **`deleted`** has the same fields, and `change`. **`already-gone`** comes with or without `dryRun`.

### What the concept page reads today

- `ConceptPage.jsx` reads `list-concepts?concept=<key>&pov=everyone`. Its row gives:
  - `name`, `names`, `description`, `hasSuperset`;
  - `author` (hex) and `own`. `own` counts the assistant, the owner and no author alike.
- No Explorer read tells the page whether the assistant or the owner made the concept, whether it is firmware's, or whether its JSON holds its key. `describe-concept` has `firmware`, and `author` as hex only. `describe-properties` has `author.as`. Neither says where the key comes from, and the browser never holds the assistant's key.
- The head is `.explorer-head` with a bare `h1`. Only the word page has an `.explorer-title-row`.

**Measured on brain-fresh** (read only, `docker exec brain-fresh curl`; 57 concept headers):

| Read | Time |
|---|---|
| `list-concepts?concept=<cat>&pov=everyone` | 0.013 to 0.028 s |
| `describe-concept` (cat, concept graph, tapestry) | 0.058 to 0.127 s |
| `describe-properties?node=<cat header>` | 0.021 s |
| Headers whose JSON lacks `oKeys`, or that have no slug tag | 0 of 57 |

**Concepts touched.** Oriented on brain-fresh with `/summaries`, then `/neighbors` and `/node` for `concept-header`, and `/neighbors` for cat's header, superset and JSON Schema. The handles take the instance's assistant key. Code resolves it at runtime and never writes it.
- `39998:<SBA>:concept-header`: the renamed or deleted concept is an element of it.
- `39998:<SBA>:superset`, `json-schema`, `property`, `properties-set`, `property-tree-graph`, `concept-graph`, `core-nodes-graph`: the concept's core nodes. A rename renames them where they were made from the old names, and a delete takes them.
- `39998:<SBA>:word`: a deleted concept's superset leaves word's.

No concept's definition changes.

### Story question 4: a rename of a concept whose JSON holds no key orphans its elements' sections

Read from the code. Not observed live: brain-fresh holds no such concept.

1. **How the key is worked out.** `K.derivedOf` (`_concepts.js:534-543`) takes `oKey` from `conceptHeader.oKeys.singular`, else `toKeyName(singular)`. With no `oKeys`, a rename gives the header the new name's key.
2. **The rename writes nothing that keeps the old key.** `renameRows` builds the old and the new names with one identity, `identityOf(header, oldNames)` (`_concepts.js:1107-1132`). That identity derives the old `oKeys`. So:
   - no `oKeys` is written into the header;
   - the JSON Schema's wrapper `properties[<old key>]` is left alone;
   - the primary property's `property.key` is left alone.
3. **Every reader of a section asks for the header's key, which is now the new one.** They are:
   - `create-element` (`_elements.js:394`, `create-element.js:162` and `175`);
   - `add-to-concept` (`:156-187`);
   - `check-elements` (`:125`);
   - `describe-node` (`:451`);
   - `describe-concept`'s field use (`:312`);
   - `_enumerations.js:493-500`;
   - `_properties.js` `reportOf` and `holds` (`:1076-1112`).

**What follows.**
- Every section the concept's elements hold under the old key stops being read as the concept's section. Their fields show as missing.
- The JSON Schema now reads as `not-wrapped` against the new key (`_properties.js:337-346`). The property writes refuse the concept, and `describe-concept` reports it.
- A new element files its section under the new key, which the schema doesn't describe. A schema made by `conceptNodes` requires the old key, so every new element fails its schema.
- Nothing is deleted. Renaming back to a name that gives the old key makes the sections read again.
- Field marks (`<key>_<field>`) are not affected. `_fields.js:191` reads only a stored `oKeys`, so such a concept has no marks to lose.

**Where such concepts come from.** The Dictionary's "Create New Concept from the finder" signs the copy with the assistant key and leaves the `json` tag out (`src/lib/conceptHeaderCopy.js`, `COPY_SKIPPED`). So such a copy is one of the instance's own concepts with no `oKeys`. It does carry a slug tag.

ADR graph-operations-first-slice/0103 Decision 6 decided the key moves with a rename. It guards only key collisions (`key-in-use`), not the orphaning above. The owner decides what the Explorer offers here (Owner decision 1).

## Options considered

### Option A: the facts on the page's own read, story 7's card made general, and the holder on the rename's refusal

- **The facts.** `list-concepts` gains an opt-in `identity`, as `counts` and `placement` are opt-in today. Each row then carries `authorAs`, `firmware`, `nameKeyed`, `key`, `slug`, `keyFollowsName` and `slugFollowsName`. Every one is worked out from what the read already holds: `headersByKey` already reads each header's JSON and slug tag.
- **The controls.** The page decides them from those facts with no other call. Refusals the facts can't foresee show in the card, as the design words them (CH300 to CH302).
- **The delete.** Story 7's state machine and card are taken whole, made general by small additions.
- **The rename.** It reuses story 15's name rules, name box and refusal plumbing. `update-concept`'s `key-in-use` gains `holder`.
- **For it.**
  - No extra request on the page.
  - Each fact comes from the operations' own functions.
  - No rule of an operation is copied into a read.
- **Against it.**
  - One read and one write operation change, both additively.
  - `useDeleteWord` is refactored.

### Option B: `describe-concept` gains the facts, read once for a writer

- **What it is.** `describe-concept` gains `authorAs`, `keyFollowsName` and `slugFollowsName`. It already has `firmware`, `key` and `slug`. A writer's view of P5 sends it once.
- **For it.** `describe-concept` is the concept's "definition in one answer".
- **Against it.**
  - A second, heavier read on every writer's view of an own concept. It samples 200 elements' JSON and counts the class thread: 0.06 to 0.13 s on brain-fresh's small graph, unmeasured on a large one.
  - The page would wait on two reads to draw its title row.

### Option C: existing reads only

- **What it is.** `describe-properties` on the header for `author.as`, and `describe-concept` for `firmware`.
- **Against it.**
  - Two extra reads.
  - It still cannot say whether the JSON holds the key. When the stored key equals the name's key, the two cases look alike. So CH281's first form would claim "the concept key stays" for a concept whose key moves. That is dishonest.

### Option D: a dry run on `update-concept`, sent as the reader types

- **What it is.** `update-concept` gains `dryRun`. The form previews the key the operation would give, and `key-in-use` with its holder, before the press.
- **Against it.**
  - The design shows `key-in-use` as a panel after the press, not while typing.
  - A dry run needs the write path's no-lock, no-entry handling for this operation.
  - It still needs another fact source for the controls before the form opens.

### Option E (for the delete alone): story 7's check dry run decides whether "Delete" shows

- **Against it.** The design words `shared-part`, `no-superset` and `too-many-relationships` as panels after the press. So the concept's delete control shows by its facts and not by a check.
- It would also add a dry run, which reads the concept whole, to every writer's view of an own concept.

## Decision

We chose **Option A**. The page's existing read carries every fact the title row needs, at no extra request and from the operations' own functions. Story 7's card is reused, not copied. We trade away two additive operation changes and one refactor of a hook that was just merged, which story 7's suite guards.

### Decision 1: `list-concepts` gains `identity`

**The input.** `identity` (boolean, default false): "Add whose each concept is, whether it is firmware's or kept for its name, its slug and concept key, and whether each follows its singular name."

**What each row gains, with `identity`:**

| Field | From |
|---|---|
| `authorAs` | `assistant`, `owner`, `another` or `none`, by `describe-properties`' rule (Decision 1a) |
| `firmware` | `K.isFirmware(h.uuid)` |
| `nameKeyed` | `nameKeyed(h.names.singular)` from `src/lib/conceptHeaderEdit.js`, the function both operations call |
| `key` | `h.oKey` |
| `slug` | `h.slug` |
| `keyFollowsName` | true when the header's JSON holds no string `conceptHeader.oKeys.singular` |
| `slugFollowsName` | true when the header has no slug tag and its JSON no `oSlugs.singular` |

**1a.** `describe-properties`' `authorOf` moves to `src/operations/reads.js` as `authorAs(pubkey, isPerson)`. Both operations call it. Its answers don't change.

**1b.** `_concepts.js` `headerOf` gains `keyFollowsName` and `slugFollowsName`, worked out by the same branches `derivedOf` takes. A helper `followsOf(json, slugTagValue)` sits beside `derivedOf`. These are internal facts only: `answerOf` and `K.CONCEPT` don't change.

**The cursor's scope** adds `identity`, as it holds `counts` and `placement`. Without `identity`, the answer is unchanged.

**The page** always asks `identity: true`. A reader who may not write gets facts they never see, at no cost.

### Decision 2: who sees which control, before any press

**`explorerChange.conceptControls(role, row)`** gives `{ rename, delete }`:

| The concept | `rename` | `delete` | Why |
|---|---|---|---|
| any, for a reader `canChange('owner-and-admins', role)` refuses | no | no | Principle 1 of the change design |
| no `identity` on the row | no | no | no facts, no controls |
| `firmware` | no | no | both refuse `firmware-concept` |
| `nameKeyed` | no | no | the design (question 6); delete refuses `name-keyed` |
| `authorAs: 'assistant'` | yes | yes | the instance's own |
| `authorAs: 'owner'` | no | yes | `update-concept` refuses `not-own-concept`; `delete-concept` takes it (question 3) |
| `authorAs: 'none'` | no | yes | the same two answers as the owner's key |
| `authorAs: 'another'` | no | no | both refuse it |

- An admin on a protected concept sees both (decision 3). CH47 explains the refusal.
- The controls stand only on P5 (`pageOutcome` is `concept`). P6, a header with no superset, shows neither. The design draws only P5, and `delete-concept` refuses `no-superset` every time.
- `firmware` is checked before `authorAs`, because firmware's concepts carry the assistant's key.

### Decision 3: the head

- **A new file, `ConceptHead.jsx`.** `ConceptPage`'s `concept` branch draws `<ConceptHead>` in place of today's head. It holds:
  - the kind line;
  - a `div.explorer-title-row` holding the `h1`, then `div.explorer-title-controls`;
  - the sentence;
  - then the rename form or the confirm card, never both. Opening one closes the other, dropping anything typed.
- **The controls.** Each is `<button className="explorer-text-control body-small">` with `aria-expanded`. Each carries `explorer-control-open` (story 7's class) while its form or card stands. "Rename {concept}" (CH12) comes first, then story 7's `DeleteControl` with CH13 (Decision 6).
- **The class `.explorer-title-controls`** is new. Searched: it is not in `explorer.css` on this branch, on staging, or in story 15's work. It is the drawing's `.rdc-ctls`, its narrow rule included. `.explorer-title-row` already matches `.rdc-titlerow`, value for value.

### Decision 4: the rename form, `RenameConceptForm.jsx`

**It sits on `ChangeForm`, with these props:**
- `className="explorer-rename-form"`. This takes story 15's `className`;
- title CH280;
- `submitLabel` from CH282, and `busyLabel` CH32[0];
- two new optional props on `ChangeForm`:
  - `titleAs` and `titleClassName`. The drawing's title is an `h2` with `h4` (`#rdc-form-t`), not the `h3` story 15 gives the shared form;
  - `submitDisabled`, which disables the filled button alone (decision 45). `locked` disables "Cancel" too.
- Every existing caller passes none of them, so nothing changes for them.

**Its look** is the drawing's `.rdc-place.rdc-form`. `.explorer-rename-form` is new (searched as above). It turns the shared box into the card that `explorer-confirm-card` already is, with the form's own gap. The inputs take story 15's shared input rule.

**The rows.**
- Name: X127[0] with CH16, filled with `row.names.singular`.
- Plural: CH144 with CH16, filled with `row.names.plural`.
- The key line, CH281, under Plural. Plural names it through `aria-describedby`.
- Each row is drawn as story 15 draws its rows: `explorer-change-row`, `explorer-field-label`, `explorer-input`, and `explorer-field-note` for the line.
- Focus goes to Name when the form opens. Cancel closes it and returns focus to "Rename {concept}".

**What differs** comes from **`explorerChange.renameDiff(names, typed)`**. Each typed value is cleaned with `CN.cleanName` and lowercased, as `update-concept` stores names (`deriveAllNames(...).oNames`). It returns `{ name, plural }` booleans.

**`explorerChange.renameLabel(concept, typed, diff, WORDS)`** gives CH282:
- form 0 when Name differs;
- form 1 when only Plural differs;
- form 2 when neither does, with the button disabled.

**`explorerChange.keyLine(facts, concept, typed, preview, WORDS)`** gives CH281. `preview` is `conceptNames.previewOf(typed.name)`, which the page computes: `explorerChange.js` stays free of requires. Checked: `previewOf`'s key and slug equal what `update-concept` derives for a new name, case aside (`Dog House`, `iPhone`, `C++`, `Ångström unit`, `DNA test`). The forms:

| The facts | CH281's form |
|---|---|
| `keyFollowsName` false | the first form |
| `keyFollowsName` true, and Name not differing, or giving the same key | the second form |
| `keyFollowsName` true, a new key, `slugFollowsName` false | the third form, `{key}` to `preview.key` |
| `keyFollowsName` true, a new key, `slugFollowsName` true | the fourth form, with `preview.slug` |

- The key and the slug are drawn in mono.
- A row with `slugFollowsName` true and `keyFollowsName` false has no honest form: the first would say the slug stays. That is a words gap (Owner decision 2).
- Owner decision 1 may replace the last three rows of this table.

**What is sent.** `update-concept` `{ concept, name, plural }`, each as typed. Both are always sent. An unchanged singular passes `name-keyed`, and an unchanged plural changes nothing.

**Before any call.** A Name or a Plural empty once trimmed stands its line with no call, as story 15's `noName` path does: CH154[0] under Name, CH287 under Plural.

### Decision 5: the name box in the rename form

- **The read.** `useNameLookup(null, typed, onReadStatus, { of: 'concepts' })`, story 15's form. It is read only while the cleaned Name differs from the concept's own singular, case aside.
- **The model: `explorerChange.renameBox(answer, { typed, self }, WORDS)`.** It returns `nameBox`'s shape, so `NameTaken` draws it as it stands:
  - the rows are the matches, leaving out the one whose tapestryKey is `self`;
  - `repeat` is ignored: a rename is not a new node, and a repeat with another name is not a name match;
  - `first` is CH283's form for one or for more, with `{n}` the count of those rows;
  - each row is `conceptLine` with CH149's "Open the concept {name}";
  - `taken` is false and `newRow` null. `submitShown` stays true: the box blocks nothing (decision 46).
- **Null** when no other concept matches.
- **The look** is story 15's (`.explorer-name-taken*`), which is the drawing's `.rdc-box` and `.rdc-row`.

### Decision 6: what the rename's answer does

- **`useChange('/api/tapestry/graph/update-concept')`.** While it is out, every control is disabled and the button reads CH32[0].
- **`updated`.**
  1. The form closes.
  2. `ConceptPage` puts the answer's `concept.names` and `concept.key` into its row at once, so the title, the controls and the trail read the new names even when the re-read fails (ADR 0006 Decision 5's rule).
  3. Then it reads `list-concepts` again quietly. The head stays drawn, and the outcome never goes back to `reading`.
  4. It raises `version`. `<Outlet key={version} …/>` remounts the tab in view, so the Overview's "Names" row and the Core nodes tab read the graph again.
  5. The toast is `explorerChange.renameToast(data, old, WORDS)`. It gives CH284's form 0 when `changed` holds `name`, else form 1, then " " and CH285 when `letterOutOfDate`. It carries "See the change" from `link({ node: data.change.id })`, and "Close" named by CH153.
  6. Focus returns to "Rename {concept}".
- **`unchanged`.** The form closes, and CH286 shows with "Close" alone and `tick: false` (Owner decision 3). Focus returns to the control.
- **Refused** (`explorerChange.renameRefusalPlace(answer)`). Everything typed stays. Each press clears the earlier panel and lines first.
  - **`bad-name`** goes under `answer.input`. The line is CH287 for an empty plural, else story 15's `badNameLine(input, CN.nameReason(CN.cleanName(sent[input])), n, WORDS)`. The input gets `explorer-input-invalid` and `aria-invalid`, the line comes first in its `aria-describedby`, and focus goes to it.
  - **`name-keyed`**: CH288 under Name, in the same way.
  - **`key-in-use`**: `ChangeFailure` titled CH289[0]. Its sentence is CH289[1] with `{holder}` (`answer.holder.name`) and `{key}` (`answer.holder.key`, mono), or CH289[2] with `{key}` from `preview.key` when no holder came. No control. Focus goes to Name.
  - **`unknown-concept`** (404, which `answerOf` gives as `refused`): `ChangeFailure` titled CH290[0], with CH290[1], and CH291 as a text control. CH291 links to `conceptsPath(graphKey)`. The inputs and the filled button are disabled, and focus goes to CH291.
  - **`held`**: CH47, with `{concept}` the concept's singular.
  - **`unreached`**: CH52 with "Try again", which sends the same inputs.
  - **Any other**: CH43, CH54, and CH53 opening the code.
- **`ChangeFailure`** gains `action` (a node, default null), drawn after a given `sentence`. Its `sentence` (story 15) must accept a node, so a key stands in mono. If story 15 builds it as a string, this story widens it.

### Decision 7: `key-in-use` on a rename names its holder

- `update-concept` throws `refusal(K.RENAME_KEY_IN_USE.code, held.message, { input: 'name', holder })`. `holder` is built exactly as ADR 0015 Decision 4 builds create-concept's: `{ tapestryKey: held.concept.key, name: held.concept.names.singular || held.concept.name, key: held.concept.oKey }`.
- If story 15 builds it inline, this story factors one `K.holderOf(held)` and calls it from both operations.
- The message, the status and the `input` don't change. `refusal.js` (story 15) already copies `holder`, and `openapi.js` already documents it.
- `update-concept`'s description gains one sentence on `holder`. The `K.RENAME_KEY_IN_USE` `when` already says it names the holder.

### Decision 8: the delete, story 7's pieces made general

**Taken from story 7 as they stand:**
- the card's frame in `ConfirmDelete.jsx`: CH55 as an `h2` with `titleRef`, `Bars` while the dry run reads, CH56, the `.explorer-confirm-list` list, CH57, CH58, CH59 as the primary `Button`, CH60, and Esc to keep;
- the failure in the card's place: `ChangeFailure` titled CH50[0], inside `.explorer-confirm-place`;
- the relationship rows and the tags row (`Row` and `End`, with `SquareTag` for a tag end);
- `deleteOutcome` for `confirm`, `held`, `unreached`, `refused` and `gate`;
- `answerOf`'s `held.concepts`;
- `show(toast, { path })`;
- the classes `explorer-delete-control`, `explorer-control-open`, `explorer-confirm-card`, `explorer-confirm-list` and `explorer-confirm-actions`.

**The state machine moves into `useConfirmDelete.js`** (new). It is taken out of `useDeleteWord.js` unchanged:
- open, press, keep and close;
- one dry run out at a time (`dryOut`), and one delete (`delOut`);
- stale answers dropped by `run`;
- focus to the title, the place and the control;
- an answer after unmount.

It takes `{ path, input, outcomeOf, shown, after, onReadStatus }`. `useDeleteWord` keeps its check dry run, its `after`, `heldConcept` and its return shape, and calls it. **Guard:** `test/tapestry-explorer-delete-node.test.js` and the wiring suite pass untouched.

**Added to `ConfirmDelete.jsx`:**

*As built (review 2, 2026-12-15):* merging staging brought sets (story 9), which had already made `ConfirmDelete` general under other names. The code uses those: `DeleteControl` takes `words` (for `label`), `ConfirmDelete` takes `listRows` (for `rows`) and `blockedLines` (for `blocked`). `refusedSentence` keeps its name. The story's Deviations record it.
- `DeleteControl` gains `label` (default CH14 filled with `name`). The concept passes CH13.
- `Row` gains `kind: 'node'`. That is one `li.body-small` reading CH292: `{role}: {name}`. A node with no name shows its key cut to 8 in mono, as `End` does. No name in it is a link.
- `ConfirmDelete` gains:
  - `rows` (default `deleteRows(outcome.data)`);
  - `blocked`, a node drawn in the blocked panel in place of the CH137 row;
  - `refusedSentence`, handed to `ChangeFailure` as `sentence`.
- Story 7's word page passes none of them, so it doesn't change.

**`useDeleteConcept.js`** (new) calls `useConfirmDelete` with:
- `path`: `/api/tapestry/graph/delete-concept`;
- `input`: `{ concept: key }`, the dry run adding `dryRun: true`;
- `outcomeOf`: `conceptDeleteOutcome`;
- `shown`: `conceptControls(...).delete`.

**`explorerChange.conceptDeleteOutcome(answer)`** is `deleteOutcome`, except:
- `blocked` gives `{ kind: 'blocked', reasons }`, every reason in the answer's order;
- `deleted` gives `{ kind: 'deleted', letters: letters.length > 0, change }`;
- `already-gone` gives `{ kind: 'gone' }`.

**`explorerChange.conceptDeleteRows(data)`** gives `{ rows, more }` in decision 47's order:
1. **The core nodes.** A node row for each of `data.nodes` whose role is superset, `jsonSchema`, `primaryProperty`, `properties`, `propertyTreeGraph`, `conceptGraph` or `coreNodesGraph`, in that order. A doubled role gives two rows, in answer order; a missing one gives none. The header has no row: CH56 already names it.
2. **The relationships.** One row for each of `data.relationships`, in answer order, as `deleteRows` builds one. The near end is the part `from` or `to` names, by its name from `data.nodes`, the header's being the concept's name. A tag's near end is its type, as on a word.
3. **The properties.** A node row for each `property`, in answer order.
4. **The tags.** CH142 with `data.counts.tags`, when more than 0.
5. **Past 10 rows,** `more` counts the rest (CH57).

The roles' words are CH292's list. The node's name is the dry run's `name`, the one the Core nodes tab reads from the same node.

### Decision 9: blocked

**`explorerChange.conceptBlockedRows(reasons, concept, WORDS)`** gives one row per reason: `{ template, values, first, control }`.

| `kind` | Row | `control` |
|---|---|---|
| `elements` | CH293[0], `{count}` from X94[2] or W6[2] | `elements`, CH294[0] |
| `sets` | CH293[1], `{count}` from X94[0] or W6[0] | `sets`, CH294[1] |
| `concepts` | CH293[2], `{count}` in concepts (a words gap) | none |
| `enumerates` | CH295[0] | none |
| `field-value` | CH295[1] | none |
| `listed` | CH295[2] | none |
| `shared-definition` | CH295[3] | none |
| `not-checked` | CH295[4] | none |
| `letters` | CH124 | none |
| `links` | CH296 | none |

- **`first`** is the reason's first node for a count of one, else its first two, joined by " and ". This is story 7's `blockedFills` rule (ADR 0007 Decision 4). Each node is a link to its page, `link({ node: tapestryKey }, { name })`.
- For `concepts`, the dry run names each other concept's superset, not the concept. The row names the superset as the dry run does.
- **A count of one** takes the singular form the words file states as a rule for CH293 and CH295. Those forms are not yet verbatim strings (Owner decision 2).

**`ConceptBlocked.jsx`** (new) draws the rows into `ConfirmDelete`'s `blocked`. Each row is an `li` holding the sentence, filled with `within`/`fill` so `{first}` holds the links and `**…**` is bold. Where there is a control, it follows: `link({ concept: key, tab: 'elements' | 'sets' })`. The list is `ul.explorer-blocked-reasons` (new; searched as above). It is the drawing's `.rdc-reasons`, its narrow rule included. The panel is story 7's `explorer-failure explorer-change-failure`, `role="alert"`, with CH50's title and sentence, focus on it, and no delete button.

### Decision 10: deleted, already gone, refused

- **`deleted`.** `after`:
  - builds `to = conceptsPath(graphKey)` (`@tapestry/explorerAddress`), the Concepts page of the graph in view;
  - calls `show(toast, { path: to })` with CH297, then " " and CH298 when `letters`, `values: { concept }`, "See the change" from `link({ node: change.id })`, and "Close" named by CH153;
  - then calls `navigate(to, { state: { focus: 'concepts-head' } })`.
- **`gone`.** The same move, with CH299, "Close" alone and `tick: false` (Owner decision 3).
- **Focus.** `ConceptsTable.jsx` and `TapestryConceptsTable.jsx` give their head `tabIndex={-1}` and a ref. On `location.state.focus === 'concepts-head'` they focus it once per `location.key`, as `ElementsTable` does for `elements-head`.
- **Refused.** `ChangeFailure` in the card's place, titled CH50[0], with `refusedSentence` by code:
  - `shared-part`: CH300;
  - `no-superset`: CH301;
  - `too-many-relationships`: CH302;
  - none for any other, which gives CH54 with CH53.

  `held` is CH47 with the concept's own name. `unreached` is CH52 with "Try again", which repeats the last call.

### Decision 11: the words

`src/lib/explorerWords.js` gains these rows, quoted from the words file: CH12, CH13, CH124, and CH280 to CH302. CH281 and CH283 to CH296 that have several forms are arrays, in the words file's order. CH50, CH55 to CH60 and CH142 come with staging, and CH144 to CH158 with story 15.

### Decision 12: looks

The drawing is the reference. The Implementer builds to `RenameDeleteConcept.dc.html`'s CSS:
- `.rdc-titlerow`, `.rdc-ctls`, `.rdc-open`;
- `.rdc-place`, `.rdc-form`, `.rdc-confirm`, `.rdc-group`, `.rdc-line`;
- `.rdc-box`, `.rdc-row`, `.rdc-list`;
- `.rdc-panel`, `.rdc-reasons`;
- its `@media (max-width: 1023px)` block, the Explorer's narrow rule.

The Implementer compares each of the eleven states in Light, Dark and at 760 px before handing over.

| Shared class | Drawing |
|---|---|
| `.explorer-title-row` | `.rdc-titlerow` |
| `.explorer-control-open` | `.rdc-open` |
| `.explorer-confirm-card` | `.rdc-place.rdc-confirm` |
| `.explorer-confirm-list` | `.rdc-list` |
| `.explorer-failure` | `.rdc-panel` |
| `.explorer-name-taken*` (story 15) | `.rdc-box`, `.rdc-row` |
| new `.explorer-title-controls` | `.rdc-ctls` |
| new `.explorer-rename-form` | `.rdc-place.rdc-form` |
| new `.explorer-blocked-reasons` | `.rdc-reasons` |

No motion. No new token. Nothing is red but a failure panel.

## Consequences

**What this enables.**
- The CLI and agents get `graph list-concepts --identity`: whose a concept is, and whether a rename moves its key, before they try one.
- `update-concept`'s `key-in-use` names its holder.
- Deleting a set (A12.11) can take `useConfirmDelete`, the node row, `rows`, `blocked` and `refusedSentence` as they are.

**What it costs.**
- No extra request on the concept page.
- A delete sends one dry run, then the delete.
- A rename sends one write and one quiet re-read.

**What it constrains.**
- `useDeleteWord`'s behaviour is pinned by story 7's suite, which must pass untouched.
- A test that deep-compares a `list-concepts` row asked with `identity`, or an `update-concept` `key-in-use` body, must allow the new fields.

**Debt.**
- The confirm list is capped at 10 rows (decision 47). On a real concept, the dry run's `relationships` likely holds each core node's membership in firmware's concepts, and each tag's references. So a reader may see the seven core nodes, three relationships and "and {n} more". Unverified: no dry run was sent (see below). The drawing shows one relationship.
- The `concepts` blocked row names supersets, not concepts.
- P6 (a header with no superset) offers no rename.

**Firmware reinstall required?** No. No concept definition changes.

### What the owner decides

1. **A concept whose JSON holds no concept key** (question 4: the rename orphans its elements' sections).
   - **Recommended (a):** offer only the plural there. The Name input is not offered, and one line says why. That needs a line of words from the reserved CH303 to CH309. Also queue a graph-operations story so that `update-concept` writes the old `oKeys` into the header's JSON on a rename, so a concept key never moves. When that ships, the Explorer can offer the whole rename everywhere.
   - **(b):** offer the rename as designed, with CH281's warning. The reader then loses their elements' fields from view and breaks the JSON Schema's wrapping, and nothing in the words says so.
   - **(c):** hold this story until the server fix.
2. **Words gaps, for the designer before Phase 3.** The words test holds every string the Explorer draws to the words file, so these need verbatim rows:
   - the singular forms CH293 and CH295 state only as a rule;
   - CH296 for one relationship;
   - a count of concepts ("1 concept", "{n} concepts") for CH293's third form;
   - a CH281 form for a slug that follows the name while the key does not.
   
   Recommended: add them as further forms of those ids.
3. **No tick on the two "Nothing changed" toasts here** (CH286, CH299). Recommended: no tick, by story 15's owner decision 3, which is the later rule. Story 7's CH140 draws one. The alternative is a tick, matching story 7.

## Implementation notes

**Preparation.** Merge story 15 (`A12.6-make-a-concept`) into staging first. Then merge `nousclawds4/staging` into `A12.13-rename-and-delete-a-concept`, which brings #485 and story 15, before Phase 3. If story 15 merges late, Phase 3 waits: the name box, `holder`, `answerOf`'s `input` and `holder`, `ChangeFailure`'s `sentence` and `previewOf` are all its. Only `staging` serves the Explorer.

**Server.**
- `src/operations/reads.js`: `authorAs` (moved from `describe-properties.js`, which then calls it).
- `src/operations/catalog/graph/_concepts.js`: `followsOf`; `headerOf`'s two facts; `holderOf` if story 15 left it inline.
- `src/operations/catalog/graph/list-concepts.js`:
  - the `identity` input and its description;
  - the cursor's scope;
  - the row's seven fields, as optional properties of its row schema;
  - its description's row paragraph.
- `src/operations/catalog/graph/update-concept.js`: `holder` on `key-in-use`, and its description's sentence.
- `docs/GRAPH_OPERATIONS_CATALOG.md`: the `list-concepts` and `update-concept` rows. The counts don't change.

**Shared rules** (`src/lib/explorerChange.js`, still with no requires), listed in its header under story #11:
- `conceptControls`, `renameDiff`, `renameLabel`, `keyLine`, `renameBox`, `renameToast`, `renameRefusalPlace`;
- `conceptDeleteOutcome`, `conceptDeleteRows`, `conceptBlockedRows`.

**Words:** `src/lib/explorerWords.js` (Decision 11).

**Page** (`ui/src/pages/explorer/`):
- new: `ConceptHead.jsx`, `RenameConceptForm.jsx`, `ConceptBlocked.jsx`, `useConfirmDelete.js`, `useDeleteConcept.js`;
- changed:
  - `ConceptPage.jsx`: `identity`, the quiet re-read, `version`, the patched row, `ConceptHead`;
  - `useDeleteWord.js`: it calls `useConfirmDelete`;
  - `ConfirmDelete.jsx`: `label`, the node row, `rows`, `blocked`, `refusedSentence`;
  - `ChangeForm.jsx`: `titleAs`, `titleClassName`, `submitDisabled`;
  - `ChangeFailure.jsx`: `action`, and a node `sentence`;
  - `ConceptsTable.jsx` and `TapestryConceptsTable.jsx`: the head's focus;
  - `explorer.css`: the three new classes (Decision 12).

**Tests** belong to Phase 3. The Tester will want:
- **`list-concepts` with `identity`:**
  - each `authorAs`;
  - firmware;
  - name-keyed;
  - a header with no `oKeys` and one with no slug tag;
  - answers without `identity` unchanged;
  - the cursor scoped by it.
- **`update-concept`:** `holder` on a rename's `key-in-use`.
- **Lib tests:**
  - each new function, `conceptControls`' table row by row, and `keyLine`'s forms against `update-concept`'s answers;
  - `conceptDeleteRows`' order with doubled and missing roles;
  - `conceptBlockedRows` for each kind;
  - the words check.
- **A page suite:** the ten drawn states, focus, mutual exclusion of the form and the card, the toast surviving the move, and the controls for each kind of concept.
- **Story 7's suite untouched**, and `test/tapestry-explorer-wiring.test.js` S4 gaining `update-concept` and `delete-concept` through `useChange.js`.

## Out of scope

- The description (question 2), the slug, renaming a set or a property.
- Clearing a block from the card, and `withLinks` (decision 19).
- Undo.
- Sending a new letter.
- Any change to a firmware concept, another author's, or a name-keyed one.
- A sentence on a title row with no controls (question 6).
- Changing `update-concept` so a key never moves (Owner decision 1's follow-up).
