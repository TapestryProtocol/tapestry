# Story 4: Adopt an item of a watched DList — rank, dedupe and the two paths

**Status:** Done
**Created:** 2026-12-09
**Type:** Feature

## Background

Stories 1 to 3 are on `main` (TapestryProtocol/tapestry#263, #264 and #267). The owner or an admin can now:
- add a node that doesn't fit a concept, with `tolerate`;
- fill in its missing fields later, with `graph update-node`;
- list a concept's misfits, with `graph list-misfits`.

This story is the book's third bullet, **Adopting**. It is the step that makes one new item of a watched DList an element of the right local concept, with no LLM involved. Story 5, the trigger, will run it when an item arrives. Until then a person or an agent runs it.

Six facts shape it:

- **The owner's instance is already set up (2026-12-05).**
  - His Watchlist for DLists (`39998:<TA>:watchlist-for-dlists`) has one entry, "rabbit breeds". Its `zTag` is the shared header `39998:f23a1ed7…:rabbit-breed`, and its `conceptTapestryKey` is his rabbit breed concept (`5cad8c24-77e3-4f93-bfa9-b501b2ceff64`).
  - The router stream `rabbitBreedWatch` is on. It brings kinds 9998, 9999, 39998 and 39999 tagged with that header down from wss://dcosl.brainstorm.world into the instance's relay.
  - So items arrive at the relay, but nothing makes them elements of the concept.
- **How an item becomes an element depends on its shape** (the owner, 2026-12-05):
  - **It fits the concept's schema:** the instance makes its own element, with `graph create-element`, which stays strict.
  - **It doesn't fit:** the instance imports the other author's item and adds that node to the concept as it is, with `tolerate`, to be fixed later.
- **The record of where it came from already has a shape.** On 2026-12-02 the owner made an `external source` concept (`39998:<TA>:external-source`) and a relationship type `sourced from` (`SOURCED_FROM`, which points to an external source). There are 27 external sources on his instance, made without this tooling. They share a shape:
  - each is named "<the original's name>, from <the first 8 characters of its author's pubkey>" (a few add the author's name, such as "word, from Vinney (45c3d038)");
  - each has `sourceType` "nostr" (an element of `source type`) and `bTag`, the original's address;
  - `bTagType` is "inherit" when the node in the graph *is* the other author's item (the three rabbit breeds below), and "pointer" when the node is the owner's own and points at the original (for example his `external source` concept, from f23a1ed7's);
  - the node in the graph links to it with `SOURCED_FROM`. Five do (the three rabbit breeds, and the `external source` and `source type` concepts). The other 22 (Vinney's 20, f23a1ed7's `rabbit breed` concept and b83a28b7's `GitHub accounts` concept) have no link yet, so by the book's test none of their originals counts as adopted.
- **Three items are already in.** Netherland Dwarf and English Lop (from 81b2ba84) and Flemish Giant (from f23a1ed7) are elements of rabbit breed, each with its external source. A run over the rabbit breeds DList must leave them as they are.
- **Rank comes from the owner's Treasure Map.**
  - The owner's Treasure Map (kind 10040) names who publishes his Trusted Assertions (kind 30382), and on which relay.
  - The author's Trusted Assertion from that publisher gives the author's `rank`.
  - The cutoff is 5 for now (the book's acceptance frame).
  - Trust comes only from rank. Each person follows their own Assistants and each other's, so that those Assistants have rank. Trusting an Assistant because the Tagging system marks it as a trusted user's is outside the book.
- **Nothing here is global** (CLAUDE.md principles 1 to 3). The Watchlist, the cutoff and the rank are the owner's own. Another instance watching the same DList reaches its own answer.

## User-facing description

As the owner, or an admin agent working for me, I want to adopt an item of a DList I watch: the instance checks that its author is trusted enough and that the item isn't in my graph already, and then makes it an element of my concept, so that my graph grows from the lists I trust without my doing each import by hand.

As the same person, I want an item that doesn't fit my concept's shape to come in anyway, as it is, so that I can fix it later with the tools I already have.

As the same person, I want every item I didn't adopt to say why, so that I know whether to raise an author's rank, fix my Watchlist or leave it.

## Acceptance criteria

- [ ] **AC1 — An item that fits becomes the owner's own element.** Given the owner or an admin is signed in, and an item on the instance's relay is tagged with a watched DList's header, when they adopt it, and its author's rank is at least 5, and it isn't already adopted (AC3), and its fields fit the watched concept's schema, then:
  - a new element of the watched concept is made, the owner's own, holding the item's name and the fields of its section;
  - a new external source is made, in the existing shape ("<name>, from <8 characters>", `sourceType` nostr, `bTag` the item's address, `bTagType` pointer);
  - the new element links to it by `SOURCED_FROM`;
  - the answer says `adopted`, by the own-element path, and gives the tapestryKeys of the element and the external source.
  - If an external source already names the item's address but nothing links to it, that one is linked to, and no second one is made. The answer says so.
- [ ] **AC2 — An item that doesn't fit comes in as it is, tolerated.** Given the same, except the item doesn't fit the watched concept's schema (for example a rabbit breed with no description), when it is adopted, then:
  - the other author's item is in the graph as their node, with their letter unchanged;
  - it is an element of the watched concept, added with `tolerate`, with every problem recorded as story 1 records them;
  - an external source is made as in AC1 (or an unlinked one reused), but with `bTagType` inherit, and the item's node links to it by `SOURCED_FROM`, as Netherland Dwarf's does;
  - the answer says `adopted`, by the tolerated path, lists the problems, and points to `graph list-misfits` and `graph update-node`, as a tolerated add does today.
- [ ] **AC3 — An item that isn't adopted says why, and changes nothing.** Each of these is answered with `skipped` and its own reason, and nothing is written, recorded or signed:
  - **Already adopted.** An external source names the item's address and something links to it by `SOURCED_FROM`. The three rabbit breed items already in (Netherland Dwarf, English Lop, Flemish Giant) are skipped this way. So is an item adopted twice in a row.
  - **Rank too low.** The author's rank is below 5. The answer gives the rank found.
  - **No rank.** The owner has no Treasure Map, or it names no publisher of ranks, or the publisher has no Trusted Assertion for the author, or it can't be read. The answer says which.
  - **Not watched.** The item isn't tagged with any header on the Watchlist, or its Watchlist entry names no concept, or a concept that can't be found.
  - **Own.** The item's author is the owner or the instance's own Assistant (open question 2).
  - **Not found.** No such item is on the instance's relay, or the event named isn't a list item (kind 9999 or 39999).
- [ ] **AC4 — A watched DList at once.** When the owner or an admin adopts a watched DList by its header (its Watchlist entry's `zTag`), every item of it on the instance's relay goes through AC1 to AC3, each once. The answer gives each item's result and counts each kind of result. With `dryRun`, the answer says what each item would get, and nothing is written. Run on the owner's instance today, a dry run over rabbit breeds shows the three items already in as already adopted.
- [ ] **AC5 — Who may call it, and where it is written down.**
  - A caller who isn't signed in as the owner or an admin is refused. Someone with a shell inside the instance runs it with no sign-in, as the other graph operations allow.
  - Its `/docs` entry and its listing for agents, both made from its declaration, say what it checks, in what order, what each result means, and that the rank and the Watchlist are the owner's.
  - The operations catalog has its row.
  - An admin agent with its own key, through the external CLI, adopts a new rabbit breed that fits, one that doesn't, and one already in, and gets AC1's, AC2's and AC3's answers.

## Concepts touched

The handles use the instance's assistant pubkey, written `<TA>` (`GET /api/assistant/pubkey`). It differs on every instance, so it is never written into code. The concepts below are data the owner made on his instance; they are not in firmware.

- `39998:<TA>:watchlist-for-dlists`: Watchlist for DLists (read: which headers are watched and where their items go). On the owner's instance, entry "rabbit breeds".
- `39998:<TA>:external-source`: external source (written: one new element per adopted item).
- The relationship type `sourced from` (`SOURCED_FROM`), an element of relationship type (written: one link per adopted item).
- `source type` and its element "nostr" (read: the `sourceType` of each new external source).
- The watched concept: rabbit breed (`5cad8c24-77e3-4f93-bfa9-b501b2ceff64`) on the owner's instance (written: a new element).
- The shared header `39998:f23a1ed7…:rabbit-breed` and its items (read from the instance's relay).
- The owner's Treasure Map (kind 10040) and his Trusted Assertions (kind 30382) (read: the author's rank).

On an instance without the Watchlist, external source or `sourced from`, every call is answered as not set up, and nothing is written. Putting them into firmware is not part of this story.

## Out of scope

- **The trigger (story 5).** Nothing runs this when an item arrives yet.
- **A newer version of an item already adopted.** It is skipped as already adopted. Bringing the new version's changes into the owner's own element is a later story.
- **Deletions and retractions.** An author deleting their item (kind 5), or the owner removing an adopted element, changes nothing here.
- **Names repeated across authors.** Two authors each adding "Dutch" makes two elements (the book's own exclusion).
- **Trust from the Tagging system** (the book's own exclusion), and points of view other than the owner's.
- **A cutoff other than 5,** in the Watchlist entry or anywhere else.
- **Adding the Watchlist, external source and `sourced from` to firmware.** The owner edits firmware in his graph and exports it.
- **A page in the UI.** This story is the operation, its CLI and its `/docs` entry.
- **Signing or publishing.** The owner's new element and external source have no event behind them, like every `graph create-element` (CLAUDE.md principle 4). Exporting them stays with `export nostr`.

## Open questions

None open. Answered by the owner on 2026-12-09, each as recommended:
1. Adopting a whole watched DList in one call, with `dryRun`, is in this story (AC4).
2. Items by the owner or the instance's own Assistant are skipped as `own`, with no rank check (AC3).
3. A rank of exactly 5 counts.
4. `bTagType` is "pointer" for the owner's own element (AC1) and "inherit" for the other author's item itself (AC2).
5. An external source that names the item's address but has no `SOURCED_FROM` link doesn't count as adopted; adopting links to it rather than making a second (AC1, AC2).

## Deviations

- **The shared change-entry schema's `path` now takes either a property's key list or `item-adopted`'s path.** `src/operations/changes.js` typed `path` as an array of strings, a property's keys. Decision 7.7's `item-adopted` line carries `path`, `own-element` or `item`, which AD3 and AD5 pin as text, and AD42 validates each answer's `change` against that schema. `path` is now `anyOf` the two, and the module's header names the `item-adopted` line, as earlier stories added theirs.
- **`R.ownerKey()` is now exported from `src/operations/reads.js`.** The ADR names it (`reads.js:141`); it existed but wasn't exported. `winnerOf` is likewise exported from `src/lib/self-map`, as the test plan's contract asks.
- **The note on a tolerated item adds a sentence naming `graph update-node`.** Decision 9 says it points to `graph list-misfits` and `graph update-node` with `M.say.toleratedNote`, whose words name only `graph list-misfits`.
- **An item found adopted under the lock is answered from a rolled-back transaction.** Decision 7.2 says "nothing written". Its lock sets and clears a property; `adoptOne` throws the same sentinel the dry run throws, so that transaction rolls back too.
- **An external source name taken by one that names the same item is that one.** Decision 7.5 adds the d tag only when the name is taken by one "with another `bTag`". When `create-element` answers `already-exists` and its `differs` doesn't name `fields.bTag`, the existing source is linked to and `reused` is true.
- **A list call checks its caps before each item, and stops partway through a second with a cursor.** Every item it answers counts toward `MAX_ITEMS`. A call that stops partway through a second answers `next: { until, after }`: `until` that second, `after` the id of the last item it passed there: answered, or passed over as an older version of an address it answered. An older version is passed over before the caps are checked, so a stop never falls between an address's newer version and its older one in a second; across calls, only the newest version is adopted because strfry keeps only the newest version of an addressable item (Amendment 4.1). The time cap isn't checked before a call's first item, so following `next` always makes progress (Amendment 4.3). The next call, given both, skips that second's items up to and including `after`, the lower id first, so each item is answered once across the calls, whatever its outcome. `after` is a new optional input, 64 lowercase hex, only with `until` and only on a list call; otherwise the call is refused `bad-cursor` (400) before anything is read. The 64-hex check is made in `run`, not by a pattern on the input's schema, so a bad value gets `bad-cursor` rather than the framework's generic input refusal (ADR Amendment 3.2). A full page's oldest second is read again on its own (`since` = `until` = that second), then by kind when that read is full too; a kind still full makes the second crowded, named in `crowded` as `{ second, read, note }` by every call that finds it so, a call that stops inside it included, with `read` the number of that second's items the relay gave that call; the call goes on past it (Amendments 3.1 and 4.2).
- **A relay that can't be reached is a failure, not a refusal.** Decision 1 lists no refusal for it. A connection that fails is answered 500 `failed`, as an unexpected error is; a request for one item that the relay doesn't answer leaves that item `failed`.

## Linked artifacts
- ADR: `engineering-team/decisions/dlist-watchlist/0004-graph-adopt-one-transaction-per-item.md`
- Test plan: `engineering-team/stories/dlist-watchlist/4-adopt-an-item-of-a-watched-dlist.test-plan.md`
- Review: `engineering-team/reviews/dlist-watchlist/4-adopt-an-item-of-a-watched-dlist.md`
