# ADR 0001: The older reinstall stops for firmware edits, and the boot install keeps them

**Status:** Accepted (David, 2026-12-19); Amendment 1 ratified (David, 2026-12-19); Amendment 2 ratified (David, 2026-12-19, at the review gate: "Fix findings first"; the Architect's choice, revised after review rounds 2 and 3)
**Date:** 2026-12-19
**Story:** `engineering-team/stories/firmware-safety-switch/1-reinstall-stops-for-firmware-edits.md`

## Context

Story 1 (Loom A12.15.a) has `POST /api/firmware/install` stop before writing anything when the graph holds firmware edits. It lists them. It goes ahead only on an explicit input to undo them. The boot install, when the graph holds edits, runs seed-firmware alone and still lets the instance start. The approved design is `docs/superpowers/specs/2026-12-19-firmware-safety-switch-design.md`, §7 "Reinstalling".

The story's acceptance criteria, in short:

- **AC-1:** with edits present, a run that writes is stopped, writes nothing, and says why and how to go ahead.
- **AC-2:** the stop lists the edits.
- **AC-3:** an undo input runs today's install.
- **AC-4:** no edits means everything is exactly as today.
- **AC-5:** a dry run also lists the edits.
- **AC-6:** the Settings → Firmware page shows the stop and its list, with no undo control.
- **AC-7:** the boot install keeps the edits, writes its marker, logs one line, and never blocks a start.
- **AC-8:** running the install by hand, and the route with local trust off, are untouched.

The story defines a firmware edit as a change made through the graph operations to a firmware node or relationship that still differs from firmware. Deletions don't count, and neither do seed-firmware's and the migrations' writes. Differences the older installer left with nobody editing don't count either: ADR 0089 records 7, then 48, kept nodes on an untouched instance, and review 110 records 356 kept relationships on a fixture. An edit since brought back in line with firmware doesn't count, and neither do the instance's own nodes placed under firmware's.

What the code holds today, at staging f8d15351f:

- **The route** (`src/api/firmware/installRoute.js`, `firmwareInstallRoute`):
  - it refuses 409 `local-trust-off` first;
  - it runs `handleFirmwareInstall` from `src/firmware/install.js` into a held response;
  - after a full install that succeeded, it runs `lifecycle seed-firmware` through the operations module as the caller, and adds `list` to the install's answer (ADR graph-operations-first-slice/0110, Decision 7);
  - a dry run, or a single pass, adds `list: { state: 'not-run' }` (`notRun`).

  The route is `OWNER_ONLY_ACTION` in `src/middleware/routeAccess.js:218`, so only the owner and direct-local callers reach it.
- **Seed-firmware already knows what differs.** `readState(read, target)` and `plan(target, state, { take, takeAll })` in `src/operations/catalog/lifecycle/_seed.js:176` and `:315` read the graph at firmware's addresses and the last install's record (the installed-firmware graph at `39999:<SBA>:installed-firmware`). `plan` is pure. It reports a node as `kept`, with `parts` naming what differs (`name`, `json`, `tags:<type>`), when the node differs from what was installed (with a record) or from the firmware (`noRecord`). It reports a relationship between firmware nodes as `kept`, with `missing: true` or `was`, when it was taken out or its properties changed. A node comes back as `added`, never `kept`, when it was deleted, and so do the relationships that went with it. A node restored with `take` is no longer `kept`. With no installed-firmware graph (`state.last === null`) nothing is recorded. A held address throws `address-held`.
- **`plan` compares a node's name and tags** (`contentOf`, `_seed.js:119`). A section the owner keeps beside a firmware element, in the `tapestryOwnSections` property that update-node writes, is neither a name nor a tag. The older install's event import doesn't touch that property either: nothing outside update-node and remove-from-concept writes it. So a write to a section kept beside a firmware element is not a firmware edit. It leaves the node un-`kept`, and the older install doesn't undo it. That answers the story's question for the Architect.
- **The change entries** (`src/operations/changes.js`). Each graph write records a `(:GraphChange)` holding:
  - `at`, `byRole` (`owner`, `admin` or `local`) and `byPubkey`;
  - `operation` (`'<group> <name>'`);
  - `keys`, the tapestryKeys its changes name;
  - `changes`, as JSON text.

  The changes that matter here carry `node`:
  - move-element's `membership-removed`, `membership-added`, `tag-removed` and `tag-added` (`move-element.js:364-367`);
  - remove-from-concept's (`:227-230`);
  - update-node's `node-renamed` and `field-changed` (`update-node.js:453-454`).

  A link's change carries `type`, `from` and `to`, such as unlink-set's `set-unlinked` (`unlink-set.js:160`). A deletion's `node-deleted` or `concept-deleted` names the other ends in `nodes`. `readHistory` finds entries with `$node IN c.keys`, a scan of the `GraphChange` label; there is no index on `keys` (P-181 asks for one). david.tapestry.ninja holds 6,487 entries today.
- **The boot install** (`tools/firmware-on-boot.sh`) POSTs `{}` to the route whenever `install-status` doesn't say installed, or its marker doesn't name `activeVersion`. It writes the marker on an answer that starts `{"success":true`. Then it runs the two migrations. `test/brains-launcher-repo.test.js` runs it with a stand-in curl (F1 to F10, BT1 to BT7).
- **What a start needs.** `GET /api/ready` (`src/api/firmware/ready.js`) needs every firmware header present and, with boot install on, the marker naming `activeVersion`. With an installed-firmware list, `readInstallState` (`src/api/firmware/index.js:139`) counts a header labelled `NostrEvent` or `TapestryNode` (ADR graph-operations-first-slice/0096, Decision 4). Seed-firmware writes `TapestryNode`s. The installed-firmware reader, the graph operations and the rules all read Neo4j. A firmware edit needs a list to be told apart from the instance's own, since every firmware guard refuses `firmware-unlisted` without one. So the stop can only fire where readiness already counts seed-firmware's headers. ADR 0037 AC1 holds seed-firmware's install equal to today's apart from `NostrEvent` and `id`: the letters. The letters live in strfry, read by the older strfry pages (Concepts, Tapestries) and sent by export nostr. Nothing a start needs reads them. That confirms the design's builder check 3.
- **The Settings → Firmware page** (`ui/src/pages/settings/FirmwareExplorer.jsx`) calls `installFirmware()` (`ui/src/api/firmware.js:31`). That function throws `new Error(data.error)` on any answer without `success`, and the page shows the words in its error panel. `test/firmware-reinstall-control.test.js` mounts the page through `test/helpers/jsxRender.js`.
- **The route's own suite** (`test/operations/firmware-install-leaves-a-list.test.js`) runs it in a child, `test/helpers/firmwareInstallListChild.js`, with stand-ins for the install and the operations module.

Constraints:

- CLAUDE.md invariant 4 and BIBLE §30.
- Failure answers are fixed sentences (ADR security-auth-exposure/0008, `answerFailure`).
- Requiring the route must not load the operations module (IR8).
- Don't improve the older installer (the design's decision 6; A10.53 retires it).
- No new lint or typecheck tooling.

