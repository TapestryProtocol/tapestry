# ADR 0100: The owner's protected concepts are a guard on the write path

**Status:** Accepted (the owner, 2026-12-10: the five choices as recommended; see "The owner's ruling")
**Date:** 2026-12-10
**Story:** `engineering-team/stories/graph-operations-first-slice/100-protected-concepts-guard.md`
**Builds on:** ADR graph-operations-foundation/0004 (the write path: Decision 3, and the change entry in Decision 5), 0001 (one declaration, every surface; the built-in refusals in Decision 4); ADR graph-operations-first-slice/0079 (graph batch runs each step through `writeStep`), 0049 (a concept header as an element), 0022 (memberships read through the class thread), 0070 (local trust as a setting), 0090 (named profiles: each agent its own key)

## Context

1. **What is asked.** The owner marks some concepts as theirs. A write from an agent's key that would change one is refused unless it cites a ruling the owner gave. The owner's own key passes. One client of the graph operations has this gate in its own code today, so every other client skips it. The gate moves into the server, where no way in can skip it.
2. **The write path.** `writeStep` in `src/operations/write.js` runs a write's declared guards, calls `apply`, and records the change entry with `recordChange`, all in one transaction. A throw anywhere rolls everything back. `graph batch` runs each step through the same `writeStep` in the batch's transaction (`src/operations/catalog/graph/batch.js`). Twenty-nine declarations in the shipped catalog write through it: twenty-eight in `graph`, and `rules repair`. `graph adopt` has `run` and sends each item through `applyWrite`.
3. **Who is calling.** `callerOf` in `src/operations/http.js` answers `local` for a request the central check stamped as direct-local, then `owner`, `admin` or `signed-in` from the session. `gate` passes `local` and `owner` everywhere, passes `admin` on an `owner-and-admins` operation, and refuses `signed-in` with 403. The internal command always calls as `local` (`src/operations/cli.js`). Every agent key is an admin key.
4. **No operation is owner-only today.** `declaration.js` allows `owner-only`, and no file under `src/operations/catalog/` uses it. The `raw` group is refused whole (`src/operations/groups.js`). So an admin may call every operation there is.
5. **What a change entry says.** Each change in an entry names nodes in `node`, `from`, `to`, `concept` and `nodes` (`src/operations/changes.js`). The entry holds the caller's role and pubkey. A write that changed nothing answers no changes and records no entry. Not every node a write touches is named, though: see "What was checked", item 2.
6. **Inputs are closed.** Each operation's inputs become one schema with `additionalProperties: false` (`src/operations/inputs.js`), built from the loaded operation's `inputs` (`src/operations/index.js`'s `describe`). An input every write takes has to be added where the operation is loaded, or in every declaration.
7. **How a refusal gets its status.** `callOperation` answers a refusal at the status the operation lists for its code, and a code it doesn't list is a 500. The built-in refusals in `declaration.js` are listed for every operation they apply to, with no line in any declaration.
8. **Reading a node's concepts.** `conceptsOfNodes` in `src/operations/catalog/graph/_fields.js` walks from a node back along the class thread to every concept header that reaches it, a parent concept's header included. `ownConcepts` in `_concepts.js` lists the instance's own concepts with their slugs, and the rule `concept-slug-unique` keeps one own concept per slug. A concept header can be an element of another concept through `graph add-to-concept` (ADR 0049).
9. **How the client's gate works.** The owner makes a concept header an element of a concept named `protected`. That concept and every concept below it is protected. `ruling`, `question` and `protected` are always protected. A write passes when it cites a question a ruling answers and no question is open. A relationship from an outside node to a protected node is free, since only the outside node changes. The citation has no scope: any answered question passes any protected write.
10. **Writes outside the path.** `import nostr` opens a transaction for each event and records its own entry (`catalog/import/nostr.js`, `_letters.js`). `export nostr` does the same for the letters it sends (`catalog/export/_record.js`). `lifecycle seed-firmware` writes through `_seed.js`. `lifecycle restore`, `migrate`, `backup`, `upload-backup` and `auto-adopt` have `run`. None of them goes through `writeStep`.
11. **Local trust.** A loopback peer with no proxy header is `local` unless the server runs with `TAPESTRY_LOCAL_TRUST=off` (`src/middleware/auth.js`, ADR 0070 Decision 3). From the host into a Docker container the peer isn't loopback, so the sign-in decides there.

## Options considered

### Q1. How the owner marks a concept

- **A property on the header, set by two new owner-only operations** (`protect-concept` and `unprotect-concept`). Nothing has to be named by convention. It adds the catalog's first owner-only operations, with their suites, their docs and their place in the skill. Marks the client already made would have to be copied over.
- **A relationship from a marker node to the header.** `graph add-relationship` takes only a type the graph declares, and every type firmware makes is reserved for another operation. The owner would declare a type first, and something would still have to make the marker node.
- **Membership in the instance's own concept whose slug is `protected`.** The owner makes that concept once with `graph create-concept`, marks with `graph add-to-concept` and unmarks with `graph remove-from-concept`. No operation is added and no firmware concept is needed. The marks the client made are this shape already. The cost is that two slugs, `protected` and `ruling`, mean something to the server. Chosen.

### Q2. What a ruling is

- **A node of a new kind beside the change entries.** Every lookup that leaves `GraphChange` out would have to leave the new label out too, and an owner-only operation would have to write it.
- **Any element of the `ruling` concept, with no scope,** as the client has it. An agent can list the rulings and cite one given for something else. An instance that used the client holds many old rulings, and each would open every protected concept.
- **An element of the `ruling` concept that names the concepts it opens.** Its section holds `concepts`, a list of concept headers' tapestryKeys. A ruling with no `concepts` opens nothing, so old rulings open nothing. Chosen.
- **Single use.** The agent's write would have to change the ruling in its own transaction. Left out. A ruling stands until the owner deletes it or takes a concept off its list.

### Q3. Whose key passes

- **Only `owner`.** A `local` caller has no pubkey, so the internal command could then write no ruling and mark no concept. The owner would have to sign in to do either.
- **`owner` and `local`,** as `gate` has it for every operation. Chosen.

### Q4. Where the guard runs

- **Before `apply`, from the inputs.** Each declaration would say which inputs name nodes and which of them it changes. That is a line in twenty-nine files, and a write that reaches a node its inputs don't name (a concept's delete, a field mapping, a repair) would need code of its own.
- **In `recordChange`.** It sees every entry, the import's and the export's too. It runs after the write and holds no state from before it, so a deleted node's concept can't be read there, and it takes no ruling.
- **In `writeStep`, around `apply`, from the changes.** A read before `apply` and a check after it, in the same transaction. Every write through the path is covered with no code of its own, a batch's steps included. Chosen.

