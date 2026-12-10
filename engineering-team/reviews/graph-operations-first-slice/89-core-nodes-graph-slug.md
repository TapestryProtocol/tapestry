# Review: Story 89, a core nodes graph holds the slug its concept's schema requires

**Reviewer:** a Claude agent acting as Reviewer. It wrote none of the diff.
**Date:** 2026-12-10
**Diff:** `git diff origin/staging...f681eee7c` (the story's four commits: six files, 744 lines added, 1 removed).

## Quality gates

- [ ] `npm test`: not run here. The pull request's CI runs it.
- [x] `test/operations/graph/core-nodes-graph-slug.test.js`: 12 passed, 0 failed. `create-concept.test.js`: 46 passed. `seed-firmware-oracles.test.js`: 8 passed.
- [x] The other suites the ADR names, each run once on a copy of the tree: `seed-firmware-target` 34, `seed-firmware-plan` 9, `seed-firmware` 40, `list-misfits-whole-graph` 33, `update-concept` 13. All passed.
- [x] `scripts/harness-lint.sh`: clean, 0 violations.
- [x] The reviewer read the whole diff, the story, its test plan, ADR 0089, `conceptNodes` and `renameRows` in `_concepts.js`, the three handlers and `regenerateJson` in `src/api/normalize/index.js`, `src/firmware/target.js:292` to `:315`, and firmware's schema for `core nodes graph`.
- [x] 56 mutation runs on six copies of the tree in a scratch folder, each file put back from the worktree after its run. Section Mutations lists them. The worktree was never changed: `git status` shows this file alone.
- [x] Three probes outside the suites, in the suites' harness (`runSeed` over the cypher engine). They are named where they are used.
- [ ] Nothing was run against Neo4j or a live instance.

## Spec and ADR adherence

- [x] **Done-when.** CS2 installs firmware from the repository's files, makes `widget maker` with `graph create-concept`, and reads `graph list-misfits` with `core nodes graph` as `concept` and with none. Neither names the new core nodes graph. With the two source files put back to the commit before the story, CS2 fails on that node with "`coreNodesGraph.slug` is required".
- [x] **AC1, AC2.** `_concepts.js:395` writes `slug: slugOf.coreNodesGraph`, the same text as `word.slug` (`:363`) and as the node's own entry in `graph.nodes` (`:378`). CS3 holds the three keys and no other, and the old `description` and `constituents` by literal values. C07, C08, C10 and C11 are killed by CS3.
- [x] **AC3, the rename.** `renameRows` builds the old and the new nodes with the concept's own slugs (`_concepts.js:823` to `:827`), so `diffPaths` finds no difference at `coreNodesGraph.slug` and the write leaves it. CS4 holds it. R01 (the new build takes the new names' slugs) and R04 (the rename writes the section without the slug) are killed by CS4. `update-concept.test.js` kills R01 and passes R04, so CS4 is the one test that holds the section through a rename.
- [x] **AC4, firmware's target.** `src/firmware/target.js:298` is the one call, and nothing after it in `target.js` touches the section. CS5 reads each of the 41 nodes after a real install. C05, C19, C20, C21 and C22 (the key written for some callers only) are killed.
- [x] **AC5, the old routes.** `handleCreateConcept` holds the key in the object it signs twice (`index.js:1658`, signed at `:1681` and `:1704`). CS6 reads both versions. With `conceptNodes` changed alone the eight oracle tests fail, as the ADR says: CC2, ST2, ST4, SP3, SP5, SF3, SF22, SF23, and no other test of those five suites. With the route changed too they pass as written.
- [ ] **AC5, the other two handlers.** The key is there (`index.js:643`, `:1025`) with the right value. No test runs either handler (finding 1).
- [x] **AC6.** CS8: 41 `changed`, 419 `unchanged`, one change entry, no rules check finding, then 460 `unchanged`. CS9: 40 `changed` and 1 `kept` with `parts` and `fromSource` both `["json"]`, until `take` names it. CS10: `changedSince` 0 before the run. The helper that builds BEFORE fails its own assertion if it strips fewer than 41 (H15) and fails CS8 if it leaves the records alone (H14).
- [x] **AC7.** CS11: the 41 `kept` with `noRecord` beside first contact's own, then `takeAll` writes each. H16 (FIRST built with the slug left in) fails CS11.
- [x] **AC8, Measured.** Every figure was reproduced (section Figures). Two sentences of the ADR don't match what was measured (findings 3 and 4), and one promises a note that doesn't exist (finding 2).
- [x] **AC9.** `git diff --stat origin/staging...HEAD` over `src/firmware`, `firmware`, `src/operations/rules`, `docs/GRAPH_RULES.md` and `src/operations/catalog/lifecycle/_seed.js` is empty. Under `test/` the diff adds the one suite and edits nothing.
- [x] **Public-repo hygiene.** No person's name, task id or private path in the added lines or in the four commit messages. The ADR says "the person chose A".

