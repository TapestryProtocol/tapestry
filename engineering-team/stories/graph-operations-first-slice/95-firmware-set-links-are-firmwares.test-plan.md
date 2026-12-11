# Test Plan: Story 95, the nodes for firmware's set links are firmware's own

**Story:** `engineering-team/stories/graph-operations-first-slice/95-firmware-set-links-are-firmwares.md`
**ADR:** `engineering-team/decisions/graph-operations-first-slice/0095-firmware-set-links-are-firmwares.md`
**Date:** 2026-12-10

Stack-free. One new suite found by `test/operations.test.js`: `test/operations/graph/firmware-set-links.test.js`, which also runs alone with `node`. It runs the real catalog through the harness (`test/helpers/graphOpsSuite.js`) over `test/helpers/graphFake.js`. One existing suite changes: `list-misfits-whole-graph.test.js` (LW26's words).

Whether `graphFake.js` answers `e.cameFrom` and `e.installed` in WG1 as written was not checked. It answers both in DN0 today (`describeNodeGraph.js:125-129`, `describe-node.test.js:391`). If WG1 needs a line in the fake, the test designer adds it and says so here.

**As built.** WG1's two columns needed no line in the fake. FL4's firmware A (a copy of `firmware/active`) has 22 set files, and its run leaves 22 nodes with a `relationshipType` tag. FL11's count was 42 reads, taken on the tests commit before the build; since the review (finding 8) it is taken from a second run over LINKS with every record taken off, in the same suite. FL9 sets aside the node's tag nodes' keys as well as its own key and address, since each of the two nodes has tag nodes of its own. FL10 fails before the build on its `isFirmwareOwn` half alone, since that function doesn't exist yet; its `isFirmwareNode` half passes. FL14 holds the task-id patterns; it holds no pattern for a person's name, which would put names in the suite.

## The graphs

**LINKS, from `test/helpers/wholeMisfitsGraph.js`'s SEED**, in the child that holds the run's assistant key and firmware folder, as SEED's firmware nodes are added. A new builder there, `addSetLinks`, adds:

- **the 22.** For each node of the target that has a `letter` (`buildTarget` over `F.firmwareDir()`), a node as the install leaves it: address `39999:<assistant>:<a random d-tag>`, the target's name and tags with `d` replaced, the assistant as author, label `ListItem`, no json tag, `cameFrom` the JSON of the target node's `cameFrom`, `installed` the JSON of `{ version, source, digest, parts, at }`. Each is made an element of gadget's superset, the concept SEED judges with a schema, so that it is named `no-json` (a node reached only by a concept with no schema isn't named);
- **alike**, the same as the first of the 22 with a second random address and neither property;
- **halfInstalled**, as alike with `installed` alone; **halfCameFrom**, as alike with `cameFrom` alone;
- **otherFile**, as alike with the whole record, its `cameFrom.address` a path under `concepts/` that no set file of the firmware has;
- **elementFile**, as alike with the whole record, its `cameFrom.address` the file of one of firmware's elements;
- **theirs**, as the first of the 22 with the whole record, its author a key that isn't the assistant's;
- **badRecord**, as alike with `cameFrom` right and `installed` set to `[1]`, and **badRecord2** with `installed` set to `{"digest":1,"parts":{}}`;
- added after the review: **oldSet**, labelled `Set`, at an address the target doesn't list, with none of the three letter tags and the first's whole record (a set whose slug a release changed, finding 1); **recordOnly**, a node of the assistant's with the first's whole record and none of the three tags (finding 1); **bigRecord**, as the first with an `installed` record over 10,000 characters (finding 7).

SEED's PROBE keeps its node at the stand-in address (`setLink`).

**INSTALLED, the seed-firmware fixtures.** `test/helpers/seedFirmwareFixtures.js`'s state after a first `lifecycle seed-firmware` run over firmware A, as `seed-firmware.test.js`'s SF3 builds it. No operation is run over it here; FL4 reads its nodes' properties.

**NOKEY and the folder runs**, in children: LINKS with `TA_PUBKEY` empty, as LW27 runs SEED; and LINKS with the firmware folder pointed at an empty folder, at a folder that doesn't exist, at a copy of the firmware with one element file that isn't JSON, and with `buildTarget` made to throw (the last three added after the review, finding 4).

## Tests

Each row says what the test holds and why it fails before the build. A test marked **guard** passes before the build and names the change it stops.

