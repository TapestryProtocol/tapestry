# Story 1: `delete-node` says first what a delete would take: `dryRun`

**Status:** Done
**Created:** 2026-12-14
**Type:** Feature
**Loom:** A12.2 (https://loom.brainstorm.world/t/A12.2)

## Background

`graph delete-set` and `graph delete-concept` take `dryRun: true`. The call changes nothing and answers what the same call would take, or everything in its way. `graph delete-node` has no dry run: it deletes at once. The CLI skill's Remove section (`clients/cli/skill/SKILL.md`) says every delete takes `dryRun`, which is wrong for `delete-node`, and Vinney's open PR #464 corrects that line to say it has none yet.

The Explorer's Phase 2 needs the dry run. The design round (Loom A12.1, PR #465) draws a confirm card that a delete opens before it runs: it lists everything that goes with the node, one row for each relationship and each tag, from the operation's dry run, so the list is exactly what the delete will take. When the dry run finds something in the way (`blocked`), the card becomes a failure panel that lists each thing in the way with its way on, and has no delete button. Loom A12.14, "Delete a node, saying first what goes with it", waits on this story.

## User-facing description

As the owner or an admin of an instance, I want to ask `delete-node` what deleting an element would take with it before I delete it, so that I, or the Explorer's confirm card, can show what goes and stop when something is in the way.

## Acceptance criteria

- [ ] **AC1 (a dry run of a delete that would go).** Given an element of one of the instance's own that `delete-node` would delete, when it is called with `dryRun: true`, then it answers `outcome: "would-delete"` with the node as it is, its concepts, each relationship the delete would remove, once (its tags' included), how many tags would go, whether its letter and its cached copy would remain, and a note that says nothing changed. The graph is unchanged, no change entry is recorded, and `change` is `null`.
- [ ] **AC2 (the dry run is the delete's preview).** Given the same element, when `delete-node` is then called without `dryRun`, then it deletes the node, and its `relationships` and `tags` are the ones the dry run answered. A dry run before it changes nothing the real call reads: the real call does not answer `already-gone`.
- [ ] **AC3 (something in the way).** Given a node other nodes are elements through (the case that is refused `holds-elements` today), when it is called with `dryRun: true`, then it answers `outcome: "blocked"`, with `reasons` listing what is in the way: its code `holds-elements`, how many nodes, the first nodes by tapestryKey, and a message with the way on. Nothing changes. Without `dryRun`, the call is refused `holds-elements` as it is today.
- [ ] **AC4 (the other refusals are unchanged).** Given each node `delete-node` refuses today for what it is, or for whose it is, or for its size (`not-installed`, `unknown-node`, `person-node`, `placeholder-node`, `not-own-node`, `made-elsewhere`, `firmware-node`, `not-an-element`, `too-many-relationships`), when it is called with `dryRun: true`, then it gets the same refusal as without, and nothing changes. A node whose deletion a change entry records answers `already-gone` with or without `dryRun`.
- [ ] **AC5 (the call without `dryRun` is unchanged).** Without `dryRun`, or with `dryRun: false`, `delete-node` deletes, refuses and answers as it does today, but for one new field, `reasons`, which is empty. Every handle of the existing suite still passes.
- [ ] **AC6 (it is declared and documented).** The declaration lists the input `dryRun` (a boolean, optional), its description tells a caller to run the dry run first, and its result's `outcome` names `would-delete` and `blocked` and describes `reasons`. The `/docs` entry, the catalog's §2 row for `delete-node` (`docs/GRAPH_OPERATIONS_CATALOG.md`), and the Remove section of `clients/cli/skill/SKILL.md` say so, and the command line takes `--dryRun true`.

## Concepts touched

None: this story changes one graph operation's inputs and answer. It reads the same nodes the delete reads (an element, its concepts' headers, its relationships and its tags) and writes nothing in a dry run.

## Out of scope

- **New reasons for a delete to stop.** A dry run reports what stops the delete today. It adds no check the real call lacks, such as `delete-set`'s `claimed` (another author's letter that points at the node) or `still-linked`. Whether `delete-node` should refuse those is a question for another task.
- **`withLinks`.** `delete-node` takes every relationship of the node with it already; it gains no `withLinks`.
- **The Explorer's confirm card.** Loom A12.14 builds it on this answer.
- **Undoing a delete.** The change entry keeps the node whole, as today; no operation puts it back.

## Open questions

- **Vinney's PR #464.** It changes the SKILL.md line this story makes true again. If #464 merges first, this story's SKILL.md change replaces its sentence; if this story merges first, #464 can close. Avi or Vinney to say which.

## Linked artifacts

- ADR: `engineering-team/decisions/tapestry-explorer-change/0001-delete-node-dry-run.md`
- Test plan: `engineering-team/stories/tapestry-explorer-change/1-delete-node-dry-run.test-plan.md`
- Review: `engineering-team/reviews/tapestry-explorer-change/1-delete-node-dry-run.md`
