# Test Plan: Story 75, `graph create-concept` names firmware's concepts and matches by word

**Story:** `engineering-team/stories/graph-operations-first-slice/75-create-concept-names-firmware-and-matches-by-word.md`
**ADR:** `engineering-team/decisions/graph-operations-first-slice/0075-create-concept-names-firmware-and-matches-by-word.md`
**Date:** 2026-12-10

Stack-free, in two suites `test/operations.test.js` already finds, and one live check.

`test/operations/graph/create-concept.test.js` gains CC23 to CC40. They run the real catalog through the harness over `test/helpers/conceptGraph.js`'s seed, which gains an option, `words`. CC1 to CC22 keep the seed they have and pass unchanged.

`test/operations/graph/concepts-agent-through-cli.test.js` gains X4, beside X3.

## Why no test names firmware's `dog`

ADR 0072, Decision 1: the operations and their tests depend on no example concept in firmware. `K.isFirmware` reads the active firmware's list of slugs, so a test that expects `dog` to be firmware's would break the day a firmware without it becomes the active one. The suite uses firmware concepts every firmware keeps and the seed already holds: `graph`, `set`, `property`, `word`. `property graph` stands in for `pet dog`, and `graph` for `dog`. The live check runs the story's two calls with `dog` as written.

## The seed

`seedConcepts({ words: true })` adds to what the seed holds:

- `living will` / `living wills`, the instance's own;
- `sale` / `sales`, the instance's own;
- a header named `of`, by another author, header only;
- `bird bath` / `bird baths`, the instance's own;
- twelve headers named `bird feeder`, each by another author, header only;
- `coffee house` / `coffee houses`, the instance's own.

The seed's firmware concepts, each a header at the assistant's address for a slug firmware 1.0.0 and the kernel both name, are what the suite calls firmware's. Its `beagle`, `cat`, `bird` and `mouse` are the instance's own and not firmware's. `nostr relay` and the twelve `widget` headers are other authors'.

## The run

One harness run, `WORDS`, over that seed, the owner calling. The requests, in this order, since a later answer lists what an earlier call made:

| Id | Name asked | Outcome |
|---|---|---|
| `pg` | `property graph` | created |
| `graph` | `graph` | already-exists |
| `set` | `set` | already-exists |
| `sets` | `sets` | created |
| `show` | `show beagle` | created |
| `beagle` | `beagle` | already-exists |
| `club` | `beagles club` | created |
| `trap` | `mouse trap` | created |
| `trap2` | `mice catcher` | created |
| `relay` | `relay` | created |
| `fast` | `Fast Nostr-Relay` | created |
| `old` | `Old  COFFEE house` | created |
| `catalog` | `catalog` | created |
| `bea` | `bea` | created |
| `will` | `will` | created |
| `last` | `last will` | created |
| `bill` | `bill of sale` | created |
| `mice` | `mice` | created |
| `bird` | `bird` | created |
| `word` | `word` | already-exists (review fix) |
| `of` | `of` | created (review fix) |
| `vendre` | `vendre thing`, plural `sale things` | created (review fix) |
| `list` | `GET /api/tapestry/operations`, an admin calling | |

A child process, as CC17's is, loads `_concepts.js` and calls `nearMatches` over the same seed with a `read` that records each statement, for CC36 and CC37. For the review's fixes it also calls `nearMatches` over a copy of the seed with headers made by hand, each with the name, tags, labels, author or key a test needs: an own `bird box` with no name and a key that sorts first; five own `carpet` headers that sort first by key and an own `Pet`, a `ListHeader` alone with no tag; `copper kettle`, with two `names` tags, and `kettle drum`; another author's `human`, plural `people`; two `lamp` headers by two authors; `thingamajig`, plural `this`; a header with an empty `names` value; and `goose`, plural `geese`, with no name. CC41, CC43, CC44 and CC45 read it.

## Coverage map