| Criterion | Tests |
|---|---|
| AC1, AC8 | **FL1** `K.firmwareNodeAddresses()` answers `letterFiles`, a Set of 22 paths on v1.0.0, each `concepts/<dir>/sets/<file>.json`, equal to the `file` of the target's nodes that have a `letter`; `addresses` holds none of those nodes' stand-in addresses and is the size it is today (438 on v1.0.0, the target's 460 less 22). Fails today: there is no `letterFiles`. **FL2** `K.isFirmwareSetLink` answers true for the assistant as author, a record with a text `digest` and an object `parts`, and a `cameFrom` of kind `file` naming one of `letterFiles`, with the two given as text and again as objects; `K.isFirmwareOwn` answers true for that node at a random address, for a firmware concept's header with no record, and for an address of `addresses` with no record. Fails today: neither function exists. **FL3** `K.isFirmwareSetLink` answers false for each of: no `installed`; no `cameFrom`; `installed` that is `[1]`, text that isn't JSON, or an object whose `digest` isn't text or whose `parts` isn't an object; `cameFrom` of another kind, or naming a path not in `letterFiles`, or naming an element's file; an author that isn't the assistant; no author; and it never throws, for `null`, `undefined` and a number in each place. Fails today: the function doesn't exist. |
| AC1 | **FL4** over INSTALLED: every node the run left that has a `relationshipType` tag (one for each set, as SF3 counts them) answers true from `K.isFirmwareSetLink` given its own `pubkey`, `cameFrom` and `installed` properties, with the fixture's assistant key and firmware folder in the environment; none of their addresses is in `K.firmwareNodeAddresses().addresses`. This ties the mark to what `lifecycle seed-firmware` writes, where the other tests build the record by hand. Fails today: the function doesn't exist. Not checked: that the fixtures' firmware A has a set file; if it has none, the test designer uses the fixture that does or says the test can't be written. |
| AC2 | **FL5** `graph list-misfits` with no concept over LINKS, `limit` 200, from the owner's point of view: each of the 22 is in `firmware.elements` with `outcome: 'no-json'`, its address the random one; none is in the top-level `elements`; `firmware.notJudged.noJson` is SEED's figure plus 22 and the top-level `notJudged` is SEED's figure plus the look-alikes of FL7 alone; `firmware.problem` is null; the answer validates against the declared result. Fails today: all 22 are in the top-level list, since `isFirmwareOwn` reads the address alone (`_allMisfits.js:125`). **FL6** with `limit` 5, following each cursor to the end: each of the 22 is named once, always under `firmware`; no page holds more than five in either list; the last page's two sets of counts equal FL5's. Fails today: as FL5. |
| AC4 | **FL7** (**guard**) over LINKS: alike, halfInstalled, halfCameFrom, otherFile, elementFile, theirs (from everyone's point of view, since the owner's keeps only what it counts), badRecord and badRecord2 are each in the top-level `elements` as `no-json` and none is under `firmware`. Passes today. It stops a build that marks by the tags, by either property alone, by any record whatever its file, or without the author. **FL8** (**guard**) `graph describe-node` of alike, and of each other look-alike, answers `node.firmware: false` and an `origin` that isn't `firmware`. Passes today. It stops the same builds in the second reader. |
| AC3 | **FL9** `graph describe-node` of one of the 22 answers `node.firmware: true` and `provenance.origin: 'firmware'`, with `provenance.cameFrom` and `provenance.installed` the record it was given; the rest of the answer equals alike's field for field, but the node's key, address and those four fields. Fails today: `firmware` is false and `origin` is the instance's own node's (`describe-node.js:339`, `:556`). |
| AC5 | **LW26, reworded** (**guard**) in `list-misfits-whole-graph.test.js`: PROBE's node at the stand-in address, with no record, is in the top-level list as `no-json`. Its name and comment say that the install never puts a node at that address and that a node there with no record is the person's. Passes today. **FL10** (**guard**) `K.isFirmwareNode` answers false for every stand-in address of the target, and `K.isFirmwareOwn` false for a node at one with no record. Passes today. It stops a build that adds the stand-ins to `addresses`. |
| AC6 | **FL11** the reads of FL5's call, taken by the harness's spy on `read`: as many as the same call makes over LINKS with every record taken off (before the review, the number taken on the commit before the build), WG1's text holds `e.cameFrom AS cameFrom`, `e.installed AS installed` and the `relationshipLetter` column, which looks at tags only for a node with a record that isn't a `Set`, and still tests `e.tapestryKey > $after` with no `$after IS NULL`; DN0's text is byte for byte today's. A position in the shape `isWholePosition` takes today is taken, and the pass ends. Fails today: WG1 has no such columns. |
| AC7 | **FL12** over NOKEY, from everyone's point of view: `firmware.problem` is "this instance has no assistant key", the 22 are in the top-level list, and nothing is under `firmware`. Over each folder run: `firmware.problem` says why, the 22 are in the top-level list, and `letterFiles` is empty. `graph describe-node` of one of the 22 in each answers `firmware: false`, and of set's header, a firmware concept's, `firmware: true` (finding 5). (**guard**) Passes today. It stops a build that marks by the record when the firmware's files can't be read. |
| AC8 | **FL13** (**guard**) in a child: for every address of SEED's state and every target address, `K.isFirmwareNode` answers what `firmwareNodeAddresses().addresses.has` answers, and `isFirmwareNode.length` is 1. Passes today. The `word-types-hold-concept-keys` suite, which calls `isFirmwareNode`, is run by the reviewer; FL13 doesn't run it. |
| AC9 | **FL14** the declarations' words: `graph list-misfits`'s `firmware` description and its description's paragraph on the whole walk hold no "aren't among them yet" and no "are in elements" for the links' nodes, and say they are firmware's when they carry its install record; `graph describe-node`'s `firmware` and `origin` descriptions name the record beside the address; neither declaration, nor the catalog's rows, holds a task id or a person's name (the suite's usual pattern for those). Fails today: `list-misfits.js:127` says the nodes "aren't among them yet, and are in elements". |
| AC10 | `test/operations/graph/list-misfits.test.js` passes untouched. |
| AC11 | **FL15** `git diff --name-only` of the story's merge into staging (`13e1a99ae` against its first parent; until it merged, against the branch's base) names no path under `src/operations/rules/`, `src/operations/brain-rules/`, `src/firmware/` or `firmware/`, nor `docs/GRAPH_RULES.md` or `src/operations/catalog/lifecycle/_seed.js`. Run by the reviewer, and by the suite when it runs in a checkout with git. |
| AC1, AC3 | **FL16** (added after the review, finding 7) bigRecord: `graph describe-node` answers `firmware: false`, `provenance.installed: null` and `record-too-large`, and the walk lists it at the top level. |
| AC2, AC12 | **FL17** (added after the review, finding 3) over INSTALLED, `graph list-misfits` with no concept: no `no-json` node at the top level, `firmware.notJudged.noJson` the target's nodes with no JSON (twice its set count), firmware's list its misfits and those in one call, each link's node under `firmware`. |
| AC12 | By hand; see below. |
| AC13 | By the reviewer: ADR 0078 has an Amendment section that points to ADR 0095, its open question 6 is marked answered by it, and `git diff` shows no line above the amendment changed but that mark. |