## The owner's ruling

The owner accepted the five recommendations as written (2026-12-10):

1. **The mark** is membership in the instance's own concept `protected`, made once by the owner and changed with `graph add-to-concept` and `graph remove-from-concept`. A subconcept is protected with its parent. `protected` and `ruling` are control concepts that only the owner or a local caller changes (Decision 1).
2. **A ruling** is an element of the own concept `ruling` whose section lists the concepts it opens, by their headers' tapestryKeys. It stands until the owner deletes it. Every write through the path takes it as a common input, `ruling`; a batch's step may cite its own, and the batch's stands for a step that cites none (Decision 2).
3. **An admin is guarded; the owner and a local caller pass,** a local caller included when local trust is on (Decision 3).
4. **Writes outside the write path stay unguarded** in this story, and the ADR names them as a follow-up (Decision 5).
5. **The client's rule that an open question blocks every protected write is dropped,** and `question` is not protected (Decision 2).

## Decisions

### Decision 1. A concept is protected by membership

- **The mark.** A concept is marked when its header is an element of the instance's own concept whose slug is `protected`, found through that concept's class thread.
- **What is protected.** A marked concept, and every concept whose superset the marked concept's superset reaches along the class thread. So a subconcept is protected with its parent, with no mark of its own. A marked header with no superset is protected all the same: its header and core nodes are its nodes (Amendment 1).
- **A protected concept's nodes** are its header, its core nodes, its superset and sets (the class thread, so a subconcept's superset and sets too), the nodes of its property tree, and its elements.
- **The owner's tools are the operations there are.** `graph create-concept` makes `protected` once. `graph add-to-concept` marks, with the header as `node`. `graph remove-from-concept` unmarks.
- **Two control concepts.** The own concepts with the slugs `protected` and `ruling` are the owner's alone. The header, core nodes, superset, sets and property tree of each, and the elements of `ruling`, change only for the owner or a local caller. No ruling opens them. So an agent can't mark, unmark, write a ruling or change one, and can't make either concept where the owner hasn't.
- **With no `protected` concept and no `ruling` concept,** nothing is protected and every write runs as it does today.

