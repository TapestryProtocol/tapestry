# ADR 0103: A concept's slug may repeat; create-concept finds a repeat by the address and the slug a concept was made with, and keeps keys apart itself

**Status:** Accepted (the owner ruled on its open questions on 2026-12-10)
**Date:** 2026-12-10
**Story:** `engineering-team/stories/graph-operations-first-slice/103-a-concepts-slug-may-repeat.md`
**Builds on:** ADR graph-operations-first-slice/0016 (Decisions 3 to 9, Amendment 1.2: the names, the addresses, the rule, the lock, the two operations), 0075 (the near matches), 0009 (what a ref names, `ambiguous-ref`), 0018 (Decision 11 and Amendment 4: update-concept's second lock), 0057 (the fifteen rules `rules check-brain` runs), graph-operations-foundation/0004 (guards, and a refusal's `rule`)

## Context

Line numbers were read at staging `13e1a99ae`.

1. **The rule and where it runs.** `src/operations/rules/concept-slug-unique.js` says that no two of this instance's own concepts share a slug or a key. It refuses `slug-in-use` (409) for an update's slug and `key-in-use` (409) for a create's key (`:21-24`, `:33-34`). `graph create-concept` declares it as its guard (`create-concept.js:78`) and `graph update-concept` as its guard for a slug (`update-concept.js:62`). Each runs it a second time after its lock, through `K.recheck` (`_concepts.js:827-835`, called at `create-concept.js:92` and `update-concept.js:76`). ADR 0016 Decisions 5 and 6 built both.
2. **The fifteen don't ask for it.** The firmware's rules are R0 to R11 and three kept entries (`src/operations/brain-rules/index.js`, `FIRMWARE` and `KEPT`). None names a slug. The firmware's engine (`check` in `artifact/engine.js` of the firmware spec) builds every rule from four kinds of triple and the nodes' identifiers; it reads no slug and no key, and its only test on identity is that no two nodes share an identifier. One kept entry reads keys: `word-types-hold-concept-keys` says a node's wordTypes hold the key of each concept whose class thread reaches it. It doesn't say a key belongs to one concept; its code takes each key for one concept's.
3. **What a slug is.** A concept's slug is its header's `slug` tag, else `conceptHeader.oSlugs.singular`, else `toSlugName` of its singular name (`_concepts.js:522-523`). create-concept writes the tag from the name (`:472`). update-concept changes the tag alone; `oSlugs` stays (`update-concept.js:129-133`, ADR 0016 Decision 9).
4. **What an address is.** A concept's header is at `39998:<assistant>:<d>`, and its seven core nodes at `39999:<assistant>:<d>-<suffix>`. `d` is `dtag.headerDTag(name)` (`src/lib/dtag.js:42-45`), and when a node holds any of the eight addresses, the first free nonce, `<d>~1` to `<d>~99` (`K.freeD`, `_concepts.js:808-815`). The slug tag is in no address. An address never changes.
5. **The d-tag and the slug are two derivations.** `dtag.slug` drops accents and turns every run of other characters into a hyphen. `toSlugName` lowercases and turns white space into hyphens, and keeps the rest (`src/lib/conceptNames.js:83-85`). Run at this commit:

   | Name | d-tag | slug | key |
   |---|---|---|---|
   | `tea room` | `tea-room` | `tea-room` | `teaRoom` |
   | `tea-room` | `tea-room` | `tea-room` | `tea-room` |
   | `c` | `c` | `c` | `c` |
   | `c++` | `c` | `c++` | `c++` |
   | `café` | `cafe` | `café` | `café` |
   | `web3` | `web3` | `web3` | `web3` |
   | `web 3` | `web-3` | `web-3` | `web3` |

   So today `c++` after `c` is a second concept at `c~1`: no own concept has its slug or its key, and the plain address is held. `tea-room` after `tea room` is a repeat by slug. `web 3` after `web3` is refused `key-in-use`.
