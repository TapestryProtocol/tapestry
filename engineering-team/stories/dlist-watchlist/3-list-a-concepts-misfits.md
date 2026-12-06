# Story 3: List a concept's elements that don't fit now, with their problems

**Status:** Done
**Created:** 2026-12-05
**Type:** Feature

## Background

Stories 1 and 2 are on staging (TapestryProtocol/tapestry#263 and #264). With `tolerate: true`, the owner or an admin can now add a node to a concept even when its JSON doesn't fit the concept's schema, and fix it later, a step at a time. The watchlist relies on this: another author's item that doesn't fit, such as Vinney's "Dutch" (`{"name": "Dutch"}`) in the owner's rabbit breed concept, which requires a description, comes in as it is. Over time a concept gathers such items, and the owner, or an LLM he asks to clean up, needs to find them. The owner chose (2026-12-05) to make that listing a story of its own, this one.

Five facts shape it:

- **Nothing says what doesn't fit now.**
  - `graph history` finds each tolerated add and fix, with its problems. But it gives the problems as they were then, not as they are now.
  - `graph list-elements` lists a concept's elements, but doesn't say whether each fits.
  - The derive step keeps a dated verdict in each node's JSON. That verdict was judged when the JSON was built, so it can be out of date.
  - The property operations report their concept's misfits, but only when they change its schema.
- **What fits changes after the add.** An element can stop fitting, or start fitting, with no one touching it:
  - a fix with `graph update-node`, whole or partial;
  - a new version of the author's letter, imported again;
  - a change to the concept's schema;
  - an element taken out of an enumerated field's source concept, or deleted;
  - a change in the owner's web of trust. A value that names another author's element counts only while the owner's web of trust scores that author above the cutoff (rule 10).

  So "what doesn't fit" is a question asked now, from a point of view, never a stored answer (CLAUDE.md principles 1 and 3).
- **The two rules `tolerate` lets through.** `tolerate` lets two problems through and no others: rule 7, `element-fits-schema` (the JSON doesn't fit the concept's schema, `invalid-fields`), and rule 10, `enumerated-value-allowed` (an enumerated field holds a value that isn't allowed, `value-not-allowed`). Those two are what the list finds, so everything `tolerate` let in can be found again.
- **The whole-graph check waits, by the owner's ruling.** `rules check` is to run every rule over the graph (Loom A10.31, Avi's, assigned and not started). It runs neither rule 7 nor rule 10 today. On 2026-11-17 the owner ruled that running rule 7 over the graph waits for firmware's own failing verdicts to be diagnosed and fixed, since it would report each of them (story graph-operations-first-slice #42, Open questions). Two of those ledger rows are still open: `2026-11-17-properties-set-nodes-derived-as-words` and `2026-11-17-six-concepts-failing-verdicts-undiagnosed`. One concept at a time steps around them for the owner's own concepts. The owner chose this scope (2026-12-05) and left the whole graph to A10.31.
- **Whose elements count.** `graph list-elements` reads from the owner's point of view by default. An element counts when it has no author, when its author is the instance's assistant or its owner, or when the owner's web of trust scores its author above the verified cutoff; `everyone` counts every author's. The owner chose (2026-12-05) the same for this list. The watchlist adopts items only from authors ranked 5 or more, so its items count by default.

## User-facing description

As the owner, or an LLM working for him as an admin, I want to ask which of a concept's elements don't fit it now, and what is wrong with each, so that I know what is left to fix and can fix it with `graph update-node`.

As the same person, I want the answer to be judged at the moment I ask and from my point of view, so that an element fixed since, or one that stopped fitting since, is shown as it is today.

## Acceptance criteria

- [ ] **AC1 — A concept's misfits.** Given the owner or an admin is signed in, when they ask for a concept's elements that don't fit, naming the concept by its header's tapestryKey, then:
  - the answer names each element that doesn't fit, once: every element the concept's class thread reaches, in its sets included. An element doesn't fit when it fails the concept's schema (rule 7), when it holds an enumerated value that isn't allowed (rule 10), or both.
  - For each element, the answer gives its tapestryKey, its name, its author (or none), and whether its section for the concept is in its own JSON or kept beside it. It also lists every problem, each naming the field and what is wrong, in the words a refusal for that rule uses. Each element is judged against this concept only; its other concepts aren't judged.
  - Elements that fit aren't named. The answer counts how many elements were judged and how many don't fit.
  - For rabbit breed, holding Dutch (added with `tolerate`, no description) and Belgian Hare (which fits), the answer names Dutch with its missing description, and not Belgian Hare.
- [ ] **AC2 — Judged now.** Each element is judged as it is at the call: the JSON readers get (for a node kept beside, the author's letter with the owner's section laid over it), against the concept's schema and the enumerated fields' sources as they are then.
  - After `graph update-node` gives Dutch its description, Dutch is no longer named. After a partial fix, only the problems still left are listed.
  - An element named in an enumerated field's value, then taken out of that field's source concept, makes the element that holds the value appear, with that value's problem.
  - Elements that never went through `tolerate` are judged the same way: an import's, or one that fit before its concept's schema changed.
- [ ] **AC3 — From a point of view.**
  - By default, the call judges only the elements that count from the owner's point of view, as `graph list-elements` counts them. With `everyone`, it judges every author's.
  - The answer says which point of view it used, and how many elements that view left out.
  - Rule 10 judges each value from the owner's point of view, as the rulebook says, whichever elements are listed.
- [ ] **AC4 — Edges.**
  - An element whose JSON isn't built yet, or can't be read, is named apart from the misfits, never as one.
  - Refusals, each with nothing changed:
    - a concept whose schema is missing, can't be read or doesn't compile is refused (`no-schema`), saying why;
    - a tapestryKey that names no node is refused, and so is one that isn't a concept header, saying which;
    - a call that isn't signed in as the owner or an admin is refused.
  - A concept with more elements than one answer holds lists every misfit across pages, each once, with a way to carry on until the last page.
  - The call changes nothing, records nothing and signs nothing.
- [ ] **AC5 — Written down, and reaching agents.**
  - Its `/docs` entry and its listing for agents, both made from its declaration, say what it judges, from which point of view, and what it leaves to A10.31.
  - The rulebook's rules 7 and 10, in their Check fields, say what lists one concept's misfits now.
  - The operations catalog has its row.
  - The answers of `graph add-to-concept` and `graph update-node` that tolerate a misfit point to it for finding what is left to fix.
  - Someone with a shell inside the instance runs it with no sign-in and gets the route's answer. An admin agent with its own key, through the external CLI, lists rabbit breed's misfits, fixes Dutch with `graph update-node`, and lists them again without Dutch.

## Concepts touched

The handles use the instance's assistant pubkey (`GET /api/assistant/pubkey`). It differs on every instance, so it is never written into code.

- Any concept, read only: its header, its JSON schema, its class thread and its elements; for rule 10, each enumerated field's source concept and its elements.
- `39998:<TA>:graph-rule`, graph rule (firmware's copies of the rulebook's entries): entries 7 and 10 change their Check text. As with stories 1 and 2, the owner doesn't reinstall firmware from the repository.
- On the owner's instance: rabbit breed (`5cad8c24-77e3-4f93-bfa9-b501b2ceff64`), Dutch and Belgian Hare.
- No concept's definition changes.

## Out of scope

- **The whole graph, and `rules check` running rules 7 and 10.** That is Loom A10.31, which still waits on firmware's failing verdicts (the owner's choice, 2026-12-05). A memo on A10.31 saying what this story built is offered at ship time, as the owner decides.
- **Other rules.** For example, `node-has-a-concept`, or a node whose `wordTypes` lack the concept's key.
- **Fixing anything.** `graph update-node` fixes, and `graph remove-from-concept` takes an element out.
- **A page in the UI.** This story is the call, its CLI and its `/docs` entry.
- **History.** What was tolerated and when stays with `graph history`.
- **Points of view other than the owner's and everyone's.** As `graph list-elements` has them.
- **graph search seeing the owner's sections beside a letter.** Ledger row `2026-11-18-search-misses-owner-sections-beside`.
- **The adopt tooling (rank, dedupe, the two paths) and its trigger.** Later stories of this epic.

