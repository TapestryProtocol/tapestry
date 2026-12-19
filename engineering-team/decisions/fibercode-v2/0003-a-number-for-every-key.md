# ADR 0003: A number for every key

**Status:** Proposed
**Date:** 2026-12-19
**Story:** `engineering-team/stories/fibercode-v2/3-numbers-for-what-the-app-makes.md`

## Context

The owner said the tapestryKey is the fibercode number, everywhere. Nodes loaded from files had their numbers already. Nodes made in the app got random UUIDs, so they were in no weft and couldn't be exported.

## Decision

On firmware v2 only. On v1 a key is still a random UUID.

1. **One weft for what is made here, `local`.** Its name is reserved: a file called `local` is taken as this instance's own. Choosing another weft to make something in comes later.
2. **Its block** is 7, which fibercode's registry keeps for it, or the first after it that no loaded weft uses. Until the first node is numbered, loading a weft there moves it. After that it never moves, and a weft that needs its block is refused.
3. **A counter node gives the numbers,** inside the statement that makes the node (`numberNode` in `src/lib/tapestry-key-cypher.js`). It locks before it reads, so two writes at once get different numbers. It only goes up. A uniqueness rule on the counter's name stops a second one.
4. **Bookkeeping has series of its own:** `tag`, `change`, `person`, `card`. A concept with its core nodes writes dozens of tag nodes. In `local` they would use up the block and stand as gaps in its file. They are in no weft and are never exported.
5. **Counters carry `GraphChange`,** because every rule and read leaves that label out already.
6. **`lifecycle export-local`**, the owner's only, writes the file. Each version that differs is kept on a change entry, so the next one can be held to it. It is a write for that reason; `export-weft` with `weft: local` shows the same file and keeps nothing.
7. **Which links are `local`'s:** each made here that no loaded weft could state itself. It names a node of `local`, or nodes of wefts that don't sit on each other.
8. **What a file can't say is left out and counted,** never dropped silently: links to a weft whose block another beneath it already has, and a node left in no concept by that.

## Consequences

- Wiping the graph starts the numbers again, so the cache kept by key is wiped with it.
- `local#700000` names a different node on every instance. Two instances' `local.weft` files can't be loaded together. Sharing one means giving it a name and a block first.
- Writes that make nodes take turns on the counter. 5,000 nodes in one statement took under a second.
- The trust pipeline's scripts still write random UUIDs for people and cards. They need numbered keys before they run on a v2 graph.
- Fibercode's registry (`SPEC.md`, commit `d711d9c`) keeps block 5 for `ops`, 6 for `app-ops` and 7 for `local`. A graph whose `local` began at 500000 is emptied and seeded again.
- **Firmware reinstall required?** A v2 graph seeded before this is emptied and seeded again.

## Out of scope

Choosing the weft a node is made in, renaming or renumbering `local`, and moving a v1 graph.