| Criterion | Tests |
|---|---|
| AC1 | **CC23** `concept.firmware`: `false` on `pg` (created); `true` on `graph` and on `set` (already-exists, firmware's); `false` on `beagle` (already-exists, the instance's own). It is a boolean in every answer of the run. **CC24** an entry's `firmware`: every entry of every answer has a boolean `firmware`; in `pg`'s answer `property` and `graph` are `true` with `own: true`; in `show`'s answer `beagle` is `false` with `own: true`; in `relay`'s answer the other author's `nostr relay` is `false` with `own: false`; in `sets`'s answer `set` is `plural-swap` with `firmware: true`, so the flag is on a whole-name match too |
| AC2 | **CC25** `graph`'s answer: `outcome` is `already-exists`, `change` is null, and `note` equals the sentence of AC2 character for character; it holds `firmware-concept` and `"Before you make a concept"`. `set`'s answer has the same note. **CC26** `beagle`'s answer has no `note` key; `pg`'s `note` is today's, the one CC1 reads |
| AC3 | **CC27** `pg`: `similar` holds `property` and `graph`, each `match: shares-word`, by key; it doesn't hold `property tree graph`, whose words are no run of the asked two. **CC28** `graph`: `similar` holds `concept graph`, `core nodes graph`, `property tree graph` and the `property graph` just made, each `shares-word`; the first three `firmware: true`, the last `false`. **CC29** the instance's own, ADR 0072's "show dog" case held with `beagle`: `show` lists `beagle` as `shares-word`; `beagle` then lists `show beagle` as `shares-word`. **CC30** plurals: `club` lists `beagle` through its plural; `trap` lists `mouse` through its singular and `trap2` through its plural `mice`. **CC31** another author's: `relay` lists the other author's `nostr relay` as `shares-word`. **CC32** a run of words: `old` lists `coffee house` as `shares-word` |
| AC4 | **CC32** `old`, asked with capitals and two spaces, still lists `coffee house`. **CC33** `fast` lists the other author's `nostr relay` and the `relay` made before it: the hyphen ends a word and case doesn't count. **CC34** whole words only: `catalog`'s `similar` doesn't hold `cat`; `bea`'s doesn't hold `beagle`, `beagles club` or `show beagle`. **CC35** stop words: `will`'s `similar` holds no `shares-word` entry, though `living will` is there and its plural ends in `wills`; `last`'s doesn't hold the `will` just made, by its singular or by its plural `wills`; `bill`'s holds `sale` as `shares-word` and doesn't hold the header named `of` |
| AC5, AC6 (review fixes) | **CC41** a whole-name match is kept when the word read leaves it out: `nearMatches` for `bird` with `wordCandidates: 1` reads only the own `bird box`, and still lists the `same-name` `bird` from C8, then `bird box`, with `moreSimilar: true`; `of`, asked in the run, sends no word read and lists the other author's `of` as `same-slug`. **CC43** among the instance's own the shorter name is read first: for `pet dog` with `wordCandidates: 3`, five own `carpet` headers come first by key, and `Pet` is listed all the same; `Pet` holds `pet` only in its node's `name`, with a capital, and is a `ListHeader` alone. **CC44** `kettle` with `wordCandidates: 2` lists both kettles, the one with two `names` tags read once, and `moreSimilar` is false at exactly the limit; `person`, plural `people`, lists `human`, whose plural equals it; `lamp` lists two `same-name` lamps by address, the other author's first; `this thing` doesn't list `thingamajig`, whose plural `this` is a stop word. **CC45** `goose down` lists `goose`, a header with no name whose `names` tag holds `goose` and `geese`, so the tag's singular is the only term that finds it; with CC43's `Pet` (the node's name alone) and CC30's `mice catcher` (`mouse`'s plural alone), each of C8w's three terms is needed. **CC37** also: a limit of 1001 or `1e21` throws before any read, and 1000 reads with `LIMIT 1001`. **CC23** also: firmware's `word`, with nothing near it, is `firmware: true` with the note |
| AC5 | **CC38** one match each: in `mice`'s answer `mouse` is listed once, as `plural-swap`; in every answer of the run no concept is listed twice, and no entry's `match` is outside the four. **CC39** the cap: `bird`'s answer has ten entries and `moreSimilar: true`; the first is the instance's `bird` with the slug `avian`, `same-name`; the second is `bird bath`, `shares-word` and `own: true`; the other eight are `bird feeder` headers, `shares-word` and `own: false`, in address order. Every `same-slug`, `same-name` and `plural-swap` entry of every answer comes before every `shares-word` entry. CC7's widget case still answers ten `same-slug` entries |
| AC6 | **CC36** the child calls `nearMatches` for `bird`: two statements, then one `headersByKey` read. The first is C8, its text equal to the text it has at the base commit, `LIMIT 500` included. The second holds `LIMIT 201`, `ORDER BY own DESC, length, key`, and `$words` equal to `['bird', 'birds']`. Called for `will`, it sends C8 and no second statement. Called for `bill of sale`, `$words` holds `bill`, `sale` and `sales` and no `of`. **CC37** the child calls `nearMatches` for `bird` with `wordCandidates: 2`: the second statement holds `LIMIT 3`; the two candidates kept are the instance's own, so the answer holds the `same-name` `bird`, then `bird bath`, and no `bird feeder`; `moreSimilar` is `true` though two are listed. With `wordCandidates: 0` or `1.5` it throws before it reads |
| AC7 | **CC40** from `list`: the result schema's `similar.items.properties.match.enum` equals `['same-slug', 'same-name', 'plural-swap', 'shares-word']`; `similar.items.required` and `concept.required` hold `firmware`; the description holds `shares-word`, `pet dog` and `firmware`; `note`'s description names both outcomes; `moreSimilar`'s names `graph search`. A child process reads /docs for the route: the same enum and both `firmware` properties. Every answer of the run validates against the declared result. `docs/GRAPH_OPERATIONS_CATALOG.md`'s row for `create-concept` holds "shares a word" and "firmware's". **X4** the agent, through the external CLI with an admin's own key, runs `graph create-concept --name "property graph"` and reads `property` in `similar` with `match: shares-word` and `firmware: true`; it runs `graph create-concept --name graph` and reads `already-exists`, `concept.firmware: true` and the note; `graph create-concept --help` prints the server's declared description whole, with `shares-word` and the flag's sentence, so what the CLI shows comes from the server. **CC40** also: the description holds the flag's sentence, "Each entry, and `concept`, has `firmware`: whether it is firmware's own." |
| AC8 | **CC40** `require('_concepts').CONCEPT.properties` has no `firmware`; `MAX_SIMILAR` is 10. `pg`'s change entry is one `concept-created` naming eight nodes, as CC1's is, and `graph`'s `change` is null. The spy of CC15 holds over this run too: nothing signed. update-concept's, describe-concept's, list-concepts', the sharing writes' and the delete operations' own suites pass unchanged |

