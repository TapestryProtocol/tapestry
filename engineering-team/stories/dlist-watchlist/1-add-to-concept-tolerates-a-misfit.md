# Story 1: `graph add-to-concept` tolerates a misfit — add a node whose JSON doesn't fit the concept's schema when the caller asks, and record every problem

**Status:** Done
**Created:** 2026-12-05
**Type:** Feature

## Background

The owner keeps a Watchlist for DLists on his instance (david.tapestry.ninja, made 2026-12-05). Each entry names a DList header by its `z` tag and gives the tapestryKey of the local concept where that DList's items belong. Its first entry is the rabbit breeds DList (`39998:f23a1ed7…:rabbit-breed`), whose local concept is rabbit breed. A router stream on his instance already brings that DList's items from the dcosl relay into the instance's relay. This epic adds the tooling that adopts a new item into the graph without an LLM: the author's rank must be at least 5, read from the Trusted Assertion his Treasure Map names; the item must not be adopted already (an external source that names the item's address, linked by `SOURCED_FROM`); and then the item becomes an element of the concept.

On 2026-12-05 the owner decided how an item becomes an element, by its shape:

- **The item fits the concept's schema:** the instance makes its own element with `graph create-element`, which stays strict.
- **The item doesn't fit:** the instance imports the other author's item and adds that node to the concept as it is, to be fixed later by the owner or by an LLM. "We should not let the perfect be the enemy of the good."

The second path needs this story. Six facts shape it:

- **add-to-concept refuses a misfit today.** Before anything is written, it checks the node's JSON, as the call would leave it, against the concept's JSON Schema (the rulebook's rule 7, `element-fits-schema`; BIBLE §10, rule 4). JSON that doesn't fit is refused (`invalid-fields`), with every problem listed, and no value is made up for a field left out. On the same JSON it then checks that each enumerated field names an element of its source concept (rule 10, `enumerated-value-allowed`), and refuses one that doesn't (`value-not-allowed`). A concept whose schema is missing or can't be read is refused (`no-schema`).
- **Another author's item keeps its letter.** add-to-concept takes any node, one from another author's event included. For such a node it keeps the owner's section beside the author's letter, never in it, and it checks the JSON as readers get it: the letter with the owner's section laid over it.
- **The real cases don't fit.** The rabbit breed concept requires `name`, `slug` and `description`. On the owner's instance, Vinney's item "Dutch" holds only `{"name": "Dutch"}`. Avi's "Belgian Hare" fits.
- **The graph already holds misfits.** The rulebook judges an element by where it came from (D15): one an import brought in is reported, never refused. Only the owner's and the admins' own writes are refused, so today the owner can't knowingly add a misfit himself.
- **The owner's principle.** On 2026-12-01 the owner approved the principle `tolerance` on his instance: violations of the protocol's rules are expected and managed, not prevented, "add it now, reconcile later". BIBLE §10 already has a list of *Intentional Violations*, such as work in progress.
- **Fixing it later is the next story.** `graph update-node` refuses another author's item. The other way to change the owner's section, removing the node from the concept and adding it again with the fields, is refused when that concept is the node's only one. The owner chose (2026-12-05) to ship tolerance first and to make the fix path this epic's story 2.

## User-facing description

As the owner, or an admin agent working for him, I want to add a node to a concept even when its JSON doesn't fit the concept's schema, when I say so, with every problem recorded, so that a trusted author's item that doesn't match my concept's shape can still come into my graph now and be fixed later.

As the same person, I want the call to refuse a misfit exactly as today when I don't say so, so that no one adds a misfit by accident.

As the owner coming back later, or an LLM I ask to clean up, I want each tolerated add to be findable, with its problems, so that I know what is left to fix.

## Acceptance criteria

- [ ] **AC1 — A misfit is added when tolerated.** Given the owner or an admin is signed in, when they call `POST /api/tapestry/graph/add-to-concept` with `node`, `concept` and `tolerate: true`, and the node's JSON as the call would leave it doesn't fit the concept's schema (`invalid-fields`), or holds an enumerated value that isn't allowed (`value-not-allowed`), or both, then the node is added exactly as an add that fits: it is an element of the concept, its section holds its name, the slug its name gives and the fields given, and its word types, tags, marked fields and change entry follow as they do for any add. No value is made up for a field left out. The answer has `outcome: added`, says the add was tolerated, and lists every problem as the refusal would have listed it: each names the field and what is wrong, up to twenty, then how many more. The answer's verdict for the concept says that the node doesn't fit.
- [ ] **AC2 — Another author's item, as it is.** Given a node from another author's event whose letter holds only a name, such as Vinney's "Dutch", when it is added to a concept that requires a description, with `tolerate: true` and no `fields`, then the owner's section is kept beside the letter, the letter as the graph records it is unchanged, and the node is an element of the concept, with the missing description listed among the problems. After the letter is imported again, the node is still an element of the concept, and the owner's section is unchanged.
- [ ] **AC3 — Nothing else changes.**
  - Without `tolerate`, or with `tolerate: false`, a misfit is refused as it is today: nothing changes and no entry is recorded. The refusal also says that `tolerate` adds the node anyway.
  - With `tolerate: true`, a node that fits is added as it is today, and the answer says that nothing was tolerated.
  - `tolerate` never lets through any other refusal: a concept with no readable schema (`no-schema`), a node or concept another operation looks after (`made-elsewhere`), a reserved key, fields that aren't an object, a `name` or `slug` other than the node's, a tag or change entry as the node, JSON over the length limit, and every refusal for an input that names nothing.
  - A tolerated add, repeated, is safe to repeat as any add is: it answers `already-element`, and changes and records nothing.
- [ ] **AC4 — Findable later.** The change entry of a tolerated add records that it was tolerated and every problem, as the answer lists them. `graph history`, asked by the concept or by the node, shows that entry with its problems, so the owner or an LLM can list a concept's tolerated adds and see what each one lacks.
- [ ] **AC5 — Written down, and reaching agents.**
  - The rulebook's rule 7 and rule 10 say that an add-to-concept the owner or an admin tolerates adds a misfit and reports it instead of refusing it, and they cite the owner's principle.
  - BIBLE §10's *Intentional Violations* lists a tolerated misfit, added to be fixed later.
  - The operation's `/docs` entry and its listing for agents describe `tolerate`, both made from its declaration.
  - Someone with a shell inside the instance runs `tapestry graph add-to-concept … --tolerate true` with no sign-in and gets the route's answer.
  - On a scratch stack, an admin agent with its own key, through the external CLI and with no change to it, adds another author's item that lacks a required field. It is first refused without `--tolerate`, and then added with `--tolerate true`. It finds the tolerated add, with its problems, through `graph history`.

## Concepts touched

The handles use the instance's assistant pubkey (`GET /api/assistant/pubkey`). It differs on every instance, so it is never written into code.

- Any concept, through its header, superset, sets and JSON schema (read): the concept a tolerated node joins, whose schema judges it.
- `39998:<TA>:graph-rule` — graph rule (firmware's copies of the rulebook's entries): entries 7 and 10 change their text. The owner edits firmware in the graph and exports it as a backup for new installs; he doesn't reinstall it from the repository (2026-12-05). How the instance's copies follow the change is the Architect's call.
- On the owner's instance, for the live check: rabbit breed (`5cad8c24-77e3-4f93-bfa9-b501b2ceff64`), and Vinney's "Dutch" item (`39999:f23a1ed7…`), which is on the relay and not yet in the graph.
- No other concept's definition changes.

## Out of scope

- **Filling in a tolerated item's missing fields later.** That is this epic's story 2. update-node refuses another author's item, and a remove-then-add is refused when that concept is the node's only one.
- **A check that lists a concept's elements that don't fit today.** `rules check` doesn't run rule 7 over the graph yet. A later story can make it, and it would also find misfits that imports brought in.
- **`tolerate` on any other write:** create-element, update-node, create-set and the property operations stay strict. The owner chose add-to-concept alone (2026-12-05).
- **Tolerating a concept with no readable schema** (`no-schema`). That is the concept to fix, not the item.
- The adopt tool itself (rank, dedupe, the two paths) and its trigger: later stories of this epic.
- **Duplicate names across authors.** Two authors' items with the same name both come in, by the owner's choice (2026-12-05).
- **Carrying the principle `tolerance` into the repo's docs as a whole** (it amends ADR graph-rules/0001 Decision 7). On Loom that starts as a decision proposal. This story writes down only what add-to-concept now does.

## Open questions

None open. Answered by the owner on 2026-12-05: `tolerate` lets through the fit problems only (`invalid-fields` and `value-not-allowed`, not `no-schema`); the fix path is story 2; change entries are enough for now to find misfits.

## Deviations

- **The published description gives the fix paths instead of naming story 2.** ADR Decision 8 asked the description to say that fixing a tolerated node later is the epic's story 2. `/docs` and the listing for agents are read on any instance, where a story number means nothing, so the description gives today's paths instead: `graph update-node` for one of the instance's own nodes; a removal, then an add with the fields, for a node kept beside while it is in another concept too.
- **GB3 re-aimed in its own `test:` commit.** Implementation found that `test/graph-rules-builder.test.js`'s GB3 pins each rule's Source, which Decision 9 changes for rules 7 and 10. Its two strings gained the ADR in a Tester commit made before the implementation's (test plan, Amendment 1).
- **AC5's live check didn't run; the reviewer's stack-free probe stood in.** No scratch stack could boot on this machine on 2026-12-05. The local image's packages lack `ioredis`, so the first boot never started the app. A second boot started the app, but its firmware install passed the script's time limit under load. After that, the shared stack held too much of Docker's memory for a second database. In review round 2, the Reviewer's probe XT1 ran the check's steps stack-free, through the unchanged external CLI with an admin's own key, the real catalog and the real sign-in. Without `--tolerate` the add is refused, with it the item is added and kept beside, `graph history` finds the entry, and the letter is unchanged. The live run waits on OPEN.md row `2026-12-06-dlist-1-live-check-not-run`.

## Linked artifacts
- ADR: `engineering-team/decisions/dlist-watchlist/0001-add-to-concept-tolerate.md`
- Test plan: `engineering-team/stories/dlist-watchlist/1-add-to-concept-tolerates-a-misfit.test-plan.md`
- Review: `engineering-team/reviews/dlist-watchlist/1-add-to-concept-tolerates-a-misfit.md`