No concept definition changes.

## Options considered

### Option A: cross seed-firmware's plan with the graph operations' change entries, in the route, before the older install (chosen)

A helper reads what seed-firmware would keep, and keeps each node or relationship that a graph operation's change entry names. The route reads that before it starts the older install. It stops on any edit, unless the call undoes them on purpose. For the boot, a second input runs seed-firmware alone instead.

- **Pros:**
  - It counts exactly what the story counts. Deletions, restored edits and the older installer's own differences fall out of `plan` by themselves. The change entries leave out every difference no graph operation made.
  - It reuses two pure, tested pieces and needs no new state.
  - The decision is made in one place, in JavaScript, testable with stand-ins.
- **Cons:**
  - One scan of the `GraphChange` label per reinstall, plus one `readState`. Seed-firmware runs another after the install.
  - An edit made through a route outside the graph operations leaves no change entry, so it isn't counted. Those routes are the design's non-goal.

### Option B: count everything seed-firmware keeps

The stop fires on any `kept` node or relationship.

- **Pros:** no change-entry read at all.
- **Cons:** it fires on almost every instance the older installer made (ADR 0089, review 110), whether or not anyone touched firmware. That breaks AC-4 (b), and makes the stop noise. The design rejects it.

### Option C: mark firmware nodes when a write changes them

