# Review: Story 3 — A new concept requires only an element's name and slug

**Reviewer:** Claude (acting as Reviewer), with an independent read-only check by a second Claude agent given the diff, story, ADR and test plan and not the implementer's account
**Date:** 2026-12-14
**Diff:** `git diff 1555ee282...HEAD` (implementation commit 257813224)

## Quality gates (run by reviewer, not trusted)

- [x] `npm test`: run `20261214T223513Z-98602-ba09` on 25781322: FAIL, exit 1, 12632 passed, 3 failed, 670 skipped, 699/699 suites; failed: router-stream-limit-on-connect. Its P1 to P3 fail on macOS: the strfry patch script's `sed -i` takes the next argument as BSD sed's backup suffix. The same three failed on stories 1 and 2; the diff touches nothing under `patches/`, `docker/` or `scripts/`, and the suite runs on Linux in CI.
- [x] After the review's changes: `node test/operations/graph/concept-requires-name-and-slug.test.js` 6 of 6; `help-matches-answers` 24 of 24; `graph/create-concept` 48 of 48; `graph/update-concept` 13 of 13; `bash scripts/harness-lint.sh` clean.
- [ ] `npm run test:playwright`: not applicable; no screen changes.
- [ ] _Lint not configured — skipped._
- [ ] _Typecheck not configured — skipped._
- [ ] _Build not configured — skipped._

## Spec adherence
- [x] Every acceptance criterion has a passing test: AC1 CN1, HM6, AP1; AC2 CN2; AC3 CN3; AC4 CN4, CN6, CC2; AC5 CN5, HM6, HM17.
- [x] No criterion is silently dropped.
- [x] No behavior added that isn't in the story. The story's Out of scope now says how firmware's concepts keep their list (ADR Decision 5).

## ADR adherence
- [x] Decision 1 and 2: `conceptNodes` takes `requires`, default `ROUTE_REQUIRES`; `graph create-concept` passes `NEW_CONCEPT_REQUIRES`; the section's properties and `x-tapestry.unique` are unchanged.
- [x] Decision 3: create-concept's description and the CLI skill's sentence say what the code does.
- [x] Decision 4: no schema in a graph is rewritten (CN4).
- [x] Decision 5: the firmware target and `renameRows` call `conceptNodes` without `requires`; the older route is unchanged; CC2's `asOf0003` filters only `description` from the two required lists and leaves every other node's JSON text to the exact-text check.
- [x] No new dependencies.

## Concept-graph integrity
- [x] No handle forms touched. Firmware's concepts are built as before, so no firmware reinstall and nothing new for `lifecycle seed-firmware` to write (core-nodes-graph-slug and the lifecycle suites pass).

## Things tests can't catch
- [x] No secrets, debug logging or commented-out code.
- [x] Readers of the required lists: `_properties.js` `requiredIn` reads the parent piece's list, so it follows the schema; the Explorer's forms read whatever schema a concept has. Nothing else reads the primary property's list.
- [x] No Loom task id in any text the operation gives callers.
- [x] An instance holds concepts of both shapes from now on; both are valid, and only the schema check reads the shape.

## House rules check
- [x] Concept Graph API authority respected; no new tooling.

## Findings

### Blocking
None.

### Non-blocking
The independent check raised five; what was done with each:
1. **SKILL.md, "A node in more than one concept", step 2**: the sentence said `graph create-element` fills the name and slug, in a step about `graph add-to-concept`, which fills them itself. Now "which it fills from the node's name"; ADR Decision 3, CN5 and HM17 follow.
2. **CN3**: it now finds The Kettle's concept entry by its header, not its position, and checks the description is in its section.
3. **HM6 passes `requires` itself**, so it would not notice create-concept dropping it. Left: CN1 runs create-concept and would.
4. **CN6 reads `src/firmware/target.js` as text.** Left: CN6 also checks the default's lists by building nodes, and core-nodes-graph-slug CS11 fails if firmware's concepts change.
5. **`renameRows`**: a comment now says both builds take the default on purpose.

### Harness friction
1. The first design changed `conceptNodes` outright. The graph suites showed it also builds firmware's concepts (CS11) and that CC2 ties create-concept to the older route; trying the older route too broke about 45 tests built on the seed's beagle. A note in `_concepts.js` near `conceptNodes`'s callers would have saved the trial; the parameter's doc comment now names them.

## Verdict

**PASS.**

The book (`audits/tapestry-explorer-change-the-graph/book.md`) is not complete: A12.5 onward are still to come. The epic stays open.