6. **What a key is.** A concept's key is `conceptHeader.oKeys.singular`, else `toKeyName` of its singular name (`_concepts.js:524`). An element's JSON holds one section for each concept, filed under the concept's key (`_elements.js:376-390`). A marked field is the Neo4j property `<key>_<field>` (`_fields.js:146`). wordTypes hold keys. Two own concepts with one key that reach one node would write one section and one property. update-concept takes no key as an input, and its rename keeps the key of a header whose JSON holds `oKeys` (`update-concept.js:36`, ADR 0016 Decision 9). A header whose JSON holds no `oKeys`, such as one an import brought with no `json` tag, has the key of its singular name, so a rename moves it. The made slug of Decision 3 falls back the same way. The review found it: a rename of such a header onto the name `cat` gave it the key the seeded cat holds, with no refusal (Decision 6 now refuses it).
7. **The repeat today.** create-concept answers `already-exists` for an own concept whose slug is the slug the name gives (`create-concept.js:95`). Its `repeatKey` is `['name']`.
8. **Who finds a concept by its slug.** Read through `src/operations`, `src/api`, `clients/cli` and `ui/src`:
   - `graph resolve` (`src/operations/resolve.js:185-190`, statement T) takes a ref of a slug's shape for a slug, a name and a d-tag, and answers every concept it names. It never picks one.
   - `graph describe-concept`, `graph describe-node` and `export nostr` take a ref through `refOf` (`resolve.js:316`), which refuses `ambiguous-ref` with the candidates when more than one counts.
   - create-concept's near matches read headers by the `slug` tag (`_concepts.js:694-697`) and list them.
   - `graph search` and `graph list-concepts` read no slug tag. The import's and the export's `slugs` maps hold the slugs of the nodes a graph's JSON lists, which are built from names and not from the header's `slug` tag (`import/_letters.js:240-245`, `export/_letters.js:495-520`).
   - The firmware's lookups go by address: `installedFirmware.conceptAddress(slug)` and `conceptUuid(slug)` build `39998:<assistant>:<slug>` from a firmware slug (`src/lib/installedFirmware.js:317-324`), and `K.isFirmware` tests the address (`_concepts.js:97`).
   - The external CLI passes inputs through and reads no slug. The Explorer (`ui/src/pages/explorer/`) holds no mention of a slug.
   - Three old routes read the tag. `POST /api/normalize/set-slug` refuses a slug another list header has (`src/api/normalize/index.js:4308-4312`). `POST /api/normalize/skeleton` finds a concept by name and builds the d-tag of each core node it is missing from the slug tag (`:273`, `:371`). `POST /api/property/generate-json-schema` finds a concept by name and builds the schema's wrapper key from the slug tag (`src/api/property/index.js:123-124`). The second and third already go wrong for a concept whose slug update-concept changed, with or without this story.
   - `import nostr` never ran the rule, so a graph can already hold two own concepts with one slug or one key.
9. **The protected paths.** This story changes nothing under `src/operations/rules/`, `src/operations/brain-rules/`, `src/firmware/` or `firmware/`, nor `docs/GRAPH_RULES.md` or `lifecycle/_seed.js`. No test holds that for this story: FL15 in `test/operations/graph/firmware-set-links.test.js` compares story 95's merge with its first parent, and never reads a later branch. The reviewer holds it on the diff, with `git diff --name-only` against staging. The rule's file is the source of a firmware element and of a rulebook entry (`src/firmware/graph-rules.js`), so deleting or editing it changes two of those paths.
10. **The owner's rulings.** On 2026-12-10 the owner ruled three questions this story turns on: a concept's key stays unique among the instance's own concepts, checked by create-concept itself, and only the slug may repeat; a create-concept call repeats an earlier one when an own concept stands at the address its name gives; update-concept checks a slug's shape and nothing more. The same day, with this ADR's first draft and its four open questions before them, the owner ruled each: a repeat also needs the slug the concept was made with to be the slug the name gives (Option B below); update-concept refuses a slug a firmware concept holds; the `key-in-use` message drops its citation of BIBLE §10, and the BIBLE is left for the task that rewrites the rulebook; an own concept that holds the name's key at an address the name doesn't give is refused `key-in-use`.

