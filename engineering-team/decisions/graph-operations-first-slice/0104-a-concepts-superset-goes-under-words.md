# ADR 0104: A concept's superset goes under word's (R10)

**Status:** Accepted under the owner's standing instruction of 2026-12-10; open questions take the design's defaults, listed for his review; question 1 is measured below
**Date:** 2026-12-11
**Story:** `engineering-team/stories/graph-operations-first-slice/104-a-concepts-superset-goes-under-words.md`
**Builds on:** ADR graph-operations-first-slice/0016 (create-concept: Decision 3, the wiring; Decision 6, the concept lock; Amendment 2, the memberships a reinstall leaves), 0017 (delete-concept: what goes with a concept), 0028 (link-set and unlink-set: Decision 6, firmware's prune; Amendment 2, the set's lock), 0101 (the reach; its Out of scope hands this story unlink-set under word's superset), 0102 (Decision 6, a loop through a firmware superset the prune covers), 0103 (create-concept's steps after its lock), 0059 (R1 and word), 0072 (Question 4: a node in two concepts); ADR graph-operations-foundation/0003 (Decisions 3 to 6, the migrations)

## Context

1. **What R10 says.** `src/operations/brain-rules/index.js:61` states it as the firmware's engine does: a node is an instance of ω, the word concept, exactly when the intension of each other concept it is an instance of is a JSON schema. The engine's check (`engine.js:102-107`) runs it only on a graph that holds word. It reads every node, and it fails a node that is in word's class thread and also in the thread of a concept whose intension is no JSON schema, and a node that is in neither.
2. **The link is how the engine keeps R10.** R10 names no link. When the engine builds a graph it puts word's superset over a concept's superset with one π triple, `IS_A_SUPERSET_OF` (`engine.js:136`, `:167`). It does so only for a concept whose intension is an instance of the JSON schema concept (`wordy`, `:138`), and only when word's superset doesn't reach the concept's superset already.
3. **What the engine answers.** Its `check` was run on 2026-12-11 over the specification's own graph (165 nodes, 326 triples, 28 concepts, 18 supersets directly under word's, none outside it, no rule broken) with the cases below added. Each line is the engine's whole answer.

   | Case | The graph | The engine |
   |---|---|---|
   | W1 | a new concept `cat` with a JSON schema, its superset under word's, no element | no rule broken |
   | W2 | the same without the link, no element | no rule broken |
   | W3 | W1 with one element | no rule broken |
   | W4 | W2 with one element | R10 on the element |
   | W5 | W2 with a set under cat's superset and an element in the set | R10 on the element |
   | W6 | cat's superset under pet's only, pet's under word's, an element of cat | no rule broken |
   | W7 | cat's superset under word's and under pet's, an element of cat | no rule broken |
   | W8 | W6 with pet's link to cat's superset taken out | R10 on the element |
   | W9 | a concept deleted whole, with its link from word's superset | no rule broken |
   | W10 | a superset node left behind with the link and no concept | R1, R9 and R10 on that node |
   | W11 | a concept whose intension is no JSON schema, its superset under word's, one element | R10 on the element |
   | W12 | the same concept without the link | no rule broken |
   | W13 | a concept with no intension, no link, one element | R7 on the concept, nothing from R10 |
   | W14 | word's superset under cat's, cat's under word's | no rule broken |
   | W18 | cat's and pet's supersets under each other, only pet's under word's, an element of cat | no rule broken |

