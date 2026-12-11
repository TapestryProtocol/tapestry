# Story 98: The class-thread pull makes its own anchor when the graph lacks it

**Status:** Done
**Created:** 2026-12-10
**Type:** Fix

## Background

Pulling a community's class thread, `POST /api/concept/:handle/pull-community-class-thread` (`handlePullCommunityClassThread` in `src/api/concept/pullClassThread.js`), starts from the community Superset at `39999:<curator>:<d-tag>-superset`. It asks the graph for a node labelled `Superset` at that address (`:127-131`) and answers 400 when there is none (`:132-137`). The walk then MERGEs each relationship onto a node with that address and label (`:253-268`), so it needs the node, and the local concept reaches what was pulled through one relationship, from its own superset to that node.

Only `POST /api/firmware/install` makes the node and that relationship (`src/firmware/install.js:1197-1233`, `:1400-1416`). `lifecycle seed-firmware` reads no relay: for a community reference it writes the header's pointer `b` and its `REFERENCES` claim (`src/firmware/target.js:478-492`). Since story 73 the route answers 409 `local-trust-off` when `TAPESTRY_LOCAL_TRUST` is `off`. So on an instance seed-firmware installed with local trust off, nothing makes the node, and every pull is refused. Story 94 reworded the refusal to say so and left the fix as a follow-up.

Four facts set the shape of the fix:

- **The pull's own calls work with local trust off.** The route is reached by a signed-in owner, and the two routes it calls on the server, `GET /api/relay/external` and `POST /api/strfry/publish` of a letter someone else signed, are public (`src/middleware/routeAccess.js:372`, `:445`).
- **The pull already reads the relays that hold the node's letter,** and already keeps only letters its curator signed (`:224-233`).
- **The relationship is already counted as firmware's.** `firmwareLinks` lists it as part (d) (`src/operations/catalog/graph/_sets.js:312-314`), and `graph unlink-set` refuses to take it out.
- **A run from a checkout may have no `cypher-shell` and has no strfry.** The walk imports each letter through `cypher-shell` (`src/api/neo4j/eventSync.js:376-379`). The bolt driver is there on every instance.

## User-facing description

As the owner of an instance that `lifecycle seed-firmware` installed, with local trust on or off, when I pull a community's class thread I want the pull to fetch the community Superset it starts from, so that I'm not sent to an install that refuses me. When the relays don't hold it or don't answer, I want to be told which, and what to do next.

## Acceptance criteria

Each is tested stack-free: the handler run in a child process, with the Neo4j driver, the firmware manifest, the assistant's pubkey and `fetch` stood in for, and letters signed in the test with a key made there.

