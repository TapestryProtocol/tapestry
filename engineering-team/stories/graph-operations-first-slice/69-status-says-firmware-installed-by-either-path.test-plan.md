# Test Plan: Story 69, `lifecycle status` says firmware is installed, by either install

**Story:** `engineering-team/stories/graph-operations-first-slice/69-status-says-firmware-installed-by-either-path.md`
**ADR:** `engineering-team/decisions/graph-operations-first-slice/0069-status-counts-firmware-by-either-install.md`
**Date:** 2026-12-09

Stack-free. The new suite, `test/operations/lifecycle/status-firmware.test.js`, is found by `test/operations.test.js`, which runs every `*.test.js` under `test/operations/`. It runs status's real firmware part in a child whose Neo4j driver and graph seam answer from a `cypherGraphFake` state (`seedFirmwareFixtures.statusFirmware`), over four graphs:

- **seeded**: an empty graph after one real `lifecycle seed-firmware` run over a copy of `firmware/active` (`runSeed`);
- **today's**: today's signed install, `todaysGraph(oracle())`;
- **empty**: `emptyGraph()`;
- **seeded, dog removed**: the seeded graph with `dog`'s header detached and deleted.

`statusFirmware` gains a `supersets` option: the same child then calls `_concepts.supersetsOf` over the same graph for each slug given, and answers its superset or its refusal's code. No fake needed anything new; the cypher engine already answers a label union and a label test in `RETURN`.

| Criterion | Tests |
|---|---|
| AC1 | **FS6** `_concepts.js` exports `FIRMWARE_HEADER_LABELS` equal to `'NostrEvent\|TapestryNode'` and `firmwareHeadersIn`; `supersetsOf`'s source builds its query from the constant and has no label union written out; `firmwareHeadersIn`'s uses it too |
| AC2 | **FS1** seeded: `installed` 'all', `conceptsInGraph` equal to `concepts` (41), `missing` []. **FS3** empty: 'none', 0, every slug missing. **FS4** dog removed: 'some', `concepts` − 1, `missing` ['dog']. **FS7** the schema's descriptions of `installed`, `conceptsInGraph` and `missing` no longer say "counting the headers a letter backs", and `installed`'s names either install |
| AC3 | **FS1** seeded: `withLetters` 0, `installedBy` 'seed-firmware', `installedVersion` '1.0.0'. **FS2** today's: `withLetters` = `concepts`, `installedBy` 'install', `installedVersion` null, `seeded` null. **FS3** empty: `installedBy` and `installedVersion` null. **FS7** the part's declared fields include `withLetters`, `installedBy` (enum 'seed-firmware', 'install', nullable) and `installedVersion` (nullable); every answer of FS1 to FS4 validates against the declared firmware part |
| AC4 | **FS1** the note's first sentence says installed, names 1.0.0 and seed-firmware; a later sentence says 41 have no letter and names `GET /api/ready`. **FS2** says installed, says today's install records no version, and names 1.0.0 as carried; no sentence about missing letters. **FS3** says not installed and names `lifecycle seed-firmware`. **FS4** says partly installed and names dog |
| AC5 | **FS5** seeded: `supersetsOf` gives a superset for each of six slugs status lists as present (concept-header, superset, set, word, dog, graph); empty: it refuses `not-installed` for the same slugs and status says 'none'; dog removed: it refuses `not-installed` for dog alone |
| AC6 | **P3** (status.test.js, re-aimed) the part counts by the graph seam's answer to `firmwareHeadersIn`'s query, not by `readInstallState`'s count: with `readInstallState` stubbed to say every concept installed and the seam finding none, 'none'; the seam finding all three, two without a letter, 'all' with `withLetters` 1 and `installedBy` 'install'; one missing, 'some'. A throwing reader still answers `known: false` (P5, unchanged). **P7** pins `readInstallState`'s shape and stays green untouched. |
| AC7 | Docs, checked by review: catalog §8's `status` row, `clients/cli/skill/SKILL.md`, ADR 0037's header |

Changed tests that pinned the old meaning:

- **SF9** (`seed-firmware.test.js`): it pinned `installed === 'none'` for a seeded instance, "readInstallState still counts letters". It now pins 'all', `conceptsInGraph` = `concepts`, `withLetters` 0, `installedBy` 'seed-firmware' and `installedVersion` '1.0.0'. Its other checks (`seeded`, `changedSince`, null before any run) are unchanged.
- **P3** (`status.test.js`): as above. Its stub of `readInstallState` now uses three real slugs from `firmware/active`, since `firmwareUuid` gives an address only to a firmware concept.

Nothing else pinned the old meaning: `test/operations.test.js` stubs the whole part, and `seed-firmware-agent-through-cli.test.js` doesn't read status's firmware part.

Not covered here: a live instance. `/api/ready` and `/api/firmware/install-status` are unchanged and keep their own tests.
