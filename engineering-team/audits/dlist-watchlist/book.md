# Book of Work: Watchlist for DLists — adopt trusted authors' new items automatically

**Slug:** dlist-watchlist
**Status:** Open
**Opened:** 2026-12-05
**Closed:** —

## Intent anchor

**Acceptance frame (no PRD).** The owner's ask of 2026-12-05, restated with the choices he made that day. It was put to him with story 1 on 2026-12-05, and he approved both ("Approved, go on"), so it is the definition of done.

### Acceptance frame

- [ ] **Tolerated adds.** The owner or an admin can add a node to a concept even when its JSON doesn't fit the concept's schema, with every problem recorded (story 1).
- [ ] **Fixing later.** A tolerated item's missing fields can be filled in later, another author's item included (story 2).
- [ ] **Adopting.** Given an item of a watched DList, the tooling adopts it into the watched concept only when three things hold. Its author's rank is at least 5, read from the Trusted Assertion the owner's Treasure Map names. No external source that names its address is already linked by `SOURCED_FROM`. And after it is added, that external source and link exist. An item that fits the concept's schema becomes the owner's own element; one that doesn't is the other author's item itself, tolerated.
- [ ] **Automatic.** A new item of a watched DList that reaches the instance's relay is adopted with no person or LLM involved.

Outside the frame:

- Avoiding duplicate names across authors.
- Trusting an author because the Tagging system marks them as a trusted user's Assistant: for now, each person follows their own and each other's Assistants so that the Assistants have rank.
- Reinstalling firmware from the repository. The owner edits firmware in the graph and exports it as a backup for new installs.
- The Watchlist concept, its first entry and the router stream, which are data the owner made on his instance on 2026-12-05, not code.

## Epics in this book
- [dlist-watchlist](../../epics/dlist-watchlist.md) (named 2026-12-05): tolerated adds, the fix path, the adopt tooling and its trigger.

## Provenance
- **Mode:** Acceptance-frame
- **Confidence at close:** —

## Close artifacts *(filled by `/close-book`)*
- Build audit: `engineering-team/audits/dlist-watchlist/audit.md`
- Product feedback: `engineering-team/audits/dlist-watchlist/prd-seed.md`