4. **What the engine's cases settle.** The link runs from word's superset down to the concept's superset (W3). Reaching counts, through any number of sets (W6, W18). A second way down breaks nothing (W7). A concept with no JSON schema for an intension must stay out from under word (W11, W12). An empty concept breaks nothing either way (W1, W2), so R10 is first broken by a concept's first element.
5. **create-concept today.** It takes the concept lock, the header of the concept-header concept, before it reads (`create-concept.js:88`; ADR 0016 Decision 6, ADR 0103 Decision 5), so two create-concept calls never run at once. It reads the superset of twelve firmware concepts, word among them, and refuses `not-installed` when one is missing (`:117`; `_concepts.js:53`, `:856`). It writes the eight nodes, their wiring and their memberships (`:141-143`). It writes no class-thread link. Its JSON schema node is made an element of the JSON schema concept (`_concepts.js:60`, `MEMBERSHIPS`), so every concept it makes has a JSON schema for an intension.
6. **delete-concept today.** It locks the header, its supersets and its other parts, and deletes the parts with their relationships. A class-thread link that ends at one of its nodes goes with it (`_removal.js:427`), is listed in the answer's `relationships`, and is kept in the change entry. So the link from word's superset would go with the concept as the code stands.
7. **link-set's `firmware-prunes`.** `S.firmwarePrunes` (`_sets.js:444`) walks up from `parent`, takes each superset whose firmware concept's folder has a `manifest.json`, reads every set directly under it, and for each walks up again to see whether the superset is above it through another parent. link-set refuses the link when that finds a pair it didn't find before (`link-set.js:126`, `:142`). Word's folder has a manifest. With word's superset over every concept, two things follow as the code stands. A link that puts cat's superset under pet's is refused, since word's link to cat's becomes redundant. And every link-set below any concept makes one walk for each concept in the graph.
8. **The old install's prune.** `POST /api/firmware/install` deletes a direct link from such a superset to a set it also finds through another set (`src/firmware/install.js:862-888`). After cat goes under pet, a reinstall by that route deletes word's link to cat's superset, which leaves W6. `lifecycle seed-firmware` has no prune, and it leaves a relationship it didn't make between two firmware nodes as it is (`_seed.js:446`, the outcome `others`).
9. **unlink-set today.** It refuses a link firmware's definition makes (`firmware-link`), a peer's claim, and a removal that leaves something held under a node no superset reaches (`unlink-set.js:83-108`). A concept's superset is reached by itself, so it can be taken out from under any parent that isn't firmware's. A link from word's superset to a person's concept is not in firmware's definition. As the code stands unlink-set would take it out, which leaves W4. ADR 0101's Out of scope hands that to this story.
10. **Word in firmware 1.0.0.** The manifest's `sets.words` puts seventeen concepts' supersets under word's (`firmware/versions/v1.0.0/manifest.json`, `existing-sets`). Through them word's reaches 26 of the other 40 firmware concepts. Fourteen are outside it by the manifest: class-thread, dog, dog-breed, graperank, graph-rule, neo4j-property, nostr-event, nostr-event-tag, nostr-user-tag, tag, tag-pinning, tagging-with-specific-tag, web-of-trust and word-wrapper. This was read from the manifest and not from a live install.
11. **How the operations treat word.** `word` is a reserved key (`_elements.js:81`). No operation writes a section under it, takes a node out of it, or judges a node by it as a reason to refuse. The operations still list word among a node's concepts, and the fit readers judge a node against word's schema like any other concept's: a write answers `fits: null, waiting: true` when only `graphContext` is missing (`_schemas.js:347-354`). All of this holds today for an element of any of the seventeen concepts.
12. **Word's schema on an instance the old install set up.** That install's enumeration step writes an allowed list into word's schema: each entry of `word.wordTypes` must be a concept key the install found (story 46, AC3: "a node whose `wordTypes` hold a key the install doesn't know still fails"). A person's concept made after the install has a key the list lacks. Today word's class thread doesn't reach that concept's elements, so nothing judges them by word. Once it does, each of them would read as not fitting word. Firmware's own file for word's schema holds no such list. Whether `lifecycle seed-firmware` leaves one in the graph was not checked, and neither route was tried on a live instance for this ADR.
13. **The migrations.** `lifecycle migrate` runs an entry of `lifecycle/_migrations.js`: `{ name, summary, requires, plan, apply, describe }`. `plan` only reads and answers `{ applied, changes, needsBackup, details }`. Whether a migration is applied is read from the graph each time and never recorded. `lifecycle status` calls every entry's `plan` on each call (`status.js:291`). The job takes a backup first when `needsBackup` is true, and `apply` runs with the graph online (`migrate.js`, `_jobs.js:309-333`). There are two entries, `tapestry-keys` and `event-less-nodes`.
14. **`rules check-brain` doesn't run R10.** It names R10 `not-built` in `notRun` on every call. Building it belongs to another task, and `src/operations/brain-rules/` may not change in this epic.
15. **What may not change.** `src/operations/rules/`, `src/operations/brain-rules/`, `src/firmware/`, `firmware/`, `docs/GRAPH_RULES.md` and `src/operations/catalog/lifecycle/_seed.js`. This design changes none of them. Context 12 is the one place where the full answer may lie in one of them, and it is the first open question.
16. **Line numbers** were read at `d75baaa92`, staging with stories 101, 103 and 105. Story 102 is not on that commit. Its ADR and its build were read in its own worktree, and this ADR is written as if it had merged.

