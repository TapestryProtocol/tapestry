# Story 2: Fill in a tolerated item's fields later — the owner's section kept beside another author's item included

**Status:** Done
**Created:** 2026-12-05
**Type:** Feature

## Background

Story 1 (on staging since 2026-12-05, TapestryProtocol/tapestry#263) lets the owner or an admin add a node to a concept with `tolerate: true` even when its JSON doesn't fit the concept's schema, and records every problem. The watchlist's second path relies on it: another author's item that doesn't fit the concept's shape, such as Vinney's "Dutch" (`{"name": "Dutch"}`) in the owner's rabbit breed concept, which requires a description, comes in as it is, to be fixed later by the owner or by an LLM. This story is that "later": the acceptance frame's second bullet (`engineering-team/audits/dlist-watchlist/book.md`).

Five facts shape it:

- **For another author's item there is no way to fill in a field today.** add-to-concept keeps the owner's section for such a node beside the author's letter, never in it. `graph update-node` refuses the node (`not-own-node`). The only other way is to remove it from the concept and add it again with the fields, and that is refused when the concept is the node's only one (`last-concept`), which is exactly the watchlist's case. The same holds for every node whose section is kept beside: a person node, a placeholder the import made, and one of firmware's own elements (`person-node`, `placeholder-node`, `firmware-node`). Ledger row `2026-11-18-update-node-refuses-owner-sections-beside` has recorded this gap since story graph-operations-first-slice #22.
- **For one of the instance's own nodes, a partial fix is refused today.** `graph update-node` changes its fields and checks the section it changes whole against the concept's schema. So a tolerated node missing two required fields can't be given one of them: the call is refused until it gives both.
- **The author's letter is theirs.** Readers get the letter with the owner's section laid over it. The letter, its tags and its json tag never change, and nothing is signed or sent anywhere. Firmware's own file never changes either.
- **The name is the author's.** For one of the instance's own nodes, update-node can rename it. A node kept beside takes its name from its author's letter, or from firmware.
- **The owner's choices for this story (2026-12-05):**
  - A fix that still leaves the item not fitting is refused, unless the call says `tolerate`, as story 1's add does. Then it is saved, and what is still wrong is recorded. This holds for one of the instance's own nodes too. Story 1 kept update-node strict; this choice gives it `tolerate`, for the same two problems as story 1, and no others.
  - Every node whose section is kept beside gets the fix path, not only another author's item.
  - Listing a concept's elements that don't fit now, with their problems, is a separate story (story 3), not this one.

## User-facing description

As the owner, or an LLM working for him as an admin, I want to fill in or correct the fields of my own section for a node kept beside another author's item, a person, a placeholder or one of firmware's elements, so that a tolerated item can be made to fit my concept without touching its author's letter.

As the same person, I want to fix a tolerated item a step at a time when I say so, with what is still wrong recorded, and to be refused when I don't say so, so that a misfit is never made or kept by accident.

## Acceptance criteria

- [ ] **AC1 — Fill in a section kept beside.** Given the owner or an admin is signed in, and a node whose section for a concept is kept beside it (another author's item, a person node, a placeholder, or one of firmware's own elements), when they change that section's fields or its description through `graph update-node`, naming the concept when the node is in more than one, then:
  - the owner's section for that concept holds the change (a field given takes its value, a field given as null is taken out), and no other concept's section changes;
  - the author's letter as the graph records it (its tags and json tag), or firmware's file, is unchanged, and nothing is signed or sent;
  - the node is still an element of the concept, and the answer says how each of its concepts judges it now;
  - for Dutch in rabbit breed, given a description, the answer's verdict for rabbit breed says it fits.
- [ ] **AC2 — Strict unless tolerated.** For a node kept beside and for one of the instance's own nodes alike:
  - when the change would leave the node's JSON not fitting the concept's schema (`invalid-fields`), or holding an enumerated value that isn't allowed (`value-not-allowed`), it is refused with every problem listed, nothing changes, and the refusal says that `tolerate` saves it anyway;
  - with `tolerate: true`, it is saved, and the answer lists each problem still left, as story 1's tolerated add lists them;
  - with `tolerate: true`, a change that leaves the node fitting is saved as today, and the answer says nothing was tolerated;
  - `tolerate` lets through no other refusal.
- [ ] **AC3 — What stays as it is.**
  - For a node kept beside, a new `name` is refused, saying the name is its author's (or firmware's), and nothing changes.
  - A section the author's own letter holds, for a membership their letter claims, stays theirs: changing it is refused, and nothing changes.
  - A node kept beside that has no section for the concept named is refused, as today (`no-section`), pointing to `graph add-to-concept`.
  - A concept header kept beside stays closed to update-node, as story graph-operations-first-slice #49 left it.
  - For one of the instance's own nodes, every call without `tolerate` answers exactly as today.
  - The same call again changes nothing and records nothing (`unchanged`).
