# ADR 0004: A tapestry made here is a slice of `local`

**Status:** Accepted (the owner chose "Export a slice of local" on 2026-12-20)
**Date:** 2026-12-20
**Story:** `engineering-team/stories/fibercode-v2/4-a-weft-for-each-tapestry.md`

## Context

Everything made in the app is numbered in one weft, `local` (ADR 0003). The owner made a tapestry in the app and found no way to export it alone.

## Decision

1. **`lifecycle export-tapestry`**, the owner's only, writes one tapestry as a weft. Nodes keep their `local` numbers. Nothing is renumbered, and how nodes are made doesn't change.
2. **What it takes:** what the Explorer shows in the tapestry, every author's, as far as it is in `local`. Then the link types its links use, and the core nodes of any concept among them. The tapestry's own node stays out: the weft is the tapestry. An empty tapestry is a weft with no node.
3. **Its name** is the tapestry's slug, with its number after it when a loaded weft, the app's own series or an older tapestry has the name. The first export fixes it.
4. **Versions** are kept on change entries, as `local`'s are, but under other properties (`sliceOf`, `sliceName`, …), so the graph doesn't count the weft as loaded. A node or link of the last version that is gone, or a concept taken off the list, refuses the next.
5. **Nothing is dropped in silence.** The answer names nodes of `local` it links to and doesn't hold, listed concepts that another weft has, and listed nodes the graph lacks.
6. **Loading it where it was made** is refused `already-loaded`, since its nodes are there under `local`.

## Consequences

- The same node has a different key in each graph: `local#10000000` here, `weft-test#10000000` there.
- A concept in two tapestries is in both files. Loaded together elsewhere it is two concepts, and a link type both declare refuses the second.
- Changes made to the file elsewhere can't come back into this graph.
- **Firmware reinstall required?** No.

## Out of scope

Giving each tapestry its own block, and merging a changed version back into `local`.