## Options considered

The rulings are taken as given. The options below are the ones the first draft put to the owner for the repeat, kept here with what each costs, and then what the rulings leave to this ADR: where the key check lives, how a firmware slug is known, and what the lock still has to cover.

### Option A. The address alone, plain or with a nonce

A call repeats when an own concept's header stands at `39998:<assistant>:<d>` for the name's d-tag, plain or with a nonce.

- **It is the first ruling as worded.** The address and the name's d-tag never change, so the test can't be moved by a later write.
- **It keeps today's repeat for names that slug alike:** `tea-room` after `tea room` (ADR 0016 Amendment 3, CC18).
- **It makes one concept of names that give one d-tag and different slugs:** `c++` after `c` answers `already-exists` with `c`, and `differs` names the name. Today that is a second concept.
- **The nonce path** is left for a plain address held by a node that isn't one of the instance's own concepts.

### Option B. The address, and the slug the concept was made with

A call repeats when an own concept stands at one of the name's addresses and its `oSlugs.singular`, which no write changes, is the slug the name gives.

- **It keeps both of today's answers:** `tea-room` repeats `tea room`, and `c++` is made beside `c` at `c~1`.
- **It reads a second value,** with a fallback for a header that has no `oSlugs`.
- **The owner ruled for it** once Option A's cost was put, so `c++` is still made beside `c`.

### Option C. The address, and the key

A call repeats when an own concept stands at one of the name's addresses and holds the key the name gives.

- **It keeps `c++` apart from `c`.**
- **It loses today's repeat:** `tea-room` after `tea room` has another key, so it would be made at `tea-room~1` with the same slug tag, a near-twin that a retry with a hyphen makes.

### Where the key check lives

A guard is a rule under `src/operations/rules/`, and the story adds none there. The check goes in create-concept's `apply`, after the lock, over the own concepts it has just read.

## Decision

**Option B.**

1. **Neither operation runs `concept-slug-unique`.** create-concept and update-concept declare `guards: []`. `K.recheck` and `K.createItems` are removed from `_concepts.js`. The rule's file isn't touched: it stays loaded, `rules list-rules` goes on listing it, and no operation calls it. `K.ownConcepts` stays exported, since the rule's file requires it.
2. **A key stays with one of the instance's own concepts, by create-concept's own check.** When the call is no repeat (Decision 3) and an own concept's key is the key the name gives, create-concept refuses `key-in-use` (409) and changes nothing, wherever that concept stands: at an address the name doesn't give (`web 3` after `web3`, or a header a letter brought under another d-tag), or at one it does give under another slug (`x -y` after `x-y`, which share a d-tag and a key). The message is today's without its citation, built from the holder as the rule builds it: `The key <key>, which elements' JSON is filed under, belongs to <name> (<address>), whose slug is <slug>: two of this instance's concepts can't share a key, and a concept's key never changes. Give the new concept another name.` The words "(BIBLE §10, rule 10)" go, by the owner's ruling: that row of the BIBLE is about slugs, which may now repeat. With several holders, the first by address is named. The refusal is declared in the operation's `refusals` as `K.KEY_IN_USE`, and its answer has no `rule` field, since no rule refused. Another author's key never counts, as today.
3. **A repeat is found by the address and the slug the concept was made with.** The addresses a name gives are `39998:<assistant>:<d>` for `d = dtag.headerDTag(name)`, then `dtag.headerDTag(name, 1)` to `dtag.headerDTag(name, 99)`. A concept's made slug is its header's `conceptHeader.oSlugs.singular`, which no write changes; for a header with no `oSlugs`, it is `toSlugName` of its singular name, which a rename moves (Context 6, Decision 6). The call repeats an earlier one when one of the instance's own concepts (`K.ownConcepts`: a concept header or a list header whose author is the assistant) has its header at one of those addresses and its made slug is the slug the name gives (`oSlugs.singular` of the name). The first such concept, plain address before nonces in order, is answered `already-exists`, untouched, with `differs` as today.
   - `tea-room` after `tea room` is a repeat: one address, one slug. `differs` names the name.
   - `c++` after `c` is not: the concept at `c` was made with the slug `c`. Its key is free, so it is made at `c~1`, as today, and `c++` again finds it there.
   - The `slug` tag plays no part. A concept whose slug update-concept changed is found by the name it was made with, where today that name is refused `key-in-use`.
   - A node at the plain address that isn't an own concept is not a repeat. The concept is then made at the first d-tag whose eight addresses are free (`K.freeD`, unchanged), and the same call again finds it there.