## Mutation targets for the review

1. `isFirmwareSetLink` without the author test: FL7 (theirs), FL3.
2. Without the `installed` test, or with any truthy `installed`: FL7 (halfCameFrom, badRecord, badRecord2), FL3.
3. Without the `cameFrom` file test: FL7 (halfInstalled, otherFile, elementFile), FL3.
4. `letterFiles` built from every target node's file: FL1, FL7 (elementFile). Built from the sets' files it changes nothing, since a set and its link share one file.
5. `letterFiles` kept when the target has problems: FL12's broken-file run. Left out of a target that throws: FL12's throwing run.
6. `addresses` given the stand-ins: FL1, FL10.
7. `_allMisfits.js` still passing the address alone: FL5, FL6.
8. `describe-node.js` still asking the address alone: FL9.
9. WG1's columns dropped: FL5, FL11.
10. A second read added to the walk for the records: FL11.
11. `isFirmwareNode` made to take a node: FL13.
12. The mark by the three tags: FL7 (alike), FL8.
13. Without the shape test, or with the `Set` label or a tag left out of it: FL3, FL7 and FL8 (oldSet, recordOnly).
14. A record of any length taken: FL3, FL16.

## Not covered here

A live instance. The fresh-install figures were measured in the suites' harness and FL17 holds them; an install on Neo4j needs the tapestry image, which isn't built for this story. WG1 with and without its new columns was timed on a throwaway stock Neo4j 5.26 over a synthetic graph (ADR 0095, Measured).

An instance installed before seed-firmware wrote records, where these nodes carry none and stay unmarked (ADR 0095, Consequences). The brain rules' way on for one. Whether a write refuses one.