### Decision 2. A ruling is an element of `ruling` that names concepts

- **A ruling** is an element of the instance's own concept whose slug is `ruling`. Its section for that concept holds `concepts`: a list of concept headers' tapestryKeys. The owner writes one with `graph create-element`, changes it with `graph update-node` and withdraws it with `graph delete-node`. A ruling whose JSON can't be read opens nothing.
- **What it opens.** A ruling opens a protected concept when `concepts` names it or a protected concept strictly above it: above it, and not also below it, as two concepts on one loop are (Amendment 3). Naming a marked concept opens everything below it. Naming a subconcept opens that subconcept and what is below it, and not its parent's own nodes. A protected node is opened when the ruling opens every protected concept the node is in, both before the write and after it, each judged by its own state's walk. A concept that another of the node's concepts is strictly below needs no opener of its own, since whatever opens the lower one opens it: a ruling on ball opens Red, which is in toy only through ball (Amendment 1). The state doesn't tell a concept's own elements from those that reach it through a subconcept, so when the owner has put a node directly in a concept and in its subconcept (Teddy in toy and in ball), a ruling on the subconcept opens a write that names only that node. That is accepted: an admin can't make that state with the subconcept's ruling alone, since `add-to-concept` of toy's own element into ball needs a ruling that opens toy as well (PC21), so it comes from the owner or from a ruling the owner gave on the parent; and a write that names the parent's header, such as the node's section for the parent or its delete, is still held (Amendment 2).
- **How a write cites it.** Every write through the write path takes one more input, `ruling`: a ruling's tapestryKey, optional. It is added where the operation is loaded (`describe` in `src/operations/index.js`), so it shows in the list, in `/docs`, in `--help` and in the external CLI with no change to any declaration. A declaration that names an input `ruling` of its own is left out as a problem. `apply` never sees it.
- **In a batch.** A step of `graph batch` cites its own `ruling` in its inputs. A batch's own `ruling` stands for each step that cites none, and a step's own stands over the batch's. `_batch.js`'s `keyInputsOf` leaves `ruling` out, so a reference to a label there is refused by the step's input check, not resolved.
- **A ruling is read before `apply`.** A node the same write makes is never one.
- **It stands.** A ruling is good for any number of writes until the owner deletes it or edits its list.
- **The client's question and ruling pair is not carried over.** `question` is not protected: an agent asks as it does today. An open question blocks nothing.

### Decision 3. An admin's write is guarded. The owner and a local caller pass

- **`owner`:** passes. A `ruling` it sends is ignored.
- **`local`:** passes, as it passes `gate`. Someone with a shell inside the instance can reach the database without the operations. The automatic adopt calls `graph adopt` as `local` (`src/pipeline/auto-adopt/index.js`), so it passes too.
- **Every other caller is guarded:** `admin`, and a caller with no role, which no surface sends today. `signed-in` and a visitor never get this far: `gate` refuses them first.
- **An instance run from a checkout with local trust on** answers every caller on the machine as `local`, so the guard binds no agent there. Run it with `TAPESTRY_LOCAL_TRUST=off` and each agent's sign-in decides.

### Decision 4. The guard runs in `writeStep`, around `apply`

The guard is `src/operations/protected.js`. For a guarded caller:

1. **Before the declared guards and `apply`,** it reads the protected state through the transaction. The first read is the instance's own concepts, as `ownConcepts` reads them, in a statement of the guard's own (`OWN_READ`). With neither control concept it reads nothing more. Otherwise four more reads give the protected concepts with the ones above each, and the nodes of every protected and control concept: core nodes, class thread with elements, property tree. When a `ruling` is cited, two reads give the ruling's section.
2. **`apply` runs** as it does today, without `ruling` among its inputs.
3. **After `apply`,** the guard takes the keys the changes say were changed: every key in `node`, `from`, `concept` and `nodes`, and the `to` of a `set-linked` or `set-unlinked` change, since that set's place in the class thread changes and with it the concepts its elements are in (Amendment 1). Any other change's `to` is not one, so a relationship from an outside node to a protected node is free.
4. **A changed key touches a protected concept** when the state read before `apply` holds it, or when the same reads made again after `apply` hold it. The first catches a node the write deleted. The second catches a node the write made, a concept it made under a protected one, and a `protected` or `ruling` concept it made. The reads after `apply` run only when the write changed something.
5. **The write is refused** when a changed key touches a control concept, or is a protected node the cited ruling doesn't open (Decision 2, "What it opens"); or when a protected concept whose protected concepts above it differ between the two states, or that only one state holds, isn't opened by the ruling in each state that holds it, by that state's walk (Amendment 2). The refusal is thrown inside the transaction, so nothing is kept. In a batch it is the step's refusal, with `step`, and the whole batch rolls back.
6. **A write that changed nothing is never refused.** A repeat answers as it does today.
7. **A read that fails is a failure.** The write answers 500 and nothing is kept.
8. **A write's own refusals come first.** The guard judges after `apply`, so a refusal of the write's own (a concept that isn't empty, a field that doesn't fit) answers before `protected-concept` would.