4. **create-concept's steps,** in one transaction:
   1. Clean and check the names and the description. A problem is refused before anything is read (`K.cleanInputs`, unchanged).
   2. Take the concept lock (`K.lock`, unchanged).
   3. Read the instance's own concepts, once.
   4. A repeat (Decision 3) answers `already-exists`.
   5. A key held by an own concept (Decision 2) refuses `key-in-use`.
   6. Otherwise make the concept as today: the firmware's supersets, the free d-tag, the eight nodes, their wiring and memberships, the near matches.

   The slug tag written is still `oSlugs.singular` of the name. Nothing asks whether another concept holds it.
5. **The lock still closes the gap between two calls.** ADR 0016 Decision 6 had the guard run before the lock and the rule again after it. With no guard, every read that decides the call comes after `K.lock`, which Neo4j holds until the transaction ends. The second of two calls waits at the lock, then reads what the first committed. Two calls with one name make one concept. Two calls whose names give one key and different addresses make one concept and one refusal. The order of two refusals changes for one case: on a graph with no concept-header concept, a call that today is refused `key-in-use` by the guard is refused `not-installed` by the lock first. On a graph that has that concept and lacks a superset a new concept joins, step 5 still comes before step 6's reads, so such a call is refused `key-in-use` (SR41).
6. **update-concept checks a slug's shape, and that it isn't firmware's.** The shape is the input's pattern, `^[a-z0-9]+(-[a-z0-9]+)*$`, up to 200 characters, which the declaration's schema refuses as `invalid-input` today. A slug another own concept holds is written, and `slug-in-use` leaves its refusals.
   - **A firmware concept's slug is refused `firmware-slug` (409).** A slug is firmware's when the active firmware names a concept by it: `K.isFirmware('39998:<assistant>:<slug>')`, the test that marks a firmware concept everywhere else, which reads the firmware's own list and not the graph. So the check costs no read, and it holds for a firmware concept the graph doesn't have yet. It runs after the checks on the concept itself (`unknown-concept`, `not-own-concept`, `firmware-concept`), before `name-keyed` (SR33), and only when the slug would change: a concept that already holds a firmware slug, from an import or from before this story, keeps it, and restating it answers `unchanged`. The refusal names the input `slug` and the firmware concept's address, says nothing changed, and is declared in the operation's `refusals` as `K.FIRMWARE_SLUG`.
   - **Why a code of its own and 409.** `firmware-concept` means the concept named is firmware's, and here it isn't; `slug-in-use` would say slugs are unique. The slug is well formed, so it is no `invalid-input`. It conflicts with what this instance holds, as `firmware-concept` and `name-keyed` do, and those are 409.
   - **Why refuse.** A ref by a firmware slug should name firmware's concept and no other of the instance's own: an agent that names `set` or `list` to describe-concept means firmware's, and with a second own concept on the slug that read would refuse `ambiguous-ref`. create-concept makes no such concept either: in firmware v1.0.0 each concept's `oSlugs.singular` is its slug, so a name whose slug is a firmware slug gives that concept's address and is a repeat of it.
   - It keeps both its locks, the concept lock and the concept's own header (ADR 0018 Amendment 4): the first is what every concept write takes first, and taking it out is not this story's.
   - **A rename keeps keys apart.** This follows from the owner's ruling that a key stays unique among the instance's own concepts (Context 10); it is no new ruling. A rename of a header whose JSON holds no `oKeys` moves its key to the new name's (Context 6). When that key differs from the one it holds, update-concept reads the own concepts once, after both its locks, and refuses `key-in-use` (409) when another of them holds it, naming the first by address, with `input: 'name'`. The message has create-concept's shape, ending with what is true of a rename: `… two of this instance's concepts can't share a key, and <name> (<address>) has no key in its JSON, so its key would be the new name's. Nothing changed. Choose another name.` It runs after `name-keyed`, is declared as `K.RENAME_KEY_IN_USE` (the same code and status as `K.KEY_IN_USE`, with its own `when`), and has no `rule`. A header that holds `oKeys`, which every concept create-concept makes does, keeps its key through a rename and reads nothing more, so a rename or a slug change of such a concept still reads no other concept (SR5).
   - **The answer is the concept after the write.** Its `key` and `slug` are those the header gives once written: for a header whose JSON holds no `oKeys` or `oSlugs` and that has no slug tag, the new name's (`K.derivedOf`, the fallbacks `headerOf` uses). The same header's made slug moves with the rename too, so after a rename of `plainhead` to `foohead`, create-concept named `plainhead` no longer repeats it, and named `foohead` is refused `key-in-use` naming it (SR40).
