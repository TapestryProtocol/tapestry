# Test Plan: Story 69, `lifecycle status` says firmware is installed, by either install

**Story:** `engineering-team/stories/graph-operations-first-slice/69-status-says-firmware-installed-by-either-path.md`
**ADR:** `engineering-team/decisions/graph-operations-first-slice/0069-status-counts-firmware-by-either-install.md`
**Date:** 2026-12-09

Stack-free. The new suite, `test/operations/lifecycle/status-firmware.test.js`, is found by `test/operations.test.js`, which runs every `*.test.js` under `test/operations/`. It runs status's real firmware part in a child whose Neo4j driver and graph seam answer from a `cypherGraphFake` state (`seedFirmwareFixtures.statusFirmware`), over four graphs:

- **seeded**: an empty graph after one real `lifecycle seed-firmware` run over a copy of `firmware/active` (`runSeed`);
- **today's**: today's signed install, `todaysGraph(oracle())`;
- **empty**: `emptyGraph()`;
- **seeded, dog removed**: the seeded graph with `dog`'s header detached and deleted.

Review round 1 added more graphs, each built from these: seeded with every header removed, with twelve and with ten removed, with every header but dog's labelled `NostrEvent`, and with its installed-firmware graph removed; today's install with seed-firmware run over it; and the seeded graph read with a firmware copy whose manifest says 1.1.0 (with and without a 42nd concept).

`statusFirmware` gains a `supersets` option and a `noAssistant` option: the same child then calls `_concepts.supersetsOf` over the same graph for each slug given, and answers its superset or its refusal's code. No fake needed anything new; the cypher engine already answers a label union and a label test in `RETURN`.

| Criterion | Tests |
|---|---|
| AC1 | **FS6** `_concepts.js` exports `FIRMWARE_HEADER_LABELS` equal to `'NostrEvent\|TapestryNode'` and `firmwareHeadersIn`; the sources of `supersetsOf`, `lock` and `firmwareHeadersIn` build their queries from the constant and have no label union written out. **FS15** `firmwareHeadersIn` alone, in a child, with a `read` written in the test: one read, each address asked once and none for a slug with no address; two rows at one address give one present slug labelled `NostrEvent`, whichever row has the label; a slug given twice is answered once; `present` in the order given |
| AC2 | **FS1** seeded: `installed` 'all', `conceptsInGraph` equal to `concepts` (41), `missing` []. **FS3** empty: 'none', 0, every slug missing. **FS4** dog removed: 'some', `concepts` − 1, `missing` ['dog']. **FS10** every header removed: 'none', 0. **FS12** twelve removed: `missing` lists all twelve. **FS7** the schema's descriptions of `installed`, `conceptsInGraph` and `missing` no longer say "counting the headers a letter backs", and `installed`'s names either install |
| AC3 | **FS1** seeded: `withLetters` 0, `installedBy` 'seed-firmware', `installedVersion` '1.0.0'. **FS2** today's: `withLetters` = `concepts`, `installedBy` 'install', `installedVersion` null, `seeded` null. **FS3** empty: `installedBy` and `installedVersion` null. **FS8** a newer firmware carried: `version` 1.1.0, `installedVersion` 1.0.0, counted against 1.1.0's 42 concepts. **FS10** every header removed: `installedBy` and `installedVersion` null while `seeded` is still set. **FS11** today's install then seed-firmware: `installedBy` 'seed-firmware', `withLetters` 41. **FS14** the installed-firmware graph removed: `installedBy` null. **FS7** the part's declared fields include `withLetters`, `installedBy` (enum 'seed-firmware', 'install', nullable) and `installedVersion` (nullable); every answer of FS1 to FS4 validates against the declared firmware part, and every key answered is declared (a part's schema allows other keys, so the validation alone can't catch one) |
| AC4 | **FS1** the note's first sentence says installed, names 1.0.0 and seed-firmware, and holds `seeded.at`, which the note gives once; a later sentence says 41 of the concepts in the graph have no NostrEvent label and names `GET /api/ready`, `GET /api/firmware/install-status` and the Firmware Explorer page. **FS2** says installed, says today's install records no version, and names 1.0.0 as carried; no sentence about headers with no `NostrEvent` label. **FS3** says not installed and names `lifecycle seed-firmware`. **FS4** says partly installed, names dog, "40 of its 41", then "40 of the concepts in the graph have no NostrEvent label". **FS8** names 1.0.0 installed and 1.1.0 carried, "41 of 1.1.0's 42 concepts", and "lifecycle seed-firmware updates it to 1.1.0"; with all of 1.1.0's concepts present, 'all' and the same two versions. **FS9** no assistant key: not installed, and the instance has no assistant key, with no pointer to seed-firmware. **FS10** "Firmware is not installed". **FS11** no sentence about the label. **FS12** ten named, then "and 2 more"; with ten removed, no "more". **FS13** every header but dog's labelled `NostrEvent`: "1 of the concepts in the graph has no NostrEvent label", naming the three readers, and "it" after. **FS14** neither install's record, naming the version carried |
| AC5 | On the graphs either install leaves: **FS5** seeded: `supersetsOf` gives a superset for each of six slugs status lists as present (concept-header, superset, set, word, dog, graph); empty: it refuses `not-installed` for the same slugs and status says 'none'; dog removed: it refuses `not-installed` for dog alone |
| AC6 | **P3** (status.test.js, re-aimed) the part counts by the graph seam's answer to `firmwareHeadersIn`'s query, not by `readInstallState`'s count: with `readInstallState` stubbed to say every concept installed and the seam finding none, 'none'; the seam finding all three, two not labelled `NostrEvent`, 'all' with `withLetters` 1 and `installedBy` 'install'; one missing, 'some'. **P3b** a read that throws inside the part, the header read or `readInstallState`, makes `run()` answer `firmware: { known: false, problem }`, not a count of none. (P5 replaces the whole part with a throwing function, so it doesn't hold this.) **P7** pins `readInstallState`'s shape and stays green untouched. |
| AC7 | Docs, checked by review: catalog §8's `status` row, `clients/cli/skill/SKILL.md`, ADR 0037's header |