## Open questions

None open. Answered by the owner on 2026-12-05:
- one concept at a time, with the whole graph left to A10.31;
- the owner's point of view by default, with `everyone` available;
- both rules `tolerate` lets through, with JSON not yet built marked apart.

## Deviations

- **The up-front check of the concept's schema runs element-fits-schema's write form over an empty JSON, not `Sch.schemaOf` as the ADR's Implementation notes say.** `schemaOf` reads the schema but doesn't compile it, and AC4 refuses a schema that doesn't compile as well as one that is missing or can't be read. Rule 7 itself reports `no-schema` in all three cases, in the words Decision 5 asks for. The Reviewer's probe P1 showed the difference: with `schemaOf` alone, a concept whose schema doesn't compile and that has no elements gets an empty list, not a refusal. See `src/operations/catalog/graph/list-misfits.js:119–126`.
- **AC5's live check didn't run on a scratch stack; XM1 stood in.** No scratch stack boots on this machine (OPEN.md row `2026-12-01-scratch-stack-fails-on-stale-image`), as stories 1 and 2 found. XM1 ran the check's steps through the unchanged external CLI, with an admin's own key, the real catalog and the real sign-in, against beagle, rabbit breed's stand-in:
  - Dutch, added with `--tolerate true`, was listed with the findings its add tolerated;
  - once given its description with `graph update-node`, it was gone from the next list, and Lop was still listed.

  The live run joins OPEN.md row `2026-12-06-dlist-1-live-check-not-run`, and with it the first run of the new batch read in `_memberships.js` on a real Neo4j.

## Linked artifacts
- ADR: `engineering-team/decisions/dlist-watchlist/0003-list-misfits-judges-a-concepts-elements-now.md`
- Test plan: `engineering-team/stories/dlist-watchlist/3-list-a-concepts-misfits.test-plan.md`
- Review: `engineering-team/reviews/dlist-watchlist/3-list-a-concepts-misfits.md`
