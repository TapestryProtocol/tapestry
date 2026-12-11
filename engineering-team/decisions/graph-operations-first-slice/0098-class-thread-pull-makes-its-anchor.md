# ADR 0098: The class-thread pull makes its own anchor when the graph lacks it

**Status:** Accepted (2026-12-10, by the repo owner, as written: the open questions below stay for later tasks, and this story builds without their answers)
**Date:** 2026-12-10
**Story:** `engineering-team/stories/graph-operations-first-slice/98-class-thread-pull-makes-its-anchor.md`
**Builds on:** ADR community-reference/0008 (the community Superset and its link), 0010 and 0011 (the class-thread pull, its walk and its trust constraints), 0035 (import, then prune; a reference the instance curates itself); ADR graph-operations-first-slice/0037 (seed-firmware), 0043 (firmware ships as pinned releases), 0070 (local trust), 0028 (firmware's links, Decision 6), 0032 (import nostr)
**Amends:** ADR community-reference/0008, 0010 and 0011, in the items Decision 7 lists
**Amended by:** ADR graph-operations-first-slice/0112 Decision 9 (2026-12-11, on merging story 112): a community reference carries no relay hints, so the anchor step reads the letter from the route's community relay, `COMMUNITY_RELAY`, and its two refusals name that relay where they named the reference's. Its codes, checks, writes and link are as written.

## Context

1. **What the pull starts from.** `POST /api/concept/:handle/pull-community-class-thread` (`src/api/concept/pullClassThread.js`) reads the concept's `communityReference` from the firmware manifest, builds the community Superset's address `39999:<curator>:<d-tag>-superset` (`:116`), and asks the graph for a node labelled `Superset` at it (`:127-131`). With none it answers 400 and stops (`:132-137`). This ADR calls that node the anchor.
2. **How the walk uses the anchor.** The walk starts its queue at the anchor's address (`:143-144`) and asks the reference's relay hints for kind-39999 letters that name it in an `n` or `s` tag, and at the first level for letters `z`-tagged at the curator's header. For each letter the curator signed it publishes to the instance's own strfry, imports with `buildImportCypher`, and MERGEs `HAS_ELEMENT` or `IS_A_SUPERSET_OF` from the parent, matched as a node with that `uuid` labelled `Superset` or `Set` (`:238-268`). So the walk needs a real node at the address, with the label. The address alone is not enough.
3. **How the local concept reaches what was pulled.** Through one relationship: `(local superset)-[:IS_A_SUPERSET_OF]->(community Superset)` (ADR community-reference/0008). The walk never writes it. ADR community-reference/0011's second trust constraint says it is "established by firmware install, not by Phase B".
4. **Who makes the anchor and the link today.** Only `POST /api/firmware/install`. Its community-reference pass fetches the Superset letter from the relay hints, publishes it, imports and prunes it, and sets the label (`src/firmware/install.js:1197-1233`). After the derive pass it MERGEs the link between two fixed addresses (`:1400-1416`).
5. **Seed-firmware reads no relay.** Its source, `src/firmware/target.js`, "asks no graph, relay or key" (`:11`). For a community reference it writes the header's pointer `b` and its `REFERENCES` claim (`:478-492`), and `_seed.js` makes a placeholder at the curator's header when no node holds that address (`:610-627`). ADR 0037 says of this step: "The curator's letters aren't fetched: today's pass and import nostr do that" (its Decision 4, the pass-by-pass list's item on the community references). Its answer ends "Nothing was signed or sent to any relay." (`seed-firmware.js:62`).
6. **With local trust off the route installs nothing.** It answers 409 `local-trust-off` (`src/api/firmware/installRoute.js:23-24`). So on an instance seed-firmware installed with local trust off, nothing makes the anchor, and the pull's refusal says so.
7. **The pull itself works with local trust off, as far as its own calls go.** The route is the owner's (`src/api/index.js:745`, `src/middleware/routeAccess.js:171`), reached by a signed-in owner. Its two calls to the server, `GET /api/relay/external` and `POST /api/strfry/publish` of a letter someone else signed, are public (`routeAccess.js:372`, `:445`). ADR 0070's table of loopback callers says the same of it.
8. **The link is already counted as firmware's.** `firmwareLinks` lists, as part (d), a link from the concept's superset to `39999:<pk>:<d>-superset` for each community reference the instance doesn't curate itself (`src/operations/catalog/graph/_sets.js:312-314`, `:393`). `graph unlink-set` refuses to take it out, with `firmware-link` (`unlink-set.js:21`, `:80`).
9. **Two kinds of instance run with local trust off.**
   - A container whose operator set `TAPESTRY_LOCAL_TRUST=off`. It has strfry and `cypher-shell`.
   - A run from a checkout (`docs/DEVELOPMENT.md:135-148`). It has no strfry, and its host has `cypher-shell` only if someone installed it.
10. **The walk writes each letter through `cypher-shell`.** `executeCypher` (`src/api/neo4j/eventSync.js:376-379`) hands its statements to `cypher-shell`, and with no such program it rejects with "not installed" (`src/lib/cypher-shell.js:102`). The walk counts that under `errors` with the step `materialize` and goes on (`pullClassThread.js:237-243`). Its edge MERGEs go through the bolt driver (`writeCypher`). This was read from the code. The pull was not run on a checkout.
11. **Import nostr can record the same letter.** `import nostr` reads one public relay, checks each letter's id and signature, and records it with the role labels its JSON's word types give (`src/operations/catalog/import/nostr.js:1-15`, `_letters.js:44-45`, `:165`). `docs/GRAPH_OPERATIONS_CATALOG.md:252` names it as the operation that stands for the pull route in the end. Whether the curators' Superset letters have word types that give the `Superset` label was not checked against a relay.
12. **Two planned tasks touch the same ground.** One has seed-firmware install a pinned release fetched from relays, reusing import nostr's relay reading and letter checks (ADR 0043 Decisions 1, 4 and 8). The other makes seed-firmware the install: the route, the Dashboard's button and the install at first start run seed-firmware and then `export nostr` over what it wrote. ADR 0043 Decision 6 keeps the community references in the repo and says the community-reference pass "reads them at install". It doesn't say where that pass lives once seed-firmware is the install.
13. **Protected paths.** `src/firmware/`, `firmware/`, `src/operations/rules/`, `docs/GRAPH_RULES.md` and `src/operations/catalog/lifecycle/_seed.js` change only on the repository owner's word.

## Options considered

### Option A. Seed-firmware fetches and writes the community Superset after its own write

After its transaction, `lifecycle seed-firmware` reads each reference's relay hints, records the Superset letter and writes the link.

- **Files.** `seed-firmware.js` and a new helper beside it could do the fetch and two writes without a protected path. Done properly it needs two: the link belongs in the target's relationships (`src/firmware/target.js`), and the write belongs in the install's plan, change entry and installed-firmware graph (`_seed.js`), so that a later install can tell a link it made from one the owner made. Without them it is a write hung on the side of the operation, in no record.
- **Seed-firmware's promise.** A read is not a send, so the sentence "Nothing was signed or sent to any relay" stays true. What changes is that an install from files starts to depend on the network. It would hold the lifecycle lock across up to six relay reads, or write after letting it go. A relay that doesn't answer has to be a skip, so the answer needs new fields and a second failure rule.
- **ADR 0043.** A pinned release stops the whole install on one missing letter (Decision 4). A community Superset is no member of a release, and a missing one must not stop anything. The two rules would sit in one operation. ADR 0037 already says seed-firmware doesn't fetch the curator's letters.
- **Trust.** The curator's letter, by address, checked with import nostr's reader and checks.
- **The link.** Made by the install, which fits part (d) of `firmwareLinks`.
- **Once seed-firmware is the install.** This is where an install-time pass would live, so it fits that end state. It wants the pinned-release task's relay reading in seed-firmware first.
- **Cost.** Every install reads relays for anchors that most owners never pull from. ADR community-reference/0010 turned down pulling at install for the same reason.
- **Tests.** Stack-free, with `test/helpers/relayFake.js`.

### Option B. The pull reaches its anchor through the header's `REFERENCES` claim

The pull reads the local header's pointer `b`, or the claim it derives, to find the curator's header, and builds the Superset's address from that.

- **What it gives.** The same address the manifest gives today, read from the graph. That matters once the firmware files leave the repo, and it would follow a `b` the owner re-pointed.
- **What it doesn't give.** A node. The walk MERGEs onto a node labelled `Superset` (Context 2), and the claim's target is the curator's header, a placeholder on a seed-firmware instance. The `b` tag has no relay hints either, so the manifest is still read.
- **With a placeholder Superset.** The pull could make an event-less node at the address and label it. That needs no relay and is the smallest change. ADR community-reference/0008 turned it down as its Option C: a stub with no letter says the curator has a superset there, and nobody read one. The pull is about to read the same relays anyway.
- **Rooted at the curator's header.** Only the first-level `z` walk names the header. The `n` and `s` tags name the Superset's address, so their edges still need the node.
- **Verdict.** It changes where the address comes from. It doesn't make the anchor.

### Option C. The pull fetches and writes its own anchor, and the link, when the graph lacks them

Where the pull refuses today, it reads the Superset letter from the relay hints it already has, checks it, writes it as the install does, and MERGEs the link.

- **Files.** `src/api/concept/pullClassThread.js`, its tests, two lines of `BIBLE.md`, and pointers on three community-reference ADRs. No protected path.
- **Seed-firmware's promise and ADR 0043.** Untouched. The pull is a route that reads relays and publishes other people's letters to the instance's own strfry today.
- **Trust.** One more letter passes the gate the walk already applies: the curator's pubkey. This ADR adds a check of the letter's kind, address, id and signature.
- **The link.** Written by the pull. It is the one relationship from the instance's own superset to a curator's node, so ADR community-reference/0011's second constraint has to say the pull's anchor step may make it.
- **Once seed-firmware is the install.** The install needs no relay read for the class thread's anchor. An instance the route installed behaves as before: its anchor is found and nothing is fetched.
- **Tests.** Stack-free: the handler in a child process with its Neo4j driver, its manifest and `fetch` stood in for, as story 94's class-thread case does.

### Option D. Change only the refusal: name `import nostr` and `graph link-set`

The owner records the Superset letter with `import nostr`, links it with `graph link-set`, and pulls.

- **Files.** One sentence.
- **What isn't known.** Whether `import nostr` gives the letter the `Superset` label (Context 11), and whether `graph link-set` takes a curator's node as its set. Neither was tried.
- **Cost.** Three calls, with addresses copied out of a refusal, for something the pull can do with one request.
- **Verdict.** Too thin as the fix. Its first half is kept as the way on when the relay hints fail (Decision 2, second case).

### Option E. Move the pull onto import nostr

`import nostr` with a filter records the curator's letters and makes `HAS_ELEMENT` and `IS_A_SUPERSET_OF` from their `z`, `n` and `s` claims, with no anchor. The catalog names this as where the route goes. It retires a route and its page button, which is a task of its own. Under it only the link is left to rehome, and Decision 5 says whose it is.

## Decision

**Option C.**

### Decision 1. The pull makes the anchor when the graph lacks it

`handlePullCommunityClassThread` no longer refuses because the community Superset isn't in the graph. It runs an anchor step, then the walk as it is. `lifecycle seed-firmware`, `src/firmware/` and `_seed.js` don't change.

### Decision 2. The anchor step, in order

After today's checks of the handle, the reference, its `headerATag` and its relay hints (`pullClassThread.js:81-125`), one read asks for the node at the Superset's address: its labels, `id`, `pubkey` and `kind`.

1. **It is labelled `Superset`.** The anchor is there. Nothing is fetched. This is every instance the route installed, and an instance that curates the reference itself, where the address is its own superset's.
2. **It holds the curator's letter and lacks the label.** Its `id` is 64 hex characters, its `pubkey` is the curator's and its `kind` is 39999. The step sets `Superset` on it and goes on. This is a node `import nostr` recorded, or an anchor step that stopped before its label.
3. **Anything else.** No node, or a placeholder with no letter. The step fetches (Decision 3), writes (Decision 4), and goes on.

Then the link (Decision 5), then the walk.

### Decision 3. The fetch and the checks

- **The read.** `GET /api/relay/external` with `strict=1`, the filter `{ kinds: [39999], authors: [<curator>], '#d': ['<d-tag>-superset'] }` and the reference's relay hints. `strict=1` answers `success: false` when no relay could be read and lists the ones that couldn't (`src/api/relay/fetchEvents.js:13-19`), so the step can tell a relay that holds nothing from one that didn't answer.
- **The checks, on each letter returned.** Its `kind` is 39999. Its `pubkey` is the curator's, the pubkey in the reference's `headerATag`. Its first `d` tag is `<d-tag>-superset`. `verifyEvent` of nostr-tools answers true for a copy of it made by a JSON round trip, which checks its id and signature the way `POST /api/strfry/publish` does (`src/api/strfry/commands/publishEvent.js:89-94`). A letter that fails any check is set aside and counted.
- **Which one.** Of the letters that pass, the one with the greatest `created_at`; between two with the same second, the lower id, as NIP-01 orders them.
- **Why its own checks.** The install's pass makes none of its own and ignores a failed publish. The pull's step rests on nothing the relay route may or may not check.

### Decision 4. The writes go through the bolt driver, and the publish is best effort

- **The node.** Each statement of `buildImportCypher(letter)`, then each of `buildPruneCypher(letter, { derivedEdges: true })`, then `MATCH (n:NostrEvent|TapestryNode {uuid: $uuid}) SET n:Superset`, each run with `writeCypher`. These are the install's builders and its label statement (`install.js:1222-1227`), so the node is the one the install makes.
- **Why the driver.** `executeCypher` needs `cypher-shell`, which a run from a checkout may not have (Context 10). The builders' statements are plain Cypher with their values written in, and the driver runs them one at a time as `cypher-shell` does.
- **A step that stops halfway** leaves a node with a letter and no label. The next pull finds it under Decision 2's second case.
- **The publish.** After the writes, `POST /api/strfry/publish` with the letter, as the walk does for each letter it keeps. Its failure doesn't stop the pull: a run from a checkout has no strfry. The answer says whether it was stored.
- **No older letter over a newer one.** The fetch runs only when no node holds a letter at the address.

### Decision 5. The link is firmware's, and the pull puts it in place

- **What.** `(local superset)-[:IS_A_SUPERSET_OF]->(community Superset)`, MERGEd with no properties, as ADR community-reference/0008 has it.
- **When.** On every pull that gets past the anchor step, whichever of Decision 2's cases found the anchor. On an instance the route installed the MERGE changes nothing.
- **From which node.** The superset the concept's header is the concept for, found through the header at `39998:<assistant>:<slug>` and its `IS_THE_CONCEPT_FOR`, the way `firmwareLinks` names a concept's superset "through its header, so a superset's own address is never assumed" (`_sets.js:303-305`). Import nostr finds a header's supersets the same way (`_letters.js:361-363`, `:454-455`). The install uses a fixed address built from the slug (`install.js:1240`), which is wrong for a concept whose name and slug differ (ADR 0037 Amendment 1 item 3).
- **When there is no link to make.** No assistant key, no header, or no single superset under it: the pull makes no link, says so in its answer, and still walks. The owner may pull a curator's class thread into a graph with no firmware, and `import nostr` already lets them record the same letters.
- **Never to itself.** When the curator is the instance's assistant there is no link, as ADR community-reference/0035 Decision 3 has it.
- **Whose it is.** Firmware's. The community reference in the firmware's definition names both ends, `firmwareLinks` part (d) already lists it, and `graph unlink-set` already refuses to take it out. The pull writes it because the pull is what needs it. It writes no record on it: no graph operation and no install reads one on a relationship of this kind today.

### Decision 6. The answers

- **Success.** Today's keys, unchanged, and one more, `anchor`:
  - `source`: `graph` (case 1), `labelled` (case 2) or `relay` (case 3);
  - `id`: the letter's id, for `relay`; else `null`;
  - `published`: for `relay`, whether the instance's strfry stored the letter; else `null`;
  - `link`: `made`, `present` or `none`;
  - `linkFrom`: the local superset's address, or `null` with `none`.
- **`anchor-unread`, 409.** No relay could be read. Body: `success: false`, `code`, `error`, `supersetUuid`, `relays`, `unreachable`. Nothing was written.
- **`anchor-not-found`, 409.** At least one relay was read and no letter passed the checks. Body: the same keys, and `setAside`, how many letters failed a check. Nothing was written.
- **The sentences** are in the story (AC6). Each names the Superset's address and the relays, says nothing changed, and gives the way on: pull again, or record the letter with `import nostr` from a relay that holds it and pull again. Neither names `POST /api/firmware/install` or `lifecycle seed-firmware`, since neither is the way on any more.
- **Why 409.** The request is well formed and the caller may make it. What stands in the way is what the relays hold or whether they answer. Story 73 chose 409 for the same kind of answer, and `import nostr` answers `relay-unreachable` with 409. The route's 400s for a bad handle or a concept with no reference stay.
- **The old refusal goes.** The sentence story 94 worded (`pullClassThread.js:135`) is never answered again, and the test that holds it to its words is rewritten for the two new ones.

### Decision 7. What this amends

- **ADR community-reference/0008.** The anchor and its link are made at firmware install by the route, and by the pull's anchor step on an instance where they are missing.
- **ADR community-reference/0010.** Its pre-check, "Verify #11 anchor exists", becomes the anchor step. Its line that the page's button is disabled when the anchor is absent no longer applies: the page never disabled it for that (`ui/src/pages/concepts/ConceptDetail.jsx:297`).
- **ADR community-reference/0011, trust constraint 2.** The walk still never MERGEs an edge whose parent is in the instance's own part of the graph. The words "established by firmware install, not by Phase B" become: established by firmware install, or by the pull's anchor step, which runs before the walk and writes that one edge and no other from a local node. The constraint's audit query is unchanged and still expects 0.
- **ADR community-reference/0011, trust constraint 1.** It now covers the anchor's letter too.
- **Story 94's decision on this refusal** is superseded: it kept the route in the sentence because only the route made the anchor.
- **`BIBLE.md` §22 and §23.** The Phase A line and the trust-gate line say "at firmware install". Each gains the pull's anchor step.

Each of the three ADRs gets an **Amended by** pointer to this one when it is accepted.

### Decision 8. Landing order

**This task lands before the task that makes seed-firmware the install.**

- Once the route runs seed-firmware and `export nostr`, no install makes the anchor on any instance. If that landed first, the pull would refuse on every fresh instance, with local trust on or off, until this did.
- Landed first, this takes the Superset fetch off the list of things that task has to rehome. What is left of the community-reference pass for it to place is the curator's header, which seed-firmware already stands in for with a placeholder that an import fills.
- It waits on neither planned task. It reads relays through the route the walk already uses, so it doesn't need seed-firmware's pinned-release reading.
- Whether an install should still put the link in place before any pull, as ADR community-reference/0008's bookmark, is for the task that makes seed-firmware the install. Nothing here depends on its answer.

## Consequences

- **An instance seed-firmware installed, local trust on or off.** The first pull of a concept fetches its community Superset, writes it and the link, and walks. A second pull finds both and fetches nothing for the anchor.
- **An instance the route installed.** One read replaces one read, the link's MERGE changes nothing, and the answer gains `anchor`.
- **A run from a checkout gets its anchor and its link, and nothing more yet.** There the walk's own writes fail at `cypher-shell` (Context 10), so the pull answers `success: true` with every walked letter under `errors`. The anchor step is built on the driver so that it isn't part of that fault. Moving the walk's writes onto the driver is a follow-up (open question 1). ADR 0070 already lists the pull as not usable from a checkout.
- **The pull writes one edge from a local node.** ADR community-reference/0011 kept that edge with the install so that the walk could never be tricked into joining a stranger's content to the local class thread. The anchor step keeps the same wall: both ends come from the firmware's own reference, and no letter's tags choose either.
- **A curator who publishes no Superset at the conventional address** leaves the pull at `anchor-not-found`, as the install skips that reference today.
- **A newer version of the anchor's letter is not fetched** when one is held. The walk reads nothing from the anchor but its address.
- **`graph unlink-set` and the link.** It refuses the link as firmware's and says a reinstall can put it back. On an instance with local trust off, the pull is what puts it back.
- **Firmware reinstall required?** No.
- **Not checked:**
  - what the curators' Superset letters on the relay hints carry, and whether `import nostr` labels one `Superset`;
  - whether `rules check` or `rules check-brain` reports the link or the anchor on an instance seed-firmware installed. Both are in the graph of every instance the route installed;
  - whether the strict relay read checks signatures. Decision 3 doesn't lean on it;
  - the pull on a run from a checkout. Context 10 is from the code.

## Open questions

1. **The walk's writes.** Should they move onto the bolt driver in this story, so that a pull on a run from a checkout brings in the class thread, or in a task of its own? This ADR leaves them: the change touches the path every container's pull takes.
2. **The install-time bookmark.** Once seed-firmware is the install, does an install still make the link before any pull (Decision 8, last item)?
3. **The pull and import nostr.** The catalog has `import nostr` stand for this route. When the route retires, the link needs a home: an operation that makes firmware's part (d) links, or the install.

## Out of scope

- Anything in `lifecycle seed-firmware`, `src/firmware/` or `_seed.js`.
- Where the pull reads the reference from. It stays the firmware manifest (Option B's address question).
- The walk: its filters, its gate, its guards, and how it writes.
- Refreshing an anchor that is already held.
- The page's button and its words.