**The refusal** is a built-in one, `protected-concept`, at 403, listed for every write through the path. It adds `concepts`, the tapestryKeys of the concepts the write would have changed: the control concepts, or the protected concepts the ruling didn't open. Its words name each concept and say one of four things: that no ruling was cited; that the key cited is no ruling of the owner's; that the ruling cited doesn't name it; or, for a control concept, that only the owner changes the protected list and the rulings, and no ruling opens them. The first three go on to say what an agent does: stop, ask the owner for a ruling that names the concept, and send the same write again with `ruling`.

**The change entry** of a write that passed by a ruling holds `ruling`, the ruling's tapestryKey, stored on the entry and answered by the write and by `graph history`. A write passes by a ruling when the ruling opened a node it changed. An entry of any other write has no `ruling` key, a write that cited a ruling it didn't need included.

### Decision 5. Writes outside the write path stay as they are

`import nostr`, `export nostr` and the `lifecycle` writes are not guarded by this story. The import records events whose signatures verify, so it can't change a node the instance signed. `lifecycle restore` replaces the whole graph, and an admin may call it today. Making these owner-only changes what every admin key may do, and is a follow-up of its own. `graph adopt` is guarded through `applyWrite` and takes no `ruling`, so an agent's adoption into a protected concept fails, the item's reason `protected-concept`; its description says so, and the owner or a local caller adopts the item instead.

## What was checked

The design was drafted with six things unchecked. Each was checked against the code before the build:

1. **`ownConcepts` finds a concept by slug.** It reads the slug from the header's `slug` tag, then its JSON's `oSlugs`, then its name. A concept `graph create-concept` makes with the name `protected` has the slug `protected`, and the suite marks and reads one through the class thread on the Cypher engine. Whether a client's marks on a live graph read the same is not checked here (Out of scope).
2. **Whether every write's changes name the nodes it changed.** Not all do. A survey of the twenty-nine writes found these nodes changed and named nowhere, or only in `to`:
   - `graph create-set` links the `set` concept's superset to the new set; that superset is not named.
   - `graph create-concept` links firmware's supersets to the new core nodes; those supersets are not named.
   - `graph mark-field` and `unmark-field` add or remove a mark from the concept's first set, which is not named. The concept's header and the property are.
   - `graph wire-to-shared` may make a placeholder at the target address, named only in `to`.
   - The property writes (`add-property`, `update-property`, `remove-property`, `set-schema`, and `enumerate` and `unenumerate`, which commit through the same code) rewrite parent property nodes, the property tree graph node and the property concept's superset without naming them, and a removed property's other ends are named only inside `was`. Each names the concept's header in `concept`, so a property write on a protected concept is still held.
   - Tag nodes are never named; their owning node is, and the guard keys on owning nodes.
   So the gaps open only when a firmware concept, such as `set` or `property`, is itself marked: an admin's `graph create-set` or `graph add-property` then adds an element to it unseen. A follow-up names these changes.