## Options considered

### Which concepts get the link

**Option A. Every concept the instance's assistant wrote,** firmware's fourteen included. It is the nearest to R10. A fresh firmware install would then read as needing the migration on every instance, and the operations would be adding to firmware's class threads, which the set writes leave as firmware's definition makes them (ADR 0028 Decision 6).

**Option B. The instance's own concepts that aren't firmware's and whose intension is a JSON schema.** Firmware's fourteen wait for the firmware that puts them under word. A concept with no JSON schema is left out, as W11 asks.

**Option C. B without the test of the intension.** It is what the breakdown's sentence says, "every own concept". It breaks R10 for a concept an old route left without a JSON schema (W11).

B is chosen. `rules check-brain` already reports what firmware 1.0.0 itself leaves short of a rule, as it finds it (R5 on a fresh install), and R10 will do the same for the fourteen once it is built.

### Whether the migration asks for a direct link

**Option A. Applied when word's superset reaches each such superset,** by any path. This is R10's own reading and the breakdown's. A graph the old install pruned still reads as applied.

**Option B. Applied when each has a direct link.** One read with no walk. A reinstall by the old route would turn it unapplied each time a concept sits under another, with no rule broken.

A is chosen. The migration writes a direct link for each superset word's doesn't reach.

### unlink-set and the link

**Option A. Leave unlink-set as it is.** A caller can take word's link out, and the graph then breaks R10 with the concept's next element. The migration would mend it on a later run.

**Option B. Refuse the removal only when word's superset would no longer reach the concept.** It needs a walk, and the answer then rests on a path through other sets that later calls can cut, the kind of race ADR 0102 needed path locks to close.

**Option C. Refuse word's link to such a concept always, and give the link back when another unlink-set leaves such a superset without one.** Both tests read one link and walk nothing. After any unlink-set that names such a superset as `set`, a direct link from word's superset is in place.

C is chosen. Nobody needs to take that link out by hand: `graph delete-concept` takes it with the concept. C is new behaviour of unlink-set, so it is under Open questions.

### A lock on word's superset

**Option A. Lock it in create-concept and in the migration.** Every concept creation would queue behind it. They queue behind the concept lock already, so it would add nothing there. It would also queue every other write that locks word's superset, and none does today: `graph delete-node` leaves word's header out of its locks for that reason (`delete-node.js:194-198`).

**Option B. No lock on word's superset.** The lock is on the link's lower end, as for every class-thread link (ADR 0028 Amendment 2). create-concept holds the concept lock and makes the lower end itself. unlink-set holds `set`. The migration locks each superset it links.

B is chosen. No write depends on reading the whole list of what sits under word's superset, so there is nothing a lock on it would protect.

## Decision

