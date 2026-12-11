# Story 118: No brain rule gives a way on for a firmware set-link node on a fresh install

**Status:** Done
**Created:** 2026-12-10
**Type:** Measurement, with tests that hold it

## Background

Story 95 (ADR graph-operations-first-slice/0095) made `graph describe-node` and `graph list-misfits` count the 22 nodes firmware v1.0.0 installs for its sets' links as firmware's own, with `K.isFirmwareOwn` (`src/operations/catalog/graph/_concepts.js:188`). This story calls each of them a set-link node, as ADR 0095 does: it is a relationship letter with `nodeFrom`, `nodeTo` and `relationshipType` tags, an element of `relationship`'s superset, with no JSON, at a random address, carrying the install's record.

Seven readers under `src/operations/brain-rules/` choose a finding's way on with `K.isFirmwareNode(address)`, which looks the address up in the target's list and doesn't see a set-link node:

1. `r1.js:70`, R1's `wayOf`;
2. `r3.js:35`, R3's;
3. `r5.js:61`, R5's;
4. `r6.js:39`, R6's;
5. `_sorts.js:90`, the `wayOf` R4, R7 and R9 share;
6. `enumerated-value-allowed.js:185`, `byNode`;
7. `tapestry-link-names-a-node.js:191`, its `wayOf`.

Each is called only for a finding, with the finding's node. ADR 0095's Consequences read from the code that on a fresh install none of them is handed a set-link node, and its open question 2 left the readers to a story of their own, since `rules check-brain` had never been run on an install. This story runs it.

## User-facing description

As the owner or an agent reading `rules check-brain` on a newly installed brain, I want to know that no finding sends me to mend one of firmware's own set-link nodes the way I mend my own, and the team wants a test that fails if a later change makes one reach a reader.

## Acceptance criteria

- [x] **AC1: Measured on an install.** `rules check-brain` has run over the whole graph of a fresh install of firmware v1.0.0, made by `lifecycle seed-firmware` on a throwaway stock `neo4j:5.26` container, and section Measured gives the commands and, for each rule, whether its items take in a set-link node, what it answers for them, and whether any finding names one.
- [x] **AC2: The answer is recorded.** The story says which rules read a set-link node and that none of the seven readers is handed one, so none needs `K.isFirmwareOwn`.
- [x] **AC3: A test holds that none is reached.** A stack-free suite runs `rules check-brain` over the graph a first `lifecycle seed-firmware` run leaves, page by page, with `K.isFirmwareNode` wrapped to record each address a reader asks about, and holds that no finding names a set-link node and no reader asks about one. It also holds that each reader whose rule found something asked, from its own file, about one of its findings' nodes, so it can't pass by never being called or by a reader that stops asking (review 118, finding 2).
- [x] **AC4: What each rule reads is held.** The same suite holds, rule by rule, which rules list the set-link nodes among their items (R1, `tapestry-link-names-a-node` and `word-types-hold-concept-keys`), that each finds nothing on them, and that the other rules that run list none.
- [x] **AC5: The test would see a reached node.** With one set-link node's `HAS_ELEMENT` link taken out, R1 names it and its way on asks the wrapped mark about its address.
- [x] **AC6: No reader changes.** Nothing under `src/` changes, and nothing under `src/operations/rules/`, `src/firmware/`, `firmware/`, `docs/GRAPH_RULES.md` or `src/operations/catalog/lifecycle/_seed.js`.
- [x] **AC7: The measurement runs again.** The script that made section Measured's figures is in the repo, runs only against the container the measuring scripts start, and refuses a graph that isn't empty.

## Decisions

**No reader moves to `K.isFirmwareOwn`.** On a fresh install no finding names a set-link node, so no way on is chosen for one (Measured). Moving the seven would add columns to each judging read for nodes no finding names today: the two record properties ADR 0095's open question 2 counts, and whether the node is a relationship letter, which `K.isFirmwareOwn` also takes and WG1 reads as a third.

**The damaged graph stays as ADR 0095 described it.** A set-link node can reach a reader only on a graph changed since the install: its `HAS_ELEMENT` link gone (R1), a second sort given it (R4), JSON given it (the two JSON rules), a class-thread link started at it (R3, R5, R6, R7, R9). BS5 builds the first and confirms the reading: R1 answers `no-concept` and gives the way on for the instance's own node, "Add it to a concept (graph add-to-concept)", where firmware's own would name `lifecycle seed-firmware`. The same holds for the other paths, read from the code and not run. That is ADR 0095's open question 2 as it stands, now with the fresh install measured.

**A Decisions section, no ADR.** Nothing is chosen between: the story records a measurement and the tests that hold it.