## Edge cases

- [x] An asked name whose plural is given and shares no word with its singular: both forms' words are matched. CC42: `vendre thing` with `plural: 'sale things'` lists `sale`.
- [x] A header with an empty `names` value: it has no words and is never a word match. CC44: a header with an empty `names` tag and no name is listed for no ask, and no read throws.
- [x] A header whose `name` is null: the second statement doesn't throw on it. CC36's child runs it over a seed with one; CC41's bird box has no name and is listed through its `names` tag.
- [ ] ~~No assistant key: `$ta` is null, every candidate's `own` is false, and the read still answers.~~ Not reachable through the operation: create-concept takes the lock and then throws when the instance has no assistant key, before it reads anything near (`create-concept.js`, after `K.lock`).
- [x] The concept made or returned is never in its own `similar`, by whole name or by word. CC38, over every answer of the run.

## Test infrastructure

- Test framework: Node's built-in runner through `test/helpers/graphOpsSuite.js`, as the suite uses today.
- Fakes: ADR 0075's Decision 8 expects `graphFake.js` and `pathCypherFake.js` to run the second statement as they are. If either refuses part of it, the fake is extended here, in Phase 3, and this section says what was added.
  They ran it as they are, the header with no name included. No fake was extended.
- Concept Graph API: none for the suites.
- Firmware state: the suites read the active firmware's manifest through `K.isFirmware`, for `graph`, `set`, `property` and `word` only.
- Fixtures: `test/helpers/conceptGraph.js` with `words: true`; `test/helpers/externalCliServer.js` for X4.

