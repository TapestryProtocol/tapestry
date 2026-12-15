# Review (doc lane): llms.txt links this repo's CLI, and the catalog says who may send write Cypher today

**Reviewer:** Claude (acting as Reviewer)
**Date:** 2026-12-14
**Diff:** `git diff origin/staging...HEAD` on `docs/stale-cli-link-and-cypher-line`: three commits, `0ffe96af8` (the test), `8061807a9` (llms.txt) and `5d40a45d5` (the catalog), over the merge base `50a7ff486`, which is also where `origin/staging` is now. 3 files, +11 −7. No pull request yet.
**Lane:** doc lane (`engineering-team/workflows/0-intake.md` step 3, "Doc / one-liner": Implementer, then Reviewer; a non-numbered review, no story, no test plan, no book). This file is the lane's record. Template: the docs-mode variant of `templates/review-checklist.md`.
**Filed under:** graph-operations-first-slice, the epic whose ADR 0125 changed who may send write Cypher, which the catalog lines now report. The llms.txt half belongs to the done epic llms-txt, whose folders are read-only by convention, so its record sits here with the other half.
**Files:** `docs/GRAPH_OPERATIONS_CATALOG.md`, `src/utils/siteTrust.js`, `test/llms-txt.test.js`.

## The lane fits

The doc lane fits. The catalog change is two sentences of prose. The `siteTrust.js` change is the text of `llms.txt`: one link line out, two in, inside the `LLMS_TXT` template literal, with no code around it changed. The test change is the link inventory the suite pins and a test name that now counts that inventory instead of saying 12.

- **Tests first.** At `0ffe96af8`, the tests-only commit, `test/llms-txt.test.js` run against that commit's own `src/utils/siteTrust.js` gives `10 passed, 2 failed, 16 skipped`. The two failures are U3 for the `## Tapestry` section (the two new links missing) and U5 (the old tapestry-cli link now an extra). At HEAD both pass. So the new inventory pins the new text, and U5 catches a leftover old link.

## Quality gates (run by reviewer, not trusted)

Every suite ran stack-free, one process each, two at a time, through a local runner that stubs docker and curl. A suite that wants a live stack skips, as it does in CI. Logs went to a scratch folder outside the repo. `test/safe-to-merge-check.test.js` was left out: it needs a real curl.

- [x] **83 suites** (the llms.txt, site-trust and information-for-agents suites, `test/legacy-routes-owner-only.test.js`, `test/operations/catalog-counts.test.js`, and the operations suites around them): last line `SUITES 83  FAILED 0`. Every log ends in a result line with 0 failed. Three logs have skips, all of a live stack or of live link fetches, which are off in this run as in CI:
  - `llms-txt: 12 passed, 0 failed, 16 skipped`: H1 to H3 want the stack on :7778; the 13 L1 link checks are off unless `TAPESTRY_LIVE_LINK_CHECKS=1`. U3 now reads "the required 5 documents" for `## Tapestry`, and U5 "the required 13".
  - `site-trust-signals: 20 passed, 0 failed, 8 skipped` and `information-for-agents: 32 passed, 0 failed, 25 skipped`: their H-class tests, for the same reason.
  - `legacy-routes-owner-only: 22 passed, 0 failed, 0 skipped`, which holds the catalog's new sentences (claims 1 to 3).
  - `operations: the catalog's counts: 15 passed, 0 failed, 0 skipped`.
- [x] **The two new links resolve**, fetched by hand since L1 is off: `curl -L` on `raw.githubusercontent.com/TapestryProtocol/tapestry/main/clients/cli/README.md` and `.../clients/cli/skill/SKILL.md` both answer 200. Both files are on `origin/main`, the branch the links name, as well as on `origin/staging`.
- [x] **`bash scripts/harness-lint.sh`**: last line `harness-lint: clean (0 violations)`, before this review was written and again with it in place.
- [x] `git diff --check origin/staging...HEAD`: no output, exit 0. `git merge-tree --write-tree origin/staging HEAD`: clean.
- [ ] `npm test`: not run, on purpose. On this machine the full suite can reach a live instance; the stack-free runs above stand in for it, and CI runs `npm test` on the pull request.
- [ ] Playwright: not applicable (no UI).
- [ ] _Lint / typecheck / build not configured: skipped._
- [ ] Independent checker (`workflows/5-review.md`): not applied.

## Claims adherence (doc-lane variant)

Each row is a claim the diff makes, checked against the code or the record. "C" is a commit message, "T" a changed text.