- [ ] **AC4 — Recorded, and lasting.**
  - Each fix records a change entry with the section as it was and as it is now, and each problem `tolerate` let through, as story 1's entry records them. `graph history`, asked by the node or by the concept, finds it.
  - After the author's letter is imported again, the node is still an element of the concept and the owner's section holds the fix.
  - The node's JSON as readers get it (the letter with the owner's section laid over it) holds the fix: for Dutch, its description.
- [ ] **AC5 — Written down, and reaching agents.**
  - update-node's `/docs` entry and its listing for agents, both made from its declaration, describe the nodes kept beside it now changes, what stays the author's, and `tolerate`.
  - add-to-concept's description no longer says a node kept beside is changed only by a removal and an add.
  - The rulebook's rules 7 and 10, BIBLE §10's *Intentional Violations* and the operations catalog say that update-node, too, saves a misfit when tolerated.
  - Someone with a shell inside the instance runs `tapestry graph update-node … --tolerate true` with no sign-in and gets the route's answer. An admin agent with its own key, through the external CLI, gives Dutch its description.
  - Ledger row `2026-11-18-update-node-refuses-owner-sections-beside` is closed.

## Concepts touched

The handles use the instance's assistant pubkey (`GET /api/assistant/pubkey`). It differs on every instance, so it is never written into code.

- Any concept, through its header and JSON schema (read): the concept whose section is changed, and whose schema judges it.
- `39998:<TA>:graph-rule`: graph rule (firmware's copies of the rulebook's entries). Entries 7 and 10 change their text again. As with story 1, the owner doesn't reinstall firmware from the repository.
- On the owner's instance: rabbit breed (`5cad8c24-77e3-4f93-bfa9-b501b2ceff64`), and Vinney's "Dutch" once it has been added with `tolerate`.
- No concept's definition changes.

## Out of scope

- **Listing a concept's elements that don't fit now, with their problems.** Story 3 of this epic, by the owner's choice (2026-12-05).
- **Renaming a node kept beside.** Its name is its author's, or firmware's.
- **A concept header kept beside.** update-node stays closed to headers (story graph-operations-first-slice #49).
- **Changing the author's letter or firmware's file, or signing anything.** A letter of the owner's own for the item would be a copy of it, which `graph copy-node` (Loom A10.24, not built yet) is planned to make. That is not this story.
- **`tolerate` on create-element, create-set and the property operations.** They stay strict.
- **graph search seeing the owner's sections beside a letter.** Ledger row `2026-11-18-search-misses-owner-sections-beside`.
- The adopt tooling (rank, dedupe, the two paths) and its trigger: later stories of this epic.

## Open questions

None open. Answered by the owner on 2026-12-05: partial fixes are strict unless tolerated; every node kept beside gets the fix path; listing current misfits is story 3.

## Deviations

- **AC5's live check didn't run on a scratch stack; the Reviewer's stack-free probe stood in.** No scratch stack boots on this machine (OPEN.md row `2026-12-01-scratch-stack-fails-on-stale-image`), as story 1 found. The Reviewer's probe XT2 ran the check's steps through the unchanged external CLI, with an admin's own key, the real catalog and the real sign-in:
  - Dutch, added with `--tolerate true`, was given its description with `graph update-node` and then fit.
  - A partial fix was refused without `--tolerate` and saved with it.
  - A rename was refused `not-own-node`.
  - `graph history` by the node and by each concept found every entry.
  - Dutch's letter was unchanged.

  The live run joins OPEN.md row `2026-12-06-dlist-1-live-check-not-run`.

## Linked artifacts
- ADR: `engineering-team/decisions/dlist-watchlist/0002-update-node-edits-sections-kept-beside.md`
- Test plan: `engineering-team/stories/dlist-watchlist/2-fill-in-a-tolerated-item-later.test-plan.md`
- Review: `engineering-team/reviews/dlist-watchlist/2-fill-in-a-tolerated-item-later.md`
