# ADR 0002: Strata, and loading and exporting wefts

**Status:** Proposed
**Date:** 2026-12-19
**Story:** `engineering-team/stories/fibercode-v2/2-load-and-export-wefts.md`

## Context

Fibercode split the `brainstorm` weft into three strata, `meaning`, `nostr` and `app`, which other wefts sit on. The owner asked to load any weft from the app, to export one, and to lock only the warp's nodes.

## Decision

1. **Firmware is the warp alone.** The installed-firmware list on v2 is the nodes marked `warp`. A weft's nodes, the strata's among them, are edited and deleted like any others, under the check wire. This replaces ADR 0001 Decision 4's last sentence.
2. **Seeded together.** `lifecycle seed-warp` writes the warp and the three strata. The files, the weaver and the check wire are vendored at fibercode's own paths in `src/firmware/v2/fibercode/`.
3. **Loading.** `lifecycle load-weft`, the owner's only, takes the file as its body. The vendored weaver judges its header, strata, numbers and versions against the loaded files. The check wire then judges the whole graph with the weft in it, before anything is written; `dryRun` stops there. The load plans again inside its one transaction, and the check wire judges what was written.
4. **A weft with broken ends** is refused, unless the owner accepts them. Findings then shows them.
5. **A newer version** must keep every node and triple. Only what is new is written: labels stay as the graph has them, and what was deleted here isn't put back.
6. **The file is kept** on its load's change entry, text and sum. The next weft is woven with it, and an export is compared with it.
7. **Exporting.** `lifecycle export-weft`, the owner's only, writes the file the graph now holds. Unchanged, it is the loaded file byte for byte. With links added it is the next version. With anything taken out it is refused, because versions only grow.
8. **Where it shows.** A weft is a tapestry, so loading and exporting are on the Tapestries page, with the strata in a group of their own and the warp apart, as "Firmware (warp)". Findings lists the loaded wefts. Export to file is marked deprecated and kept.
9. **`broken-end` may be declared** by a write that runs its own transaction; it stays reserved for the writes `write.js` runs.

## Consequences

- The page shows a refusal's own sentence, unlike the Explorer's forms: fixed words can't say which weft, version or line is wrong.
- Deleting a node the app itself uses isn't stopped unless it breaks a rule.
- A node made in the app has no number, so no export holds it, and a tapestry made in the app has no `.weft` yet. (Replaced by ADR 0003.)
- **Firmware reinstall required?** A v2 graph seeded before this is emptied and seeded again.

## Out of scope

Unloading a weft, numbering nodes made in the app, SHACL and migration.