| # | Claim | Where | Evidence | Holds? |
|---|---|---|---|---|
| 1 | `/api/neo4j/query` accepts write Cypher only from the owner's session and from a direct-local caller | T `GRAPH_OPERATIONS_CATALOG.md:187`, `:301`; C `5d40a45d5` | `src/api/neo4j/queryPost.js:88`: a write is refused unless `isOwnerSession(req) \|\| req.localTrusted`. `isOwnerSession` (`src/middleware/auth.js:288`–`:292`) is true only for an authenticated session whose pubkey is the configured owner's, so an admin's session fails it. `req.localTrusted` is the direct-local stamp ADR 0125 Context 5 describes. LR5 pins that the owner's write and a direct-local write run | Yes |
| 2 | An admin's write gets 403 | the same lines | `queryPost.js:89` answers 403 "Write queries require owner authentication". LR4 pins it. The API description agrees (`src/api/openapi.yaml:3624`) | Yes |
| 3 | And nothing runs | T `GRAPH_OPERATIONS_CATALOG.md:187` | The 403 returns at `:89`, before the plan check and before the query runs (`:107`–`:109`, `writeCypher` or `runCypher`). LR4 pins that the driver neither writes nor reads. A write the keyword test misses, such as a procedure call, meets the plan check an admin's read gets (ADR 0125 Amendment 2 item 3) and is refused 403 there too (`:96`–`:103`) | Yes |
| 4 | This is ADR graph-operations-first-slice/0125, Decision 2 | T `:187`, `:301` | Decision 2 is titled "Write Cypher is the owner's and a local caller's", and its first bullet says what the catalog now says, in the same words for the 403 and "nothing runs" (`0125-legacy-routes-owner-only.md:56`–`:58`). The ADR is Accepted, and its build is on staging | Yes |
| 5 | §3 still points to §10 question 4, and question 4 still says the plan makes raw writes owner only, from the internal CLI | T `:187`, `:301` | §3's header says the raw operations are "the owner, from the internal CLI only; no API route (proposed)" (`:176`), and the routes table gives `neo4j/query` (writes) "raw cypher, owner only" (`:285`). The new "today" sentences don't contradict either | Yes |
| 6 | llms.txt links this repo's CLI README and its skill, in place of the old tapestry-cli README | T `siteTrust.js:202`–`:203`; C `8061807a9` | The rendered `buildLlmsTxt()` holds 13 links; the tapestry-cli raw URL is gone from `src/` and `test/` (a grep finds it only in the done llms-txt ADR; BIBLE.md and the docs that name `nous-clawds4/tapestry-cli` describe it as the older CLI). Both new files exist at the paths linked, on `main` | Yes |
| 7 | The README link: "the `tapestry` command an admin agent uses to call an instance's operations, and how to install it" | T `siteTrust.js:202` | `clients/cli/README.md:3`: `tapestry` signs in with your own key "made an admin there by the instance's owner", reads the instance's list of operations and calls them; its "Install, from a checkout of this repo" section follows at `:9` | Yes |
| 8 | The skill link: "what an agent reads to use the `tapestry` command" | T `siteTrust.js:203` | `clients/cli/skill/SKILL.md`'s front matter: "Use when you, an admin agent, need to read or change a Tapestry instance's concept graph: call the operations the instance declares with the `tapestry` CLI" | Yes |
| 9 | The story's tapestry-cli link was nous-clawds4/tapestry-cli, "the March CLI" | T `test/llms-txt.test.js:58`–`:60` | `engineering-team/stories/done/llms-txt/1-serve-llms-txt-on-the-fleet.md:33` names `nous-clawds4/tapestry-cli`'s README; `docs/STACK.md:91` calls it the older Cypher-based CLI, last changed in March 2026 | Yes |
| 10 | The inventory the suite pins matches llms.txt, and U5 counts it | T `test/llms-txt.test.js:72`–`:73`, `:194`, `:200`; C `0ffe96af8` | U5's name and message use `ALL_LINKS.length`, 13 now, so the count can't go stale again. Nothing else names the test by its old title except the done llms-txt test plan, a historical record. The tests-first run above shows the change was red before the text | Yes |

### Was §10 question 4 stale before this change?

Yes. At `origin/staging`, question 4 said "Today any admin can send write Cypher", and §3 said `/api/neo4j/query` "accepts write Cypher from the owner and from admins". Both were true when the catalog was written (`e5060b59d`, 2026-11-07): `queryPost.js` then refused a write only when `!isOwner(req) && !req.localTrusted`, and `isOwner` is the alias of `isOwnerOrAdmin` (`auth.js:299`–`:300`). ADR 0125's build (`e58c3c78a`, merged to staging 2026-12-11) changed that check to `isOwnerSession`, so from then on an admin's write got 403. The ADR's list of what changes (`:83`) didn't name the catalog, and the catalog wasn't touched, so both sentences were stale from 2026-12-11 until this diff.

## ADR adherence

The lane has no ADR of its own. The texts it changes report these decisions:

- [x] ADR `graph-operations-first-slice/0125`, Decision 2, and Amendment 2 item 3: the catalog's words match the decision and the code (claims 1 to 4).
- [x] ADR `llms-txt/0001`: llms.txt stays a pointer manifest. The change swaps one pointer for two, all into this repository, and U5 still holds the file to the pinned inventory.
- [x] No dependencies, no layering change, no new tooling.

## Concept-graph integrity

- [x] No concept definition, handle or firmware file changes, so no reinstall is needed.
- [x] No new code that would need to orient via `/summaries`.

## Things tests can't catch

- [x] No secrets: the diff changes prose, one text constant and test data.
- [x] No debug output and no commented-out code.
- [x] Scope: what the three commits say, and nothing else.
- [x] Merge: staging has moved no further than the merge base; `merge-tree` is clean.
- [x] Fleet effect: llms.txt is served on every tapestry-fleet host, so the new text goes out on the next deploy. Both new links point at `main`, where the files already are.

## Findings

### Blocking

None.

### Non-blocking

1. **`docs/GRAPH_OPERATIONS_CATALOG.md:301`.** With the "today" sentence corrected, question 4 has little left to ask: raw writes are already the owner's (and a direct-local caller's). The open part is whether the owner's raw writes leave the API for the internal CLI, as §3 proposes. Optional: mark it answered in part by ADR 0125, as question 2 records its answer, and leave only the CLI question open.
2. **`src/utils/siteTrust.js:199`–`:203`.** The `## Tapestry` section now names this repository two ways: `nous-clawds4/tapestry` for the README, AGENTS.md and the protocol drafts, and `TapestryProtocol/tapestry` for the two new links. Both resolve (the old one through GitHub's redirect, 200 by hand), so nothing is broken. Optional, for a follow-up that also touches the Optional section and `REQUIRED_LINKS`: move the older links to the repository's current name.

### Harness friction

1. None.

## Verdict

**PASS**
