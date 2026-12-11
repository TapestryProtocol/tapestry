# ADR 0124: The writes outside the write path, guarded or owner-only

**Status:** Accepted (the owner, 2026-12-11: guard or owner-only for each operation, and Q1 to Q3 as recommended; see "The owner's ruling")
**Date:** 2026-12-11
**Story:** `engineering-team/stories/graph-operations-first-slice/124-writes-outside-the-write-path.md`
**Builds on:** ADR graph-operations-first-slice/0100 (the protected-concepts guard: Decisions 1 to 4, Decision 5 and Out of scope, which this ADR takes up), 0032 (import nostr: one transaction an event, Decision 7), 0034 (export nostr: sign, send, then record, Decisions 1 and 8); ADR graph-operations-foundation/0004 (the write path)

## Context

1. **What is left open.** ADR 0100 holds an admin's write to the owner's protected concepts in `writeStep`. Its Decision 5 leaves five operations as they were, since none of them goes through `writeStep`: `lifecycle restore`, `lifecycle migrate`, `lifecycle seed-firmware`, `import nostr` and `export nostr`. Each is `owner-and-admins`, so an agent's admin key calls each of them with no guard.
2. **What each one writes.**
   - `lifecycle restore` replaces the whole graph, the Tapestry LMDB, the assistant's key and the admins with a backup's. It has `run`, and its change is the whole graph: no change names a node.
   - `lifecycle migrate` runs one of four one-time migrations as a job. `word-over-concepts` puts every own concept's superset under word's, the protected concepts' too. `installed-firmware-list` calls `lifecycle seed-firmware` with the run's caller (`_migrations.js`).
   - `lifecycle seed-firmware` installs or updates firmware's nodes through `_seed.js`. With `take` or `takeAll` it overwrites the owner's edits, so a firmware concept the owner marked (such as `set`) changes.
   - `import nostr` records each event in a transaction of its own and records a change entry for it (`catalog/import/_letters.js`'s `record`). A newer version of another author's event updates its node, and its claims add or take out relationships: memberships (`z`, `n`), property links (`s`), structure claims and references (`b`, and a tag's reference).
   - `export nostr` signs the instance's own nodes as letters, sends them to its own relay and to the relays named, and then records on each node the letter it holds, in one change entry (`catalog/export/_record.js`). It changes nothing else on a node, and what it sends is the node as the graph holds it.
3. **Owner-only exists and is unused.** `declaration.js` allows `owner-only`. `gate` in `src/operations/http.js` passes `local` and `owner` everywhere and refuses an admin on an owner-only operation with 403 `not-allowed`. The list and `/docs` leave an owner-only operation out for an admin, and the command's help says "the owner only".
4. **`_seed.js` is a protected path.** A guard inside seed-firmware's writes would change it.

## The owner's choice (2026-12-11)

| Operation | Choice |
|---|---|
| `lifecycle restore` | owner-only |
| `lifecycle migrate` | owner-only |
| `lifecycle seed-firmware` | owner-only |
| `import nostr` | runs the guard |
| `export nostr` | runs the guard |

## Options considered

### Q1. What an import or export does with one protected item

- **Refuse the whole call** with 403 `protected-concept`, as a write through the path is refused. An agent's `export nostr` with `everything: true` would then fail on any instance where the owner protects a single concept, and an import of 200 events would fail for one of them.
- **Hold that item and carry on.** The event or the node gets an outcome of its own, `protected`, with the concepts and the words a refusal gives, and the rest of the call goes on. Each operation already answers item by item: import's `failed`, export's `not-own`. Recommended.

### Q2. Which nodes an event changes

- **Every key in its change entry.** Import's entry names in `nodes` both ends of each relationship it makes or takes out. A reaction or a comment on the owner's protected element, which only adds a reference from the new event, would be held for an agent.
- **The ends the write path counts.** The event's own node, every placeholder it made, and each relationship's `from`; its `to` as well, except for a reference (`REFERENCES` or `INHERITS_FROM`). A membership or a property link changes both of its ends, as `add-to-concept` names both the element and the concept. A reference into a protected node is free, as ADR 0100 Context 9 has it for the write path. Recommended.

### Q3. When export judges

- **Before it signs.** One read of the protected state before step 4 (`exportScope` in `catalog/export/nostr.js`). A node held is not signed, not sent and not recorded. Recommended.
- **When it records.** `_record.js` runs in a transaction, so the guard could read there, but the letters are already in the relays by then and can't be taken back.

## The owner's ruling

The owner accepted the three recommendations as written (2026-12-11): a held event or node is an outcome of its own and the call goes on (Q1); a reference into a protected node is free (Q2); export judges before it signs (Q3).

## Decisions

### Decision 1. `restore`, `migrate` and `seed-firmware` are owner-only

- Each declaration's `access` becomes `owner-only`. The owner and a local caller call them as before. An admin gets 403 `not-allowed`, and the list, `/docs` and the external CLI's list leave them out for an admin.
- `migrate`'s `installed-firmware-list` calls `seed-firmware` with the run's caller, which is now the owner or a local one, so it passes `gate` as before.
- No code under `_seed.js` changes.

### Decision 2. `import nostr` runs the guard on each event, in that event's transaction

- **Who is held.** The callers ADR 0100 Decision 3 holds: every caller but the owner and a local one.
- **The ruling.** `import nostr` takes `ruling`, optional, as every write through the path does (ADR 0100 Decision 2). The declaration states it, since `describe` adds it only to an operation with `apply`. One ruling stands for every event of the call.
- **The guard's steps.** For a held caller, `record` reads the protected state through the event's transaction before it writes (`stateOf`), and the cited ruling with it (`rulingOf`). After the event's writes, when something changed, it reads the state again and calls `judge` with the keys the event changed (Q2). A refusal there rolls the event's transaction back.
- **The keys an event changed** are its own node, every placeholder it made, the `from` of each relationship it made or took out, and that relationship's `to` too unless it is a `REFERENCES` or an `INHERITS_FROM`. `record` collects them beside the entry's `nodes`, and the entry's shape doesn't change.
- **The outcome.** A held event's outcome is `protected`, with `concepts` (the tapestryKeys `judge` names) and `reason` (its words, with "the same import" in place of "the same write"). It is not tried again, and the call goes on with the next event. `counts` counts it.
- **The entry.** An event that passed by a ruling records `ruling` on its change entry, as `writeStep` does.
- **Cost.** One read an event on an instance with neither control concept, and two when the event changed something. With a `protected` or `ruling` concept, five before and five after, as for a write.

### Decision 3. `export nostr` runs the guard on each node, before it signs

- **Who is held, and the ruling.** As in Decision 2: `export nostr` takes `ruling`, and one ruling stands for the call.
- **One read.** For a held caller, after the scope is classed and before any letter is signed, the call reads the protected state once (`stateOf`) and the cited ruling (`rulingOf`).
- **What is held.** Each node the call would sign a letter for, or send an unchanged letter of to a relay that doesn't hold it, is judged as a write that changed that one node, with the same state before and after (`judge`). A node of a control concept is held whatever the ruling. A protected node the ruling doesn't open is held.
- **The outcome.** A held node's outcome is `protected`, with `concepts` and `reason`, in a dry run too. It is not signed, not sent and not recorded, and the call carries on. A letter that names it is built as it is today: the link becomes the node's naddr when the node already has a letter, and is otherwise dropped and reported.
- **The entry.** When the ruling opened a node whose letter was recorded, the entry records `ruling`.
- **What is not seen.** The state is read once, before the letters are signed. A concept the owner marks between that read and the record is not judged in that call.

### Decision 4. ADR 0100 Decision 5 is amended

ADR 0100 gets Amendment 4, which points here: the five operations are either owner-only or guarded, and Decision 5 no longer stands.

## Consequences

- An agent restores, migrates and installs firmware only through the owner. On an instance run from a checkout with local trust on, every caller on the machine is local and passes (ADR 0100 Decision 3).
- An agent imports and publishes as before, and is held only on the items that touch a protected concept.
- An import of many events costs two reads an event more on an instance with neither control concept.
- On an instance with no assistant pubkey, `stateOf` answers `EMPTY` (`ownConcepts` reads no own concept), so an admin's import and export hold nothing there, as ADR 0100 accepted for writes through the path. Such an instance has no own `protected` concept to hold by.
- **What changes.** The three lifecycle declarations' `access`; `import/nostr.js` and `import/_letters.js`; `export/nostr.js`; `protected.js` gains what both share (the outcome's words, and judging one node without throwing). The external CLI's skill and README say what an agent does with a `protected` outcome.
- **Protected paths.** Nothing under `src/operations/rules/`, `src/firmware/`, `firmware/`, `docs/GRAPH_RULES.md` or `src/operations/catalog/lifecycle/_seed.js` changes.
- **Firmware reinstall required?** No.

## Amendment 1 (the build, 2026-12-11)

Two things Context 3 and Decision 1 say were wrong, and the build does what the code allows:

1. **The admin's 403 over HTTP.** The central check in `src/middleware/auth.js` refuses an admin on an owner-only route before the operation runs, with 403 and the words "Only the owner can do this.", and no `code`. That is how every owner-only route answers today. `gate`'s 403 `not-allowed` is what the internal command and a job see.
2. **`/docs`.** The page is built once, when the control panel starts (`bin/control-panel.js`), and is the same for every caller. It lists the three for "the owner only", as it lists every owner-only operation. The list route and the external CLI's list leave them out for an admin.
3. **Where `gate` runs** (review round 1). Only the HTTP handler calls `gate` (`src/operations/http.js`). `callOperation` checks no access: the internal command calls it as `local` (`src/operations/cli.js`), and a job calls it with the caller its run recorded. So item 1's last sentence and Decision 1's second point are wrong as written: neither the internal command nor a job ever sees `not-allowed`, and `migrate installed-firmware-list` doesn't pass `gate` when it calls `seed-firmware`. It runs with no access check, carrying the caller of its run (`_migrations.js` `applyList`), and that caller is one HTTP's `gate` already let through for `migrate`, the owner or a local one, or the internal command's `local`.
4. **A migrate an admin queued before this change.** A `migrate` run an admin started before this change deploys, and that runs after, still runs, and calls `seed-firmware` as that admin, since a job checks no access. The build adds nothing to refuse it.

## Out of scope

- **The routes under `/api`.** The route table (`src/middleware/routeAccess.js`) opens 135 actions to the owner and admins, among them `POST /api/firmware/install`, `POST /api/normalize/restore-brain`, `POST /api/io/imports/:tempId/execute` and `POST /api/neo4j/event-update`. They write without the operations and without the guard.
- **`lifecycle auto-adopt`.** An admin may turn the automatic adopt on. The program it switches calls `graph adopt` as `local`, which the guard passes (ADR 0100 Decision 3).
- **`lifecycle upload-backup`.** An admin may upload a backup. Only the owner can now restore one.
- Reading the protected state once for an import call, in place of once an event.
- Timing the import's guard on a large graph. The live check of ADR 0100's guard times a write and a batch.
