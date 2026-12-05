# Story 8: Graph-only concepts in tapestries

**Status:** Done
**Created:** 2026-12-03
**Type:** Bug

## Background

A concept that lives only in the instance's graph cannot be put in a tapestry. The concept picker on Create New Tapestry, and the same picker behind "add a concept" on a tapestry's page, offer only concepts that have a concept-header event in the instance's relay. Concepts made through the graph operations have no such event, so the picker never shows them.

Observed on david.tapestry.ninja on 2026-12-03: the graph holds 84 concepts under the instance's Tapestry Assistant, the relay holds header events for 48 of them, and the other 36 cannot be picked. `39998:<TA>:tapestry-protocol-rule` is one of the 36; so are `tapestry-principle`, `tapestry-role`, `ruling`, `person` and `project`. Every relay header on that instance also has a graph node, so nothing there is relay-only.

A second read has the same gap. A tapestry's page shows each member concept's own graph by looking up that concept's concept-graph event in the relay. A graph-only concept has no such event either, so even if it could be picked, the page would show it as a bare node with none of its own structure.

Under BIBLE §30 (ratified 2026-07-25) the graph is the definitive "me" and signed events are letters; a concept the graph holds exists whether or not a letter was ever sent. The relay-first reads in the Tapestries pages predate that standard (ADR tapestries/0002, 2026-07-23). Tapestry writes were brought in line by story #7; this story brings these two reads in line.

## User-facing description

As the instance owner, I want every concept in my graph to be available when I build or edit a tapestry, and to show up on the tapestry's page like any other member, so that a concept I made in my graph is usable in a tapestry without first publishing it as an event.

## Acceptance criteria

- [ ] **AC1 — a graph-only concept can be picked at create.** Given a concept under the instance's Tapestry Assistant that exists in the graph and has no concept-header event in the relay, when the owner opens Create New Tapestry and types part of its name, then it is offered, can be selected, and the tapestry is created with it as a member.
- [ ] **AC2 — a graph-only concept can be added to an existing tapestry.** Given the same concept and an existing tapestry the owner may edit, when the owner uses "add a concept" on the tapestry's page and types part of its name, then it is offered and, once added, is a member after the page re-reads the tapestry.
- [ ] **AC3 — the tapestry's page shows it like any other member.** Given a tapestry with a graph-only concept as a member, when anyone opens the tapestry's page, then that concept appears with its own graph (the same views an event-backed member gets), not as a bare node, and its per-concept detail views open.
- [ ] **AC4 — a graph-only member can be taken out.** Given a tapestry with a graph-only member and at least one other member, when the owner takes the graph-only member out, then the removal control names it correctly and it is no longer a member afterward.
- [ ] **AC5 — nothing pickable is lost, and nothing is offered twice.** Given a concept that has both a graph node and a relay header, then it is offered exactly once, under the same name as before, and the search still matches it by any of its naming forms and by its description. A concept that could be picked before this change can still be picked after it.
- [ ] **AC6 — existing tapestries render as before.** Given a tapestry whose members all have events, when its page is opened, then title, description, members, integration graph and per-concept views are unchanged.
- [ ] **AC7 — the two stores still agree.** After AC1, AC2 and AC4, the tapestry's graph copy and its published letter name the same members (story #7's AC5 still holds), and the letter still validates against the tapestry concept's JSON Schema.

## Concepts touched

- `39998:<TA>:tapestry` — the tapestry concept; its elements are what the create, add and remove flows write. The TA pubkey is resolved at runtime, never hardcoded.
- Any concept under `39998:<TA>:…` that the graph holds, with or without a header event — the picker's options and a tapestry's members.

## Out of scope

- **What View Tapestries reads.** The directory stays on the relay; moving it to the graph is OPEN.md #136 stage 2.
- **Concepts in the graph under another key's handle.** *(Corrected at book close, 2026-12-05: this bullet said there were 7 on david.tapestry.ninja, such as `nostr-relay`. The review could not reproduce that, and the shipped read shows none: all 84 concept headers there are under the instance's Tapestry Assistant.)* The picker has only ever offered the instance's own concepts, and it still does.
- **Publishing a concept because a tapestry names it.** A tapestry's published letter may name a concept that has no event of its own. Other instances reading that letter cannot fetch the concept from the relay until its owner publishes it; that stays the owner's separate choice.
- **Telling the owner a picked concept is unpublished**, or any other change to how the pages look. A wider redesign of Tapestries is product work, not this story.
- **Surfacing a failed graph write in the authoring flows** (OPEN.md #138).

## Open questions

None open. Three were settled by default when the story was drafted, for the owner to overturn at approval:

1. **Which concepts are offered:** the instance's own (handle under its Tapestry Assistant), as today, now read from the graph.
2. **An unpublished concept in a published tapestry:** allowed, with no warning and no automatic publishing.
3. **A header in the relay with no graph node:** still offered (AC5), so no instance loses a concept it can pick today.

## Linked artifacts

- ADR: `engineering-team/decisions/tapestries/0008-graph-first-concept-reads.md`
- Test plan: `engineering-team/stories/tapestries/8-graph-only-concepts-in-tapestries.test-plan.md`
- Review: `engineering-team/reviews/tapestries/8-graph-only-concepts-in-tapestries.md` (PASS, 2026-12-04)