Each graph write that changes a firmware node or relationship sets a flag (a property, or a list in the installed-firmware graph). The stop reads the flags.

- **Pros:** a cheap read.
- **Cons:**
  - Every write path has to set the flag. Those paths are story 2's, so story 1 would ship a reader with nothing setting it.
  - `take`, `takeAll` and a later install have to clear it.
  - A relationship that was taken out has no node to carry it.
  - It is denormalized state that goes stale. The change entries already record every graph write, with who and when.

### Sub-choice 1: how the stop reads seed-firmware's plan

- **1a (chosen):** call `readState` and `plan` in-process, with no `take`. `plan` is pure, the route already runs in the operations' process, and nothing new becomes public.
- **1b:** add a `dryRun` input to `lifecycle seed-firmware`. That is a new public input and catalog change on an operation, for one caller that doesn't need the operations layer. It would also take the lifecycle lock for a read.

### Sub-choice 2: how the boot install learns of the stop

- **2a (chosen):** the route takes `keepFirmwareEdits: true`. With edits present, the route runs seed-firmware alone, through the call it already makes after an install, and answers success with `skipped: 'firmware-edits'`. The script sends that input, and logs its line when the answer says it skipped. Everything else in the script stays as it is.
- **2b:** the script reads the stop's code and calls `POST /api/tapestry/lifecycle/seed-firmware` itself. That puts branching, a second API's answer shape and its `busy` handling into bash, where the stand-in curl has to model two routes. It also splits one decision between two places.

## Decision

We chose **Option A**, with **1a** and **2a**.

1. **What counts as a firmware edit** is computed by a new helper, `readFirmwareEdits(read, { first = 20 })`, in `src/operations/catalog/lifecycle/_edits.js`, beside `_seed.js`.
   - **Building the plan.** It builds the target as seed-firmware does (`buildTarget({ dir: firmwareDir(), ta })`, `ta` from `_concepts.assistant()`). Then it calls `readState(read, target)` and `plan(target, state)` (no take).
   - **When it answers none.** It answers none (`count: 0`) when any of these holds: there is no assistant key; the target has problems; there is no installed-firmware graph (`state.last === null`); or the address is held (`state.held`, or `plan` throwing `address-held`). In each case seed-firmware would have no record to keep edits against, and today's behaviour stands.
   - **Candidates.** The candidates are the `kept` nodes that have a tapestryKey, and the `kept` relationships whose two ends have one (from `state.found` and `state.letters`).
   - **One read of the change entries.** It reads, in one query, the change entries written by the graph operations that name a candidate's key:

     ```
     MATCH (c:GraphChange)
     WHERE c.operation STARTS WITH 'graph ' AND any(k IN c.keys WHERE k IN $keys)
     RETURN c.tapestryKey AS id, c.at, c.byRole, c.byPubkey, c.operation, c.changes
     ```

     `graph batch` records each step's own operation. The CLI, the MCP server, agents and the Explorer all write through these operations, so all of them count. `lifecycle *`, `import *`, `export *` and `rules *` entries don't.
   - **A kept node counts** when one of those entries holds a change whose `node` is the node's key, or whose `nodes` holds it, with two exceptions. The first is a deletion's change (`node-deleted`, `concept-deleted`), whose `nodes` names the other ends. The second is a change to a section kept beside (`property: 'tapestryOwnSections'`).
   - **A kept relationship counts** when one of those entries holds a change with its `type` and the tapestryKeys of both its ends as `from` and `to`.
   - **The answer.** It returns `{ count, nodes, relationships, first, more }`:
     - `first` holds up to `first` items, nodes before relationships, nodes by address, relationships by type, then `from`, then `to`.
     - A node item is `{ kind: 'node', address, tapestryKey, name, differs: <plan's parts> }`.
     - A relationship item is `{ kind: 'relationship', type, from: { address, tapestryKey }, to: { address, tapestryKey }, differs: 'missing' | 'properties' }`.
     - Each item carries `last: { at, by: { role, pubkey }, operation, entry }` from the latest entry that counted it.
     - `more` is `count - first.length`.

   It writes nothing, and takes no lock.
