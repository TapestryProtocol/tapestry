# Review: Story 66, `graph describe-node`, one node in one read

**Reviewer:** a Claude agent acting as Reviewer. It wrote none of the diff.
**Date:** 2026-12-09
**Diff:** `git diff origin/staging..aee687090` (the story's three commits).

## Quality gates

- [ ] `npm test`: not run here. The pull request's CI runs it.
- [x] `test/operations/graph/describe-node.test.js`: 17 passed, 0 failed. `describe-node-agent-through-cli.test.js`: 2 passed.
- [x] The suites of the code that moved or is shared: `describe-concept` 21, `describe-concept-agent-through-cli` 2, `list-relationships` 26, `list-relationships-agent-through-cli` 2, `search` 34, `search-agent-through-cli` 2, `history` 8, `list-elements` 30, `list-elements-agent-through-cli` 2, `resolve` 22, `resolve-agent-through-cli` 2. Under `test/operations/export/`: `nostr` 16, `nostr-send` 24, `nostr-letters` 12, `nostr-links` 8, `nostr-own` 6, `nostr-agent-through-cli` 1, `nostr-shared-concepts` 6, `markdown-links` 10, and `nostr-live` skipped its 6 (it needs a scratch stack). All passed.
- [x] `scripts/harness-lint.sh`: clean, 0 violations.
- [x] `node test/operations.test.js`, the whole of it, once: 1962 passed, 0 failed, 20 skipped. No suite timed out.
- [x] Both new suites, required in one process and run, leave `process.env` as they found it. The main suite also runs under `env -i`. `~/.tapestry` doesn't exist after any run.
- [x] The reviewer read the whole diff, the story, its test plan, ADR 0066, the design the story came from, story 65's review, and the readers the new file calls: `factsOf`, `labelOf`, `kindOf`, `nodeOf`, `trust`, `readNode`, `jsonRead`, `readJson`, `ownSectionsOf`, `conceptsOf`, `headersByKey`, `conceptsReaching`, `conceptsOfProperty`, `readHistory`, `entryOf`, `keysOf`, export's `_record.js` and the rule `node-has-a-concept`.
- [x] 175 mutation runs, one at a time, on two copies of `HEAD` in a scratch folder (`git archive`), each file put back from `HEAD` after its run. The worktree was never changed. Section Mutations lists them.
- [x] Seven probes outside the suites, over the story's seed with cases added by hand: 30 odd nodes described through the declaration with their reads counted and each answer checked against the declared result; an over-long LMDB reference through the route; keyless nodes and a named change entry by ref; `graph add-to-concept` on a person and a placeholder; the rule `node-has-a-concept` beside `no-concept` for ten nodes; the store's limits; and the moved Cypher texts compared with `origin/staging`'s as strings.
- [ ] Nothing was run against Neo4j by the reviewer, and no Docker. ADR 0066's Measured is the builder's. Its numbers were checked against each other and against the reads counted on the fake.

## Spec and ADR adherence

- [x] **AC1, the answer.** The twelve fields are there and validate against the declared result for 27 answers in DN1 and for 54 of the probe's 56. The two that don't are a change entry with no `byRole` and no `operation`, which `readHistory` passes through and `graph history` would answer the same way.
- [x] **AC2, a ref.** A key, a name, an address and a slug reach the node. A keyless node, a node with no `TapestryNode` label and a change entry's name are each refused `unknown-ref`. A tag's key is described. `kind: 'node'` and `tags: true` each have a killing mutation (D01, D02).
- [ ] **AC3, a broken node is answered.** True for the nine reports. False for one kind of bad data: a json tag that is an LMDB reference the store can't take as a key makes the read answer 500 (finding 1). Three of `unreadable-json`'s five causes have no test through this read (finding 8).
- [x] **AC4, caps.** Every list is capped at the number the story gives and says when it is cut. No list is without a cap. What an item holds is not capped (finding 2), and three of the caps bound the answer only (finding 3).
- [x] **AC5, refusals.** `unknown-node` for a key no node has and for a change entry's, the latter naming `graph history`; `unknown-pov`, `invalid-input`, `missing-input`, `unknown-input`, 401 and 403. Each has a test that fails when the behaviour goes (D03, D04, R01, R03, R05).
- [x] **AC6, a read that reaches agents.** `externalCliServer.js` serves the real catalog behind the real sign-in, and the agent is `clients/cli/bin/tapestry.js` with an admin's own key in a key file. NX1 takes Odd One's address from `graph list-elements`, checks the CLI sent one GET, and follows Hub's `more.out` with `graph list-relationships`. `git diff --stat origin/staging..HEAD -- clients` is empty, and NX1 checks that no file under `clients/cli` names the read. DN13 compares the graph whole before and after and finds the signing spy empty.
- [x] **AC7, the moves change nothing.**
  - `_relationships.js`: `patternOf`, `FILTER`, the count statement and the page statement are `origin/staging`'s text, compared as strings, with `d` renamed and the page's `LIMIT` made an argument. `pageStatement` gained a guard on its limit, which `list-relationships` can't reach: its loop stops before the limit is 0. `list-relationships`' own suite kills a page with no trust filter, a changed order, a dropped loop filter, a dropped tag filter, a wrong count and each cursor comparison (L01b to L06b, L08b, L10b, L12b, L14b). It lets through a page one row too long (L09b), the type check in `patternOf` (L11b) and the change-entry test on the other end (L13b).
  - `conceptsOf`: its body is `search.js`'s, the same text, and `types()` was already in `_walk.js` word for word. `search`'s suite kills a changed name, order or walk (W03b, W04b, W06b). It lets through the change-entry test, a header that is only a `ListHeader`, a null name and the tie-break by key (W01b, W02b, W07b, W09b). Those gaps are older than this story.
  - `refOf`: with `tags` left out the confirming statement is the old one, character for character. `export nostr`'s EN16 kills `tags` forced on, the default flipped and the change-entry test dropped (R02, R04, R06). `describe-concept` still refuses a tag's key (DC13).
  - `jsonFrom` on `jsonRead`: the four reasons and their order are unchanged. `list-misfits` and `add-to-concept` kill the tags that differ, the JSON that isn't an object, the sections beside, the refusal itself and `cached` (M04b to M08b). No suite of the five run holds the refusal's words (M09b) or the JSON that doesn't parse (M10b).
  - `conceptOfProperty` on `conceptsOfProperty`: the same read, filter, sort and refusal. No suite of the eight run holds its `tangled-tree` refusal (P02, P04, and again as P02c, P04c against `enumerate`, `unenumerate`, `set-schema`, `describe-concept` and `properties-agent-through-cli`). Read by eye it is unchanged.
- [x] **Provenance.** `sentTo` is `own` and then each relay, set by `SET_LETTER` and `ADD_SENT_TO` in `export/_record.js`. `sentIds` keeps the newest 20, the latest last. The `letter-sent` change is in export's entry, keyed by each node. `import/_letters.js` records `event-recorded`, `placeholder-filled` or `event-updated`. `lifecycle/_seed.js` writes `cameFrom` and `installed` as JSON text, which `recordOf` reads. The catalog's new sentence says these and no more. One word in the answer claims more than is recorded (finding 4).
- [x] **Change entries.** The five are `readHistory`'s, newest first, the same ids `graph history --limit 5` gives (DN8), trimmed by `keysOf`. The ledger row states the cost and the ADR's Measured shows it: 400,037 hits to find 4 entries.
- [x] **Measured adds up.** The fake counts 13 reads by key, 12 with `pov=everyone` and 16 by name, as the table says. 60,000 `LINKS` at two hits is 120,000, against 120,015; 40,000 `CITES` is 80,000, against 80,009; 200,008 entries at two hits is 400,016, against 400,037. 3,245 firmware nodes, 100,000 other ends, 100,000 json tags and 200,008 entries are 403,253 of the 403,396 nodes. 3,714 links, 100,000 relationships and 100,000 `HAS_TAG` are 203,714 of the 203,878. By name, 360 ms and the two name lookups (229 and 206) are 795, against 782 and 690 measured. The text accounts for 200,007 of the 200,008 entries (200,000, three more for proof hub, and one each for the install, the concept and the two elements); I couldn't place the last.
- [x] **Hard rules.** `git diff --stat` over `src/operations/rules`, `src/firmware`, `firmware`, `docs/GRAPH_RULES.md`, `catalog/lifecycle/_seed.js`, `clients` and the fakes is empty. No person's name, task id or private path is in the added lines or the three commit messages.

## Findings

### Blocking

1. **An LMDB reference the store can't read as a key makes the read answer 500.** `readJson` in `_fields.js` hands whatever follows `lmdb:` to the store. A json tag of `lmdb:` and 5,000 characters makes `store.get` throw `RangeError: String does not fit in target buffer` (3,000 characters is answered as a missing entry; 5,000 throws). `jsonRead` doesn't catch it, so `GET /api/tapestry/graph/describe-node` answers `500 graph describe-node failed`. `_concepts.js`'s own `readJson`, which `headersByKey` calls, has the same hole, and this read calls `headersByKey` for the concepts of every node. Seen through the route:
   - an element with such a tag: 500;
   - a concept header with such a tag: 500 for the header, and 500 for Odd One and every other element under it, whose own JSON is sound.

   `import/` names no LMDB reference anywhere, so I take it a letter's json tag is stored as its author wrote it, and one letter from another author is enough. I didn't run an import to prove that. AC3 says nothing the node holds makes the read throw, and this is the fault story 65's first blocker was.

   Fix: make the store read safe once, where both readers reach it (`resolveValue` in `tapestry-resolve.js`, or a wrapper both `readJson`s call), so a reference the store refuses reads as a missing entry. `jsonRead` then reports it as `unreadable-json`, and a header's JSON reads as null, as an unreadable one does today. Tests: an element with a 5,000-character reference is described with `unreadable-json`; an element under a header with one is described, with its concepts.

   Fixed: `tapestry-resolve.js` holds the store's key limit, `MAX_KEY_BYTES` (1,978 bytes, the longest key lmdb-js writes), and `resolveValue` and `resolveEnvelope` don't ask the store for a longer one: they answer it as a missing entry, so both `readJson`s get null. An error the store throws for any other reason still propagates, as check-brain's thrown-store test shows. `_fields.js`'s `readJson` reports such a reference as `unreadable-json`, with its length, before it reads. DN18 describes an element with a 5,000-character reference (`unreadable-json`, a problem under 400 characters, the rest answered), and, on a copy whose bot header holds one, the header and Odd One, each 200, with bot among Odd One's concepts. The store is the fake's, and `~/.tapestry/lmdb` is checked absent after the run. With the guard taken out, DN1 and DN18 fail with a 500.

### Non-blocking

2. **The lists are capped; what one item holds is not.** One tag with two values of 600,000 characters gave an answer of 1,202,579 characters with no problem reported. JSON of 2,000,881 characters under 100 long keys gave a `json-too-large` answer of 2,005,477 characters, because `fields.sections` lists each section's name whole. A `cameFrom` of 700,000 characters is answered whole. A node kept beside answers `json`, `letter` and `ownSections`, up to three times the 1,000,000. A relay's event size bounds what a letter brings, so this needs a raw write or a careless one to reach, which is why it doesn't block. Fix: cut each tag value and each section name at a length (2,000 would do) with a flag, and hold `cameFrom` and `installed` to a size, reporting what is cut.

   Fixed: each tag's type and values are cut at `MAX_VALUE` (2,000 characters) and the tag says `cut: true`; each section in `fields.sections` is `{section, size, cut}`, its key cut at the same length. A `cameFrom` or `installed` over `MAX_RECORD` (10,000 characters), or that isn't JSON of an object, is null with `record-too-large`. DN10 holds the tag and section cuts and DN9 the record. Left: a node kept beside can still answer `json`, `letter` and `ownSections` each up to `MAX_JSON`, because a shared cap would change what `json-too-large` says about each; the ADR's Consequences now states the three-times bound.

3. **ADR 0066's Consequences says the read is bounded "everywhere but in three places". There are more.**
   - `readNode`'s U1 reads every tag of the node with five values each, and the whole json tag or LMDB entry, before 100 tags are kept and before the JSON is measured.
   - `conceptsOf`, `conceptsReaching` and `conceptsOfProperty` walk up with no `LIMIT` and are cut after.
   - `headersByKey` reads the JSON of each of up to 50 headers, twice when the node is part of a structure, for a name and a key.
   - DN0 returns the node whole.
   - A ref that isn't a key runs `resolve.js`'s name lookup, which Measured gives at 1.2 to 1.7 million hits and Consequences leaves out.

   Fix: a paragraph that names each, as ADR 0065's Decision 3 does after story 65's finding 4.

   Fixed: Consequences now says the answer is bounded by its caps and the reads under it are not all bounded, and lists each read that reads more than it answers: DN0, U1, DN1, the page statement, `conceptsOf`, `conceptsReaching` and `conceptsOfProperty`, `headersByKey` read twice, `readHistory` and the name lookup, with Measured giving the cost of the largest.

4. **`origin: imported` says more than the graph records.** `origin` reads the `NostrEvent` label. Odd One is the assistant's own node, `own: true`, with `sent.to` holding `own`, and its origin is `imported`; DN8 asserts that. The label is also added to a node made here when an event at its address comes in (`ADOPT` in `_dispositions.js`). So the word means "holds an event that came in as one", and the description says "which the nostr import brought in". An agent reading `own: true, origin: imported` can't tell a node this instance signed from one it fetched. Fix: say in the description what the label does and doesn't show, and point at `own` and `sent`. A value for "own, with a letter" would be better and is the owner's call.

   Fixed: `origin`'s description and Decision 7 say the label tells only that the node holds an event that came in as one, that `ADOPT` in `graph/_dispositions.js` adds it to a node made here when its event comes in, so a node of the instance's own can carry it, and that `own`, `letter` and `sent` tell whose it is. Left: a new value, as the review said, is the owner's call.

5. **`person-node` and `placeholder-node` say no operation changes the node, and one does.** `graph add-to-concept` with `tolerate: true` added the seed's person hi, and the placeholder, to bot (200, `kept: beside`). Described again, each has `concepts` agent and bot and `fields.ownSections` holding a bot section. The words come from `_nodes.js`'s refusals, which are about writes that go through `refuseUnlessOwn`. The same answer's `no-concept` report sends the agent to `graph add-to-concept`, which is right and contradicts the report beside it. Fix: say that its name and JSON stay as the import made them, and that this instance's own sections can be kept beside it, as `update-node`'s `placeholder-node` already does.

   Fixed: both now say its name and its own JSON stay as the import made them (the placeholder's "until that event is imported, which fills it in"), and that this instance's sections can be kept beside it with `graph add-to-concept` and `graph update-node`. The ADR's table says the same, and DN9 holds the words.

6. **`no-concept` is narrower than the rule it names, and only ever hides a true finding.** The report needs no counted concept and nothing in `partOf`. For crew, a set in the seed that is an element of no concept, the rule `node-has-a-concept` names it and this read reports nothing; DN9 asserts the silence. Bot's superset, schema node, primary property and a property are each elements of a concept, so the second test changes nothing for them. The clause can only take a report away from a node the rule would name. Fix: drop `&& !partOf.list.length`, or keep it and say in the ADR's table and the description that a node in a concept's structure isn't checked.

   Fixed: the clause is dropped. `no-concept` is reported for any node no counted concept reaches, tags aside, as the rule names it, and its text names the rule. DN9 now expects it for crew and for the tangled property, and not for bot's superset or the project, which are elements of a concept. The ADR's table and the description say so.

7. **Six core roles have two sets of names.** `partOf[].as` answers `schema`, `primary-property`, `properties-set`, `property-tree-graph`, `core-graph` and `concept-graph`. `graph describe-concept` answers the same nodes under `jsonSchema`, `primaryProperty`, `properties`, `propertyTreeGraph`, `coreNodesGraph` and `conceptGraph` (`ROLES` in `_concepts.js`). An agent going from one read to the other has to translate. Fix: use `ROLES`' names here.

   Fixed: `partOf[].as` answers `ROLES`' names (`conceptHeader`, `jsonSchema`, `primaryProperty`, `properties`, `propertyTreeGraph`, `conceptGraph`, `coreNodesGraph`) beside `superset`, `set` and `property`. DN6 checks each core role's `as` is one of `K.ROLES`, and the new two-wired node answers `coreNodesGraph` under bot and person.

8. **Seventeen surviving mutations are behaviour the story states and no test holds.**
   - M04, M05, M06: `unreadable-json` for json tags that differ, JSON that isn't an object, and sections kept beside that aren't one. The probe saw all three reported; DN9 has only the tag that doesn't parse and the missing entry.
   - D45: word and graphContext set aside for `no-concept` (the ADR's difference 6). Seed a node only word reaches.
   - D62: a relationship from the node to itself in `out` and `in`. Hub's loop is `MENTIONS`, which sorts after 28 `LINKS` and never reaches the first 25.
   - D52, D54, D55: `partOfMore` from the wiring read and from the total. The shrunk run cuts a superset's two concepts, which D57 holds, and nothing else.
   - D14, D95: a tag of more nodes than the cap with some named, and their order. The shrunk run names none.
   - D23: `no-letter` only for the instance's own. Seed another author's node with no event that isn't a placeholder.
   - D71: `letter` null for a placeholder that has an id.
   - D37: the letter alone over the size when the view isn't.
   - D85: a firmware record held as an object.
   - D93: `firmware` true by `isFirmwareNode` alone.
   - D94: `partOf` in key order for a set.
   - M08: `fields.cached` true.

   Fixed, 15 of 17, each with a seed node and an assertion:
   - M04, M05, M06: two-json, not-object and bad-beside, each `unreadable-json` in DN9.
   - D45: word-only, an element only word reaches, has `no-concept`.
   - D62: loop, eventless with a `MENTIONS` to itself and nothing else, has it in `out` and `in` (DN7).
   - D52, D54, D55: with `MAX_PART_OF` at 1, two-wired (a property wired to two headers) and wired-only (wired to two headers and nothing else) each list one and say `partOfMore`.
   - D14, D95: with `MAX_TAG_OF` at 1, the shared tag names the first of its two letters by key and says ", and more".
   - D23: theirs, another author's node with no event, has no `no-letter`.
   - D71: the placeholder has an `id` and `letter` null.
   - D37: big-letter, beside with a short own section and a long letter, is measured by the letter.
   - D93: a node at a firmware node's address that `isFirmware` doesn't know answers `firmware: true`.
   - M08: hub holds `tapestryJsonUpdatedAt` and DN3 expects `cached: true`.

   Left: D85, because its code is gone: `recordOf` takes only text, so a record held as an object is `record-too-large`. D94, because `conceptsReaching` answers in no order and the seed's keys are random, so whether a set's two concepts come back in key order without the sort changes from run to run; a test that holds it needs fixed keys and a seed of its own.

9. **Small copies, a stranded comment and prose.**
   - `describe-node.js` defines `asCount` again. Story 65's finding 9 moved it to `_walk.js` for this reason. `recordOf` is `_seed.js`'s idea a second time.

     Fixed: `asCount` comes from `_walk.js`. Left: `recordOf`, because `_seed.js` is a protected path and its reader drops both parts when `installed` is malformed, where this one reports each part and caps its size.
   - In `_walk.js` the line `// asCount: a count as Neo4j answers one…` now sits above `conceptsOf`'s comment, far from the export it described.

     Fixed: it sits above `const asCount`.
   - `_relationships.js`'s header and ADR Decision 5 say "unchanged" and "byte for byte". True of the statements; `pageStatement`'s guard is new.

     Fixed: both say the statements' text is unchanged and `pageStatement`'s check of its limit is new.
   - `byType`'s description says it counts every relationship. It also counts those to a node with no key and to a change entry, which `graph list-relationships` never lists: the probe's Hub answered `ODD` out 2 with neither listed. Say so.

     Fixed: `byType`'s description and Decision 5 say it counts those too.
   - `sent`'s description says "null when it never sent one". A node whose only letter was unread has `to: []` and one id.

     Fixed: "null when it holds neither", and a letter no relay took leaves its id with `to` empty.
   - A node whose `id` isn't text answers `hasLetter: true` and `letter: null`. A node whose `pubkey` isn't text answers `own: true`, `counts: false` and "author, null, isn't counted".

     Fixed: `letter`'s description says it is null when the id isn't text. Left: the `pubkey` that isn't text, because `own` and `counts` come from the shared readers (`factsOf` in `_nodes.js`), which every write's ownership check uses; changing them belongs to a story of its own.

### Left

1. A node whose name is a number makes every name lookup throw on the fake (`toLower() of something that is not a string`), for this read and for `graph resolve`. That is `resolve.js`'s statement and older than this story. What Neo4j does there wasn't checked.
2. A json tag `lmdb:<a tapestryKey>` on another author's letter would be read through this instance's store, as that key's entry. That is `readJson`'s and older than this story; it wants a ledger row of its own.
3. Five survivors change nothing an answer shows: D05 (`refOf` has already refused a change entry), D06 (reached only if the node goes between two reads), D21 (`facts.own` is false for a person and a placeholder), D26 (no part reports a code twice), W05 (the statement says `DISTINCT`).
4. Survivors older than this story, in code it moved without changing: L09b, L11b, L13b, W01b, W02b, W07b, W09b, M09b, M10b, P02, P04. `W08b`: `search` always passes its types.
5. Nothing here ran on Neo4j. That `count(r)` by type reads no other end, and that `readHistory` stops early for a node with six entries, are Measured's.

## Mutations

Ids: D in `describe-node.js`, L in `_relationships.js`, W in `_walk.js`'s `conceptsOf`, R in `resolve.js`'s `refOf`, M in `_memberships.js`'s `readNode` and `jsonRead`, P in `_properties.js`, C in `describe-concept.js`. A plain id ran against the two new suites, except R02, R04 and R06 (`export/nostr`, `describe-concept`, `resolve`), P02 and P04 (`add-property`, `update-property`, `remove-property`) and C01 (`describe-concept`). A trailing b is the same mutation against the older suites alone: `list-relationships` and its agent suite for L; `search` and its agent suite for W; `list-misfits`, `update-node`, `update-node-beside`, `add-to-concept` and `describe-concept` for M. A trailing c is P again, against `enumerate`, `unenumerate`, `set-schema`, `describe-concept` and `properties-agent-through-cli`.

175 runs, 116 killed and 59 survived.

Killed (116): D01 to D04, D07 to D13, D15 to D20, D22, D24, D25, D27 to D36, D38 to D44, D46 to D51, D53, D56 to D61, D63 to D70, D72 to D84, D86 to D89, D91, D92; L01, L04, L06; L01b to L06b, L08b, L10b, L12b, L14b; W03, W04, W06, W08; W03b, W04b, W06b; R01 to R06; M02, M03, M10, M11, M12; M04b to M08b, M12b; P01; C01.

Survived (59):
- Finding 8 (17): D14, D23, D37, D45, D52, D54, D55, D62, D71, D85, D93, D94, D95, M04, M05, M06, M08.
- Left 3 (5): D05, D06, D21, D26, W05.
- Left 4 and AC7 (15): L09b, L11b, L13b, W01b, W02b, W05b, W07b, W08b, W09b, M09b, M10b, P02, P04, P02c, P04c.
- The new suites can't see them and aren't meant to (22): L02, L03, L08, L12, L14 (this read is compared with `list-relationships`' page, which runs the same statement; each is killed as b); L05, L10 (the count statement, which this read doesn't run); L07, L07b, L09, L11, L13 (no call reaches them); W01, W02, W07, W09 (as their b); M07, M09 (`jsonFrom`, which this read doesn't call); M02b, M03b, M11b (new fields the older reads don't take); P03 (the statement says `DISTINCT`).

D90 named a string the file doesn't hold and is not counted.

After the fixes, by the builder, each run against `describe-node` alone, each file restored after its run.

Killed (22 of 22): M04, M05, M06, M08, D14, D23, D37, D45, D52, D54, D55, D62, D71, D93, D95 (finding 8); F1 (finding 1: the key guard in `resolveValue` taken out); F2a to F2c (finding 2: the value cut, the section cut, the record size each dropped); F5 (finding 5: the old words back); F6 (finding 6: the `partOf` clause back); F7 (finding 7: a core role under its old name).

Still surviving: D85 (its code is gone) and D94 (finding 8, left), and Left 3 and 4 as the review wrote them.

## Verdict

**PASS WITH FIXES**

Finding 1 blocks the merge: one over-long LMDB reference, on a node or on its concept's header, turns the read whose purpose is to describe broken nodes into a 500. The fix is one guard and two tests. Findings 2 to 7 are sentences in the ADR and the descriptions, one clause in `no-concept` and one set of names; finding 8 is tests, with M04 to M06 and D45 the ones to write first. The moves are clean: the statements are the same text, and no refusal that existed changed.

## On PASS

- [x] Story `**Status:**` flipped to `Done`, finding 1 fixed as above, with findings 3, 5, 6 and 7, finding 2 but the beside fields' bound, finding 4 but a new value, 15 of finding 8's 17, and finding 9 but `recordOf` and the `pubkey` that isn't text. Left 1 to 5 stand as the review wrote them. The fixes haven't been read by a second reviewer, and the pull request's CI is still to come.
