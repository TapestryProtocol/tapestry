# ADR 0001: The app on firmware v2

**Status:** Proposed (Decisions 1 and 4 amended by ADR 0002: the strata, and locking the warp alone)
**Date:** 2026-12-18
**Story:** `engineering-team/stories/fibercode-v2/1-the-app-on-firmware-v2.md`

## Context

The app finds its firmware by nostr address, label and JSON. Firmware v2's files, a warp and a weft woven onto it, hold numbered nodes with a name, a description and an alias, and triples, and nothing else.

## Options considered

### Option A: seed the file as it is, and make what the app reads from it
The file stays the only statement of the firmware. The app's addresses, labels and JSON are derived in one place.

### Option B: turn v2 into firmware 1.0.0's folder of JSON files
`seed-firmware` would run unchanged. The firmware would then be stated twice, and the copy could drift from the file.

## Decision

We chose **Option A**.

1. **Vendored.** `firmware-slim.warp` and `brainstorm.weft`, in `src/firmware/v2/`, are copied unedited from fibercode `59653de`. Each sha256 is checked at each load, and so is that the weft names this warp. The weft holds concepts the app needs to make a concept (primary property, properties set, the graphs), so both are always seeded.
2. **Keys.** A node's tapestryKey is its name in the whole concept graph, as fibercode's SPEC gives it: `99004` for the warp's, `brainstorm#100000` for the weft's. Where the app took only a UUID as a key, it takes these too. In an address the `#` is escaped.
3. **The seed.** `lifecycle seed-warp`, the owner's only, writes into an empty graph, in one transaction judged by R1 to R11 before its commit. `lifecycle export-warp` writes the firmware back as its files.
4. **The mark.** Each seeded node and link carries its file's sha256, as `warp` or as `weft`. On v2 the installed-firmware reader takes its list from the marks, since neither file has an installed-firmware node. So the weft's nodes are protected as the warp's are.
5. **The setting.** `TAPESTRY_FIRMWARE=v2`. Without it every read and write is as on v1.
6. **A new concept on v2** is sorted as v2's rules ask: its superset joins supersets alone, and its JSON schema joins validation tools too.
7. **Enforced.** `CHECK_WIRE` not set is `enforce` on v2, and stays `report` on v1, as the owner decided on 2026-12-18 (ADR check-wire/0001 Decision 6). On both, a link whose type no node declares is now judged, and breaks R2.
8. **Shown.** A refusal's `brokenEnds` carry the rule's sentence and whether the node is still in the graph. `rules check-wire` judges the whole graph on demand for the Findings page.

## Consequences

- Firmware's concepts have three of the eight core nodes the app gives its own, so their Properties tab is empty.
- A write outside `write.js` can still break a rule; Findings shows it.
- The names `seed-warp` and `warp` follow fibercode's word for its file.
- **Firmware reinstall required?** No. A v2 graph is a new one.

## Out of scope

SHACL, value checks and migration.

## Amendment 1 (2026-12-24): the Health Audit and a file's concept

- **What was wrong.** The Health Audit asks every concept for eight core nodes and one primary property. A file's concept has three and none, by design, so all of them failed.
- **A file's concept** is one with no primary property whose JSON schema node carries `warp` or `weft`. It is asked for its header, superset and JSON schema alone, and its JSON schema node is the top of its property tree.
- **Not compared:** name, slug and description, which every schema has and a file gives no node, and a file's field that the file gives no schema or has retired.
- **Still a fault:** any other field with no node, a node with no field, another type, a JSON schema that is missing or can't be used, more than one, and a concept made here without its primary property.
- Node Reduction isn't changed. Firmware v1 has no such concept, and the audit sends no further statement there.