2. **The route** (`firmwareInstallRoute`) does these steps, in this order:
   1. **Local trust off:** 409 `local-trust-off`, as today (AC-8).
   2. **The two inputs.** `undoFirmwareEdits` and `keepFirmwareEdits` must each be absent or a boolean, and not both true. Otherwise it answers 400 `bad-request` with a fixed sentence, and nothing runs.
   3. **The edits read.** It calls `readFirmwareEdits` through a lazy require. Requiring the route still loads neither `_edits.js` nor the operations module. A throw answers `answerFailure` with 500 `edits-unreadable` and a fixed sentence ("Firmware wasn't installed: whether the graph holds firmware edits couldn't be read. Nothing changed."), and nothing runs. A reinstall never goes ahead blind.
   4. **A run that writes,** with edits present and no `undoFirmwareEdits`. A run writes unless it is a dry run, read as `notRun` reads `dryRun`; a single pass writes.
      - Without `keepFirmwareEdits`, it answers **409 `firmware-edited`**: `{ success: false, code, error, edits }`. `error` says, in fixed words with the counts filled in:
        - that firmware wasn't reinstalled because the graph holds N firmware edits someone made (n nodes, m relationships), which the older install would undo;
        - that `lifecycle seed-firmware` installs firmware and keeps them;
        - that `lifecycle seed-firmware` with `take` or `takeAll` brings them back in line first;
        - that `undoFirmwareEdits: true` reinstalls and undoes them;
        - "Nothing changed."
      - With `keepFirmwareEdits`, it skips `handleFirmwareInstall`, runs seed-firmware through the same `callOperation` the route already makes, and answers 200: `{ success: true, skipped: 'firmware-edits', note, edits, list }`. `list` is shaped as today's, and `note` says it ran seed-firmware alone to keep the owner's firmware edits. A failure there answers as today's `list-not-written` does.
   5. **Anything else** (no edits, `undoFirmwareEdits: true`, or a dry run) runs exactly as today. A dry run with edits present adds `edits` to its answer (AC-5). No other answer gains a field.
3. **The boot install** posts `{"keepFirmwareEdits":true}` instead of `{}`. After a success it logs, when the answer holds `"skipped":"firmware-edits"`, the line `[firmware-on-boot] kept the owner's firmware edits: ran lifecycle seed-firmware alone, not the older install`. It writes the marker on success, as today, so `GET /api/ready` answers. Retries, the migrations and giving up stay as they are. A start never waits on the owner.
4. **The Settings → Firmware page.** `installFirmware` attaches the answer's `code` and `edits` to the error it throws. On `code === 'firmware-edited'`, the page shows a stop panel in place of the success panel, with:
   - a heading;
   - the answer's sentence;
   - each item in `edits.first`: a node's name with what differs, or a relationship's type and its two ends with "taken out" or "properties changed", and when it was last changed and by whom (the owner, an admin, or the instance);
   - "and N more" when `more > 0`.

   The words live in `FIRMWARE_REINSTALL_COPY`. There is no undo control. The reinstall button stays usable, as FR3 has it after a failure.

## Consequences

- **What this enables.** Story 2 can let anyone change firmware without a reinstall undoing it silently. Story 4's "Restore firmware's version" reads the same helper to find edited nodes.
- **The cost.** Every reinstall reads `readState` and scans the `GraphChange` label once. That is small at today's sizes (6,487 entries on david.tapestry.ninja), and an index on `keys` (P-181) would make it cheaper.
- **An edit made during the older install isn't seen.** The read happens just before the install starts, and the older install takes no lock that graph writes respect. An edit made during it can still be undone, as any write that races a reinstall can be today. Before story 2 no graph operation can change firmware. After it, the window is the install's few minutes. Closing it would mean locking graph writes during the older install, which A10.53 retires.
- **Edits made through routes outside the graph operations aren't counted:** the older pages' write routes, and Cypher by hand. That follows the design's non-goals, and those routes leave no change entry.
- **With edits present, firmware parts new in a version come in unsigned** through seed-firmware, until A10.53 adds signing. The older strfry pages won't show a new firmware concept until export nostr sends its letter. Nothing a start needs reads letters (see Context).
- **BIBLE §7 changes.** Its line "the boot install still runs today's install over an instance seed-firmware installed" gains "unless the graph holds firmware edits".
- **When A10.53 makes seed-firmware the install,** the stop, both inputs and the boot script's input go with the older path.
- **Firmware reinstall required?** No. No concept definition changes.

