# ADR 0006: A weft is loaded with its text file, and a newer version's words are taken where nobody edited them

**Status:** Proposed
**Date:** 2026-12-22
**Story:** `engineering-team/stories/fibercode-v2/6-a-weft-with-its-descriptions.md`

## Context

A weft holds labels only. Its descriptions and JSON schemas are in a second file, the `.text`, which the weft names by hash (fibercode's SPEC.md, Text). The app had no place for it, so a loaded weft's concepts said "X is a concept."

ADR 0002 Decision 5 kept every label the graph had when a newer version changed it. The new version was then recorded as loaded with the old names in the graph, so the next export, with no edit made, was a further version with the old names back.

## Decision

1. **`load-weft`'s body is the `.weft`, then its `.text`**, one after the other. No line of a weft begins as a text file's first line does, so the two are told apart. A weft that names a text file is refused `text-missing` without it, and `wrong-text` with another.
2. **The text file is kept** on the change entry of the load, as `weftTextFile`, and `export-weft` answers it in `textFile`.
3. **A description is written where the app's own writes put one**: a concept's in its header, a set's, superset's, JSON schema's or property's in its own section and tag, any other element's in its concept's section, where `update-node` changes it.
4. **A schema is kept in the text file only.** How it becomes a concept's schema and fields is a decision still to make. So is a link's description: it stays in the file.
5. **A newer version's names and descriptions** are taken value by value. What the old version wrote, what the new one would write and what the graph holds are compared: where the graph still holds the old version's value, it takes the new one, and otherwise the person's stays and is counted (`changesKept`).
6. **A renamed concept keeps its address, slug and key**, as a rename in the app does, since its elements' sections are filed under the key. **A link type's alias is not changed**, since its links are named by it.
7. **The setup step** reads from a weft whether it names a text file, fetches it from beside the weft (`dogs.text` for `dogs.weft`), or from the address in `TAPESTRY_SETUP_TEXTS`, and checks its hash before it loads anything.

## Consequences

- An update with no edits leaves the graph as a fresh install of the new version would, but for the retired nodes.
- A description changed here isn't in an exported text file: that is the one the weft was loaded with.
- A version that changes a link type's alias is recorded as loaded with the old alias in the graph, so its next export is a further version.
- **Firmware reinstall required?** No.