## How to run

```
node test/operations/graph/create-concept.test.js
node test/operations/graph/concepts-agent-through-cli.test.js
node test/operations.test.js
```

## The live check

Not covered by the suites: firmware 1.0.0's `dog`, and the cost of the second header scan. Both are checked by hand on an instance run from the checkout (`scripts/run-from-checkout.js`, docs/DEVELOPMENT.md) with firmware 1.0.0 put in by `lifecycle seed-firmware`, never on an instance a person uses.

1. `tapestry graph create-concept --name "pet dog"`: `created`; `similar` holds firmware's `dog` with `match: shares-word`, `firmware: true` and `own: true`.
2. `tapestry graph create-concept --name dog`: `already-exists`; `concept.firmware: true`; the note of AC2; `similar` holds `pet dog` with `shares-word` and `firmware: false`, and `dog breed` with `shares-word` and `firmware: true`.
3. `tapestry graph create-concept --name "pet dogs"`: lists `dog` through its plural.
4. The second statement is run through `EXPLAIN` on Neo4j 5.26 and is accepted as written.
5. With 20,000 list headers added by Cypher, 300 of them holding `dog` in their names, `create-concept --name "pet dog"` is timed and profiled. Firmware's `dog` is still listed, `moreSimilar` is true, and the review records the time and the hits of each statement beside the same call at the base commit.

## Verification

The new tests fail with the current code. Confirmed on 2026-12-10 at commit 63e230841, the tests alone over the code of 93dc310ae. CC1 to CC22 and X3 pass. CC26 and CC34 pass before the change as well: they guard against a note on any other concept and against matching part of a word. Each other new test fails for the missing flag, note, match, word read or declaration. Lines are cut at 240 characters.