3. **The fake graph.** For an admin caller the guard's first read is `ownConcepts`' statement, which `test/helpers/graphFake.js` already runs, so the suites on that fake need no new statement: none of their graphs holds a `protected` or `ruling` concept. The new suite runs every statement on `test/helpers/cypherEngine.js`, which runs the guard's reads as Neo4j would. One thing follows from that: each step of the walk from a marked concept to the concepts below it is a `MATCH` of its own, since one pattern never uses a relationship twice and a zero-length step would otherwise drop the concept itself.
4. **Suites that pin what a write reads or lists.** `change-entry-fields.test.js`, `help-matches-answers.test.js` and `catalog-counts.test.js` pass unchanged. `graph/batch.test.js`'s GB10 pins `keyInputsOf` to `concept` and `set`, which is why `keyInputsOf` leaves `ruling` out (Decision 2). Two kinds of check in the existing suites change, through two readers in `test/helpers/protectedGraph.js`:
   - `create-element`'s CE12 and `create-set`'s CS14 hold that each transaction takes its lock before any read. For an admin the guard's read of the own concepts now comes first, so they leave out that one read when it comes first, which `guardRead` knows by the guard's own statement (`OWN_READ`); a write that reads the own concepts before its lock still fails them. That read decides nothing about the element or the set, and the reads the write itself makes still follow the lock.
   - Twelve suites pin a write's listed inputs exactly: `declare-shared`, `defer-sharing`, `delete-concept`, `delete-node`, `delete-set`, `enumerate`, `link-set`, `move-element`, `unenumerate`, `unlink-set`, `wire-to-shared` and `rules repair`. Each now compares `ownInputs`, the inputs without `ruling`.
5. **Reading a ruling's section.** `jsonOf` in `_memberships.js` refuses `unreadable-json`, a code no write lists, so the guard reads with `readNode`, `keptIn` and `jsonRead`, which answer what is wrong instead. A ruling whose JSON can't be read opens nothing.
6. **The automatic adopt's caller.** `lifecycle auto-adopt` only writes its switch file. The program it switches calls `graph adopt` as `local` (Decision 3).

## Consequences

- A client that never heard of protection is held to it. The client's own gate can go once it sends `ruling`.
- **Reads.** An agent's write costs one more read on an instance with neither control concept, two when it changed something. With one, it costs five before `apply` and five after, two more for a cited ruling, and one more to name the concepts in a refusal. The reads grow with the number of nodes in protected concepts. They are to be measured on the first real use.
- **A batch reads the whole state twice a step.** Each step of `graph batch` reads the protected state before and after its write, and the batch's own call reads it once more though it changes nothing. The review measured three `create-element` steps at 74 reads for an admin against 39 for the owner: five for the batch's own call and ten a step. At the cap of 500 steps that is about 5,000 reads, each answering every node of every protected and control concept. The state after one step is the state before the next, so a step could take the one before it read; that is a follow-up.
- **Refused more often than the client refuses.** Deleting an outside node that has a relationship with a protected node is refused for an agent whichever way the relationship runs: the entry's `nodes` doesn't say the direction. Adding a protected element to an outside concept is refused too, since it adds a section to the element.
- **The guard is as complete as the changes.** A write whose changes leave out a node it changed passes for that node. "What was checked", item 2, lists where that happens today.
- **Two slugs are reserved in practice.** An owner who already has a concept called `ruling` or `protected` for something else finds agents shut out of it.
- **A ruling is as good as its list.** A ruling that names a marked concept opens its whole subtree for as long as it stands.
- **Local trust on means no guard** for callers on the same machine (Decision 3).
- **What changes.** `write.js`, `index.js`, `declaration.js`, `changes.js`, `refusal.js`'s header, `_batch.js`'s `keyInputsOf`, a sentence in `graph batch`'s description and one in `graph adopt`'s, and the new `protected.js`. A write by the owner or a local caller runs the same statements as before. The external CLI's skill and README say what an agent does when refused.
- **Protected paths.** Nothing under `src/operations/rules/`, `src/firmware/`, `firmware/`, `docs/GRAPH_RULES.md` or `src/operations/catalog/lifecycle/_seed.js` changes or needs to.
- **Firmware reinstall required?** No. No firmware file changes.

## Amendment 1 (review round 1, 2026-12-10)

The review of the first build (`engineering-team/reviews/graph-operations-first-slice/100-protected-concepts-guard.md`) found three ways past the guard. Each is closed, and Decisions 1, 2 and 4 above say so where they changed:

1. **A moved set counts as changed.** `graph link-set` and `graph unlink-set` name the moved set only in `to`, so an admin holding a ruling on shelf could put toy's superset under shelf's and then change toy with shelf's ruling; with no ruling at all, toy's superset could go under a free concept's, and `ruling`'s too. The `to` of `set-linked` and `set-unlinked` is now a changed key.
2. **A node of several protected concepts needs a ruling that opens them all.** A ruling on any one of a node's concepts used to open it, and the write could add the second concept itself (`add-to-concept` of shelf's Oak into toy, citing toy's ruling). Now every protected concept the node is in, before and after the write, must be opened, leaving out a concept another of the node's concepts is below.
3. **A marked header with no superset is protected.** The walk from a marked concept needed a superset, so a header-only concept marked by the owner was not protected. Each marked header now counts, whether or not the walk from its superset answers.