## Is anything else that writes the section missed

`src/` was searched for `coreNodesGraph`, `core-nodes-graph`, `for-the-concept-of` and `the set of core nodes`. Four places build the section, and the story changes all four: `conceptNodes` and the three handlers. `conceptNodes` has three callers (`create-concept.js:116`, `_concepts.js:825`, `target.js:298`). The other hits read a role name or a suffix (`_removal.js`, `describe-node.js`, `_elements.js`, `_memberships.js`, `install.js`) and build no JSON. Nothing under `ui/`, `bin/`, `scripts/` or `clients/` builds one.

`export nostr` and `import nostr` were read, not run. A letter is given the json tag the node holds (`export/_letters.js:149`, `:373`), and the import stores the tags it is given. Neither rebuilds the section, so a core nodes graph made after this story goes out and comes back with its slug, and one made before goes out and comes back without. `graph delete-concept` reads no key of the section.

## Figures

Each was run again by the reviewer in the suites' harness, on the story's tree and on a copy with `_concepts.js` and `src/api/normalize/index.js` from the commit before the story.

| | Before the story | With the story | Held by |
|---|---|---|---|
| `core nodes graph` as `concept`: `judged` / `misfits` | 42 / 42 | 42 / 0 | CS2 holds `judged` 42 and that widget maker's node isn't named |
| top level: `judged` / `misfits` | 9 / 1 | 9 / 0 | CS2 holds `misfits` 0 |
| `firmware.judged` / `firmware.misfits` | 416 / 51 | 416 / 10 | no test, by the plan's choice; the run is recorded in Measured |
| firmware's misfits under `core nodes graph` | 41 | 0 | CS5 |
| the other four concepts | 4, 2, 2, 2 | 4, 2, 2, 2 | no test; recorded |
| an installed instance's next run | 460 `unchanged` | 41 `changed`, 419 `unchanged` | CS8, from the firmware's own counts |
| first contact, the old install's graph unedited | 453 / 7 | 412 / 48 | CS11 holds 41 more than `keptOnFirstContact`; 412 and 48 are recorded |

The old install run from this tree's source, with the slug it now signs, meets `seed-firmware` at 453 `unchanged` and 7 `kept`. So the 41 more are only for an instance the old install made before this story, as Decision 4 says.

## Findings

### Blocking

None. The slug is right in every path that was run, and no test passes for the wrong reason.

### Non-blocking

1. **Medium. No test runs `handleNormalizeSkeleton` or `handleNormalizeJson`, and CS7 can't see what they sign.** `test/operations/graph/core-nodes-graph-slug.test.js:327`. CS7 matches the first key of the section in each handler's source. N19 deletes the key from `coreGraphWord` one line before the skeleton handler signs it, and N20 deletes it from `graphJson` before `regenerateJson`. Both leave every suite green, with the node signed without its slug. N10 moves `word.slug` away from the section's slug in `handleNormalizeJson` and survives too. The same test fails on two changes that sign the same JSON: N09 (the key after `description`) and N17 (the value built with `+`). Decision 4 gives one reason for the `handleNormalizeJson` line, that left alone it would take the slug off a lettered concept, and no test runs that case. Fix: a sandbox for the two handlers, as `todaysCreateConcept.js` has for `handleCreateConcept`. For the skeleton handler, a concept that lacks its core nodes graph: the JSON signed last has `coreNodesGraph.slug` equal to `word.slug` and fits firmware's schema by `problemsOf`. For `handleNormalizeJson`, a core nodes graph that holds the slug: the JSON it signs over it still holds it. CS7 can then go, or stay as the cheap first check.