1. **The link.** One relationship of the class thread's propagation type, `IS_A_SUPERSET_OF` by `K.rel().PROP`, from word's superset to the concept's superset. Word's superset is the superset of the concept at `K.firmwareUuid('word')`. The link has no letter and no node of its own.
2. **The concepts it is for.** A concept is owed the link when its header is the instance's own (its author is the assistant), its address is not a firmware concept's (`K.isFirmware`), and its JSON schema node, the node whose `IS_THE_JSON_SCHEMA_FOR` link ends at the header, is reached by the JSON schema concept's class thread. Word itself is firmware's, so it is never owed one. `_concepts.js` holds the test once, as `owedWordLink(read, supersets)`, which answers which of the superset keys it is given belong to such a concept. unlink-set and the migration both use it.
3. **create-concept writes it.** After the memberships, in the same transaction, it merges the link from `supersets.word` to the new superset, with the `edge` helper it uses for the rest. Every concept it makes is owed one (Context 5), so it runs no test. `K.conceptNodes` names it beside the memberships, as `under: ['word']`. The answer and the change entry keep their shape. The entry's `nodes` are the eight nodes as before, and the link is wiring, which the entry doesn't list.
4. **create-concept's other answers.** A repeat (`already-exists`) writes nothing, as today, and that holds when the concept it answers lacks the link: the migration is what mends an older concept. With no word concept the call is refused `not-installed`, as today. The description gains one sentence: the new concept's superset goes under word's, so each of its elements is also an instance of word.
5. **create-concept's locks.** None is added. The concept lock already puts concept creations one after another. Word's superset is not locked (Options, the last).
6. **delete-concept takes it away, with no change to its code.** The link goes with the superset, is one of the answer's `relationships`, is counted, and is held in the entry's copy of the node. A dry run lists it. It never blocks: a class-thread link that ends at one of the concept's nodes is the concept's place under another, and it goes with the concept. delete-concept locks nothing of word. The story holds this with tests and adds none of its own code here. Its description's sentence on "its place under other concepts" names word's.
7. **link-set leaves word's link in place and doesn't refuse for it.** `S.firmwarePrunes`, when the covered superset is word's, reads only the nodes directly under it that aren't supersets, and tests those as today. A link from word's superset to any superset is never a reason for `firmware-prunes`, whether the link is new or old. So cat's superset goes under pet's, and word's link to cat's stays (W7). The walk no longer grows with the number of concepts (Context 7). A plain set directly under word's superset is judged as before.
8. **A loop through word's superset stays refused.** Story 102's `S.firmwareLoops` is unchanged. Word's superset under a person's superset is now a loop through word's, and link-set refuses it `firmware-prunes`: a reinstall by the old route would otherwise find every concept again through that loop and delete word's link to each (ADR 0102 Context 8). ADR 0102's Consequences said this would hold after this story, and Decision 7 here doesn't weaken it, since the loop test doesn't go through `firmwarePrunes`.
9. **unlink-set refuses word's link to an owed concept.** When `parent` is word's superset and `set` is the superset of an owed concept, the call is refused `word-link` (409) and nothing changes. It comes after `firmware-link` and the peer's claim, before the delete. The words say the link is the one the firmware's R10 asks for, that without it the concept's elements wouldn't be instances of word, and that `graph delete-concept` takes it with the concept. It holds whatever else reaches the set. A repeat of a removal already made answers `already-unlinked` as today.
10. **unlink-set gives the link back.** After its delete and ADR 0101's judging, when `set` is the superset of an owed concept and no link runs to it from word's superset, unlink-set merges one (`S.linkUnder`) and adds a `set-linked` change beside its `set-unlinked`. This is the case of a superset that sat under word's only through the parent it is leaving: one the migration found reached already, or one whose direct link the old install pruned. The result gains `wordLink`, required: `'restored'` then, null otherwise. With no word concept in the graph it writes nothing and answers null. It takes no lock beyond the set's, which it holds. `already-unlinked` answers null and writes nothing.
11. **What unlink-set's two rules leave.** After any `graph unlink-set` that names an owed superset as `set`, a direct link from word's superset is in place. Three ways remain for an owed superset to end up outside word's: the old routes, `import nostr` and the class-thread pull, which write and delete class-thread links without these checks; an unlink-set of a plain set that stood between word's superset and an owed superset whose direct link the old install had pruned; and a concept made before this story. `lifecycle status` shows each as the migration not applied, and a run mends it.
12. **The migration `word-over-concepts`.** A third entry in `_migrations.js`, after the two there, with `requires: ['tapestry-keys']`, since it finds nodes by their keys.
    - **plan** reads word's superset; the owed concepts' supersets, in the instance's own headers (`K.ownConcepts`' match, with the firmware addresses left out in code); and which of those word's superset reaches, by a walk down from word's superset that keeps each node once. It answers `applied` when none is unreached, `changes: { links: <how many> }`, `needsBackup` when there is at least one, and in `details` the count of each kind left out (`firmware`, `no-json-schema`, `no-superset`) and the first twenty unreached concepts by name.
    - **apply** takes the unreached supersets in tapestryKey order, 500 to a transaction. Each transaction locks its supersets as `S.lockNodes` does, reads again which of them word's superset still doesn't reach, and merges the link for those. A superset deleted since the plan matches nothing. Its report gives `linked`, `alreadyReached` (reached by the time its batch ran), the counts left out, and the first twenty linked. `describe` says the same in words.
    - **A second run** finds none unreached and answers `already-applied`, with no backup.
    - **A concept with two supersets** has each one judged alone.
    - It records no change entry, as the other migrations record none. Its report is in the run's file, which `lifecycle status` shows.
