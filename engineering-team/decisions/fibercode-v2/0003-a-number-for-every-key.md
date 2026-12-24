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

## Amendment 1 (2026-12-22): `local` starts at block 100

It changes Decision 2, on Vinney's word of 2026-12-22, from Avi's review of PR 570.

- **Block 100, or the first after it that no loaded weft uses.** `local` counts from 10000000. Fibercode's `SPEC.md` keeps blocks 1 to 99 for named wefts and gives 100 and up to tapestries a tool starts. An exported tapestry keeps its `local` numbers (ADR 0004), so from block 7 it stood among the named wefts.
- **A graph that has numbered nodes keeps its block.** One seeded before this that has made nothing moves when its next weft loads. Empty and seed again to start at 100.
- **Not solved:** `fiber.py` starts its tapestries at 100 too, and so does every instance. Such a weft loads beside `local`, but once `local` has numbered a node, an export of what links to both leaves the links to one out (Decision 8). Giving each shared tapestry a block of its own is still to be agreed with Avi.
- `SPEC.md` still lists 7 for `local`.

## Amendment 2 (2026-12-23): a number is a key on v2 only

- **On v1 a number is a name again.** The server's patterns took a number as a key on both firmwares, so on v1 `graph resolve` and every input that takes a name no longer found a concept or element named `2026`, and a letter left out a value `tapestry:2026`. A comparison of one install before and after the upgrade found it.
- **One shape, by firmware:** `src/lib/tapestry-key-shape.js`. On v2 a bare number is a key only from 99000 to 99999, the warp's, so `2026` is a name there too.
- **The browser's patterns still take both,** since they read addresses and links alone. On v1 a hand-typed address such as `/explorer/node/2026` says the word couldn't be read.
