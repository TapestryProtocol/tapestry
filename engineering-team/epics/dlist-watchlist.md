# Epic: dlist-watchlist

**Created:** 2026-12-05
**Status:** Active

## Goal

When a trusted author adds an item to a DList the owner watches, the item comes into the owner's graph as an element of the right local concept, automatically and without an LLM. The owner's Watchlist for DLists names each watched DList by its header's `z` tag, and gives the tapestryKey of the concept where its items belong (made on david.tapestry.ninja, 2026-12-05). A router stream brings the DList's items into the instance's relay.

The adopt tooling does three things with each new item:

1. It checks that the author's rank is at least the cutoff, 5 for now. The rank is read from the Trusted Assertion that the owner's Treasure Map names.
2. It skips an item already adopted: one that an external source names by its address and links by `SOURCED_FROM`.
3. It makes the item an element: the owner's own element when the item fits the concept's schema, or the other author's item itself, tolerated, when it doesn't.

This epic realizes every bullet of book [engineering-team/audits/dlist-watchlist/book.md](../audits/dlist-watchlist/book.md).

## Why it matters

The owner wants his graph to grow from the DLists he trusts without his doing each import by hand. He also wants an item whose shape doesn't match his concept to come in anyway and be cleaned up later ("add it now, reconcile later", his principle `tolerance`, 2026-12-01). The tooling comes first; the trigger comes once the tooling works (2026-12-05).

## Stories

1. `stories/dlist-watchlist/1-add-to-concept-tolerates-a-misfit.md`: `graph add-to-concept` adds a node whose JSON doesn't fit the concept's schema when the caller passes `tolerate`, and records every problem.
2. `stories/dlist-watchlist/2-fill-in-a-tolerated-item-later.md`: `graph update-node` changes the owner's section kept beside a node (another author's item, a person, a placeholder, firmware's element), never the letter; a change that still doesn't fit is refused unless the caller passes `tolerate`.
3. `stories/dlist-watchlist/3-list-a-concepts-misfits.md`: list one concept's elements that don't fit it now (rules 7 and 10), with their problems, judged at the call from the owner's point of view by default; the whole graph stays with Loom A10.31.

4. `stories/dlist-watchlist/4-adopt-an-item-of-a-watched-dlist.md`: adopt one item of a watched DList, or every item of one: the author's rank from the owner's Treasure Map, the external-source dedupe, and the two paths (the owner's own element when it fits; the other author's item, tolerated, when it doesn't).

Planned next, when it is taken:

- The trigger that runs story 4 when an item arrives.