## Implementation notes

- **New: `src/operations/catalog/lifecycle/_edits.js`.**
  - It exports `readFirmwareEdits(read, { first })` and the counting rules as pure functions, `editsOf(plan, state, entries, { first })`, so the Tester can drive them without a graph.
  - It requires `_seed.js`, `../../../firmware/target` and `../../../api/normalize/firmware` inside the function, as `seed-firmware.js` does.
  - The query in Decision 1 uses `read` (graph.read, a read transaction), with `$keys` as a list parameter.
  - Parse `changes` with a guard: an entry whose JSON doesn't parse counts for nothing and is skipped.
- **Edit: `src/api/firmware/installRoute.js`, `firmwareInstallRoute`.** Add the input check, the edits read and the two branches of Decision 2.
  - Keep `notRun`'s reading of `dryRun`, `pass1` and `pass2`.
  - Reuse the existing `callOperation` path for the keep branch. Factor the seed-firmware call into one local function used by both branches.
  - Add the fixed sentences as constants beside `LOCAL_TRUST_OFF`.
  - Keep `afterResponse` for the keep branch.
  - Update the file's header comment.
- **Edit: `tools/firmware-on-boot.sh`.**
  - The install POST's `-d '{}'` becomes `-d '{"keepFirmwareEdits":true}'`.
  - In the success case, a `case` on `*'"skipped":"firmware-edits"'*` echoes the Decision 3 line.
  - Update the header comment.
- **Edit: `ui/src/api/firmware.js`, `installFirmware`.** Throw an `Error` carrying `code` and `edits` from the answer.
- **Edit: `ui/src/pages/settings/FirmwareExplorer.jsx`.**
  - Add the stop panel, with its words in `FIRMWARE_REINSTALL_COPY`: `stoppedHeading`, `lastChanged` with role words, `takenOut`, `propertiesChanged` and `more`.
  - Keep the existing error panel for every other failure.
  - Rebuild the UI after the change (`public/kg/assets`), as the repo carries the built bundle. Neither CI nor the gate builds it.
- **Docs.**
  - **BIBLE §7:** a bullet under "Firmware Install" for the stop, the two inputs and the boot install's keep. Amend the line on the boot install (§7, "lifecycle seed-firmware" bullets).
  - **BIBLE API table:** the row for `POST /api/firmware/install` gains "stops for firmware edits (`firmware-edited`)".
  - **docs/SAFE_TO_MERGE.md:** needs no change.
- **For the Tester, not instructions:**
  - The route's suite already stands in the install and the operations module in a child. A stand-in for `_edits.js` joins them.
  - The counting rules can be driven through `editsOf` with plan results and entries built by hand.
  - The boot script's stand-in curl can answer the keep result and record the POST body.
  - The page mounts through `jsxRender` with a fetch stand-in answering 409.
- **Branches.** Only `staging`. No sandbox branch carries this route's changes.

## Amendment 1 (Implementation, 2026-12-19; the owner's ruling): `_edits.js` is a sixth file that may read the firmware's files

The implementation notes have `_edits.js` require `src/firmware/target.js` and the files module, `src/api/normalize/firmware.js`, as `seed-firmware.js` does: the edits come from seed-firmware's plan, and the plan is built from the firmware folder. This ADR missed a guard on that. `test/operations/firmware-files-readers.test.js` (ADR graph-operations-first-slice/0120 Decision 1) holds the files under `src/` that require the files module or read its folder to an end-state list of five, and a file joins it only by an ADR. FL1 failed, naming `_edits.js`.