2. **Low. Decision 5 promises a release note that isn't written.** ADR 0089, line 88: "The story's release note says it." The diff has no such note, and the repository has no release notes. This is the only place an operator of an old-route instance would learn why 41 more nodes are `kept` on first contact and that `takeAll` or `take` is the remedy. Fix: write those sentences where an operator reads, the pull request's description and the `seed-firmware` row of `docs/GRAPH_OPERATIONS_CATALOG.md` or `OPERATIONS.md`, and have the ADR name the place.

3. **Low. Decision 5's first-contact numbers are a test fixture's.** ADR 0089, line 88: "41 more beside the nine first contact keeps today (410 `unchanged`, 50 `kept`)". Nine is SF22's fixture, which adds two hand edits to the old install's graph (`seed-firmware.test.js:595`). An old install nobody edited keeps 7, and with the story 48, with 412 `unchanged`. The reviewer's probe gives the same. Measured says so in its last table. Decision 5 is what a reader takes the consequence from. Fix: "41 more beside the seven first contact keeps today (412 `unchanged`, 48 `kept`)", with the fixture's nine left to Measured.

4. **Low. The Implementation notes say the oracle compares by value. CC2 and ST2 compare the tag's text.** ADR 0089, line 165. C25 puts the key last in `conceptNodes`' section with the same value: CC2 fails ("coreNodesGraph's json tag is the route's text exactly") and ST2 fails. So the key's place is held, and it has to be first in the builder and in `handleCreateConcept` alike. Fix: the sentence says that CC2 and ST2 compare the json tag as text, so the key is first in both.

5. **Low. CS1's second set of arguments doesn't differ from the first where the target's do.** `core-nodes-graph-slug.test.js:88`. The test passes `coreD` equal to `d` (both `coffee-house`) and `description: null`. `target.js:298` passes a `d` that can differ from `coreD`, and the header file's description. C19 (the key only when the concept has no description) and C20 (only when `coreD` is `d`) pass CS1 and CS3. CS5, CS8, CS9 and CS11 kill both, 20 seconds later and through a full install. Fix: `d: 'coffee-shop'` beside `coreD: 'coffee-house'`, and a description, so the fast test covers the caller its name gives.

6. **Low. CS8 pins the firmware's version as a literal.** `core-nodes-graph-slug.test.js:348`: `d.version === '1.0.0'`. Every other count in the suite follows `F.census()`, and the header comment says the schema is never written into the suite. A firmware 1.0.1 fails CS8 with nothing of this story broken. Fix: compare with `fresh().seeded.version`, as the next clause compares the source digest.

7. **Low. CS6 doesn't hold the route's section to its three keys, and copies the helper's sandbox.** `core-nodes-graph-slug.test.js:210` and `:315`. N14 adds `name` to the section in `handleCreateConcept`: CS6 passes, and CC2 is what fails. That is enough to hold it, and it sits in another suite. `routeVersions` rebuilds `todaysCreateConcept.js`'s sandbox context by hand to keep the first signing, so a new dependency of the route has to be added in two places. Fix: CS6 checks the section's keys as CS3 does. A later story can give the helper an option that returns every version.

### Left

1. `handleNormalizeJson` takes the plural from the header's `names` tag (`index.js:872`), so on a concept that `graph update-concept` renamed it would write `word.slug` and the section's slug from the new plural. That is older than this story for `word.slug`, and the two stay equal. The handler matches `NostrEvent` headers only (`:841`), so it never reaches a node `seed-firmware` installed.
2. The ADR's line numbers for the two source files are the lines before the change: `_concepts.js:392` is now `:394`, and `index.js:642`, `:1023` and `:1655` are `:642`, `:1024` and `:1657`.
3. CS2's `misfits === 0` at the top level fails if any other node `create-concept` makes stops fitting a firmware schema. The plan intends that.
4. CS12 holds that the eight oracle tests are where the story names them, by test id in each file's text. It can't tell whether they still compare the core nodes graph.
5. `export nostr` after `seed-firmware` writes the 41 is not measured, as the ADR says. CS11 holds that a taken node with a letter is named in `letterOutOfDate`. CS8's graph has no letters.

## Mutations