13. **The migration with no word concept.** When no concept stands at word's address, or it has no superset, or the instance has no assistant key, `plan` answers `applied: true` with `details.word: null` and a note. This is the engine's gate: R10 asks nothing of a graph without word. `lifecycle migrate` then answers `already-applied`, and its note adds the plan's: the graph has no word concept, the firmware is installed with `lifecycle seed-firmware`, and the migration can be run after that. `migrate.js` gains that one addition, for a plan that has a note. After an install the plan reads the graph again and answers for what it finds.
14. **`lifecycle migrate`'s and `lifecycle status`'s words.** migrate's summary, description and `migration` input name the third migration and say what it does and that it writes links only. `status` lists it with no change to its code.
15. **Story 101's reach is unchanged.** `S.reachedBySuperset` stops at the first node an `IS_THE_CONCEPT_FOR` link ends at. A concept's superset is such a node, so it answers `reached: true` for it without reading its parents, before and after this story. For a set below a concept's superset the walk stops at that superset, one level before word's. So no reach answer changes, no walk gets longer, and story 102's `path` is the same. `S.ancestors`, which walks to the top, now finds word's superset one level above each owed superset. Its callers are link-set's loop read and Decisions 7 and 8.
16. **What each reader sees.** Word's class thread now reaches every element of an owed concept, as it reaches the elements of firmware's seventeen today. No answer changes shape.

    | Reader | For an owed concept and its elements |
    |---|---|
    | `graph describe-concept` | `under` lists word's superset. For word, `sets` lists the concept's superset, and its count of elements takes in the concept's |
    | `graph list-sets` | the row of the concept's superset names word's superset in `inside`. For word, the concept's sets are listed |
    | `graph list-concepts` with `placement` | `reaches-word` with the chain to word, where it read `under-none`. A concept under another reads the shorter chain, as written today |
    | `graph list-elements` for word, `graph search` with word as the concept | the concept's elements are among word's |
    | `graph describe-node`, `graph create-element`, `graph add-to-concept`, `graph move-element`, `graph update-node` | word is among the node's concepts, with word's verdict beside the others. No write refuses for it: word's key is reserved |
    | `graph remove-from-concept` | `left` names word when the removal takes the node out of word's thread too, as it names any concept the node leaves. Word is listed and never a reason to refuse |
    | `graph list-misfits` | each element is judged for word too, over word or over the whole graph. What the verdict is on a real install is Context 12. Its refusal of a superset given as `concept` names word among the concepts to pass |
    | `graph link-set` | `concepts` is as before for a link between two owed concepts, since word reaches both ends |
    | `graph delete-set`, `graph delete-node` | as before: word is left out of what they judge and what they lock |
    | `rules check-brain` | R1 finds what it found: a node only word reaches is `only-word`, and an element of an owed concept has that concept. R5, R6 and R9 read no link from word. The kept `word-types-hold-concept-keys` leaves word's key out. R10 stays `not-built` |
    | `rules check` | `word-types-hold-concept-keys` leaves word's key out, so it finds what it found |
    | `export nostr` | a concept's own export is the same: the scope walks down from its superset. An export of word's concept graph now holds each owed concept's sets and elements, to six levels |
    | the class-thread pull | unchanged: it walks a peer's thread down from a superset |
    | the derive step's cached JSON | a superset's lists its new parent after `cache rebuild`. Word's superset lists each concept's |
    | `lifecycle seed-firmware` | leaves the link as it is. A link from word's superset to a person's superset is outside what it reads. Its three rules find what they found |