The guard's first read is now a statement of its own, so the suites that hold a write's lock before every read leave out that read and nothing else.

## Amendment 2 (review round 2, 2026-12-10)

The second round of review found the moved set's concepts closed, and the same gap at one remove: the protected concepts below a moved set move with it, and no change names them.

1. **A protected concept whose place changes is judged.** With marked toy under free shelf, a ruling on marked crate let an admin link shelf's superset under crate's: shelf was free before and opened by crate's ruling after, so both changed keys passed, and toy was then below crate, so crate's ruling opened toy's writes, and the unlink. Now, after a write, every protected concept whose `up` differs between the two states, or that only one state holds, must be opened in each state that holds it, by that state's `up`. One below another such concept needs nothing more, since whatever opens the higher one opens it. So the link is refused naming toy, and so is the unlink from crate without a ruling that opens toy. A link that changes no protected concept's `up` (shelf under a free concept, or ball's superset under a free concept's with ball's ruling) is judged as before.
2. **A node in two concepts the owner put it in.** Decision 2 says why a ruling on a subconcept opens a write that names only a node the owner put in both the subconcept and its parent.

## Amendment 3 (after the rebase onto staging, 2026-12-11; review round 4)

Story 102 lets `graph link-set` close a loop in a class thread, and its sweep requires every class-thread reader to hold on one. On a loop, each protected concept on it is above every other and below it too. This amendment keeps Decision 2 true there: a ruling on a subconcept still opens nothing of its parent's own, and a ruling opens a concept on a loop only when it names it.

1. **What a ruling opens on a loop.** A ruling opens a protected concept when it names it, or names a protected concept strictly above it: above it and not also below it. A concept on the same loop is above and below, so naming it opens nothing of the other's. A concept strictly above the loop opens every concept on it.
2. **Each concept on a loop is judged.** Amendment 1 leaves out a node's concept when another of its concepts is below it, and Amendment 2 leaves out a moved concept when another moved concept is above it. Both now take strictly below and strictly above. Without that, on a loop each concept left out the other, and an admin's write to a node of both passed with no ruling. So a node of concepts on one loop needs a ruling that names each of them, and so does a write that moves them.
3. **Closing a loop.** A link that closes a loop of protected concepts needs a ruling that names every protected concept on it, or a protected concept strictly above the loop. A ruling on the higher concept alone is refused, naming the lower: once the loop is closed the lower is no longer below the higher alone, and the guard judges each state by its own walk. Without this, an admin holding toy's ruling could loop toy with ball, and ball's ruling would then open toy's header and toy's own elements, after the owner had deleted toy's ruling as well.
4. **Each walk takes each node once.** Each variable-length step of the guard's class-thread reads is followed by `WITH DISTINCT`, so Neo4j keeps each node it reaches once and the routes of one step don't multiply the next's (ADR 0102, Context 6).
5. **The sweep holds it.** `src/operations/protected.js` is on the sweep's list with its four paths. A run of its own over the loops, with cat and bird protected, makes an admin's writes; each answers inside the time bound, and each is refused or passes as the guard says.

## Amendment 4 (story 124, 2026-12-11)

Decision 5 no longer stands. ADR graph-operations-first-slice/0124 records the owner's choice: `lifecycle restore`, `lifecycle migrate` and `lifecycle seed-firmware` are owner-only, and `import nostr` and `export nostr` run this guard, item by item. The first item of Out of scope below is taken up there.

## Out of scope

- A guard on `import nostr`, `export nostr` and the `lifecycle` writes, and making any of them owner-only.
- Naming, in the changes of `graph create-set`, `create-concept`, `mark-field`, `unmark-field`, `wire-to-shared` and the property writes, every node they change ("What was checked", item 2).
- A `ruling` input on `graph adopt`.
- A batch step that takes the state the step before it read (Consequences, "A batch reads the whole state twice a step").
- Reading only what a write's changed keys reach, in place of every protected and control concept's nodes.
- The rule that an open question blocks every protected write, and protecting `question`.
- Single-use rulings, and rulings that expire.
- Operations of their own for marking and ruling.
- A check that the marks and rulings a client made before this story read as they should on a live graph.
- Any change to a client: how it sends `ruling`, and its exit code for the refusal.
- A filter by ruling in `graph history`.