Changed tests that pinned the old meaning:

- **SF9** (`seed-firmware.test.js`): it pinned `installed === 'none'` for a seeded instance, "readInstallState still counts letters". It now pins 'all', `conceptsInGraph` = `concepts`, `withLetters` 0, `installedBy` 'seed-firmware' and `installedVersion` '1.0.0'. Its other checks (`seeded`, `changedSince`, null before any run) are unchanged.
- **P3** (`status.test.js`): as above. Its stub of `readInstallState` now uses three real slugs from `firmware/active`, since `firmwareUuid` gives an address only to a firmware concept.

Nothing else pinned the old meaning: `test/operations.test.js` stubs the whole part, and `seed-firmware-agent-through-cli.test.js` doesn't read status's firmware part.

Not covered here: a live instance. `/api/ready` and `/api/firmware/install-status` are unchanged and keep their own tests.

Review round 1 found the guard and status can disagree on a graph edited by hand (a header with its superset link gone). That is recorded in ADR 0069's Consequences, not tested as agreement.

## Follow-up: ADR 0069 Amendment 2 (2026-12-09)

| Criterion | Tests |
|---|---|
| AC3, AC4 (Amendment 2) | **FS16** seeded, then each firmware header given a letter as export nostr records one (`id`, `created_at`, `sentTo`, `sentIds`, and no `NostrEvent` label): `installed` 'all', `withLetters` 0, `installedBy` 'seed-firmware'; the note says neither "no letter" nor "until they are signed", says "41 of the concepts in the graph have no NostrEvent label", "whether or not export nostr has signed them", and names `GET /api/ready`. With its installed-firmware graph also removed, the first sentence names neither install's record and doesn't say "no letter". `withLetters`' description no longer says "a letter backs", and names `NostrEvent`, export nostr and `GET /api/ready`. Review round 2: `installed`'s and `installedBy`'s descriptions and the operation's each name `NostrEvent` and hold none of "a letter backs", "with a letter or without", "has a letter", "signs a letter"; FS7 no longer accepts "with a letter or without" for `installed` |
| Open question 2 (Amendment 2) | Docs only, checked by review: ADR 0069 Amendment 2 items 3 and 4 |

Changed tests that pinned the old words: **FS1** and **FS4** ("have no letter" now "have no NostrEvent label"), **FS11** (no sentence about letters or the label), **FS13** (the singular sentence, whole). Before the fix, FS1, FS4, FS13 and FS16 failed on the note's words; the counts already matched.

Review round 2 reworded test titles and messages that said "letter" for the label (status-firmware, P3 in `status.test.js`, SF9 in `seed-firmware.test.js`); none changed what it checks. The three new description pins were green when added, since the descriptions were already reworded; rerunning the review's mutations M12 to M14 shows they now fail.
