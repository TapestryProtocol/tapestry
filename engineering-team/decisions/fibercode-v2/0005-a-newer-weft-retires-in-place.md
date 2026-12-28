# ADR 0005: A newer version of a weft updates it in place, retired entries included

**Status:** Proposed
**Date:** 2026-12-22
**Story:** `engineering-team/stories/fibercode-v2/5-update-a-weft-in-place.md`

## Context

A newer version of a weft can retire nodes and links of the one before. Fibercode marks such lines `r` and keeps them in the file (its SPEC.md, Retiring), because wefts only grow. The app's reader was older than that mark and refused the file, so such an update meant emptying the graph and installing again. ADR 0002 Decision 5 already has a newer version add to the graph in place.

The owner chose: the update is a newer version of the same weft; old data and links stay; retired fields aren't offered for new things; a person's edits are never overwritten without asking.

## Decision

1. **The reader and the weaver** are vendored again, from fibercode `88a4078`. The rules and the check wire are unchanged.
2. **A retired node stays**, with all its links, and holds `retired`, the weft and version that retired it. It isn't taken out when nothing links to it, because a value can be in a node's JSON with no link to the field.
3. **A retired link is taken out** when a file of this weft wrote it and nobody added to it. One that a person made or changed stays. So does one at a retired node. The change entry names each link taken out.
4. **A graph that never held the weft** doesn't get its retired nodes, until another weft that names one is loaded. Fibercode's weaver decides that.
5. **A mark taken off** in a later version unmarks the node that stayed, and writes no second one.
6. **A new link to a node deleted here** is left out and counted, where ADR 0002 refused the whole file. A first load still refuses.
7. **An export** puts back the lines a version keeps for what the graph doesn't hold, so an unchanged weft is still its file, byte for byte.
8. **The preview** says what is retired, taken out, kept and left out. The check wire judges the whole graph as the update would leave it, and a version that would break a rule is refused as before.
9. **Forms** leave a retired field out: `graph describe-concept` gives each property's `retired`.

## Consequences

- An updated graph holds the retired nodes, and a new install doesn't. That is the only difference in what the weft put there.
- What a version changes of a node that was there, its name or its description, is ADR 0006's.
- **Firmware reinstall required?** No.

## Out of scope

Moving values from a retired field to the one that replaces it, hiding retired nodes from lists and other choosers, updating a hosted weft from the Set up page and making a weft's newer version.

## Amendment 1 (2026-12-28): the version only where it is known

An `r` line doesn't say in which version it came. An update from version 1 straight to 4 marked what version 2 had retired as "4". So a node now names the version only when the one before it is known to have had the node still: the version loaded until then, or version 1, which had nothing to retire. Otherwise `retired` holds the weft's name alone, and the pages read "dogs retired this concept". A mark already in a graph is left as it is, the wrong ones too, since nothing there says which they are.

An older version of a loaded weft was refused as "another" file of its version, also when it was the very file loaded before. It is now refused as an older version. The code stays `already-loaded`.