17. **How the story is checked without R10 in `rules check-brain`.** The suites get a test helper, `test/helpers/r10.js`, that judges R10's sentence over the fake graph for the nodes it is given: whether word's class thread reaches the node, and whether the thread of some other concept does whose JSON schema node the JSON schema concept doesn't reach. It is a reading of `engine.js:102-107` and is held to Context 3's table, case by case. Each graph a test leaves is judged by it for the nodes the test made. It judges those nodes only, since firmware's own nodes fall short of R10 on 1.0.0 (Context 10). `rules check-brain` is run over the same graphs and must answer as before the link, with R10 in `notRun`. The helper goes when R10 is built.
18. **The words.** create-concept's description (Decision 4). link-set's: a link that leaves word's link to a concept redundant is taken and word's link stays; word's superset under one of the concepts below it is refused. unlink-set's: `word-link`, and `wordLink`. `docs/GRAPH_OPERATIONS_CATALOG.md`'s rows for create-concept, link-set, unlink-set and `lifecycle migrate`. The CLI skill's paragraph on putting one concept under a broader one says word's link stays, and its lifecycle section names the migration. No new or changed text names a task id or a person.
19. **Earlier ADRs.** Once this ADR is accepted, the story adds an Amendment section to ADR 0016 (the wiring gains the link), to ADR 0028 (Decision 6 gains Decision 7 here; unlink-set gains Decisions 9 and 10), to ADR 0101 (its Out of scope line on R10 is closed by Decisions 9 to 11), to ADR 0102 (its consequence on word's superset holds, by Decision 8) and to ADR graph-operations-foundation/0003 (the list gains an entry, and `already-applied` may add the plan's note). Each points here, and the text above each amendment stays.

## Consequences

- **A new concept meets R10 from its first element.** So does an older one after the migration.
- **Every element of a person's concept is now an instance of word,** and each operation that lists a node's concepts lists word. Readers that walk word's class thread walk every owed concept. The build measures what that costs (Measured).
- **Context 12 may turn each such element into a misfit of word** on an instance whose word schema holds the old install's allowed list. Open question 1 holds the merge on that measurement.
- **A concept can still go under another.** link-set takes the link and leaves word's. A reinstall by the old route then prunes word's direct link to the lower concept, which breaks no rule (W6), and unlink-set gives the link back if the lower concept later leaves the upper one.
- **unlink-set has one more refusal and one more thing it may write.** A caller that switches on its codes meets `word-link`. Its answer gains `wordLink`.
- **Firmware's fourteen concepts outside word stay outside,** with their elements, until the firmware puts them under it. Elements a person adds to one of them break R10 as Rover does today. Open question 2.
- **Another author's concept is not covered.** Its elements break R10 by the engine's reading. Open question 5.
- **The migration is not a record.** A graph restored from before it, or changed by an old route, reads as not applied, and `lifecycle status` says it can run. A fresh install reads as applied, since firmware's concepts are left out.
- **`lifecycle status` runs one more plan a call:** a walk down from word's superset over every set it reaches. Measured holds its cost.
- **A stopgap, named.** The test helper of Decision 17 stands in for R10 until `rules check-brain` runs it. The task that builds R10 replaces the helper with the rule.
- **Firmware reinstall required?** No. No firmware file changes.

## Measured