7. **`similar` names an own concept with the slug.** `same-slug` becomes any other concept whose slug is the slug asked for; today it is another author's only, since an own one was always the repeat. Among `same-slug` entries the instance's own come first, then address order, so the cap of ten drops other authors' first, as ADR 0075 Decision 6 orders the word matches. The order of the four matches and the rest of the list are unchanged.
8. **The words.**
   - create-concept's description, third paragraph: safe to repeat by the address the name gives, plain or with a nonce, and the slug the concept was made with; the slug it holds now doesn't count; a name that gives the same address and another slug, such as `c++` beside `c`, is another concept; a key another own concept holds is refused `key-in-use`. Its fourth paragraph says `same-slug` covers the instance's own. The paragraph count and order stay, since other texts cite the fourth by its place.
   - Its `result.description` and `outcome`'s description say "was made with the name" where they say "had the slug".
   - `K.CONCEPT.slug`: a kebab-case handle a ref can name the concept by; two of the instance's concepts may hold one, and a ref then names both.
   - update-concept's second paragraph: a slug is checked for its shape, and a firmware concept's is refused (`firmware-slug`); another concept may hold it; `graph resolve` then lists both and a read that takes one ref refuses `ambiguous-ref`; create-concept doesn't find a concept by its slug.
   - `docs/GRAPH_OPERATIONS_CATALOG.md`, the rows for the two operations: "safe to repeat by the name it was made with", `key-in-use` as create-concept's own, `firmware-slug` for update-concept, no `concept-slug-unique`, no `slug-in-use`, no "BIBLE §10, rule 10".
   - `clients/cli/skill/SKILL.md` promises nothing about slugs at this commit. It gets no new text; a test keeps it from gaining a false one.
9. **What two concepts with one slug changes for each reader.**

   | Reader | Finds a concept by slug | With two own concepts on one slug |
   |---|---|---|
   | `graph resolve` | yes, among other readings | lists both, `ambiguous: true`; it listed one |
   | `graph describe-concept`, `graph describe-node`, `export nostr` (a ref) | through `refOf` | refuses `ambiguous-ref` with both as candidates; by tapestryKey each answers as before |
   | create-concept's `similar` | yes | lists the other as `same-slug` (Decision 7) |
   | create-concept's repeat | no longer | by address and made slug (Decision 3) |
   | `graph search`, `graph list-concepts`, `graph delete-concept`, `graph walk`, the property and element writes | no | unchanged; each takes a tapestryKey or lists |
   | `import nostr`, `export nostr` (the letters) | no | unchanged |
   | firmware lookups, `lifecycle status`, `lifecycle seed-firmware` | no, by address | unchanged; update-concept refuses a firmware slug (Decision 6) |
   | `rules check`, `rules check-brain` | no | unchanged; neither scans slugs |
   | the external CLI, the Explorer | no | unchanged |
   | `POST /api/normalize/set-slug`, `skeleton`, `POST /api/property/generate-json-schema` | read the tag | not changed here (Consequences) |

