# Story 1: `remove-from-concept` says first what a take-out would take: `dryRun`

**Status:** Done
**Created:** 2026-12-20
**Type:** Feature

**Epic:** `concept-sets-workspace` (#1), `engineering-team/epics/concept-sets-workspace.md`
**Book:** `engineering-team/audits/concept-sets-workspace/book.md` (acceptance frame)
**Loom:** A12.16.a (https://loom.brainstorm.world/t/A12.16.a), the first of epic A12.16's seven stories ([`docs/loom/A12.16.md`](../../../docs/loom/A12.16.md)).

## Background

Epic A12.16 gives a concept's Sets tab a sets workspace: a tree of the concept's sets, and a list of the elements the selected sets hold. The owner and admins rearrange elements there. One of the changes is taking an element out of a set. Given `set`, `graph remove-from-concept` takes out the links into the node from that set, and also from every set below it. When nothing else in the concept reaches the node, the node leaves the concept. So one click on one set's tag can take an element out of several sets, or out of the whole concept.

The design (David's, 2026-12-19) says such a take-out asks first and lists what it leaves. The list has to be exactly what the take-out will do, so it comes from the operation, not from screen code. Today `remove-from-concept` has no dry run: it takes out at once. `graph delete-node`, `graph delete-set`, `graph delete-concept` and `graph remove-property` already take `dryRun: true`, which changes and records nothing and answers what the same call would do. `delete-node`'s dry run (Loom A12.2, story tapestry-explorer-change #1) is the pattern this story follows.

Loom A12.16.e, the workspace's changes by chooser and menu, waits on this story. So do agents: until now, an agent could only find out what a take-out would do by making it.

## User-facing description

As the owner or an admin of an instance, or an agent working as one, I want to ask `remove-from-concept` what taking a node out of a concept or a set would do before it does it. That way I, or the Explorer's confirm card, can show which sets the node would leave and whether it would leave the concept, and stop before anything changes.

## Acceptance criteria

- [ ] **AC1. A dry run of a take-out that would go.** Given a node that a set holds, where one or more sets below that set also hold the node, when `remove-from-concept` is called with `set` and `dryRun: true`, then:
  - its answer lists each link the take-out would remove: the one from the set and the one from each set below it that holds the node;
  - it names the concepts the node would leave and those it would stay in;
  - its outcome says it is a dry run, and its note says nothing changed;
  - the graph is unchanged, no change entry is recorded, and `change` is `null`.
- [ ] **AC2. The dry run is the take-out's preview.** Given the same node, when the same call is then made without `dryRun`, then it takes out exactly the links the dry run listed. Its answer is the dry run's in every field but the outcome, the note and the change entry. The dry run before it changes nothing the real call reads, so the real call does not answer `already-removed`.
- [ ] **AC3. Leaving the concept, or not.** A dry run that would take the node out of the concept names that concept among those it would leave, and doesn't name it among those it would stay in. A dry run from a set, where the concept still reaches the node another way, leaves the concept among those it would stay in.
- [ ] **AC4. The refusals are unchanged.** Given each call `remove-from-concept` refuses today, when it is called with `dryRun: true`, then it gets the same refusal, with the same code and status, and nothing changes. The refusals are:
  - the last-concept refusal by the rule `node-has-a-concept`: `last-concept`;
  - the operation's own: `not-installed`, `unknown-node`, `tag-node`, `made-elsewhere`, `unknown-concept`, `reserved-key`, `no-superset`, `not-a-set`, `not-in-class-thread`, `unreadable-json`, `firmware-membership`, `author-claim` and `other-concept`.

  A call whose concept or set doesn't reach the node answers `already-removed`, with `dryRun` or without. Whatever the firmware safety switch (Loom A12.15.b) makes the write do with a firmware membership, the dry run does the same.
- [ ] **AC5. The call without `dryRun` is unchanged.** Without `dryRun`, or with `dryRun: false`, `remove-from-concept` takes out, refuses and answers exactly as it does today. Every case of its existing suites still passes.
- [ ] **AC6. Declared and documented.** The declaration lists the input `dryRun` (an optional boolean). Its description tells a caller to run the dry run first. The result's outcome names the dry run's outcome. These say so too:
  - the `/docs` entry;
  - the catalog's §2 row for `remove-from-concept` (`docs/GRAPH_OPERATIONS_CATALOG.md`);
  - the Remove section of `clients/cli/skill/SKILL.md`.

  The command line takes `--dryRun true`.

## Concepts touched

None: this story changes one graph operation's inputs and answer. A dry run reads what the take-out reads: the node, the concept's header, its sets and the node's memberships, its tags and its JSON. It writes nothing.

## Out of scope

- **Each membership's lock reason in `list-elements`.** That is story 2 (Loom A12.16.b).
- **The Explorer's confirm card** for a take-out. Loom A12.16.e builds it on this answer.
- **New reasons for a take-out to stop.** A dry run reports only what stops the take-out today. A refusal stays a refusal, so there is no `blocked` answer like `delete-node`'s.
- **A dry run for `add-to-concept`, `move-element` or `create-set`.** The workspace doesn't need one: those changes have no surprises to confirm.
- **A dry run inside a batch.**
- **Testing with the firmware safety switch off.** With the switch at its default, A12.15.b's branch refuses firmware memberships exactly as staging does today, so this story's `firmware-membership` case holds on both. A test that flips the switch belongs to A12.15.
- **Who may call it.** A dry run is open to the same callers as the take-out: the owner, the admins and agents signed in as either.

## Open questions

Decided by David at this story's gate on 2026-12-20, as drafted:

1. **A whole preview.** AC2 has the dry run answer every field the real call answers, as the real call would: the links, the concepts left and stayed in, the node properties taken off, the instance's own letters that would still state the membership, and whether its letter and its cached copy would then differ from it. The spec named only the first three. The confirm card needs only those, but agents get the whole picture for little more. Drafted: the whole preview.
2. **Nothing to take out.** When the concept or the set doesn't reach the node, a dry run answers `already-removed`, as the real call does. It isn't refused. Drafted: `already-removed`.

Left to the Architect, not product questions (the spec leaves them to the ADR):

- The dry run's outcome name (`remove-property`'s dry run answers `would-remove`).
- What a dry run locks.
- How the guard `node-has-a-concept`, which runs before `apply`, and the re-check after the delete treat a dry run.
- How a dry run reads what a real call learns only by writing: the number of copies of each link, and the sections and tags that would go.

## Linked artifacts

- ADR: `engineering-team/decisions/concept-sets-workspace/0001-remove-from-concept-dry-run.md`
- Test plan: `engineering-team/stories/concept-sets-workspace/1-remove-from-concept-dry-run.test-plan.md`
- Review: `engineering-team/reviews/concept-sets-workspace/1-remove-from-concept-dry-run.md` (PASS, 2026-12-20)