**Question 1, word's verdict on an element of a new concept, by each install route.** Taken on 2026-12-11, before any of the build's code, in the test harness only: the real catalog over `test/helpers/cypherEngine.js` (the graph fake's `engine: 'cypher'`), with lifecycle's system faked, through `test/helpers/seedFirmwareFixtures.js`'s `runSeed`, on firmware/active (1.0.0). No hosted brain, live instance or Neo4j was used. On each install, `graph create-concept` made `lamp`; the link from word's superset to lamp's superset was then added to the graph by hand, as the build will write it, and a copy was left without it; `graph create-element` made Anglepoise in lamp (with a `description`); then `graph describe-node` of Anglepoise, `graph list-misfits` over the whole graph and `graph list-misfits` with word's header as `concept`.

| Install | `word.wordTypes` in word's schema | create-element's `concepts`, word | describe-node, word | list-misfits, whole graph and by word |
|---|---|---|---|---|
| `lifecycle seed-firmware` on an empty graph (`seededState()`) | `items: { type: string }`, no allowed list | `fits: null, waiting: true`, no problem | `fits: true` | Anglepoise not listed |
| the old install, as the harness stands for it (`todayState()`: pass 3b's enum at each destination path, with the harness's stand-in values `concept-header-a`, `concept-header-b`) | `items.enum` of the two stand-ins | `fits: false`, problems at `word.wordTypes.0` and `.1` | `fits: false`, the same two | listed as a misfit of word in both, `element-fits-schema`, `invalid-fields` |
| the old install with the enum the real step writes, every concept header's `oKeys.singular` (41 keys, `word` among them), put into `todayState()`'s word schema by hand | `items.enum` of the 41 firmware keys | `fits: false`, one problem: `word.wordTypes.1` (`lamp`) must be one of the 41 | `fits: false`, the same problem | listed as a misfit of word in both |
| `lifecycle seed-firmware` over the old install (`seededOverTodayState()`) | the old install's enum, kept: first contact keeps the schemas pass 3b filled | `fits: false`, as on the old install | `fits: false` | listed as a misfit of word in both |

Without the link, on every route, Anglepoise's only concept is lamp, it fits, and neither list-misfits names it. create-element answered `created` on every route, with and without the link: word's verdict never stops a write.

So, by the harness: **on an instance the old install set up, and on one where `lifecycle seed-firmware` ran over the old install, every element of a concept under word's superset reads as a misfit of word** in create-element's `concepts`, describe-node and list-misfits, because word's schema there holds an allowed list of `wordTypes` that a person's concept key isn't on. On an instance `lifecycle seed-firmware` set up on an empty graph, word's schema holds no list, and the elements read as fitting. Open question 1 holds the merge on this result. Neither route was run on a live instance; the old install's list is the harness's model of pass 3b (`seedFirmwareFixtures.js`, `todaysGraph`, `withEnumerated`), and the real step's values are what `src/api/normalize/index.js`'s `handleApplyEnumerations` collects from the concept-header concept's elements.

The build measures the rest on Neo4j 5.26 and records it here:

- on a firmware 1.0.0 install by `lifecycle seed-firmware` and on one by `POST /api/firmware/install`: after `graph create-concept` and one `graph create-element`, word's entry in the element's `concepts`, and what `graph list-misfits` over the whole graph answers for it (Context 12);
- the reads and the time of the migration's `plan` on a graph with 1,000 owed concepts and on the large graph of ADR 0059's Measured, and of `lifecycle status` before and after;
- the migration's `apply` over 1,000 concepts: transactions, time, and that one statement holds its locks for the read that follows them;
- `graph link-set` between two owed concepts with 1,000 concepts in the graph: its reads, against the same call on the base;
- `graph list-misfits` over the whole graph and `rules check-brain`, before and after the migration, on the same large graph.

None of these five was taken by the build. It ran no Neo4j container, since the harness answered every question the tests ask; the figures stay open for the owner's review, with Question 1. What the harness gives instead: `graph link-set` of one plain set under another inside an owed concept reads as often with 300 more concepts under word's superset as without (word-link.test.js, WL13), and the migration over 1,205 unreached supersets runs three statements of 500, 500 and 205 (word-over-concepts.test.js, WM11).

## Out of scope

- Any change under `src/operations/rules/`, `src/operations/brain-rules/`, `src/firmware/` or `firmware/`, to `docs/GRAPH_RULES.md` or to `src/operations/catalog/lifecycle/_seed.js`.
- R10 in `rules check-brain`, and a repair for it.
- Firmware's own concepts outside word's superset, and word's schema as an install leaves it.
- Other authors' concepts.
- The old install's prune, the old routes, `import nostr` and the class-thread pull as writers of class-thread links.
- The derive step's cached JSON and `cache rebuild`.

## Open questions

Each is the owner's to rule on, and each has the answer this ADR builds on until he does.

1. **Word's allowed list (Context 12).** On an instance whose word schema holds the old install's list of allowed `wordTypes`, the link may make every element of a person's concept read as not fitting word. The cause is in the install, which this epic may not change, and the other remedy is to have the fit readers set that one problem aside, which is a design choice about what word's schema means. Proposed: the story is built, the build's first step is the measurement on both install routes, and if elements read as misfits of word the story doesn't merge until the owner rules.
2. **Decision 2: firmware's concepts are left out.** Fourteen of firmware 1.0.0's concepts sit outside word's superset and stay there. Proposed: leave them to the firmware. The other choice has the migration link them too, and a fresh install then reads as needing the migration.
3. **Decision 2: a concept with no JSON schema is left out.** The breakdown says the migration links every own concept. The engine breaks R10 for a concept whose intension is no JSON schema once it is under word (W11). Proposed: leave it out and count it in the report.
4. **Decisions 9 and 10: unlink-set.** It refuses word's link to an owed concept (`word-link`), and gives the link back when another removal leaves an owed superset without one (`wordLink`). Proposed: both.
5. **Other authors' concepts.** The breakdown covers own concepts. Proposed: leave the others; R10 in `rules check-brain` will name their elements once it is built.
6. **Decision 13: the migration on a graph with no word concept.** Proposed: it reads as applied, with a note that says why. The other choice refuses `not-installed`.
7. **Decision 12: the backup.** The migration only adds links, and the migrations' rule takes a backup, with the graph offline for that while, whenever data will change. Proposed: keep the rule.

## Implementation notes

- **`src/operations/catalog/graph/_concepts.js`:** `conceptNodes` returns `under: ['word']`; `owedWordLink(read, supersets)`, one read that takes superset keys and returns those of owed concepts; the header comment's list.
- **`src/operations/catalog/graph/create-concept.js`:** one `edge(supersets.word, K.rel().PROP, keys.superset)` after the memberships; the description's sentence.
- **`src/operations/catalog/graph/_sets.js`:** `firmwarePrunes` reads, for word's superset, its direct children that aren't supersets (a read of its own, so the rows don't grow with the concepts); a `wordSuperset(read)` that answers the key or null; the header comment.
- **`src/operations/catalog/graph/unlink-set.js`:** `WORD_LINK` in its refusals, tested after the peer's claim; Decision 10 after the judging; `wordLink` in the result schema, required and nullable; the description.
- **`src/operations/catalog/graph/link-set.js`:** the description, and `FIRMWARE_PRUNES`' `when`.
- **`src/operations/catalog/graph/delete-concept.js`:** the description's sentence only.
- **`src/operations/catalog/lifecycle/_migrations.js`:** the entry `word-over-concepts` with `planWord`, `applyWord` and `describeWord`. It takes the relationship types from `K.rel()` and word's address from `K.firmwareUuid`, which answer from the kernel table in a job that loaded no snapshot. Nothing is required at load.
- **`src/operations/catalog/lifecycle/migrate.js`:** the words, and the plan's note on `already-applied`.
- **`docs/GRAPH_OPERATIONS_CATALOG.md`, `clients/cli/skill/SKILL.md`:** Decision 18.
- **Not checked.** Whether one statement run through `system.cypher` can lock, read again and merge as Decision 12 asks, or the migration needs a transaction of several statements from `_system.js`. Whether `graphFake.js` and `cypherEngine.js` run the walk down from word's superset in the form the plan uses. Whether the lifecycle suites' fake of `system` can stand for a concept deleted between the plan and a batch. The test designer and the builder add what is missing and say so in the plan and in the story's Notes.