10. **What isn't in this decision.** The rule's file, the rulebook, the firmware's graph-rule elements, the old routes, and R10's link. BIBLE §10's rule 10, "Concept slugs MUST be locally unique", is left as it is for the task that rewrites the rulebook, by the owner's ruling.

## Consequences

- **What an agent sees change.**

  | Call | Today | After |
  |---|---|---|
  | update-concept with a slug another own concept holds | refused `slug-in-use` | `updated`; both hold it |
  | update-concept with a firmware concept's slug | refused `slug-in-use` | refused `firmware-slug` |
  | update-concept renaming a header whose JSON holds no `oKeys` onto a name whose key another own concept holds (`plainhead` to `cat`) | `updated`, the answer giving the old key; two own concepts then hold `cat` | refused `key-in-use`, naming the holder |
  | update-concept renaming such a header to a free name (`plainhead` to `foohead`) | `updated`, the answer giving the old key and slug | `updated`, the answer giving `foohead` for both, as the header now holds them |
  | create-concept with the name a concept was made with, after its slug was changed (`cat`, whose slug is `feline`) | refused `key-in-use` | `already-exists` with that concept |
  | create-concept with a name whose slug a concept was given later (`feline`) | `already-exists` with `cat` | a new concept `feline`; two concepts hold the slug |
  | create-concept with a name that gives another concept's d-tag and another slug (`c++` after `c`) | a second concept at `c~1` | the same |
  | create-concept with a name that slugs as a concept whose slug was changed (`dog house` after `dog-house` took the slug `kennel`) | a second concept at `dog-house~1` | `already-exists` with `dog-house`, `differs` naming the name |
  | create-concept with a name whose key an own concept holds at an address the name doesn't give (`web 3` after `web3`) | refused `key-in-use`, with `rule` and the citation | refused `key-in-use`, with neither |
  | create-concept with a name whose slug and key an own concept holds at another address (a header a letter brought under another d-tag) | `already-exists` | refused `key-in-use`, naming it |

- **Names that give one d-tag and different slugs stay apart,** as today: `c` and `c++`, `cafe` and `café`. The repeat's test reads the address, which never changes, and `oSlugs.singular`, which no write changes; for a header with no `oSlugs`, the slug of its name stands in, and a rename moves it (Decision 6).
- **A firmware slug stays firmware's among the instance's own concepts.** update-concept refuses one. Another author's concept may hold it, as today, and a point of view decides whether that counts. An own concept that already holds one keeps it; nothing here finds or mends such a concept.
- **`ambiguous-ref` gets more common for a ref by slug.** It lists the candidates, and the tapestryKey is the way through, as for a name two concepts share.
- **A named stopgap: `rules list-rules`.** It goes on answering, from the rulebook and the rule's file, that `concept-slug-unique` refuses with `slug-in-use` and `key-in-use` and that the two operations' guards enforce it. That is false after this story. The task that rewrites the rulebook to the fifteen replaces it; this epic leaves the rulebook alone, by the owner's ruling on the rule files.
- **The message no longer cites the BIBLE.** BIBLE §10's row 10 still reads "Concept slugs MUST be locally unique", which the operations no longer keep. It is left for the task that rewrites the rulebook.
- **The old routes.** `set-slug` goes on refusing a slug in use, so the old route is stricter than the operation that replaces it. `skeleton` builds a missing core node's address from the slug tag, so for a concept that lacks a core node and holds another concept's slug it would write at the other concept's address. It can do that today for a slug that equals another concept's d-tag and no concept's slug, and a concept create-concept made lacks no core node. `generate-json-schema` builds its wrapper key from the slug tag and already disagrees with the concept's key after any slug change. None is changed here: the catalog maps each to the operation that replaces it.
- **Fewer reads.** create-concept reads the own concepts once, where it read them three times (the guard, the rule after the lock, the repeat). update-concept with a slug no longer reads them.
- **A refusal no longer comes before the lock.** A call that will be refused `key-in-use` takes the concept lock first and waits its turn.
- **Firmware reinstall required?** No. No firmware file changes.