There were two ways out:

- **List `_edits.js` as a sixth.** The list exists so that every reader of the folder can be seen, and `_edits.js` is one. It goes with today's install, as `install.js` and `element-sync.js` do, once seed-firmware is the only install.
- **Read through `seed-firmware.js`.** That file, already listed, would hand the folder to `_edits.js`, and the list would stay at five. But that hangs a helper on an operation's declaration module, and it hides a reader the list was made to show.

David chose the first. So:

- `LISTED` in `test/operations/firmware-files-readers.test.js` holds six files, with `src/operations/catalog/lifecycle/_edits.js` in path order, and FL1 asserts six. The suite's header gives the sixth file's reason.
- `docs/STACK.md`'s bullet begins "Six files" and names `_edits.js`. BIBLE §7's paragraph says "Six files" and names it too. `test/operations/firmware-reading-docs.test.js` holds both: DR7 looks for "Six files", and DR8's added path is now a seventh.
- `_edits.js` itself is unchanged.

## Amendment 2 (review rounds 1 to 3, 2026-12-19; the Architect's choice, ratified by the owner at the review gate): what a change entry counts

Review round 1 found that Decision 1's node rule misses one edit and over-counts others. The owner chose to fix the findings before the PR ("Fix findings first"). Where a finding left a choice, the Architect made it, as below. Review round 2 found one more gap (item 9) and corrected two of the round's claims (items 1 and 2). Review round 3 found a second node in the same gap, the primary property (item 9).