```
  FAIL  CC23 [AC1]: concept.firmware is the address test: false on a concept made, true on firmware's graph and set, false on the instance's own beagle
        property graph is made, and isn't firmware's; got {"outcome":"created"}
  FAIL  CC24 [AC1]: every entry says whether it is firmware's, a whole-name match's too
        sets: every entry has a boolean firmware; got {"concept":"3e2618c0-3a01-4d9b-83f5-8350e7582654","address":"39998:dddddddddddddddddddddddddddddddddddddddddddddddddddddddddddddddd:set","names":{"singular":"set","plural":"sets"},"slug"
  FAIL  CC25 [AC2]: already-exists for a firmware concept has the note, word for word
        graph: the note is the ADR's sentence, character for character; got undefined
  PASS  CC26 [AC2]: already-exists for another concept has no note; created keeps today's
  FAIL  CC27 [AC3]: a concept that is a word of the asked name: property graph lists firmware's property and graph, and not property tree graph
        pg: firmware's property is listed as shares-word; got []
  FAIL  CC28 [AC3]: the asked name a word of the concept's: graph lists concept graph, core nodes graph, property tree graph and property graph
        graph: firmware's concept-graph is listed as shares-word; got []
  FAIL  CC29 [AC3]: the instance's own: show beagle lists beagle, and beagle then lists show beagle
        show: beagle is listed as shares-word; got []
  FAIL  CC30 [AC3]: plurals: beagles club lists beagle, mouse trap lists mouse, and mice catcher lists mouse through mice
        club: beagle, through its plural is listed as shares-word; got []
  FAIL  CC31 [AC3]: another author's: relay lists the other author's nostr relay
        relay: the other author's nostr relay is listed as shares-word; got []
  FAIL  CC32 [AC3, AC4]: a run of words, asked with capitals and two spaces: Old  COFFEE house lists coffee house
        old: coffee house is listed as shares-word; got []
  FAIL  CC33 [AC4]: a hyphen ends a word and case doesn't count: Fast Nostr-Relay lists nostr relay and relay
        fast: the other author's nostr relay is listed as shares-word; got []
  PASS  CC34 [AC4]: whole words only: catalog doesn't list cat, and bea lists no beagle
  FAIL  CC35 [AC4]: stop words: will gets no word matches, last will doesn't list will, and bill of sale lists sale and not of
        bill: sale is listed as shares-word; got []
  FAIL  CC36 [AC6]: two statements, then one header read: C8 as it was, and a word read of at most 201 keys, the instance's own first
        bird: three statements, C8, the word read and one header read; got ["MATCH (h)\n     WHERE (h:ConceptHeader OR h:ListHeader) AND h","MATCH (h:TapestryNode)\n     WHERE h.tapestryKey IN $keys\n   "]
  FAIL  CC37 [AC5, AC6]: the word read's limit: two candidates keep the instance's own, moreSimilar says some were never read, and a bad limit throws before any read
        the word read holds LIMIT 3; got undefined
  FAIL  CC38 [AC5]: each concept once, under the first match: mice lists mouse once, as plural-swap
        mice: mice catcher is listed as shares-word; got [["mouse","plural-swap",null,true]]
  FAIL  CC39 [AC5]: the order and the cap: bird lists the same-name bird, then its own bird bath, then eight other authors' bird feeders by address
        bird: ten entries, moreSimilar; got 1 false
  FAIL  CC40 [AC7, AC8]: the declaration says it, /docs and the list carry it, every answer fits it, and nothing else changes
        similar's match enum is the four, in the order they sort; got ["same-slug","same-name","plural-swap"]

operations: graph create-concept: 25 passed, 16 failed, 0 skipped

  PASS  X3: the agent creates lamp, creates it again, renames it light, and reads its history back, each entry its own
  FAIL  X4: the agent reads the shares-word match, the firmware flag and the note, and the CLI needed no change
        created; firmware's property listed as shares-word, firmware: true; got []
operations: an admin agent makes concepts through the external CLI: 1 passed, 1 failed, 0 skipped
```

With the code (commit b223a141c), on 2026-12-10:

- `node test/operations/graph/create-concept.test.js`: 41 passed, 0 failed.
- `node test/operations/graph/concepts-agent-through-cli.test.js`: 2 passed, 0 failed.
- The suites of AC8's operations, each alone, all passing: update-concept 13, describe-concept 21 (and its CLI suite 2), list-concepts 20 (CLI 1), declare-shared 14, defer-sharing 11, wire-to-shared 20 (shared-concepts CLI 1), delete-concept 57 (CLI 2), delete-node 40 (CLI 1), search 34 (CLI 2).
- `bash scripts/harness-lint.sh`: clean, 0 violations.
- `node test/operations.test.js`: 2278 passed, 0 failed, 20 skipped.

After the review's fixes (commits after b4ee7d2b5), on 2026-12-10: CC36, CC37 and CC43 failed with the tests alone over the code they were written against, CC36 and CC43 on the read's order and CC37 on a limit of 1001 read; CC41, CC42 and CC44 passed there, holding what was already right. With the code: `create-concept.test.js` 46 passed (CC45 added after the first mutation rerun, for N25), `concepts-agent-through-cli.test.js` 2 passed, 0 failed in each. Every edge case above is held by a test but the one with no assistant key, which the operation can't reach.