**The script lives beside the list-misfits measuring scripts.** `scripts/measure/check-brain/fresh-install.js` uses `scripts/measure/list-misfits/env.js` and that folder's `container.sh`, so it never builds the Tapestry image and never touches a running instance.

## Measured

On 2026-12-10, at this branch's base, staging `35e6e8b03`, with no change under `src/`.

**On Neo4j.** A throwaway stock `neo4j:5.26` container (5.26.35), started on a port of its own with a name of its own:

```bash
MEASURE_CONTAINER=<name> MEASURE_PORT=<port> bash scripts/measure/list-misfits/container.sh start
MEASURE_PORT=<port> MEASURE_DIR=<scratch folder> node scripts/measure/check-brain/fresh-install.js
MEASURE_CONTAINER=<name> bash scripts/measure/list-misfits/container.sh stop
```

The script applies the schema as `setup.js` does, runs `lifecycle seed-firmware` once on the empty graph, then runs `rules check-brain` with `scope` graph at `limit` 200 to its last page, and then each rule's own scan over the whole graph, judging the set-link nodes among its items with the rule's own `violations`.

- The install: 460 nodes added, none changed, kept or blocked; 3,245 nodes and 3,714 links in the graph; the install's own rules check found nothing.
- Set-link nodes: 22, found by their three tags. `K.isFirmwareSetLink` marks all 22 and `K.isFirmwareNode` none.
- `rules check-brain`: 13 rules ran, R10 and R11 `not-built`; `judged` 1,769, `found` 9; `notJudged` R1 `placeholder` 6 and `word-types-hold-concept-keys` `no-json` 44; `complete` false. All nine findings are R5's `superset-not-in-superset-concept`, about firmware supersets, and none names a set-link node.
- It ran twice, each time on a new container, with the same figures. The first took one call. The second took four, the first three stopped `time-limit`, on a machine with a load average near 70; the totals of the last page were the same.

| Rule | Items | Set-link nodes among them | What it answers for them |
|---|---|---|---|
| R0 | 2 (no nodes) | 0 | |
| R1 | 461 | 22 | each holds: `relationship`'s class thread reaches it |
| R2 | 14 (types) | 0 | |
| R3 | 41 | 0 | |
| R4 | 96 | 0 | |
| R5 | 82 | 0 | |
| R6 | 43 | 0 | |
| R7 | 82 | 0 | |
| R8 | 1 (a type) | 0 | |
| R9 | 63 | 0 | |
| tapestry-link-names-a-node | 467 | 22 | each holds: no JSON, so no link |
| enumerated-value-allowed | 0 | 0 | |
| word-types-hold-concept-keys | 461 | 22 | each unjudged, `no-json` (22 of its 44) |

So three rules read a set-link node, and none finds anything on one. Of the seven readers, R1's and `tapestry-link-names-a-node`'s judge the 22 and hold, so their way on is never chosen for one; the other five readers' rules don't list one. `word-types-hold-concept-keys` isn't one of the seven here: its copy under `src/operations/rules/` asks `isFirmwareNode` only after the `no-json` answer these nodes get.

**In the suites' harness.** The same install in `test/helpers/seedFirmwareFixtures.js`'s `runSeed`, over the cypher engine, gives the same answer, the same items for every rule but R2, and `judged` 1,768. On Neo4j `db.relationshipTypes()` lists `TAGS`, which no link has, so R2 has one item more there, and it holds. `node test/operations/rules/check-brain-set-links.test.js` runs it.

The container was removed after the run (`docker ps -a --filter name=<name>` lists nothing).

## Out of scope

- Moving any reader to `K.isFirmwareOwn`, for the damaged graphs above (ADR 0095 open question 2).
- Whether `graph delete-node` and `graph update-node` refuse a set-link node (ADR 0095 open question 3).
- R5's nine findings on a fresh install, which R5's way on and the ledger row `2026-12-08-install-leaves-supersets-outside-sigma` already name.
- An instance installed before `lifecycle seed-firmware` wrote records, whose set-link nodes carry none.

## Linked artifacts

- Test plan: `engineering-team/stories/graph-operations-first-slice/118-brain-rules-and-firmware-set-links.test-plan.md`
- Suite: `test/operations/rules/check-brain-set-links.test.js`
- Script: `scripts/measure/check-brain/fresh-install.js`
- Review: `engineering-team/reviews/graph-operations-first-slice/118-brain-rules-and-firmware-set-links.md`
- Builds on: story 95 and ADR `engineering-team/decisions/graph-operations-first-slice/0095-firmware-set-links-are-firmwares.md` (Consequences, open question 2); the measuring scripts of ADR graph-operations-first-slice/0091 Decision 6.
