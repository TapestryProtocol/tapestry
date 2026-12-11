# Story 100: The owner's protected concepts are held on the write path

**Status:** In Progress
**Created:** 2026-12-10
**Type:** Feature

## Background

An owner wants to mark some concepts as theirs, so that an agent can't change them without the owner's say. One client of the graph operations has such a gate in its own code: the owner puts a concept's header into a concept named `protected`, and the client refuses its agents' writes to that concept unless they cite a ruling. Every other client, the external CLI included, skips the gate, since the server knows nothing of it.

Every graph write goes through `writeStep` in `src/operations/write.js`, a batch's steps included. Each write's changes name the nodes it changed, and the caller's role is known there. So the gate can live in the server, where no client can skip it. ADR graph-operations-first-slice/0100 sets out the design and records the owner's ruling on its five choices.

## User-facing description

As the owner of an instance, I want an agent's write to a concept I protect refused unless it cites a ruling of mine that names that concept, so that my concepts change only with my say, whichever client the agent uses.

As an agent, I want the refusal to say which concepts it was about and how to get a ruling, so that I stop and ask the owner instead of guessing.

## Acceptance criteria

- [x] **AC1: Refused without a ruling.** With the owner's own concept `protected` holding a concept's header as an element, an admin's write that changes a node of that concept (its header, core nodes, superset, sets, property tree or elements) is refused 403 `protected-concept`. The refusal's `concepts` lists the protected concepts by their headers' tapestryKeys, and its words name each one and say to stop, ask the owner for a ruling that names it, and send the write again with `ruling`. Nothing is kept and no entry is recorded.
- [x] **AC2: A subconcept is protected.** A concept whose superset a marked concept's superset reaches along the class thread is protected with no mark of its own.
- [x] **AC3: A ruling lets it through.** An element of the owner's own concept `ruling` whose section's `concepts` names the concept, cited as `ruling`, lets the admin's write through. The change entry holds `ruling`, the ruling's tapestryKey, in the write's answer and in `graph history`. A ruling that names the marked concept opens its subconcepts; one that names only a subconcept doesn't open the parent.
- [x] **AC4: A bad citation is refused.** A key that is no ruling, a ruling that names other concepts, a ruling with no `concepts`, and a ruling the owner has deleted are refused, with words that say which.
- [x] **AC5: The owner and a local caller pass.** The same writes by the owner or a local caller pass with no ruling, and a ruling they send is ignored.
- [x] **AC6: Pointing at a protected node is free.** An admin's relationship from an outside node to a protected node passes with no ruling. One out of a protected node is refused.
- [x] **AC7: The control concepts are the owner's.** An admin can't mark, unmark, or make, change or delete a ruling, and can't make a concept `protected` or `ruling` where the owner has none: each is refused `protected-concept` with words that say only the owner changes them, whatever ruling it cites. The owner marks with `graph add-to-concept` and unmarks with `graph remove-from-concept`.
- [x] **AC8: A batch is held step by step.** A `graph batch` step that changes a protected concept is refused as its own call would be, with `step`, and the whole batch rolls back. A step's own `ruling` lets it through, a batch's `ruling` stands for each step that cites none, and a step's own stands over the batch's.
- [x] **AC9: Nothing changes where nothing is protected.** With neither a `protected` nor a `ruling` concept, an admin's writes run and answer as before, and their entries hold no `ruling`. A repeat that changes nothing passes with no ruling anywhere.
- [x] **AC10: One input, one refusal, every surface.** Every write through the write path takes `ruling` (optional, a tapestryKey) and lists `protected-concept` at 403, in the list, `/docs`, `--help` and the external CLI, with no line in any declaration. No other operation does. A declaration that names an input `ruling` of its own is left out of the catalog as a problem.
- [x] **AC11: The agent is told what to do.** The external CLI's skill and README say what an agent does when refused `protected-concept`: stop, ask the owner for a ruling, and run the same command again with `--ruling <key>`.

Done when the new suite passes, the write path's, batch's and catalog's suites pass, and the full operations run passes.

## Out of scope

- A guard on writes outside the write path: `import nostr`, `export nostr`, `lifecycle restore`, `migrate` and `seed-firmware` (ADR Decision 5).
- Naming in their changes every node `graph create-set`, `create-concept`, `mark-field`, `unmark-field`, `wire-to-shared` and the property writes change (ADR, "What was checked", item 2).
- A `ruling` input on `graph adopt`; operations of their own for marking and ruling; single-use or expiring rulings.
- The client's rule that an open question blocks every protected write.
- Any change to a client other than the external CLI's skill and README.
- Edits to `src/operations/rules/`, `src/firmware/`, `firmware/`, `docs/GRAPH_RULES.md` and `src/operations/catalog/lifecycle/_seed.js`.

## Linked artifacts
- ADR: `engineering-team/decisions/graph-operations-first-slice/0100-protected-concepts-guard.md`
- Test plan: `engineering-team/stories/graph-operations-first-slice/100-protected-concepts-guard.test-plan.md`
