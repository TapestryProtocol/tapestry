# Test Plan: Story 124, the writes outside the write path, guarded or owner-only

**Story:** `engineering-team/stories/graph-operations-first-slice/124-writes-outside-the-write-path.md`
**ADR:** `engineering-team/decisions/graph-operations-first-slice/0124-writes-outside-the-write-path.md`
**Date:** 2026-12-11

Stack-free. One new suite, `test/operations/graph/protected-outside-write-path.test.js`, found by `test/operations.test.js` and by the gate through the registry's `{ file: 'operations.test.js', expand: 'operations' }` entry, so it needs no line in `test/registry.js`. It exports `{ run }` from `graphOpsSuite.js`'s `makeSuite`. One new helper, `test/helpers/outsideWritePathGraph.js`.

## The graphs

Every statement runs on the Cypher engine (`graphFake: { stateFile, engine: 'cypher' }`), so the guard's reads run as Neo4j would run them. The assistant is `importFixtures.js`'s `KEYS.ta` and the owner its `KEYS.ownerSigner`, as in export nostr's suites, so one graph serves `runImport` and `runExport`: export signs with the assistant's key, and the guard finds the instance's own concepts by the assistant's pubkey.

- **WORLD** (`outsideWritePathGraph.js`'s `world()`): `exportFixtures.js`'s `firmwareOnly()` (firmware's concepts as an install leaves them, their letters in the own relay), then, made by the real graph operations as the owner: the concepts `protected`, `ruling`, `toy`, `ball` and `shelf`; ball's superset linked under toy's; toy's header added to `protected`; three elements of `ruling` (toyRuling naming toy, ballRuling naming ball, shelfRuling naming shelf); the elements Teddy (toy), Red (ball) and Oak (shelf), and Oak's description given a markdown link to Teddy, `[Teddy](tapestry:<key>)`. So toy is marked, ball is protected below it, and shelf is free.
- **PLAIN** (`plain()`): the same firmware with shelf and Oak alone, and neither a `protected` nor a `ruling` concept.

The letters an import reads are alice's (`KEYS.alice`), on `wss://relay.example.com` (the fake relay and DNS of `relayFake.js`). Each test runs the harness over a fresh copy of one graph and reads the state file afterwards; the state's log holds every statement each transaction ran.

## Coverage

| Criterion | Tests |
|---|---|
| AC1 | OW1, OW2 |
| AC2 | OW3, and `lifecycle/migrate-job.test.js` (the owner's run of installed-firmware-list through seed-firmware) |
| AC3 | OW4, OW5, OW6 |
| AC4 | OW7 |
| AC5 | OW8 |
| AC6 | OW9 |
| AC7 | OW11, OW12, OW13 |
| AC8 | OW14 |
| AC9 | OW10, OW15 |
| AC10 | OW16, OW17 |
| AC11 | OW18, OW19 |
| ADR Decision 2, "not tried again" | OW6 |
| ADR Decision 3, a held node is not in `sent` | OW12 |
| `protected.js`'s non-throwing judge | OW20 |
| Review round 1: a graph import's second reading, held (finding 1) | OW21 |
| Review round 1: export holds a `changed` letter (finding 2) | OW13 |
| Review round 1: the touches of a merge, a wire, a merged placeholder and an author (finding 3) | OW22, OW23, OW24, OW25 |
| Review round 1: the state after the write decides (finding 4) | OW26 |
| Review round 2: a letter held on both readings of a graph import (finding 1) | OW27 |
| Review round 2: a letter already in the graph, held on the second reading (finding 2) | OW28 |

## Tests

### Decision 1: three lifecycle operations are owner-only

- **OW1** Each of `lifecycle restore`, `lifecycle migrate` and `lifecycle seed-firmware` declares `access: 'owner-only'`. Over HTTP, an admin's call of each is refused 403 `not-allowed` before its inputs are read (each is sent an input it would refuse, so the refusal shows the gate answered first), and an admin's `seed-firmware {}` leaves the graph as it was and records no entry. The owner's and a local caller's same calls get past the gate: each answers 400 for its input, not 401 or 403.
- **OW2** The admin's operations list leaves the three out and keeps the rest of the lifecycle group; the owner's list has each, with access `owner-only`. The generated `/docs` entry of each says "the owner only".
- **OW3** In process: `migrate installed-firmware-list`'s apply, given a run started by the owner and one started by a local caller, calls `lifecycle seed-firmware` (its call stubbed) with the run's caller, and that caller passes `gate` for seed-firmware's own access, `owner-only`.

### Decision 2: import nostr runs the guard on each event

- **OW4** Over WORLD, an admin imports alice's letter Z, whose `z` tag names toy's header, and alice's plain note, in one call. Z answers `protected`, with `concepts` `[toy]`, `node` null, and a `reason` that names "toy" and its key, says it cites no ruling, and says to send the same import again with `ruling` set to the ruling's tapestryKey. Nothing is at Z's address and no `HAS_ELEMENT` was made into toy's superset. The note answers `recorded`; `counts.protected` is 1 and `changes` 1.
- **OW5** The owner imports alice's item A1, whose `z` tag names toy's header (so A1 is an element of toy), and her item A2. Then, as an admin: A1's newer version (its own node is in toy); alice's element E whose `n` tag names A1 (a membership from A1); her relationship letter SUPERCEDES from A1 to A2 (a structure claim from A1); and her relationship letter IS_A_PROPERTY_OF from A2 to A1 (a property link into A1). Each answers `protected` naming toy. A1 still holds its first version, and E, the two relationship letters and their relationships are not in the graph.
- **OW6** In OW4 and OW5, each held event's transaction rolled back once: the log holds one rollback for each, and no event was tried again.
- **OW7** As an admin, alice's note whose `a` tag names Teddy's address and whose `b` tags name Teddy (a reference) and toy's header (`inherit`), and her reaction (kind 7) whose `a` tag names Red, are each `recorded`, with no `ruling` in their entries, and the `REFERENCES` and `INHERITS_FROM` relationships are in the graph.
- **OW8** As an admin: Z with `ruling` toyRuling is `recorded`, its node is in toy, and its stored entry holds `ruling` toyRuling; a letter in ball with toyRuling is `recorded` too. A letter in toy with shelfRuling answers `protected`, saying the ruling it cites doesn't name it; with a random key, and with Teddy's key, it says the key is no ruling of the owner's. `ruling: "x"` is 400 `invalid-input` naming `ruling`.
- **OW9** As an admin, citing toyRuling: a letter whose `z` tag names `protected`'s header, and one naming `ruling`'s, each answer `protected`, naming that concept, with the words that only the owner changes them and no ruling opens them.
- **OW10** The owner and a local caller each import a letter in toy and A1's newer version: each is `recorded` or `updated`, its entry holds no `ruling`, and neither run made the guard's read (`OWN_READ`) once.

### Decision 3: export nostr runs the guard on each node, before it signs

- **OW11** Over WORLD, an admin's `export nostr` of Teddy answers its letter `protected`, with `concepts` `[toy]` and the reason; it signed nothing, the own relay holds nothing at Teddy's address, Teddy has no `id`, and `change` is null. The same with `dryRun: true` answers `protected` too.
- **OW12** An admin's `everything` export: each node of toy and ball the call would sign (their headers, core nodes, Teddy and Red) and each node of `protected` and `ruling` (the rulings included) answers `protected`; shelf's nodes and Oak are `new`, signed and recorded. Oak's letter drops its link to Teddy and reports it `link-dropped`, since Teddy gets no letter in the call. The entry names no held node and holds no `ruling`.
- **OW13** (one run with OW14) Once Teddy has a letter, from OW14's export citing toyRuling, an admin's export of Teddy to `wss://accepts.example.com`, which doesn't hold it, answers `protected`, nothing went to that relay, and no entry is recorded. An admin's export of Teddy with no relay named, which sends nothing, answers `unchanged` with Teddy's id. Then the owner changes Teddy's description, so its letter would be `changed`: an admin's export of Teddy citing no ruling answers `protected`, nothing more is signed (two signings in the run), no entry is recorded, and the own relay's newest letter at Teddy's address, and Teddy's `id`, are still the first.
- **OW14** An admin's export of Teddy citing toyRuling answers `new`, signed, accepted by the own relay and recorded, and the entry holds `ruling` toyRuling; of Red citing toyRuling, the same. Two letters are signed in the run. (Teddy citing ballRuling, `protected`, is in OW11.)
- **OW15** The owner's `everything` export over WORLD answers no `protected` letter (Teddy and toy's ruling are `new`), and its entry holds no `ruling`; a local caller's export of Teddy to `wss://accepts.example.com` sends it there; neither made the guard's read.

### Nothing else changes

- **OW16** Over PLAIN, the owner and an admin each import the same letters (a note, an item in shelf, and an older version of that item): the answers' outcomes and counts are the same, and the admin's statements, the guard's reads left out, are the owner's, in order. The admin's run made the guard's read once for each event, and once more for each event that changed the graph.
- **OW17** Over PLAIN, the owner's and an admin's `everything` exports answer the same outcomes and counts, and the admin's statements, its one guard read left out, are the owner's.

### Docs, and the catalog

- **OW18** `import nostr` and `export nostr` declare `ruling` (text, optional, `protected.js`'s `RULING_INPUT`), list no `protected-concept` refusal, have `protected` among their outcomes and counts, and their descriptions say an admin's item that would change a protected concept is held as `protected`, with `concepts` and `reason`, and the call goes on. `protected-concepts.test.js`'s PC18 now lets these two take `ruling` with no `protected-concept` refusal.
- **OW19** The external CLI's skill, under "A concept the owner protects", says what an agent does with a `protected` outcome of `import nostr` or `export nostr`: the item is held, the rest of the call went on, ask the owner for a ruling and run the same command again with `--ruling <key>`. The README says the same in brief.
- **OW20** In process, `protected.js`'s `hold` answers `{ held: true, concepts, reason }` where `judge` would throw, with "the same import" in place of "the same write" when asked, and `{ held: false, opened }` where `judge` answers; `judge` still throws its words unchanged.

Added at review round 1, each over WORLD. The first is its own run; OW22 to OW26 share one staged run: the owner imports alice's letters, marks two of the placeholders they made (with `tolerate: true`, since a placeholder has no name), then an admin imports, and last the owner puts alice's person node into ball and an admin imports one more of her letters.

- **OW21** The owner imports ga1 (z into toy) and ga2. An admin's graph import of Root: Root lists G1 as a node and imports G2 then G1; G1's relationship `ga1 IS_A_PROPERTY_OF ga2` names slugs only G2 gives. G1 is recorded on the first reading and held on the second: it answers `protected` with its node's key (not null), `concepts` toy, and words that say its record stays and only the relationships reading it again would add were held, then the judge's. G1's node and its one entry stay; ga1 has no IS_A_PROPERTY_OF.
- **OW22** (the merge's MOVED_FROM) The owner's c-q holds an `a` tag to Q's address and a3 (z into toy) a `b` tag to Q's id, so Q has a placeholder at its address and one keyed by its id. An admin's import of Q would move a3's reference onto Q's node: `protected`, naming toy; the id placeholder stays.
- **OW23** (WIRE) The owner's a4 is in toy and carries a `z` tag naming alice's header H. An admin's import of alice's relationship letter `H IS_THE_CONCEPT_FOR S` would make S HAS_ELEMENT a4: `protected`, naming toy; H is the concept for nothing.
- **OW24** (the merged placeholder's key) The owner puts Q2's id placeholder (from b2's `e` tag) into toy. An admin's import of Q2, which would merge it: `protected`, naming toy; the placeholder stays.
- **OW25** (AUTHORS) The owner puts alice's person node into ball. An admin's import of a new letter by alice, n6, which would make a new AUTHORS out of that node: `protected`, naming ball.
- **OW26** (the state after) The owner marks the placeholder at alice's header address hp (from e5's `a` tag). A placeholder has no header label, so before the write no concept is protected there. An admin's import of hp's header letter fills it, and it becomes a marked header: held by the state after alone, naming hp's key; the placeholder stays a placeholder.

Added at review round 2, each its own run over WORLD:

- **OW27** The owner imports gb1 (z into toy) and gb2. G1 lists both as nodes and has `gb1 IS_A_PROPERTY_OF gb2`; Root lists G1 as a node and imports it. An admin's graph import of Root reads G1 twice and is held both times. G1 is not in the graph; its answer is `protected` with `node` null, names toy, and its reason is the judge's words alone.
- **OW28** As OW21, but the owner imports G1 too before the admin's graph import, so the first reading is `unchanged`. The second reading is held; G1 keeps its node, names toy, and its reason says the node was in the graph before this call, not that it was recorded in it. G1 has only the owner's entry.

## Existing suites

Every suite that called `lifecycle restore`, `lifecycle migrate` or `lifecycle seed-firmware` as an admin now calls it as the owner, which is the only change each needs; each is named in its commit. `protected-concepts.test.js`'s PC18 changes as OW18 says. The import and export suites (`test/operations/import/*`, `test/operations/export/*`) pass unchanged except where they pin the outcomes' list, the counts' keys or the inputs, which gain `protected` and `ruling`.

## Not covered here

- A live instance. By hand on a throwaway instance: the owner protects a concept, and an agent signed in with its own key (local trust off) imports a letter into it and exports everything, sees `protected`, and passes with a ruling.
- Timing the import's guard on a large graph (ADR Out of scope).
- The routes under `/api` (ADR Out of scope).
