# ADR 0004: The load-bearing confirm and "Restore firmware's version" in the Explorer

**Status:** Accepted (by the owner, 2026-12-21, with 5c as the membership's way back); Amendment 1 ratified at the test gate (David, 2026-12-21: "Approve the tests")
**Date:** 2026-12-21
**Story:** `engineering-team/stories/firmware-safety-switch/4-load-bearing-confirm-and-restore.md`

## Context

Story 4 (Loom A12.15.d) is the epic's last. With safety off, the Explorer asks before a change firmware's code relies on, and then makes it. The owner can put firmware's version of a changed node back, with safety on or off, and can bring back a firmware membership they moved or took out.

The story's acceptance criteria, in short:
- **AC-1, AC-2:** a load-bearing delete (one of the concepts firmware's code looks up by name, one of its relationship types, the fields set, the general-purpose relays set) shows a block on what stops working, and "Delete {name} anyway" deletes.
- **AC-3, AC-4:** saving a change to a relationship type's slug, alias or category shows a card first, and "Change the {field} anyway" saves.
- **AC-5, AC-6:** nothing else asks; with safety on nothing changes from story 3.
- **AC-7 to AC-10:** "Restore firmware's version…" for the owner, on a firmware node story 1's stop would list; its confirm, its toast, its refusal.
- **AC-11:** a moved or taken-out firmware membership can be brought back, the way this ADR chooses. The owner settles that at this gate (the story's open question 3).
- **AC-12:** words, keyboard and looks.

The owner decided the story's questions on 2026-12-21: the restore stands on each node's own page, one node at a time; a design addition after this ADR words the edit card for several fields and the membership's way back (from CH354 to CH359); this ADR picks the way back.

### Concepts

The local Concept Graph shows relationship type as a firmware concept header, `39998:<SBA>:relationship-type` (`/api/concept-graph/summaries`). This story changes no concept, schema or firmware file.

### What the code holds today (staging d56c556f3)

**The load-bearing refusal** (story 2, ADR 0002 § 3). `FS.loadBearing(message)` (`src/operations/catalog/graph/_firmwareSafety.js:125-127`) refuses with `load-bearing`, 409, extras `{ input: 'acceptBreaking' }` and words only. It is thrown at:
- `delete-concept.js:128`, `delete-node.js:214` and `delete-set.js:106`, on the dry run as on the delete;
- `update-node.js:321`, where `FS.typeBreaks(section, fields)` (`_firmwareSafety.js:103-110`) names only the **first** of slug, alias and category that would change;
- `update-concept.js:93`, for a slug change the Explorer never sends (its rename sends names only).

`acceptBreaking: true` skips the check, and nothing in the answer then says the change was load-bearing.

**The Explorer's deletes.** The concept page and a word's page share `useConfirmDelete` (`ui/src/pages/explorer/useConfirmDelete.js`). The Sets tab has its own copy of the same rule (`SetsTable.jsx:168-190`). Each press sends one dry run, under the rule review rounds 10 to 12 of story 3 settled:
- a press made while an earlier dry run is out waits for it, drops its answer, then sends its own;
- it takes the toast away as it is pressed;
- it sends nothing once its page has gone.

A word's page also sends a dry run to decide whether "Delete {name}…" shows (`useDeleteWord.js:87`, `deleteShown`, `explorerChange.js:652-656`). Story 3 made a `load-bearing` refusal show the control, so the press shows that refusal as CH54 under the card's title.

**The Explorer's edit form** (`EditWordFields.jsx`). One save sends one update-node (`:157-178`). It already re-sends the last body with one input added: "Save anyway" sends `{ ...last, tolerate: true }` (`:179`). A refusal shows `ChangeFailure` in the form's panel place (`:186-213`).

**Seed-firmware** (`src/operations/catalog/lifecycle/seed-firmware.js`, owner-only, POST `/api/tapestry/lifecycle/seed-firmware`):
- It runs inline, takes the lifecycle lock (which the deploy-safety answer reads as an install), and runs no guard, so it works with safety on or off.
- `take` (`:87`) names kept **nodes** to bring in line; `takeAll` (`:88`) brings every kept node and relationship in line (`_seed.js:315-452`).
- A take run is still a whole run. It also adds any firmware node the graph lacks (a deleted one comes back, decision 6) and brings in line anything not kept. A kept relationship stays out unless `takeAll` (`_seed.js:420-430`).

**Story 1's read of the edits** (`readFirmwareEdits` in `src/operations/catalog/lifecycle/_edits.js:163-188`; no operation calls it but the reinstall route):
- It builds the plan seed-firmware would make, then counts the change entries that name a kept node or relationship.
- It answers `{ count, nodes, relationships, first, more }`. A node item is `{ kind: 'node', address, tapestryKey, name, differs, last }`, a relationship item `{ kind: 'relationship', type, from: { address, tapestryKey }, to: { … }, differs: 'missing' | 'properties', last }`.
- On david.tapestry.ninja, with 6,487 change entries, the scan the read makes answered in 385 ms, network included (measured 2026-12-21, read only).

**How a membership leaves firmware's set.**
- **move-element** (`move-element.js:1-12`) takes the link out of `from` and MERGEs one into `to` (`_elements.js:427-436`, a plain `HAS_ELEMENT`). Firmware's link is then kept as missing. The new link is the instance's own, which seed-firmware counts as `others` and never touches.
- **remove-from-concept** (`remove-from-concept.js:1-17`) takes the links out and takes the concept's section out of the element's JSON. Both the membership and the node are then edits.

So `take` or `takeAll` on a moved membership brings firmware's link back, and leaves the instance's own: **the element ends up in both sets.** Neither way back the story names undoes a move by itself.

## Options considered

Five choices. Each lists the chosen way first.

### 1. How a load-bearing delete reaches the card

- **1a (chosen): the dry runs accept, and the answer says it is load-bearing.**
  - The press's dry run, and a word's page's check, send `acceptBreaking: true`. A dry run writes nothing, so accepting in it commits to nothing.
  - delete-concept, delete-node and delete-set, given `acceptBreaking: true`, answer as today and add `loadBearing`, naming the case, when the delete is load-bearing. The card shows the block.
  - The delete itself sends `acceptBreaking: true` only when the dry run named `loadBearing`.
  - Still one dry run per press, so the press rule stands as it is.
- **1b: the refusal names the case, then a second dry run lists.** The dry run is refused as today, its refusal carrying the case, and the Explorer sends a second dry run with `acceptBreaking: true` for the list (the guide's "For Architecture" note). That is two requests per press inside the press rule that took three review rounds to settle, and each new request is a new race.
- **1c: the Explorer works the case out itself.** A concept delete is one case and a node's another, but the fields and relays sets are known only by their addresses under the assistant's key. That would copy the server's list into the Explorer, where it could drift.

### 2. How a load-bearing edit reaches the card

- **2a (chosen): save first; the refusal decides.** The save sends update-node as today. A `load-bearing` refusal shows the card in the panel's place. "Change the {field} anyway" re-sends the last body with `acceptBreaking: true`, as "Save anyway" re-sends with `tolerate`. The refusal names every field that would change, `fields`, in the order slug, alias, category. The card takes the old values from the page's read and the new ones from the body it sent.
- **2b: predict before sending.** The Explorer would need the 14 types and the three fields, and would duplicate update-node's check.

### 3. How the Explorer knows a node or membership was changed

- **3a (chosen): a new owner-only read, `lifecycle firmware-edits`.** It wraps `readFirmwareEdits`. Given `node`, it answers that node's item and its membership items (the relationships into it). Each end of a relationship carries its name, and the answer also gives `wouldAdd`, below. A word's page calls it once, for the owner, on firmware's nodes only.
- **3b: a fact on describe-node.** Every describe-node, for every reader, would build seed-firmware's plan.
- **3c: the reinstall route's dry run.** An install route, not a graph read. It lists 20 items across the graph, and it is not shaped for one node.

### 4. What "Restore" runs

- **4a (chosen): seed-firmware with `take`.** POST `lifecycle seed-firmware` `{ take: [<the node's tapestryKey>] }`, as the spec says.
  - It is a whole run, so it also puts back any firmware item deleted here, which decision 6 already says the next install does.
  - The read's `wouldAdd` counts the nodes the run would add, and the confirm says so when it is more than none (a line from the design addition).
- **4b: a narrow restore that writes only what it names.** The installed-firmware record would then be patched from the last listing instead of rebuilt from the plan. That is a second way of writing the record every install reads, for a side effect decision 6 already accepts.

### 5. A membership's way back (the owner's call at this gate)

- **5a: a `take` for one relationship (the story's first way).** A per-membership "Restore" control. It brings back a taken-out membership exactly. For a moved one, it leaves the element in both sets.
- **5b: `takeAll` behind a confirm that lists everything (the story's second way).** It has the same result for a moved membership, and it also undoes every other change to firmware's nodes and memberships at once.
- **5c (recommended): undo each the way it was made.**
  - **A moved membership** is moved back. The element still sits in the concept firmware puts it in, in another of its sets or under its superset. For the owner, "Move it back to {set}" (words from the design addition) runs move-element from where the element sits to firmware's set: the exact inverse of the move, in one write. It shows exactly when list-element-moves offers that move, so it follows the move's own refusals, with safety on or off.
  - **A taken-out membership** comes back with the node. A take-out also took the concept's section out of the element's JSON, so the element's node is changed and shows "Restore firmware's version…". That restore brings back the node and its memberships in the concepts it has left, in one seed-firmware run. Seed-firmware gains the story's per-relationship take for this, as a new input `takeRelationships`.

## Decision

1a, 2a, 3a, 4a and 5c. The owner confirmed 5c at the Architecture gate on 2026-12-21. The reasons:

- **One dry run per press (1a).** The card learns everything from the dry run it already sends, so the press rule from story 3 keeps its one request per press. An agent's dry run with `acceptBreaking` also learns what it is accepting.
- **The server stays the judge (1a, 2a).** Which changes are load-bearing lives in one place, story 2's checks. The Explorer reads their answer.
- **The read follows principle 3 (3a).** Edited-ness is worked out when the owner looks, from the change entries and seed-firmware's plan, never stored. It costs one plan and one scan per firmware node's page, for the owner only.
- **Restore is the spec's `take` (4a).** It adds no second install path. What it adds besides the node is what decision 6 already says, and the confirm says so.
- **5c.** Each kind of membership edit goes back exactly. Neither of the story's two ways can do that for a move, which is the change the owner makes most (rearranging relationship type). What 5c trades: two controls instead of one, and the new seed-firmware input still lands for the take-out case.

## Consequences

- **What this enables.** The owner and admins make a load-bearing change from the Explorer, knowing what stops working. The owner undoes any change to one of firmware's nodes or memberships from the node's page, with safety on or off. Agents gain `loadBearing` on load-bearing deletes, `fields` on update-node's refusal, the `lifecycle firmware-edits` read, and `takeRelationships`.
- **What it constrains.** A restore is a seed-firmware run. It takes the lifecycle lock for its length (the deploy-safety answer reports it as an install), runs rules check over firmware's nodes, and is refused `busy` while another lifecycle run holds the lock. The Explorer shows that as CH54 with its code.
- **New operation.** `lifecycle firmware-edits` joins the catalog. The operations catalog's counts, its docs, the API reference and the agents' docs list it (check `catalog-counts` after the merge from staging).
- **The words.** The design addition after this ADR words:
  - AC-3's card for several fields;
  - "Move it back to {set}", with where it stands and its toast;
  - the restore confirm's line when memberships come back with the node;
  - its line when `wouldAdd` is more than none.

  It draws from CH354 to CH359, and the owner approves it before the tests take its words.
- **Follow-ups.** None planned. If a firmware node's page shows the read's cost, the measured time goes in the review, and caching it would be a later story under principle 3's "measure first".
- **Firmware reinstall required?** No. No concept, schema or firmware file changes.

## Implementation notes

**Server**

- **`src/operations/catalog/graph/_firmwareSafety.js`.**
  - `loadBearing(message, facts)` adds `facts` to the refusal's extras beside `input: 'acceptBreaking'`: `{ loadBearing: <case> }`, and for update-node also `fields`.
  - `typeBreaks` returns every field that would change, in the order slug, alias, category, with words for each. The refusal's message names them all.
  - `loadBearingSet(address)` returns `{ case, words }`.
  - The cases: `concept` (one of the concepts firmware's code looks up by name), `relationship-type`, `fields-set`, `relays-set`, and for update-concept `concept-slug`.
- **delete-concept, delete-node and delete-set.** Where the check refuses today, it refuses as today without `acceptBreaking`, adding `loadBearing` to the refusal. With `acceptBreaking: true`, it goes on and the answer gains `loadBearing: <case>`: on `would-delete` (the dry run) and on `deleted`. Each operation's result schema documents the field. Nothing else in any answer changes. In particular, no answer says anything about safety (ADR 0002 Decision 5).
- **update-node and update-concept.** Their refusals gain `loadBearing` (and `fields` for update-node), from the same check.
- **`src/operations/catalog/lifecycle/firmware-edits.js` (new).**
  - `group: 'lifecycle'`, `name: 'firmware-edits'`, `kind: 'read'`, `access: 'owner-only'`.
  - Inputs: `node` (optional, a tapestryKey or address), `first` (optional).
  - It calls `readFirmwareEdits` with every item, then keeps, when `node` is given, the node's own item and the relationships whose `to` is that node.
  - Each relationship end gains `name`, from the state the read already holds. The answer gains `wouldAdd`: how many nodes the same plan gives `added`.
  - `_edits.js` gains what this needs (the names, the count, a way to ask for every item), and **the reinstall route's answer stays as story 1 set it**.
- **seed-firmware.**
  - A new input, `takeRelationships`: up to 500 of `{ type, from, to }`, each end a tapestryKey or address of a firmware node, `type` the relationship's type as the answer's `relationships` give it.
  - `plan(target, state, { take, takeRelationships, takeAll })` brings a named kept relationship in line: `added` when it is missing, `changed` when its properties differ. That is where `_seed.js:420-430` tests `all` today.
  - A ref that names no relationship of the firmware is refused `not-firmware` with `input: 'takeRelationships'`, and nothing is written.
  - The answer and the note are unchanged.
- **Docs.** `docs/GRAPH_OPERATIONS_CATALOG.md` (the new read, the new input, the three answers' `loadBearing`, the refusals' facts), the API reference, and the agents' docs, where story 2 put the switch.

**Explorer**

- **`src/lib/explorerChange.js`.**
  - `deleteOutcome` and `conceptDeleteOutcome` pass `loadBearing` through on `confirm`.
  - A new helper gives the block, CH342 then CH343 by case, and the button's words (CH344 in place of CH59).
  - `deleteShown`'s `load-bearing` branch goes, since the check now accepts.
  - New helpers say:
    - whether the restore shows (the owner, a firmware node, the read lists its node item);
    - what the restore sends (the node's key, plus `takeRelationships` for each missing membership into a concept the element is no longer in);
    - what the restore's answer means (restored, refused, unreached);
    - which moves back to offer: each missing membership into a concept the element still sits in, as `{ concept, from: where it sits, to: firmware's set }`.
  - The words go in `src/lib/explorerWords.js`. A new helper file under `src/lib/` would need its entry in `ui/vite.config.js`'s include list, so these stay in `explorerChange.js`.
- **`useConfirmDelete.js` and `SetsTable.jsx`.**
  - The press's dry run sends `acceptBreaking: true`.
  - The confirm sends `acceptBreaking: true` when the outcome names `loadBearing`.
  - The press rule is untouched: still one dry run per press.
- **`useDeleteWord.js`.** The check sends `acceptBreaking: true`.
- **`ConfirmDelete.jsx`.** With `outcome.loadBearing`, the block stands under the title, in `body-small`, 12 px apart, then the list, CH341 and CH58, and the filled button reads CH344. No red.
- **`EditWordFields.jsx`.**
  - A `load-bearing` refusal shows the card at the top of the form, in place of `ChangeFailure`: CH345's title (which takes focus), its sentence for each field in the refusal's `fields`, and CH346 and CH347. For more than one field, the words come from the design addition.
  - "Change … anyway" sends `{ ...last.current, acceptBreaking: true }`.
  - "Keep editing" closes the card, keeps the form's values, and puts focus back in the form.
- **A word's page (`WordPage.jsx`).**
  - For the owner, on a firmware node, a hook reads `lifecycle firmware-edits` `{ node }` after the page's own read, and again after a restore, a save or a move.
  - Its answer drives "Restore firmware's version…" (CH348) in the head's title row, before `DeleteControl`.
  - The restore card (CH349 to CH352, the design addition's lines) opens in place under the title row. Opening it closes the delete card, and opening the delete card closes it.
  - The restore sends seed-firmware through `useChange`. A success:
    - shows CH353 with "Close" (CH64);
    - closes the card and reads the page and the edits again;
    - moves focus to the page's title.
  - A refusal shows CH43 with CH52 and X33 when unreached, or CH54 with CH53.
- **The move back.** It stands where the design addition puts it. It calls move-element as "Change where…" does (`SetWhere.jsx`), and shows only where list-element-moves offers the move to firmware's set.
- **Light, Dark and narrow.** Existing tokens only. The restore card and the edit card take the confirm card's classes.

**For the Tester**

- **Operations suites:**
  - each case's `loadBearing`, on the refusal and on the accepted dry run and delete;
  - update-node's `fields` for one, two and three fields;
  - `lifecycle firmware-edits` for a node: edited, unedited, restored, its memberships, `wouldAdd`, owner-only;
  - `takeRelationships` bringing a missing membership back, and refusing a ref that names none.
- **The move back reads as unedited.** After an element is moved and moved back, story 1's read no longer lists the membership. This is where it shows whether move-element's `HAS_ELEMENT` matches firmware's link exactly.
- **Explorer suites:**
  - the card for each case, and AC-5's cases with no card;
  - the edit card, with "Keep editing";
  - the restore, its refusal and its focus;
  - the move back;
  - the press rule still sending one dry run per press, in the cases rounds 10 to 12 pinned.
- **No suite runs a real seed-firmware against the agent-memory instance.** Use the operations harness's test graph, as story 1's suites do.

## Out of scope

- A restore on a concept's page that brings back a whole rename (the owner's decision on the story's question 1).
- A restore that writes only what it names (4b).
- Restoring for an admin, and any mark on a changed node other than the restore control.
- The older pages, and the reinstall route's answer, which stays as story 1 set it.
- A concept slug change in the Explorer, which its rename never sends.

## Amendment 1 (Test Design, 2026-12-21; ratified by the owner at the test gate, "Approve the tests")

**Status:** ratified (David, 2026-12-21: "Approve the tests").

The test plan (`engineering-team/stories/firmware-safety-switch/4-load-bearing-confirm-and-restore.test-plan.md`) needs three facts this ADR left unsaid, and one correction to its context:

1. **A relationship item's `from` carries its concept.** In `lifecycle firmware-edits`' answer, a relationship item's `from` end carries `concept: { tapestryKey, name }`: the concept whose class thread holds `from` as one of its sets (or as its superset), or `null`. It is never the concept `set`, whose superset holds every set as an element: a set in firmware's graph is both one of its concept's sets and an element of `set`, and the concept meant is the first. The Explorer tells a moved membership (5c, moved back) from a taken-out one (5c, restored with the node) by whether the word is still in that concept, and only the server knows which concept a set belongs to.
2. **A word's page asks for any word of its own, not only firmware's.** The page sends the read for the owner on any word whose head reads `node.own === true`. The head can't tell firmware's nodes from the instance's own. An instance's own word answers with nothing listed, so it shows no control, and the cost stays the owner's alone. A page outside every concept (`describe-non-word`) sends no read and shows no control: the restore stands on a word's page only.
3. **What the restore sends.** `take` is always `[<the node's tapestryKey>]`, even when only a taken-out membership is listed (design decision 74, which shows the control then). Taking a firmware node that is unchanged changes nothing. `takeRelationships` is sent only when there is a relationship to take.

4. **A take-out leaves the node as it is.** § Context, "How a membership leaves firmware's set", says remove-from-concept takes the concept's section out of the element's JSON, so that "both the membership and the node are then edits". That is wrong for firmware's elements. `keptIn` (`_memberships.js:255-258`) keeps a firmware element's sections beside it, in `tapestryOwnSections`, so remove-from-concept takes out only a section kept beside the node and never changes its stored JSON. A take-out is listed as the membership alone, with no node item. Design decision 74 is therefore the usual way a take-out shows the restore, not a corner case. The restore still sends `take: [<node>]` (item 3), which changes nothing on an unchanged node, and the membership comes back through `takeRelationships`.
