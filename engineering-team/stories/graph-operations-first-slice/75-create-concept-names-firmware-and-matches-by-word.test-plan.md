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
| `list` | `GET /api/tapestry/operations`, an admin calling | |

A child process, as CC17's is, loads `_concepts.js` and calls `nearMatches` over the same seed with a `read` that records each statement, for CC36 and CC37.

## Coverage map

| Criterion | Tests |
|---|---|
| AC1 | **CC23** `concept.firmware`: `false` on `pg` (created); `true` on `graph` and on `set` (already-exists, firmware's); `false` on `beagle` (already-exists, the instance's own). It is a boolean in every answer of the run. **CC24** an entry's `firmware`: every entry of every answer has a boolean `firmware`; in `pg`'s answer `property` and `graph` are `true` with `own: true`; in `show`'s answer `beagle` is `false` with `own: true`; in `relay`'s answer the other author's `nostr relay` is `false` with `own: false`; in `sets`'s answer `set` is `plural-swap` with `firmware: true`, so the flag is on a whole-name match too |
| AC2 | **CC25** `graph`'s answer: `outcome` is `already-exists`, `change` is null, and `note` equals the sentence of AC2 character for character; it holds `firmware-concept` and `"Before you make a concept"`. `set`'s answer has the same note. **CC26** `beagle`'s answer has no `note` key; `pg`'s `note` is today's, the one CC1 reads |
| AC3 | **CC27** `pg`: `similar` holds `property` and `graph`, each `match: shares-word`, by key; it doesn't hold `property tree graph`, whose words are no run of the asked two. **CC28** `graph`: `similar` holds `concept graph`, `core nodes graph`, `property tree graph` and the `property graph` just made, each `shares-word`; the first three `firmware: true`, the last `false`. **CC29** the instance's own, ADR 0072's "show dog" case held with `beagle`: `show` lists `beagle` as `shares-word`; `beagle` then lists `show beagle` as `shares-word`. **CC30** plurals: `club` lists `beagle` through its plural; `trap` lists `mouse` through its singular and `trap2` through its plural `mice`. **CC31** another author's: `relay` lists the other author's `nostr relay` as `shares-word`. **CC32** a run of words: `old` lists `coffee house` as `shares-word` |
| AC4 | **CC32** `old`, asked with capitals and two spaces, still lists `coffee house`. **CC33** `fast` lists the other author's `nostr relay` and the `relay` made before it: the hyphen ends a word and case doesn't count. **CC34** whole words only: `catalog`'s `similar` doesn't hold `cat`; `bea`'s doesn't hold `beagle`, `beagles club` or `show beagle`. **CC35** stop words: `will`'s `similar` holds no `shares-word` entry, though `living will` is there and its plural ends in `wills`; `last`'s doesn't hold the `will` just made, by its singular or by its plural `wills`; `bill`'s holds `sale` as `shares-word` and doesn't hold the header named `of` |
| AC5 | **CC38** one match each: in `mice`'s answer `mouse` is listed once, as `plural-swap`; in every answer of the run no concept is listed twice, and no entry's `match` is outside the four. **CC39** the cap: `bird`'s answer has ten entries and `moreSimilar: true`; the first is the instance's `bird` with the slug `avian`, `same-name`; the second is `bird bath`, `shares-word` and `own: true`; the other eight are `bird feeder` headers, `shares-word` and `own: false`, in address order. Every `same-slug`, `same-name` and `plural-swap` entry of every answer comes before every `shares-word` entry. CC7's widget case still answers ten `same-slug` entries |
| AC6 | **CC36** the child calls `nearMatches` for `bird`: two statements, then one `headersByKey` read. The first is C8, its text equal to the text it has at the base commit, `LIMIT 500` included. The second holds `LIMIT 201`, `ORDER BY own DESC, key`, and `$words` equal to `['bird', 'birds']`. Called for `will`, it sends C8 and no second statement. Called for `bill of sale`, `$words` holds `bill`, `sale` and `sales` and no `of`. **CC37** the child calls `nearMatches` for `bird` with `wordCandidates: 2`: the second statement holds `LIMIT 3`; the two candidates kept are the instance's own, so the answer holds the `same-name` `bird`, then `bird bath`, and no `bird feeder`; `moreSimilar` is `true` though two are listed. With `wordCandidates: 0` or `1.5` it throws before it reads |
| AC7 | **CC40** from `list`: the result schema's `similar.items.properties.match.enum` equals `['same-slug', 'same-name', 'plural-swap', 'shares-word']`; `similar.items.required` and `concept.required` hold `firmware`; the description holds `shares-word`, `pet dog` and `firmware`; `note`'s description names both outcomes; `moreSimilar`'s names `graph search`. A child process reads /docs for the route: the same enum and both `firmware` properties. Every answer of the run validates against the declared result. `docs/GRAPH_OPERATIONS_CATALOG.md`'s row for `create-concept` holds "shares a word" and "firmware's". **X4** the agent, through the external CLI with an admin's own key, runs `graph create-concept --name "property graph"` and reads `property` in `similar` with `match: shares-word` and `firmware: true`; it runs `graph create-concept --name graph` and reads `already-exists`, `concept.firmware: true` and the note; `clients/cli` holds no `shares-word` and no `FIRMWARE_NOTE` |
| AC8 | **CC40** `require('_concepts').CONCEPT.properties` has no `firmware`; `MAX_SIMILAR` is 10. `pg`'s change entry is one `concept-created` naming eight nodes, as CC1's is, and `graph`'s `change` is null. The spy of CC15 holds over this run too: nothing signed. update-concept's, describe-concept's, list-concepts', the sharing writes' and the delete operations' own suites pass unchanged |

## Edge cases

- [ ] An asked name whose plural is given and shares no word with its singular (`mice catcher` with `plural: 'mouse catchers'`): both forms' words are matched.
- [ ] A header with an empty `names` value: it has no words and is never a word match.
- [ ] A header whose `name` is null: the second statement doesn't throw on it. CC36's child runs it over a seed with one.
- [ ] No assistant key: `$ta` is null, every candidate's `own` is false, and the read still answers.
- [ ] The concept made or returned is never in its own `similar`, by whole name or by word.

## Test infrastructure

- Test framework: Node's built-in runner through `test/helpers/graphOpsSuite.js`, as the suite uses today.
- Fakes: ADR 0075's Decision 8 expects `graphFake.js` and `pathCypherFake.js` to run the second statement as they are. If either refuses part of it, the fake is extended here, in Phase 3, and this section says what was added.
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

The new tests fail with the current code. Confirmed on <DATE> at commit <hash>:

```
<paste the failing test output here>
```
