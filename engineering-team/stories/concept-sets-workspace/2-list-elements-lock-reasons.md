# Story 2: `list-elements` says which take-outs and moves the operations always refuse: each membership's lock reason

**Status:** Done
**Created:** 2026-12-20
**Type:** Feature

**Epic:** `concept-sets-workspace` (#2), `engineering-team/epics/concept-sets-workspace.md`
**Book:** `engineering-team/audits/concept-sets-workspace/book.md` (acceptance frame)
**Loom:** A12.16.b (https://loom.brainstorm.world/t/A12.16.b), the second of epic A12.16's seven stories ([`docs/loom/A12.16.md`](../../../docs/loom/A12.16.md)).

**Starting point.** This story starts from staging after the firmware safety switch's second story (Loom A12.15.b, #525) merged. Its branch was cut at feea41d8f, which also has story 1. Its firmware reason follows the switch A12.15.b added (`_firmwareSafety.firmwareLocked()`), and A12.15.b also changed the membership checks and `list-element-moves`, which this story's reasons must agree with.

## Background

Epic A12.16 gives a concept's Sets tab a sets workspace: a tree of the concept's sets, and a list of the elements the selected sets hold, each with the sets that hold it. The owner and admins rearrange elements there: they add an element, take it out of a set, and move it between sets.

The book's acceptance frame promises that a membership the operations always refuse shows no control. It also promises that a firmware membership says it changes only with safety off, and that with safety off firmware's memberships act like any other. Some take-outs and moves are refused every time, whatever else the call says:
- a membership firmware's definition makes, while safety is on (`firmware-membership`);
- one another author's letter claims (`author-claim`);
- a move out of a concept's Properties Set (`properties-set`);
- an element, or a concept, that another operation looks after (`made-elsewhere`).

`list-elements` with `sets` already lists each element's sets, a page of up to 200 at a time. It doesn't say which of those memberships are locked. Only `list-element-moves` does, for moves alone, and for one node at a time. A workspace showing 200 elements would need 200 calls, and still wouldn't know about take-outs. A control the operations refuse every time fails with a refusal. The workspace should not offer it at all.

Loom A12.16.d, e, f and g build on this read: the workspace for looking, changes by chooser and menu, drag and drop, and the firmware lock line. Agents gain too: until now, an agent could learn a concept's locked memberships only by trying each change.

## User-facing description

As the owner or an admin of an instance, or an agent working as one, I want a concept's paged element list to say, for each element in each of its sets, whether taking it out of that set or moving it out would be refused every time, and why. I also want it to say once whether the concept takes no adds at all. Then the Explorer shows only the controls that can work, and I can see at a glance which memberships firmware or another author holds.

## Acceptance criteria

- [ ] **AC1. Each set an element is in says what always stops a take-out and a move.** Given `list-elements` called with `sets`, each set it lists for an element also says two things:
  - **the take-out reason:** what `remove-from-concept` refuses a take-out of the element from that set with, every time: `firmware-membership`, `author-claim` or `made-elsewhere`, or nothing;
  - **the move reason:** what `move-element` refuses a move of the element out of that set with, whatever set it goes to: `firmware-membership`, `author-claim`, `properties-set` or `made-elsewhere`, or nothing.

  The two can differ for one set. For example, take another author's element whose letter names the concept, listed in the concept's superset. Taking it out of the concept is refused `author-claim`. Moving it from the superset into a set works.
- [ ] **AC2. The reasons are the operations' own.** The test graphs hold:
  - a membership firmware's definition makes;
  - another author's claim on a set, by an `n` tag;
  - another author's claim on the concept, by a `z` tag;
  - an element a set holds directly, which a set below it also holds through a link another author claims;
  - a node in a concept's Properties Set;
  - a node another operation looks after;
  - a concept whose elements another operation makes;
  - the owner's own ordinary memberships.

  On them, for every element and set in the answer:
  - when the row gives a take-out reason, a take-out of the element from that set (`remove-from-concept` with that `set`, as a dry run) is refused with that code;
  - when the row gives a move reason, a move out of that set, into a set of the concept that would otherwise take it, is refused with that code. The move reason also equals what `list-element-moves` answers for that node's row of that set.
  - a row with no reason is refused neither way with any of those codes. It may still be refused for a reason that depends on the rest of the graph (see Out of scope).
- [ ] **AC3. The firmware reason follows the safety switch.** With safety on, a membership firmware makes says `firmware-membership`, for the take-out and the move. With safety off, no row says `firmware-membership`, and the take-out and move are no longer refused with it. The other reasons are the same either way.
- [ ] **AC4. A concept that takes no adds says so once.** Listing a concept with `sets`, the answer says once what `add-to-concept` refuses every add to that concept with, and that is what `add-to-concept` refuses:
  - `reserved-key` for word, and for graphContext;
  - `made-elsewhere` for a concept whose elements another operation makes;
  - nothing for an ordinary concept.
- [ ] **AC5. A whole page at once.** A full page of 200 elements, with their sets and reasons, comes back from one call. Its graph reads don't grow with the number of elements on the page; the ADR sets the bound. The call stays within `list-elements`' existing limits.
- [ ] **AC6. Nothing else changes.**
  - Without `sets`, the answer is exactly today's.
  - With `sets`, every row, its order, every count, the cursor, and each set's existing fields are today's; only the reasons are added.
  - The reasons are the same from every point of view (`pov` owner or everyone). They are facts of structure, as the sets are.
- [ ] **AC7. Declared and documented.** `list-elements`' declaration describes the reasons and their codes, in its description and its result's schema. These say so too:
  - the `/docs` entry;
  - the catalog's §1 row for `list-elements` (`docs/GRAPH_OPERATIONS_CATALOG.md`);
  - `clients/cli/skill/SKILL.md`, where it describes `list-elements`.

  The command line answers the reasons with `--sets true`.

**Amended at the ADR gate (2026-12-20).** David ratified three departures from the criteria above, set out in ADR 0002 under "Departures from the story":
- Each reason is the first refusal the operation gives, in its own order. So `tag-node` and `not-a-set` can be either reason, `reserved-key` a take-out's, and `no-superset` the add refusal's.
- The fields are named after the operations: `removeRefused` for the take-out, `moveRefused` for the move, and `addRefused` for the concept-wide add refusal.
- AC7's catalog row is in §1, the graph reads, not §2.

**Amended at the tests gate (2026-12-20).** ADR 0002's Amendment 1, found at Test Design:
- A take-out reason can also be `last-concept`. It is the refusal of the rule that every node keeps a concept, and the take-out applies that rule before its own lock checks. So most take-outs a firmware membership or an author's claim holds are refused `last-concept` first.
- A move reason speaks for a target that keeps the node's concepts. A move into a set that leaves a concept can be refused for that target's own sake.

## Concepts touched

None: this story adds to one read's answer. The read looks at what the take-out and the move look at for each membership: who makes or claims the link, which set holds it, and what the element and the concept are. It writes nothing.

## Out of scope

- **Refusals that depend on the rest of the graph, or on the call's other inputs.** For a take-out: `last-concept` and `other-concept`. For a move: `leaves-concept`, `joins-concept`, `different-concepts`, `not-in-from` and `same-set`. The workspace learns these from the take-out's dry run (story 1) or from the refusal itself.
- **An instance with no assistant key.** It refuses every write `not-installed`. That is one fact about the whole instance, so this read doesn't mark it on each row.
- **Adds into a particular set.** Only the concept-wide add refusal is in this story.
- **The workspace's controls.** Loom A12.16.e, f and g hide them using this read; the firmware lock line is A12.16.g.
- **Changes to `list-element-moves`.** It keeps answering one node's moves, with where each can go.
- **Points of view other than owner and everyone,** which `list-elements` doesn't take yet.

## Open questions

Decided by David at this story's gate on 2026-12-20, as drafted:

1. **Two reasons per set, not one.** The spec gives each set one reason, for "a take-out from that set, or a move out of it". But the two actions can be refused differently:
   - a take-out from a set also takes the links from every set below it that holds the element, and the node may leave the concept, so another author's `z` claim on the concept stops it;
   - a move judges only the set's own link, and the node never leaves the concept.

   One reason would either hide a move that works, such as filing an imported element into a set, or offer a take-out that fails. Drafted: two reasons, one for each action (AC1).
2. **`made-elsewhere` as a reason too.** The spec names three codes: `firmware-membership`, `author-claim` and `properties-set`. But a take-out or a move of a node another operation looks after (a core node, a JSON schema, a property, a set, a graph rule) is refused `made-elsewhere` every time. So is a take-out of a concept header from a concept whose elements another operation makes, such as the concept-header concept. The acceptance frame promises no control for a membership the operations always refuse. Drafted: `made-elsewhere` is a reason too, for both actions (AC1, AC2).
3. **The add refusal on a set's listing.** `list-elements` lists either a concept or a set. Drafted: the concept-wide add refusal comes with a concept's listing only. A set's listing gives each row's reasons, but not the add refusal (AC4).

Left to the Architect, not product questions:

- The reasons' field names and shape, and how "nothing" is answered.
- How the reasons are worked out for a whole page in bulk, and the bound AC5 names.
- How the take-out reason is found without running a take-out for each row, while still being the code the take-out refuses with.
- Whether `list-element-moves` and this read share their checks.

## Deviations

- The loops sweep changed at implementation, a test change the test plan records. Its SW24 found `_locks.js`, a new file that walks a class thread, missing from its list: the sweep now lists it and runs `list-elements` with `sets` over the six loops (SW42). OPEN.md row `2026-12-20-loops-sweep-unnamed-in-harness` asks the harness to name the sweep before Implementation.
- For a set's listing, ADR Decision 2's "only when it holds for each" concept is read code by code. A refusal of the concept itself (`reserved-key`, or `made-elsewhere` for a concept header) counts when every concept reaching the set gives that same code. When they give different codes, or one gives none, the row goes on: `not-a-set` when the set isn't a set (Decision 2, item 3, whichever concept is named), then the guard and the claims. So on commonSet, which beagle and word reach, a row gives what beagle's take-out gives, not word's `reserved-key`.

## Linked artifacts

- ADR: [`decisions/concept-sets-workspace/0002-list-elements-lock-reasons.md`](../../decisions/concept-sets-workspace/0002-list-elements-lock-reasons.md)
- Test plan: [`stories/concept-sets-workspace/2-list-elements-lock-reasons.test-plan.md`](./2-list-elements-lock-reasons.test-plan.md)
- Review: [`reviews/concept-sets-workspace/2-list-elements-lock-reasons.md`](../../reviews/concept-sets-workspace/2-list-elements-lock-reasons.md)