Ids: C in `conceptNodes`, R in `renameRows`, N in `src/api/normalize/index.js`, H in the suite's own helpers (the plan's lines 14 to 16). Each is one small change. Each ran against `core-nodes-graph-slug.test.js` (CS), `create-concept.test.js` (CC) and `seed-firmware-oracles.test.js` (SO). The C runs also ran `seed-firmware-target.test.js` (ST) and the R runs `update-concept.test.js` (UC).

56 runs, 53 killed and 3 survived. The story's own suite kills 51. C25 and N14 are killed by CC2 alone.

| Id | The change | Result | Failed |
|---|---|---|---|
| C01 | the key dropped from the section | killed | CS1, CS2, CS3, CS4, CS5, CS8, CS9, CS11; CC2; ST2, ST4 |
| C02 | its value the concept's plural slug | killed | CS3, CS4, CS5, CS8, CS9, CS11; CC2; ST2, ST4 |
| C03 | its value `slugOf.conceptGraph` | killed | the same as C02 |
| C04 | its value made from the names, so a rename moves it | killed | CS4 alone |
| C05 | written only when `oTags` is true | killed | CS1, CS3, CS5, CS8, CS9, CS11; ST2, ST4 |
| C06 | written only when `oTags` is false | killed | CS1, CS2, CS3, CS4; CC2 |
| C07 | `name` added to the section | killed | CS3; CC2; ST2, ST4 |
| C08 | `title` added to the section | killed | CS3; CC2; ST2, ST4 |
| C09 | the key on the `graph` section | killed | CS1, CS2, CS3, CS4, CS5, CS8, CS9, CS11; CC2; ST2, ST4 |
| C10 | the section's description reworded | killed | CS3, CS9, CS11; CC2; ST2, ST4 |
| C11 | `constituents` loses the node's own entry | killed | CS3; CC2; ST2, ST4 |
| C12 | its value the header's slug | killed | the same as C02 |
| C13 | its value the node's address | killed | the same as C02 |
| C14 | its value the node's name | killed | the same as C02 |
| C15 | its value null | killed | the same as C01 |
| C16 | `slugOf.coreNodesGraph` a shorter slug, `word.slug` with it | killed | CS3, CS4, CS11; CC2; ST2, ST4 |
| C17 | `slugPlural` the singular slug | killed | CS3, CS4, CS11; CC2; ST2, ST4, ST8 |
| C18 | the key spelled `Slug` | killed | the same as C01 |
| C19 | written only when the concept has no description | killed | CS5, CS8, CS9, CS11; ST2, ST4 (CS1 and CS3 pass: finding 5) |
| C20 | written only when `coreD` is `d` | killed | CS5, CS8, CS9, CS11; ST2, ST4 (CS1 and CS3 pass: finding 5) |
| C21 | written only when `zOf` isn't given | killed | CS1, CS3, CS5, CS8, CS9, CS11; ST2, ST4 |
| C22 | written only when `aliases` isn't given | killed | the same as C21 |
| C23 | written only when a description is given | killed | the same as C01 |
| C24 | the slug in upper case | killed | the same as C02 |
| C25 | the key last in the section, the same value | killed | CC2; ST2 (the story's suite passes: finding 4) |
| R01 | the rename's new build takes the new names' slugs | killed | CS4; UC1, UC3 |
| R02 | the rename skips the core nodes graph | killed | CS4; UC1 |
| R03 | the rename writes only where the node no longer holds the old value | killed | CS4; UC1, UC2, HA5, HA5b |
| R04 | the rename writes the section without the slug | killed | CS4 alone |
| R05 | the rename's JSON edit dropped for the core nodes graph | killed | CS4 alone |
| N01 | the key dropped from `handleCreateConcept` | killed | CS6; CC2 |
| N02 | its value there without `-for-the-concept-of-` | killed | CS6; CC2 |
| N03 | added to the last version only | killed | CS6; CC2 |
| N04 | in the first version only | killed | CS6; CC2 |
| N12 | its value there from the singular slug | killed | CS6; CC2 |
| N13 | its value there the plural slug alone | killed | CS6; CC2 |
| N14 | `name` added to the route's section | killed | CC2 (CS6 passes: finding 7) |
| N15 | the route's key spelled `Slug` | killed | CS6; CC2 |
| N21 | the route's section slug and `word.slug` both a shorter slug | killed | CS6; CC2 |
| N05 | the key dropped from `handleNormalizeSkeleton` | killed | CS7 |
| N06 | the key dropped from `handleNormalizeJson` | killed | CS7 |
| N07 | skeleton: its value from the singular slug | killed | CS7 |
| N08 | json: its value from `slug`, not the plural's | killed | CS7 |
| N09 | skeleton: the key after `description`, the same JSON by value | killed | CS7 (an equivalent: finding 1) |
| N10 | json: `word.slug` moved away from the section's slug | survived | finding 1 |
| N11 | skeleton: the line commented out | killed | CS7 |
| N16 | json: the key spelled `Slug` | killed | CS7 |
| N17 | json: the same value built with `+` | killed | CS7 (an equivalent: finding 1) |
| N18 | json: written only when no node is named | killed | CS7 |
| N19 | skeleton: the key deleted before the node is signed | survived | finding 1 |
| N20 | json: the key deleted before `regenerateJson` | survived | finding 1 |
| N22 | skeleton: the value an empty string | killed | CS7 |
| N23 | `regenerateJson` signs the node's old JSON | killed | CS11; SO5, SO6 |
| H14 | BEFORE leaves the records as they were | killed | CS8, CS9, CS10 |
| H15 | BEFORE strips all but dog's | killed | its own assertion, in CS8, CS9 and CS10 |
| H16 | FIRST built without stripping | killed | CS11 |

The plan's sixteen mutation targets are all here and all killed by the tests the plan names. Where the plan names CC2 for a change to `conceptNodes` alone, CC2 fails.

## Verdict

**PASS WITH FIXES**

The four writers hold the slug with the value Decision 2 gives, a rename keeps it, and firmware's 41 core nodes graphs fit after an install. The consequences for existing instances hold as CS8, CS9 and CS11 show them, and every figure in Measured came out the same when run again.

Before the story is Done:

- Finding 1: a test that runs `handleNormalizeSkeleton` and `handleNormalizeJson`. Two mutants that sign a node without its slug pass today.
- Findings 2, 3 and 4: three sentences of the ADR, and the operator's note written where an operator reads it.

Findings 5, 6 and 7 are three small changes to the suite. They can follow.

## Fixes

| Finding | What it became | Where |
|---|---|---|
| 1 | CS7 runs `handleNormalizeSkeleton` for a concept that lacks its core nodes graph, and `handleNormalizeJson` over a core nodes graph that holds the slug, from their source in the suite's sandbox. Each signed JSON's `coreNodesGraph.slug` equals `word.slug` and `core-nodes-graph-for-the-concept-of-coffee-houses`, the section holds three keys, and the JSON fits firmware's schema. The source-text check is gone. N19, N20 and N10 each fail CS7 now. | `24e60ff72` |
| 2 | The repository keeps no release notes. `seed-firmware`'s row in `docs/GRAPH_OPERATIONS_CATALOG.md` now says what an operator sees: 41 `changed` on the next run where install records exist, then `unchanged`; on an old install, 41 `kept` with `noRecord` until `takeAll` or `take`. Decision 5 names that row in place of a release note. | the commit after `24e60ff72` |
| 3 | Decision 5 gives an unedited old install's figures, 7 kept today and 412 `unchanged` / 48 `kept` with the story, and labels SF22's 410 and 50 as that fixture's. | the same commit |
| 4 | The Implementation notes say that CC2 and ST2 compare the json tag as text, so the key goes first in the builder and in `handleCreateConcept`. | the same commit |
| 5 | CS1's install-target arguments use `d` `coffee-shop` beside `coreD` `coffee-house`, and a description; CS3 checks the constituents against that header. | `24e60ff72` |
| 6 | CS8 compares the version with the fresh install's answer. | `24e60ff72` |
| 7 | CS6 holds both signed versions' sections to slug, description and constituents. The sandbox stays in the suite: giving `todaysCreateConcept.js` an option to return every version would edit an existing test helper, which AC9 rules out. It now also runs the two other handlers. | `24e60ff72` |

## On PASS

- [x] Story `**Status:**` flipped to `Done`, once findings 1 to 4 are closed.