- [x] **AC1: An anchor that is there is used as today.** With a node labelled `Superset` at the community Superset's address, the pull asks no relay for that address and publishes nothing for it. The walk runs as before, and the answer's `anchor.source` is `graph`.
- [x] **AC2: A missing anchor is fetched, checked and written.** With no node at the address, or a node there that holds no letter, the pull asks `GET /api/relay/external` with `strict=1`, the filter `{ kinds: [39999], authors: [<curator>], '#d': ['<d-tag>-superset'] }` and the route's community relay (the reference's relay hints until story 112: ADR 0112 Decision 9 took them out of the reference). It takes a letter only when its kind is 39999, its pubkey is the curator's, its first `d` tag is `<d-tag>-superset`, and nostr-tools' `verifyEvent` answers true for a JSON copy of it. Of the letters that pass it takes the one with the greatest `created_at`, and the lower id between two of the same second. It then runs, through `writeCypher`, each statement of `buildImportCypher(letter)`, each of `buildPruneCypher(letter, { derivedEdges: true })`, and the statement that sets `Superset` on the node at the address. The walk runs after. The answer's `anchor.source` is `relay` and `anchor.id` is the letter's id.
- [x] **AC3: The anchor step needs neither `cypher-shell` nor strfry.** With `executeCypher` standing in as a function that throws, the anchor is written and labelled. With `POST /api/strfry/publish` answering `success: false`, or failing, the anchor is written and labelled, and `anchor.published` is `false`. When the publish stores the letter, `anchor.published` is `true`. The publish comes after the writes.
- [x] **AC4: A node that holds the curator's letter is labelled and used.** With a node at the address that has an `id` of 64 hex characters, the curator's `pubkey` and `kind` 39999, and no `Superset` label, the pull sets the label, asks no relay for the address, and walks. `anchor.source` is `labelled`.
- [x] **AC5: The link is put in place.** After the anchor step, when the instance has an assistant key, the curator isn't that assistant, and the header at `39998:<assistant>:<slug>` is the concept for one superset, the pull MERGEs `IS_A_SUPERSET_OF`, with no properties, from that superset to the community Superset. `anchor.link` is `made` when it wasn't there and `present` when it was, and `anchor.linkFrom` is the superset's address. The superset is found through the header, never by an address built from the slug. With no assistant key, no such header, no superset or more than one, or a curator who is the assistant, no relationship is written, `anchor.link` is `none`, `anchor.linkFrom` is `null`, and the walk still runs.
- [x] **AC6: The two refusals name the way that works.** Both answer 409 with `success: false`, write nothing and publish nothing.
  - When no relay could be read, or the request to the server fails, the code is `anchor-unread` and `error` reads: `The community Superset <address> isn't in this instance's graph, and the community relay could not be read (<relays, comma and space between>). Nothing changed. Pull again when it answers, or record the letter with import nostr from a relay that holds it (addresses: <address>) and pull again.`
  - When a relay was read and no letter passed the checks, the code is `anchor-not-found` and `error` reads: `The community Superset <address> isn't in this instance's graph, and the community relay (<relays, comma and space between>) holds no letter at that address that its curator signed. Nothing changed. If another relay holds it, record the letter with import nostr from that relay (addresses: <address>) and pull again.`
  - Each body also has `supersetUuid`, `relays` (the community relay) and `unreachable` (the relays that couldn't be read). `anchor-not-found` has `setAside`, the count of letters that failed a check.
  - Neither sentence names `POST /api/firmware/install`, `TAPESTRY_LOCAL_TRUST` or `lifecycle seed-firmware`. The sentence of story 94's AC4 is answered by nothing.
- [x] **AC7: A letter that fails a check is never written.** A letter of another kind, by another pubkey, at another `d` tag, with an id that isn't its hash, or with a signature that doesn't verify is set aside: no statement is run for it and it is not published. With only such letters the pull answers `anchor-not-found`, and `setAside` counts them.
- [x] **AC8: A second pull fetches nothing for the anchor.** After a pull that wrote the anchor, the same pull again finds it in the graph: `anchor.source` is `graph` and `anchor.link` is `present`.
- [x] **AC9: The walk and the other answers are unchanged.** The 400s for a missing handle, a concept with no community reference, a malformed `headerATag` and no relay hints keep their status, shape and words. A successful answer keeps today's keys with today's meaning and gains `anchor` alone. The walk's filters, its authorship gate, its guards and its writes are as they were. `test/community-class-thread-pull.test.js` passes without a change. Story 112 (ADR 0112 Decision 9) has since taken away the 400s for a malformed `headerATag` and for no relay hints, and reworded the no-reference 400; PA21 holds what it left.
- [x] **AC10: The docs and the decisions say so.** `BIBLE.md` §22's Phase A line and §23's trust-gate line say the anchor and its link are made at firmware install or by the pull's anchor step. The header comment of `pullClassThread.js` describes the step. ADR community-reference/0008, 0010 and 0011 each have an **Amended by** pointer to ADR graph-operations-first-slice/0098.
- [x] **AC11: The protected paths are untouched.** Nothing under `src/firmware/`, `firmware/` or `src/operations/rules/` changes, nor `docs/GRAPH_RULES.md` or `src/operations/catalog/lifecycle/_seed.js`. `src/operations/catalog/lifecycle/seed-firmware.js` doesn't change either.

## Decisions

ADR graph-operations-first-slice/0098 holds them:

- **The pull makes its anchor** (Decision 1). Seed-firmware keeps reading no relay, as ADR 0037 has it.
- **Three cases, in order** (Decision 2): labelled and there; there with the curator's letter and no label; anything else, which is fetched.
- **Its own checks** (Decision 3): kind, author, address, id and signature, and the newest version.
- **The bolt driver for the writes, a best-effort publish after them** (Decision 4).
- **The link is firmware's, found through the header, and put in place on every pull** (Decision 5).
- **Two 409s that name the way on** (Decision 6).
- **Three community-reference ADRs amended** (Decision 7).
- **This lands before the task that makes seed-firmware the install** (Decision 8).

## Out of scope

- The walk's writes through `cypher-shell`. On a run from a checkout without it, a pull now makes its anchor and its link, and each walked letter is still counted under `errors` with the step `materialize`.
- `lifecycle seed-firmware`, and whether an install puts the link in place before any pull.
- Reading the community reference from the graph in place of the firmware manifest.
- Fetching a newer version of an anchor the graph already holds.
- The concept page's button and the words it shows.
- Retiring the route for `import nostr`.

## Follow-up

- **The walk on the bolt driver.** Run each walked letter's import statements with `writeCypher`, as the anchor step does, so that a pull on a run from a checkout brings in the class thread (ADR 0098, open question 1).
- **The install-time link.** Once seed-firmware is the install, decide whether an install still makes the link before any pull (open question 2).
- **The route's end.** When `import nostr` stands for this route, the link needs an operation or an install step of its own (open question 3).
- **A publish with no strfry can kill the server.** `src/api/strfry/commands/publishEvent.js` writes to `strfry import`'s stdin with no error handler. On a run from a checkout, which has no strfry, the write can raise an unhandled `EPIPE` that ends the process. The review's instance check met it on a second pull. Older than this story; a story of its own.
- **What the curators publish.** Check on the relay hints whether each community Superset's letter gives `import nostr` the `Superset` label. AC4 makes the pull work either way.

## Linked artifacts

- ADR: `engineering-team/decisions/graph-operations-first-slice/0098-class-thread-pull-makes-its-anchor.md`
- Test plan: `engineering-team/stories/graph-operations-first-slice/98-class-thread-pull-makes-its-anchor.test-plan.md`
- Story 94: `engineering-team/stories/graph-operations-first-slice/94-install-refusals-name-seed-firmware.md` (its Follow-up, "Seed-firmware and the community superset")
- Review: `engineering-team/reviews/graph-operations-first-slice/98-class-thread-pull-makes-its-anchor.md`
- Story 73: `engineering-team/stories/graph-operations-first-slice/73-firmware-install-refuses-without-local-trust.md`
