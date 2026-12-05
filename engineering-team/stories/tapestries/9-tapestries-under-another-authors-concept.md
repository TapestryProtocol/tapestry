# Story 9: Tapestries under another author's tapestry concept

**Status:** In Progress
**Created:** 2026-12-05
**Type:** Bug

## Background

View Tapestries lists the kind 39999 records that are z-tagged to `39998:<this instance's assistant>:tapestry`, read from the relay (ADR tapestries/0001). Every instance has its own tapestry concept, so a tapestry made on another instance is an element of that instance's concept. When it is brought into this instance, the tapestry's page opens at its address and the directory has no row for it.

Observed on staging.brainstorm.world on 2026-12-05. "The kernel" was made on another instance and brought in with `import nostr`. Its address is `39999:<that instance's assistant>:the-kernel-64a5bd77`, and its `z` tag names `39998:<that instance's assistant>:tapestry`. The graph holds it as a node labelled `NostrEvent`, `ListItem` and `TapestryNode`, and the relay has its record. `/tapestry/tapestries/<its address>` renders it. View Tapestries lists the four tapestries under staging's own concept and leaves it out.

The list has no other way in: a tapestry with no row is reachable only by someone who already has its address.

## User-facing description

As someone browsing an instance's tapestries, I want the list to include the tapestries the instance holds that were made under another author's tapestry concept, and to tell me which ones those are, so that I can find and open them the way I open the instance's own.

## Acceptance criteria

- [ ] **AC1: a held tapestry is listed.** Given a kind 39999 node in the instance's graph whose `z` tag names a tapestry concept other than the instance's own, when anyone opens View Tapestries, then it has a row. A record in the relay under another author's tapestry concept that the graph does not hold has no row.
- [ ] **AC2: its row comes from its record and opens its page.** Given the relay has that tapestry's record, then the row shows the record's title and description and its author, and clicking it opens `/tapestry/tapestries/<its address>`.
- [ ] **AC3: the list says whose tapestry concept each row is under.** A row under the instance's own concept reads "This instance's"; a row under another author's reads "Another author's", and the cell's title gives the concept's handle. The count above the table says how many are under another author's concept.
- [ ] **AC4: the instance's own tapestries are listed as before.** Same rows, same order, same title, description and author as before this story. A tapestry that both reads return has one row.
- [ ] **AC5: a held tapestry with no record in the relay is still listed.** It is named from the graph, and its row says the relay has no record of it and that its page can't open.
- [ ] **AC6: a failed graph read costs only the other authors' rows.** Given the graph read fails, then the instance's own tapestries are still listed and the page says the graph couldn't be read.

## Concepts touched

- `39998:<TA>:tapestry`: this instance's tapestry concept. Its elements are the rows the list has always shown. The TA pubkey is resolved at runtime, never hardcoded.
- `39998:<another author>:tapestry`: another instance's tapestry concept. Its header need not be in this instance's graph or relay; the tapestries under it that this graph holds are the new rows.

## Out of scope

- **Where the instance's own rows are read from.** They stay on the relay; a tapestry in the graph under the own concept with no letter is still unlisted (OPEN.md #136 stage 2).
- **What the tapestry's page reads.** It reads the relay, so a held tapestry with no relay record has a row and no page (ledger `2026-12-05-tapestry-page-reads-the-relay-only`).
- **Whose tapestries are worth showing.** Every held tapestry is listed; filtering by point of view or web of trust is in the epic's Future list.
- **Editing another author's tapestry.** Unchanged: the page's edit controls stay with the instance's own.
- **Bringing a tapestry in.** `import nostr` and the other importers are unchanged.

## Open questions

None open. The design question this story raises (which records count, how the list marks them, how they are found) is answered in the ADR.

## Linked artifacts

- ADR: `engineering-team/decisions/tapestries/0009-the-graph-names-the-other-tapestries-it-holds.md`
- Test plan: `engineering-team/stories/tapestries/9-tapestries-under-another-authors-concept.test-plan.md`
- Review: none yet
