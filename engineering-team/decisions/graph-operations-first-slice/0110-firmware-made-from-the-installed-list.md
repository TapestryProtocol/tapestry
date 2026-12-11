# ADR 0110: What firmware made is read from the installed-firmware list, which every install leaves

**Status:** Proposed
**Date:** 2026-12-10
**Story:** `engineering-team/stories/graph-operations-first-slice/110-firmware-made-from-the-installed-list.md`
**Builds on:** ADR 0080 (the installed-firmware reader), ADR 0093 (graph operations read names from the reader; `callOperation` loads it), ADR 0096 (status and readiness read the graph; `concepts()`, `basis()`, `headersAt`), ADR 0037 Decision 9 (seed-firmware writes the installed-firmware graph), ADR 0095 (firmware's set links), ADR graph-operations-foundation/0003 (migrations)

## Context

1. **What firmware made is worked out from files.** Four helpers in `src/operations/catalog/graph/` read the firmware folder to say which nodes, links and memberships a reinstall would put back:
   - `_concepts.js`: `manifestUuid` (behind `isFirmware` and `firmwareHeadersIn`) and `firmwareNodeAddresses` (through `src/firmware/target.js`), behind `isFirmwareNode`, `isFirmwareSetLink` and `isFirmwareOwn`;
   - `_elements.js`: `firmwareElements`, behind `firmwareElementOf`;
   - `_sets.js`: `firmwareLinks`, behind `firmwareSetOf`, `isFirmwareLink` and `firmwarePrunes`;
   - `_memberships.js`: `firmwareMemberships`, behind `firmwareMembership`.
2. **Who asks.** The refusals `firmware-concept`, `firmware-node`, `firmware-link`, `firmware-membership` and `firmware-prunes`; `keptIn`, which keeps a section beside a firmware node; the reads that report a `firmware` flag (`describe-concept`, `describe-node`, `create-concept`'s `similar`, list-misfits); six brain rules; and two rules under `src/operations/rules/`, which call `K.isFirmware`, `K.isFirmwareNode` and `K.firmwareNodeAddresses()` and read its `problems`.
3. **The list.** `lifecycle seed-firmware` writes the installed-firmware graph at `39999:<assistant>:installed-firmware` (ADR 0037 Decision 9). Its `graph.nodes` names every node of the firmware that isn't blocked, each by the address it has in the graph. That includes a node kept as edited, and a set link's relationship letter at the random address today's install gave it. `graph.relationships` names each relationship the run made, brought in line or adopted. `installedFirmware.keptRelationships` names each one firmware defines that the run kept apart. A first run always writes the list.
4. **The reader** (`src/lib/installedFirmware.js`) loads the list with its read F2 and answers `installed()`, `concepts()`, `basis()` and `conceptAddress(slug)`. `callOperation` loads it before every operation of the graph, rules, import and export groups (ADR 0093 Decision 1). It doesn't read `keptRelationships`.
5. **Most instances have no list.** Today's install, `POST /api/firmware/install`, writes none, and it is the install every deployment runs. There the reader names the kernel's sixteen concepts, and the files name 41. The review of story 93 showed that a move onto `conceptAddress` alone would let `update-concept` change 25 firmware concepts.
6. **Firmware's nodes can't be told by shape** (ADR 0080 Context 6). The owner's own concepts sit at `39998:<assistant>:<slug>` too, under the same key. Only a list says which nodes firmware made.
7. **The install route** (`src/api/firmware/installRoute.js`) hands the request and response to `handleFirmwareInstall` in `src/firmware/install.js`, which answers once: `res.json({ success: true, ...result })`, or `res.status(500).json({ success: false, error })`. `tools/firmware-on-boot.sh` installs again when the answer lacks `"success":true`. Both registrations of the route use this one file.
8. **Seed-firmware takes the lifecycle lock** (`C.begin('seed-firmware')`) and refuses `busy` while another lifecycle run holds it. It runs `rules check` over firmware's nodes after its transaction, in the same process.
9. **Migrations.** `lifecycle migrate` runs an entry of `_migrations.js`, `{ name, summary, requires, plan, apply, describe }`, as a job of its own under the lifecycle lock, with a backup first when `plan` answers `needsBackup` (ADR graph-operations-foundation/0003 Decisions 3 to 6). Whether one is applied is read from the graph each time.
10. **The prune pass.** Today's install takes out a redundant direct link under the superset of each concept whose folder has a `manifest.json`: 30 of firmware 1.0.0's 41. `firmware-prunes` refuses a link that pass would take out. The list doesn't record which concepts the pass covers.
11. **The allowed-list test** (`test/operations/firmware-files-readers.test.js`) lists 19 files. Its check FL4 pins the functions that still name the files module in `_concepts.js`, `_elements.js`, `_memberships.js` and `_sets.js`.
12. **Protected paths.** `src/firmware/`, `firmware/`, `src/operations/rules/`, `docs/GRAPH_RULES.md` and `src/operations/catalog/lifecycle/_seed.js` are not edited. Ruling 4 allows one message to change.
13. **Other work in the same files.**
   - An unmerged branch changes the wording of the keyless refusals. It adds `NO_ASSISTANT_KEY` to `_concepts.js` and a keyless branch in `_fields.js`' `say.notInstalled`, and touches `_elements.js`, `_memberships.js`, `_properties.js`, `_removal.js`, `create-set.js`, `delete-node.js` and `update-node.js`.
   - A planned task swaps the write guards in `create-concept.js`, `update-concept.js`, `link-set.js`, `unlink-set.js` and `mark-field.js`.
   - A planned task adds a guard in `src/operations/write.js`.
   - A planned task adds a refusal about the owner's own concepts whose code uses the word "protected".

## The owner's rulings

Both were given on 2026-12-10 and are recorded here as the owner's.

1. **Every instance gets an installed-firmware list.** The install route runs `lifecycle seed-firmware` after today's install. Existing instances get one run by a migration. So the refusals that guard firmware read the list, and a reader doesn't take a missing list to mean that nothing is firmware's.
2. **With a list, readiness counts a header labelled `NostrEvent` or `TapestryNode`** (ADR 0096 Decision 4). That stays.

Two more came on 2026-12-11, in answer to Questions 1 and 2 below, and are recorded here as the owner's:

3. **The window ends at the first boot after the deploy.** `tools/firmware-on-boot.sh` also runs `lifecycle migrate --migration installed-firmware-list` on every boot (Decision 12). The migration changes nothing on an instance that has a list or has no firmware, so on an existing instance writes are refused only until it next boots.
4. **One file under `src/operations/rules/` may change.** `word-types-hold-concept-keys.js` prints the problem `firmwareNodeAddresses()` reports on its own, without "Mend the firmware folder". Nothing else in that file changes.

## Options considered

### What the helpers answer while firmware is in the graph and no list is

- **The kernel's sixteen.** Shrinks what is guarded from 41 concepts to 16. Rejected (Context 5, ruling 1).
- **Read the files while they are carried.** Today's answers, unchanged. But the file readers stay, in the four files or in one new one, until the folder leaves the repository. With no folder the question comes back, and the epic's end state allows no such reader. Rejected. It is the fallback if the owner finds the window below too hard on running instances (Consequences).
- **Refuse, and say how to get a list.** Chosen (Decisions 5 and 6). It is the only answer that still holds once the files are gone.

### Where the refusal for the window goes

- **In each helper, as a throw.** The helpers are synchronous and reads call them. A read would refuse too. Rejected.
- **The helpers answer "firmware's" for everything, and the existing refusals fire.** The owner's own concept would be refused `firmware-concept` with words that call it a firmware concept, at call sites other tasks are editing. Rejected as the only mechanism; kept as the second line (Decision 5).
- **One refusal in `callOperation`, before a write runs.** One place, one message, no edit to `write.js`. Chosen (Decision 6).

### How the install route runs seed-firmware

- **Call `_seed.js`'s functions.** Repeats what `seed-firmware.js` does around them: the lock, the target, the cache, the rules check. Rejected.
- **A request the server makes to itself.** The route already refuses while local trust is off for that reason. Rejected.
- **`callOperation` with the operation's declaration.** Chosen (Decision 7).

### How the migration runs it under the migrate job's lock

- **Run it outside the job.** `lifecycle migrate` would then treat one entry differently, with no backup. Rejected.
- **The operation takes a lock its caller already holds.** Chosen (Decision 8).

## Decision

### Decision 1. The reader says what firmware made

`src/lib/installedFirmware.js` gains one read and eight exports. The slug-and-address rule stays in `KERNEL` and `addressOf`. `KERNEL.referenceSuperset`, `{ kind: 39999, suffix: '-superset' }`, holds the one like it for community references: for a firmware concept that references a curator's concept `39998:<curator>:<d>`, today's install links the concept's superset to `39999:<curator>:<d>-superset`.

**F4, firmware with no list.** A load runs it, after F1, F2 and story 111's F3 (the rulebook), only when F2 found no list that names a header of the assistant's (`basis()` is `'kernel'`) and the instance has an assistant key:

```
MATCH (h:NostrEvent|TapestryNode) WHERE h.uuid IN $uuids RETURN h.uuid AS uuid LIMIT 1
```

with `uuids` the header addresses of `KERNEL.slugs`, seventeen since story 96. A row means firmware is in the graph.

**The list's kept relationships.** `listOf` also reads `installedFirmware.keptRelationships`, in `graph.relationships`' form. A kept relationship is one firmware's definition makes, so the lookups below count it. `installed()` answers what it answered before.

**The state.** `firmwareState()` answers one of four:

| State | When |
|---|---|
| `'listed'` | `basis()` is `'list'` |
| `'unlisted'` | no such list, and F4 found a kernel header |
| `'none'` | no such list and no kernel header; or the instance has no assistant key |
| `'unread'` | this process has loaded no snapshot |

**What `none` guards.** In `none` only the kernel's headers count as firmware's, where the files named all 41 and every node under them. Over a graph that held firmware's other concepts, elements, sets and links with no kernel header, the guards before this story refused writes this reader lets through: the review's probe over today's install with every kernel header taken out found 239 of 330. An instance doesn't reach that graph. Today's install writes the 41 headers in manifest order before any element, set or link, and the second header it writes is `superset`, a kernel concept. So the only graph with firmware and no kernel header is the one between the first and second headers of an interrupted first install, which holds no element, set or link, and where a write to a firmware header answers `not-installed` before and after this story. Seed-firmware writes in one transaction and leaves no half state. With any kernel header there, the state is `unlisted`, and every write is refused.

**The lookups.** Each answers from the snapshot and runs no statement.

| Export | Answer |
|---|---|
| `firmwareState()` | the state |
| `isFirmwareConcept(address)` | Only an address of `KERNEL.headerKind` under the assistant, with a d-tag, can be true. `listed`: true when the list names it. The list alone decides, so a kernel concept's header counts only when the list names it; seed-firmware's list names all 41. `none`: true for the kernel's concepts. `unlisted` and `unread`: true for any such address. False for anything that isn't a string, and with no assistant key |
| `isFirmwareNode(address)` | `listed`: true when the list names the address. `none`: true for the kernel's header addresses, as `isFirmwareConcept` answers, and false for any other. `unlisted` and `unread`: true for any address whose author part is the assistant, whatever its kind |
| `madeRelationship(type, from, to)` | `listed`: true when the list names it from `from` to `to`, in `graph.relationships` or kept; the other way round doesn't count. `type` may be the kernel's slug or its Neo4j name: both are compared by name, so a list that wrote `CLASS_THREAD_TERMINATION` meets a caller asking for `HAS_ELEMENT`. `none`: false. `unlisted` and `unread`: true when both ends are addresses under the assistant |
| `madeReference(from, to)` | `listed`: true when a header the list makes the concept of `from` (through `IS_THE_CONCEPT_FOR`) has a `REFERENCES` relationship in the list to a curator's header `39998:<curator>:<d>`, and `to` is `39999:<curator>:<d>-superset` by `KERNEL.referenceSuperset`. `unlisted` and `unread`: true when `from` is under the assistant and `to` is another author's address of kind 39999 whose d-tag ends `-superset`. `none`: false |
| `madeInto(type, to)` | `listed`: the `from` addresses of the list's relationships of that type into `to`, kept ones included, sorted. Every other state: `[]` |
| `listAddress()` | the installed-firmware graph's address, from `_seed.js`'s `installedGraphAddress`, or null with no assistant key |
| `unlisted()` | `{ code, message }` in the states `unlisted` and `unread`, null otherwise (Decision 5 has the words) |

`problems()` also holds `unlisted()`'s entry in the state `unlisted`. The lookups for a relationship are built once a load, as two maps keyed by type and address.

### Decision 2. `_concepts.js`

- `manifestUuid` goes. `isFirmware(uuid)` returns the reader's `isFirmwareConcept(uuid)`.
- `firmwareNodeAddresses()` keeps its shape, `{ addresses, letterFiles, problems }`, which a rule under `src/operations/rules/` reads:
  - no assistant key: empty sets and `['this instance has no assistant key']`, as today;
  - `listed`: `addresses` is a set of the addresses the list names; `letterFiles` is empty; `problems` is `[]`;
  - `none`: empty sets and no problems;
  - `unlisted` and `unread`: empty sets, and `problems` holds `unlisted().message`.
  Its per-process cache goes: the snapshot is the cache. It no longer requires `src/firmware/target.js` or the files module.
- `isFirmwareNode(address)` returns the reader's `isFirmwareNode(address)`.
- `isFirmwareSetLink(node)` keeps its signature and answers false. With a list, a set link's node is told by its address, which the list names (Context 3), so `isFirmwareOwn` and list-misfits find it through `isFirmwareNode`. `LETTER_TAGS` and `MAX_RECORD` stay for their other users.
- `isFirmwareOwn(node)` is unchanged in text.
- `firmwareHeadersIn` goes, with its export. Nothing under `src/` calls it since story 96.
- `conceptNodes` still takes `JSON_SCHEMA_WORD_TYPES` from the files module. The story that moves the older routes moves that constant, so `_concepts.js` stays on the allowed list for that one function.

No line that holds `NO_ASSISTANT_KEY` is edited.

### Decision 3. `_elements.js`, `_sets.js` and `_memberships.js`

**`_elements.js`.** `firmwareElements` and its cache go. `firmwareElementOf(uuid)` answers the list's address (`listAddress()`) when the reader's `isFirmwareNode(uuid)` is true, and null otherwise. It answered an element file's path for the 88 element files; it now answers for every node the list names. Its three callers use it as a test, and two also print it.

**`_sets.js`.** `firmwareLinks`, its cache, `MANIFEST_LINKS` and the copy of `categoryToSlug` go.
- `firmwareSetOf(uuid)`: as `firmwareElementOf`.
- `isFirmwareLink(read, parentNode, setNode)` keeps its signature and its answer's shape, `{ part, what }` or null. It asks `madeRelationship(aliases().PROP, parentNode.uuid, setNode.uuid)`, and then `madeReference(parentNode.uuid, setNode.uuid)`. The second covers the links today's install makes for community references, which the list doesn't name as relationships. The guard before the list refused them too (review round 1, finding 2). `listed`: `part` is `'list'` and `what` is `the installed-firmware list (<list address>), which names this link among those firmware <version> made`, or, for a reference's link, `…, which names the community reference firmware <version> made this link for`. `unlisted` and `unread`: `part` is `'unlisted'` and `what` is `unlisted().message`. It runs no read. The list holds the addresses the nodes have in the graph, so the `superset-of:` descriptors aren't needed here.
- `firmwarePrunes(read, { parent, set, before })`: a superset is covered when a header that points to it is a firmware concept, `K.isFirmware(header)`, where it asked whether the concept's folder had a `manifest.json`. In the state `none` it answers `[]` at once. So with a list every firmware concept's superset is covered, 41 where the files covered 30 (Context 10). The list can't say which concepts today's prune pass covers, and covering all errs toward refusing a link a reinstall might take out. The refusal goes when today's install goes.

**`_memberships.js`.** `firmwareMemberships` and its cache go. `firmwareMembership(read, { facts, ways, left })` keeps its signature and answers `{ what }` or null:
1. With no `facts.uuid`, or in the state `none`: null.
2. For each way `w`: when `madeRelationship(aliases().TERM, w.uuid, facts.uuid)`, the answer is `the installed-firmware list (<list address>), which names the membership of <facts.uuid> in <w.uuid>`.
3. From each set `s` of `madeInto(TERM, facts.uuid)` it climbs the list's `IS_A_SUPERSET_OF`, `madeInto(PROP, s)`, each set once. At each set, for each header `h` of `madeInto(INIT, s)`: when `left` holds a concept whose `uuid` is `h`, the answer is `the installed-firmware list (<list address>), which makes <facts.uuid> an element of <h>`. Most of firmware's elements sit in a set below their concept's superset, so the guard before the list followed those links too; a first build that looked one step up let 67 of the 88 go over today's install (review round 1, finding 1).
4. `unlisted` and `unread`, with `facts.uuid` under the assistant: `unlisted().message`.

`keptIn` is unchanged in text. Through `firmwareElementOf` it now keeps a section beside any node the list names, a firmware set or core node included, where it kept one beside an element file's node or a firmware header.

### Decision 4. The refusals name the list

The codes stay: `firmware-concept`, `firmware-link`, `firmware-membership`, `firmware-node`, `firmware-prunes` and `not-firmware`. No new code, field or message uses the word "protected".

- `unlink-set`'s `firmware-link` and the `firmware-membership` of `move-element` and `remove-from-concept` print `made.what`, so their words change through Decision 3 with no edit to those files.
- Three lines change, one in each of `update-node.js`, `delete-node.js` and `delete-set.js`: `which its file <path> defines` becomes `which the installed-firmware list (<list address>) names`, and `as that file says` goes. In `update-node.js` the text for a node the helper doesn't answer for stays as it is.
- `link-set.js` is not edited. Its `firmware-prunes` message names no file.

### Decision 5. With firmware and no list, a node under the assistant counts as firmware's

In the states `unlisted` and `unread` the lookups answer true for every address under the instance's assistant (Decision 1). Firmware's nodes can't be told from the owner's there (Context 6), and ruling 1 says a missing list doesn't mean nothing is firmware's. So:

- every one of the 41 concepts and 459 nodes the files guarded stays guarded, with no file read;
- `describe-concept` answers `firmware: true` and `writable: false` for the owner's own concept. In that state nothing under the assistant is writable (Decision 6), so `writable` is right and `firmware` overstates;
- a rule's finding on the owner's own node may point at firmware's way on;
- `firmwareNodeAddresses().problems` says why, and `rules repair` leaves every node, as it does for any problem there.

`unlisted().message` is, in the state `unlisted`:

> This instance's firmware has no installed-firmware list, so its own nodes can't be told from firmware's, and every node under its assistant is taken for firmware's. Run `tapestry lifecycle migrate --migration installed-firmware-list`, which writes the list with lifecycle seed-firmware.

and in the state `unread`:

> The installed firmware hasn't been read in this process, so this instance's own nodes can't be told from firmware's, and every node under its assistant is taken for firmware's.

The code of both is `firmware-unlisted`.

### Decision 6. A write is refused while firmware has no list

`src/operations/declaration.js` gains one built-in refusal:

```
{ code: 'firmware-unlisted', status: 409,
  when: "The graph holds firmware and no installed-firmware list, so the instance's own nodes can't be told from firmware's; the refusal names the migration that writes the list",
  applies: (d) => d.kind === 'write' && (d.group === 'graph' || d.group === 'rules') }
```

In `callOperation`, right after `loadReader(op)`, a write of the graph or rules group whose reader state is `unlisted` throws that refusal with `unlisted().message` followed by ` Nothing changed.` The operation's `run` or `apply` isn't called, and no transaction opens.

- **Only `unlisted`.** In the state `unread` the load failed, the graph is likely down, and the operation's own reads say so, as before this story. Decision 5 still guards there.
- **Reads go on,** with Decision 5's answers.
- **The lifecycle group isn't gated.** `lifecycle seed-firmware` and `lifecycle migrate` are how the state ends.
- **`import nostr` isn't gated.** It asks none of these helpers today, and that doesn't change.
- **`src/operations/write.js` is not edited.**
- **The window on a new instance** is the run of today's install. The route writes the list before it answers (Decision 7).
- **The window on an existing instance** lasts from the deploy of this story until its migration runs (Decision 8). Every graph write and `rules repair` is refused for that while. The on-boot script runs the migration (ruling 3, Decision 12), so on an instance that installs firmware on boot the window ends at its first boot after the deploy.

### Decision 7. The install route runs `lifecycle seed-firmware` after a full install

`firmwareInstallRoute(req, res)`, with local trust on:

1. It calls `handleFirmwareInstall(req, held)`, where `held` is a stand-in response with `status(code)`, which answers itself, and `json(body)`. Both only record. The install module isn't edited.
2. When the install's answer isn't 200 with `success: true`, the route sends it as it came.
3. When the request asked for a dry run, or for one pass alone, the route sends the install's answer with `list: { state: 'not-run', why }`. It reads the flags as `handleFirmwareInstall` does, `const { pass1 = true, pass2 = true, dryRun = false } = req.body`, then `dryRun` truthy, or `pass1` or `pass2` falsy. So `{ dryRun: 1 }` or `{ pass2: 0 }` writes no list, as the install runs no full install for them (review round 1, finding 4). A partial install isn't listed: seed-firmware would write, unsigned, the nodes the missing pass signs.
4. Otherwise it runs the operation: `callOperation(findOperation('lifecycle', 'seed-firmware'), {}, { via: 'http', caller: callerOf(req) }, { source: 'body' })`, with `callerOf` from `src/operations/http.js`, so the change entry carries the caller's role. No `take` and no `takeAll`: a node today's install made differently from the files is kept as it is, and listed.
5. Seed-firmware answers 200: the route sends the install's answer with `list: { state, version, counts, change, note }`. `state` is `'written'` when the operation's `change` isn't null and `'unchanged'` when it is.
6. Seed-firmware answers anything else: the route sends 500 `{ success: false, code: 'list-not-written', error, install }`. `error` says that firmware was installed and the list wasn't written, gives the operation's own error, and names `lifecycle migrate --migration installed-firmware-list`. `install` is the install's answer. An install without a list isn't finished (ruling 1), so the on-boot script tries again (Context 7). The body holds the install's own answer, `"success":true` and all, so the script counts an answer as success only when it starts `{"success":true` (Decision 12).
7. It runs what `callOperation` returned in `after`, once the response is out, as the operations' route does.

The route requires the operations module when a request runs, never at load.

`_seed.js` isn't edited or called from the route. `seed-firmware.js` gains two things (Decision 8 has the first):

- after its transaction and before `S.rulesCheck`, it calls the reader's `invalidate()` and then `ensure` with the graph's read. Its rules check then judges firmware's nodes from the list it just wrote, in a process that had loaded nothing. The server's next operation also loads the new list at once.

### Decision 8. The migration `installed-firmware-list`

A third entry in `_migrations.js`, after `event-less-nodes`:

- **`requires`:** `['tapestry-keys']`. Seed-firmware finds and writes nodes by `tapestryKey`.
- **`plan(system)`:** calls the reader's `invalidate()` and `ensure` with a read over `system.cypher`, then reads `firmwareState()`:

| State | `applied` | `needsBackup` | `changes` | `details` |
|---|---|---|---|---|
| `listed` | true | false | `{ list: false }` | `{ state: 'listed', version }` |
| `none` | true | false | `{ list: false }` | `{ state: 'none' }` |
| `unlisted` | false | true when files are carried, else false | `{ list: true }` | `{ state: 'unlisted', carried }` |

  `carried` is `carried().version` from `src/api/firmware/carried.js`, or null.
- **The backups of a failing migration** (review round 1, finding 5; round 2, R2-1; and the commit case). Every attempt takes a fresh backup, so a run always names a backup taken right before it. A failed attempt may still have changed the graph: seed-firmware's transaction is atomic, but its cache refresh and rules check run after it commits, and so do `runAfterAnswer` and the job's own last steps. Any of them can throw with the list already written, and the run is then recorded `failed`. So the run record says when an attempt is known to have written nothing: `runMigrateJob` writes `wroteNothing: true` when the attempt failed before `apply` was called, or when `apply` threw an error that says so. `applyList` says so for its own refusals before calling seed-firmware, and for seed-firmware's refusals that come before its commit or roll it back: `unknown-version`, `firmware-unreadable`, `no-assistant`, `not-firmware`, `address-held` and `busy`. Any other failure, `graph-unavailable` and an `interrupted` run among them, may have written.

  Before it takes its backup, an attempt asks `failedAttemptBackups(name)` which earlier backups go. It looks at the attempts finished since the last one that was done, and at their backups still in the store with the note `Before lifecycle migrate installed-firmware-list`. The first of those from an attempt that may have written is kept: it is the copy of the graph from before any write. Every other one goes (`store.removeBackup`, a rename out of the list's sight, then removal), and the job writes `backupDeleted` into that run's record. So the store holds at most two such backups: the first from before a write, and the latest. An attempt that is done deletes the same ones before its backup and then names only its own; the first backup from before a write stays after it.

  Deleting a backup of an attempt that wrote nothing loses nothing: the graph it holds is the graph the next attempt backs up. The deletion runs before the fresh backup, so a store with room for one backup still takes it. If the fresh backup then fails, the run fails with nothing changed. Backups the owner took are never touched. A download of a deleted backup that is under way when the next attempt starts breaks off, and the owner can download the new one.
- **On an instance that already has a list** it is applied: `lifecycle migrate` answers `already-applied`, takes no backup and changes nothing. It doesn't bring an older list up to the carried version; `lifecycle seed-firmware` does that.
- **On an instance with no firmware at all** it is applied too, since there is nothing to list. When firmware is installed there later, the install route writes the list.
- **`apply(plan, system, progress, run)`:**
  0. When the plan it is given is applied, it answers `{ already: true, state, version, list, change: null, … }` and runs nothing. The job plans again after the backup, and something else may have written the list while the backup was taken (review round 1, finding 12).
  1. With `details.carried` null it throws: the instance carries no firmware files, so seed-firmware has nothing to list from, and nothing was changed. No backup was taken, since `needsBackup` was false.
  2. `progress({ stage: 'seed-firmware' })`.
  3. It runs the operation as Decision 7 does, with the context `{ via: 'job', caller: { role: run.byRole || 'local', pubkey: run.by === 'local' ? null : run.by }, heldLock: run.runId }`.
  4. 200: the report is `{ version, counts, relationships: { added, removed, changed, kept } (each a count), change, list }`, with `list` the list's address. Anything else: it throws the operation's error.
- **`describe(report)`:** `Wrote the installed-firmware list (<list>) for firmware <version>, through seed-firmware: ` and then seed-firmware's own note, which names `take` and `takeAll` when nodes were kept. For a report with `already`: `The installed-firmware list (<list>) for firmware <version> was already there; nothing was changed.`

Three small edits carry it:

- `_jobs.js`: `runMigrateJob` passes a fourth argument to `apply`, `{ runId, by: request.by, byRole: request.byRole }`. The two older entries ignore it. For an entry with `oneFailedBackup`, installed-firmware-list's alone, it deletes the backups `failedAttemptBackups` names before it takes the run's own. It writes `wroteNothing: true` into the run's record when the run failed before `apply`, or `apply` threw an error that carries `wroteNothing`.
- `migrate.js`: the job's request gains `byRole`, the caller's role; the summary and description name the third migration; `run-tapestry-keys-first` already words its refusal from the entry's `requires`.
- `seed-firmware.js`: with `context.heldLock`, a run id, it skips `C.begin` and doesn't release the lock in its `finally`. The context is built by the server and the command, so no caller over HTTP can set it.

The deploy-safety answer sees a seed-firmware run by its lock's name. Under the migration the lock is the migrate job's, which that answer doesn't count today for either older migration. That is unchanged.

### Decision 9. What marks a file-imported firmware (a proposal)

This can't be settled here. It is a proposal for the owner and for the story that builds the file import.

**Proposed:** the mark is the installed-firmware graph itself. Any install that puts firmware in a graph writes it at the same address, with seed-firmware's mark (the node's `installed` record and the JSON's `installedFirmware` section), lists every node and relationship it made, and names itself in `installedFirmware.source.kind`. The readers of this story then need no change for an imported firmware. A firmware in the graph without that record is in the state `unlisted`, and Decision 6 refuses writes until it has one.

Until the owner rules, the reader keeps answering `source: 'seed-firmware'` for any record with the mark, as ADR 0080 Decision 7 has it.

### Decision 10. The allowed list goes from 16 to 13

Off the list: `src/operations/catalog/graph/_elements.js`, `_memberships.js` and `_sets.js`.

Staying, with why:
- `_concepts.js`, for `conceptNodes` alone (Decision 2). FL4 pins that one function.
- `src/operations/catalog/lifecycle/seed-firmware.js`, seed-firmware's source of today's files.

A new check, FL7, pins that no file under `src/operations/catalog/graph/` requires `src/firmware/target.js`.

### Decision 11. The suites

- `test/helpers/installedFirmwareGraph.js`'s `seedFirmware` takes `list.kept`, raw entries for `installedFirmware.keptRelationships`.
- The harness gives a state a list when the spec doesn't say: `spec.firmwareList` left out means that a state holding a kernel header and no installed-firmware graph gains one naming the kernel headers and supersets it holds. `false` leaves the state as it is, for the cases of the window. An object is `seedFirmware`'s `list`, for a suite that names what its cases treat as firmware's.
- Both fakes answer F4.
- The suites of `update-node`, `delete-node`, `delete-set`, `move-element`, `link-set`, `unlink-set`, `add-to-concept` and `remove-from-concept` run with the empty firmware folder (`childEnv(dir, { firmwareFolder: 'empty' })`) and name their firmware in `spec.firmwareList`. The default folder stays for the other graph suites until `JSON_SCHEMA_WORD_TYPES` moves.

### Decision 12. The on-boot script runs the migration (ruling 3)

`tools/firmware-on-boot.sh` reaches the server with `curl` on loopback, with no forwarding header, as the local operator: `GET /api/firmware/install-status`, then `POST /api/firmware/install`. Once the firmware it found is installed and its marker matches, and before it exits, it calls `POST /api/tapestry/lifecycle/migrate` the same way twice: first with the body `{"migration":"tapestry-keys","wait":600}`, then with `{"migration":"installed-firmware-list","wait":600}`.

- **Why tapestry-keys first** (review round 1, finding 6). installed-firmware-list requires tapestry-keys, since seed-firmware finds and writes nodes by `tapestryKey`. An instance where tapestry-keys hadn't run would refuse the list's migration `run-tapestry-keys-first` on every boot and stay in the window. Dropping the requirement isn't open, for the same reason. tapestry-keys answers `already-applied` once applied, so running it on every boot changes nothing after the first. The cost: an instance where tapestry-keys hadn't run takes that migration's backup, with the graph offline for it, on its first boot after this ships.
- Each call waits up to 600 seconds for its job (`wait`, the route's maximum), and `curl` allows 660. A job that outlasts it answers `running` and finishes by itself. While tapestry-keys' job still holds the lifecycle lock, the list's migration answers `busy`: the script asks again every `FIRMWARE_ON_BOOT_WAIT_SECONDS` seconds, up to `FIRMWARE_ON_BOOT_MIGRATE_TRIES` times (120). Any other refusal isn't asked again.
- An answer that starts `{"success":true` is logged with the state the migration answered. The same test now decides an install's answer, which the route's 500 `list-not-written` would pass where the test was "holds `"success":true`" (review round 1, finding 3).
- Any other answer, or no answer, is logged as a failed migration, and the script still exits 0. A failed migration never stops the boot, and the next boot tries again.
- The script runs this on every boot. On an instance that has a list, or has no firmware, the migration answers `already-applied` and changes nothing.

`test/brains-launcher-repo.test.js` already runs the script for real against a stand-in `curl` on `PATH` (F1 to F10). Its cases gain the migration calls: they count installs and migration calls apart, and new cases check the calls, their bodies and order, their place after the install, that a failed migration leaves the exit at 0, that `busy` is asked again, and that the route's real 500 body writes no marker.

## Consequences

- **Enables:** the refusals that guard firmware work with no firmware folder, on any firmware that leaves a list. Three more files leave the allowed list.
- **Every graph write and `rules repair` is refused on an existing instance until its migration runs.** The refusal names the command. The migration takes a backup first, so the graph is offline for that while. The on-boot script runs it (Decision 12); an instance that doesn't run that script needs someone to run the command once.
- **The install route takes longer.** It adds one seed-firmware run: a read of firmware's nodes, one transaction that records about 460 nodes, the cache, and a rules check. The on-boot script allows 900 seconds for the call. The added time wasn't measured.
- **Changed answers, with a list:**
  - `firmware-prunes` covers all 41 firmware concepts' supersets, 11 more than before (Decision 3).
  - `keptIn` keeps a section beside a firmware set or core node (Decision 3).
  - The refusals name the list where they named a file, and `firmware-link` and `firmware-membership` no longer say which part of the definition makes the link.
  - A firmware node the files define and a seed-firmware run found blocked isn't listed, so it isn't firmware's.
  - A node an older firmware made and the carried files no longer define stays listed only while seed-firmware lists it.
- **`isFirmwareSetLink` answers false.** It stays exported for its callers. A later story can remove it.
- **A built-in refusal joins every write of the graph and rules groups,** so each such operation's listed refusals gain `firmware-unlisted`, and the suites that pin those lists change.
- **Firmware reinstall required?** No. Existing instances run the migration once.
- **Not checked, for the build:**
  - whether a suite of Decision 11 reaches `conceptNodes`, and whether the files module answers `JSON_SCHEMA_WORD_TYPES` with an empty folder;
  - that seed-firmware over a graph today's install filled lists every relationship letter at its graph address, which Context 3 takes from reading `_seed.js` (the test plan's SL1 checks it);
  - the cost of the two lookup maps over 936 relationships, built at most once in five seconds.

## Questions for the owner

1. **The window (Decision 6).** Answered by ruling 3: the on-boot script runs the migration (Decision 12).
2. **The words in `src/operations/rules/word-types-hold-concept-keys.js`.** It printed `firmwareNodeAddresses().problems` inside two sentences: "Firmware's definition can't be read, so firmware's own nodes can't be told from the instance's: …" and "Mend the firmware folder: …. Then repair again." After this story the only problems are a missing key and a missing list, so both sentences named the wrong cause. Answered by ruling 4: it prints the problem alone, then a sentence of what to do; review round 1 made it a full sentence, "Repair again once the problem is mended."
3. **The file import's mark (Decision 9).**
4. **`firmware-prunes` at 41 concepts (Decision 3),** if the owner would sooner drop the refusal for the 11. The choice covers both of link-set's refusals: the direct link `firmwarePrunes` finds, and the loop through such a superset that `firmwareLoops` finds (ADR 0102 Decision 6).

## Amendment (rebase over stories 96, 101, 102, 106, 111, 113)

Story 111 merged first, and its read of the rulebook is the reader's F3, so this story's read is F4 and runs last: a load over a graph with no list now runs four statements, and F4 asks for the seventeen headers `KERNEL.slugs` holds since story 96. A rule element counts only when the list names it (ADR 0111 Decision 1), so the list the harness adds names the rulebook's elements, the graph's or the twelve it answers in their place. The allowed list goes from story 111's 16 to 13, and this story's check is FL7, since FL6 is story 111's. With `isFirmware` and `isFirmwareNode` on the list: story 111's RB21 turns from a 500 naming the manifest to 200, as it foresaw; story 103's `firmware-slug` refuses a slug the list names, so its suite names `image` in its list; story 118's set-link nodes are firmware's nodes by the list, so BS1 holds that `isFirmwareNode` marks each and `isFirmwareSetLink` none, and BS5 that R1's way on for a damaged one is firmware's. `unlink-set` still refuses `firmware-link` before story 101's reach check, and RS14 names its link in the list. Story 113's `ownsHeader` sits beside the new exports unchanged. The install route answers a thrown seed-firmware with a fixed sentence through `answerFailure` (ADR security-auth-exposure/0008), where it answered the error's words.

Story 102 merged after the first rebase. Its `firmwareLoops` read the files; it now reads the reader and covers every firmware concept's superset, as `firmwarePrunes` does, so its LP11, a loop through property's superset, turns from 200 to 409 `firmware-prunes`.

Story 106 merged next and retires `property-has-one-parent` from `rules check` and `rules repair`, so RB21 runs `word-types-hold-concept-keys`, the one rule left, which marks a finding through `isFirmware`; with the firmware folder empty it still answers 200, as with firmware/active.

## Out of scope

- The protected paths.
- `src/operations/write.js`, and the write guards in `create-concept.js`, `update-concept.js`, `link-set.js`, `unlink-set.js` and `mark-field.js`.
- `JSON_SCHEMA_WORD_TYPES`, the normalize routes and the rulebook.
- `src/api/firmware/ready.js`, which is unchanged.
- Running the migration at deploy. The on-boot script runs it (Decision 12).
- The file import and what it writes.