1. **`concept-updated` counts its concept's header.** `graph update-concept` changes a header's name, JSON and `slug` and `description` tags. Its change entry names the header as `concept` (`src/operations/catalog/graph/update-concept.js:182`), with no `node`. Decision 1's rule read only `node` and `nodes`, so a firmware concept's description, slug or plural, once changed, counted for nothing, and a rename listed its core nodes without its header. Story 2 unlocks update-concept for firmware (`docs/loom/A12.15.md`), so the stop would have let today's install undo those edits. Now a `concept-updated` change counts the node its `concept` names. No other change kind names a node it changes outside `node` and `nodes`. A sweep of `src/operations/catalog/graph/` in the fix round found none, and review round 2 confirmed it. Two firmware nodes are changed with no change naming them at all: item 9.
2. **A relationship change counts only by the relationship rule.** A change that holds `type`, `from` and `to` changes a relationship. `membership-added`, `membership-removed`, `enumeration-added` and `enumeration-removed` also name an end in `node` or `nodes`. Decision 1 counted that end as an edited node, though nothing about the node changed: these writes record each change to a node's JSON or tags in a change of its own. Review round 2 checked add-to-concept, move-element, remove-from-concept, create-element, enumerate and unenumerate. The property writes' tree graph and primary property are the exception: item 9. So a firmware element still carrying the older installer's leftover differences, which the owner only put into a set of their own, was listed as last changed by the owner (AC-4 (c)). Now such a change's `node` and `nodes` count for nothing. The relationship counts when it is one of firmware's own kept relationships, as before.
3. **A tolerated misfit's record counts for nothing.** `misfit-tolerated` records a finding a write let through with tolerate, and writes nothing of its own. The write that let it through has its own change (`field-changed`, `section-added`, `membership-added`, `element-created`), and that change is the one judged.
4. **What still counts though it may not change what seed-firmware compares.** `copies-set`, `copies-removed`, `field-marked`, `field-unmarked` and `properties-set-aligned` still count the nodes they name. Each may leave a node's name, JSON and tags as they were, so a node with leftover differences that one of them names is still listed. That fails safe: the stop fires and nothing is lost. Narrowing them needs proof that each never touches those three parts, and that is outside this round.
5. **A guard over every change kind.** `test/operations/lifecycle/firmware-edits.test.js` holds a table of every change kind the graph catalog records, each with how it counts: a node by `node` and `nodes`, the header by `concept`, a node and its concept's property tree graph and primary property (item 9), a relationship, a deletion, or nothing. A case reads the kinds from `src/operations/catalog/graph/` (`change: '<kind>'` and `entry('<kind>'`) and fails, naming each kind that isn't in the table. Another case drives `editsOf` with each kind in its recorded shape and checks it counts as the table says. A new kind must then be classed before its operation lands. The scan reads text, so a kind built any other way (from a variable, or in a template) is not found. None is built that way today.
6. **`last` breaks ties by entry id.** When two counting entries have the same `at`, the one with the greater tapestryKey is `last`, so the answer is the same on every run.
7. **The keep branch's failure answer** (the Implementer's deviation 5). With `keepFirmwareEdits` and seed-firmware refused or thrown, the answer is 500 `list-not-written`, as Decision 2.4 says. Its words say firmware wasn't installed, since the older install didn't run. It carries `edits` where today's answer carries `install`.
8. **Two more tests.** `readFirmwareEdits` answers none with no assistant key and with a held address. Each is now tested, as the review asked.
9. **A property write counts its concept's property tree graph and primary property** (review rounds 2 and 3).
   - **The gap.** The six property writes (add-property, update-property, remove-property, set-schema, enumerate, unenumerate) end in one commit, `_properties.js`'s. When the tree changes, that commit rewrites two nodes that no change entry names:
     - the JSON of the concept's property tree graph (`_properties.js:910-911`);
     - its primary property, the tree's root. `jsonFor` rebuilds the root's `property` from the section's own piece and from its children (`_properties.js:743-751`, `:781-784`). From the piece it takes the view (type, title, description and required list: `viewOf`, `:299-306`) and the piece itself as `schema` (`:746`). The change entries name only the records whose own piece was added, changed or taken out (`planFor`'s lists). `planFor` puts only the children in those lists (`:469-494`). It compares the root's piece only to set `rootChanged` (`:496`), which decides whether a catch-up runs (`:722`) and which no change records. So the root is never among them.

     The commit records `property-added`, `property-changed`, `property-removed`, `schema-changed` and `properties-set-aligned`, each naming the concept's header as `concept`.
   - **No other node of a firmware concept's property tree is firmware's.** A parent property is rewritten the same unnamed way when a child under it changes. But firmware ships no property nodes of its own: the target folds each schema into the primary property (`src/firmware/target.js` pass 2), and the `property` concept's firmware holds only its header and schema. So any other property node in such a tree was made by a graph write, and is never a kept firmware node.
   - **Why it matters.** Both nodes are firmware core nodes, and story 2 unlocks these writes for firmware. An enumerate whose catch-up only adds a property would not have stopped the reinstall, and the older install would have put both back. Review round 3 ran real add-property writes on the installed fixture with the firmware lock lifted. The stop counted each concept's tree graph and schema node, but none of the 36 primary properties.
   - **The rule now.** Each of those five kinds also counts the property tree graph and the primary property of the concept whose header its `concept` names, each when kept. In the plan, those are the nodes with role `propertyTreeGraph` or `primaryProperty` and the header's concept slug. The read asks for the entries that name such a header.
   - **Over-counting.** `schema-changed`, `properties-set-aligned` or `property-changed` may come with the tree graph or the primary property left as it was. One of them may then be listed, or given that entry as its last change. That fails safe, as in item 4.
   - **Not counted.** A tree graph or primary property rewritten with no property change beside it isn't counted. That write only brings a derived node back in line with its tree.
   - **The other fix.** The commit could record the nodes it rewrites in a change of their own. That would change what six graph operations record, which other stories' suites hold, so it is left for the next revision of the change history.

Docs follow: BIBLE §7's bullet says what a change entry counts, the property tree graph and primary property included; `src/api/openapi.yaml`'s 200 says a dry run with edits adds `edits`.

## Out of scope

- The safety switch, and any graph operation's firmware guard (story 2, ADR 0002).
- How story 4 shows "Restore firmware's version", and whether it exposes the helper as an operation.
- An index on `GraphChange.keys` (P-181).
- Locking graph writes during the older install.
- Counting edits made outside the graph operations.
- Changing seed-firmware, the older install, or the Dashboard's first-install step. That step meets no edits on a fresh instance, and shows the stop's words like any failure.