## Out of scope

- Any change under `src/operations/rules/`, `src/operations/brain-rules/`, `src/firmware/` or `firmware/`, to `docs/GRAPH_RULES.md` or to `src/operations/catalog/lifecycle/_seed.js`.
- A check or a repair for two own concepts with one key that an import brought.
- The old routes.
- Taking update-concept off the concept lock.
- R10's link, which story 104 adds to create-concept.

## Open questions

None is open. The first draft raised four, and the owner ruled each on 2026-12-10 (Context 10): names that give one d-tag (Decision 3), a firmware concept's slug (Decision 6), the message's citation (Decision 2), and an own concept that holds the key off its name's address (Decision 2).

## Implementation notes

- **`src/operations/catalog/graph/_concepts.js`:** remove `recheck` and `createItems` and their exports. Add `KEY_IN_USE` (`{ code: 'key-in-use', status: 409, when }`), `FIRMWARE_SLUG` (`{ code: 'firmware-slug', status: 409, when }`), `standingAt(own, name, ta, slug)`, which answers the own concept Decision 3 names or null, from the list `ownConcepts` returned, and `keyHolder(own, key)` with the message of Decision 2. `headerOf` answers one more field, `madeSlug`: `oSlugs.singular`, else `toSlugName` of the singular name. In `nearMatches`, `same-slug` drops its `!own` test and the sort puts the instance's own first among `same-slug`. Change `CONCEPT.slug`'s and `SIMILAR`'s descriptions, and the header comment, which names the rule. `freeD`, `lock` and `ownConcepts` don't change. `anyBadInput` goes if nothing else calls it.
- **`src/operations/catalog/graph/create-concept.js`:** `guards: []`; `K.KEY_IN_USE` in `refusals`; `apply` as Decision 4, with one `K.ownConcepts` read after `K.lock`; the header comment; the description's third and fourth paragraphs; `result.description` and `outcome`'s description.
- **`src/operations/catalog/graph/update-concept.js`:** `guards: []`; the `K.recheck` line goes; `K.FIRMWARE_SLUG` joins `refusals`, thrown after the `firmware-concept` check when `newSlug !== h.slug` and the slug is firmware's; the header comment; the description's second paragraph. `slug-in-use` came from the guard, so the list loses it with no edit.
- **After the review (Decision 6, a rename keeps keys apart):** `_concepts.js` adds `derivedOf(json, singular, slugTagValue)`, the fallbacks `headerOf` now calls, `RENAME_KEY_IN_USE`, and `keyHolder`'s options `except` and `ending`. update-concept's `apply` reads the own concepts only when a rename moves the key, and answers the key and slug from `derivedOf`. `K.CONCEPT.key`'s description, update-concept's second paragraph and the catalog's row say so.
- **`docs/GRAPH_OPERATIONS_CATALOG.md`:** the two rows.
- **`test/helpers/graphFake.js`:** `failures.meanwhile` fires today at a statement of `lockNode`'s shape alone. create-concept takes its lock with C1's `SET` and `REMOVE`, which Neo4j also makes wait (the note at `graphFake.js:109-112`). The test designer adds a way for it to fire at a C1 lock statement, so two creates can be run "at once" as story 43 runs a rename beside a property write.
- **ADR 0016** gets Amendment 6 once this ADR is accepted: Decision 5's rule is no longer either operation's guard; Decision 6's second run of the rule is replaced by reads after the lock; Decision 7's step 3 finds the repeat by address and made slug, and its refusals hold `key-in-use` as the operation's own; Decision 9's guard and `slug-in-use` go, and `firmware-slug` comes; Decision 8's `same-slug` takes the instance's own. Its text above the amendment stays.
