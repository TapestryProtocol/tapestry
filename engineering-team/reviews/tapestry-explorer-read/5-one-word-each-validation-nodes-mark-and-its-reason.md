# Review: Story 5, One word: each validation node's mark and its reason (round 1)

**Reviewer:** Claude (acting as Reviewer)
**Date:** 2026-12-11
**Diff:** `git diff 779b9d98e...HEAD` (commit `50bcf8292`), branch `A11.4-one-word-marks`, Loom A11.4

**Safety.** This machine's `tapestry` container is a live private instance, so I ran no full `npm test`. Every test process went through the safe wrapper: `curl` and `docker` stubbed first on `PATH`, a conf file whose Neo4j address is a closed port, every endpoint variable on a closed port, and the container variables unset.

**Method.** The Implementer and the Reviewer are the same session here, as in story 4. So two independent reviewers read the diff with none of the Implementer's reasoning: one on the server reads and their shared modules, one on the page and its pure modules. Each read files only and ran nothing. Together they reported 22 findings. I checked each one against the code, the ADR, the plan, the design guide and the words file. What holds is listed below.

## Quality gates (run by reviewer, not trusted)

- [x] **Scoped gate, run `20261211T225420Z-17662-bbfb`.** `gate:status` reads: `20261211T225420Z-17662-bbfb [explorer-5-review] started 2026-12-11T22:54:20.095Z on 50bcf829 — FAIL, exit 1, 5800 passed, 1 failed, 179 skipped, 320/320 suites; failed: failure-answers-walk`.
  - **The list** comes from the diff by story 4's method (`tmp/explorer-5/review/derive.js`, gitignored, with story 5's names added): CI's operations entries, the suites that scan every test file or ledger row, every suite the story added or changed, and every registered suite whose source names a changed file or a name the change touched. That gives 102 entries. The `operations` entry runs every file under `test/operations/`, the three new suites among them.
  - **The one failure** is `failure-answers-walk`'s check that `~/.tapestry/lmdb` does not exist. This machine has held that folder since 2026-03-23. Run alone with `HOME` set to a new empty folder, the suite passed 21 of 21 and left the folder empty. It fails on every branch here, so it is not this change's. Ledger row `2026-12-11-failure-walk-home-lmdb-check` (type meta, on this branch) records it. It is the check row `2026-12-09-describe-node-home-lmdb-absence-check` removed from describe-node, back in a suite added the day after.
  - **The story's own suites** (passed, failed, skipped):
    - `operations/graph/list-validation-nodes` 11/0/0, `check-node` 19/0/0, `list-node-concepts` 9/0/0;
    - `list-concept-relationships` 21/0/0, `loops-sweep` 33/0/0, `element-schemas` 14/0/0, `catalog-counts` 15/0/0;
    - `tapestry-explorer-word-lib` 26/0/0, `-word` 18/0/0, `-concept` 28/0/0, `-wiring` 11/0/0;
    - the guards: `list-elements` 30/0/0, `describe-node` 18/0/0, `help-matches-answers` 24/0/0, `external-cli` 55/0/0, `openapi-coverage` 13/0/0, `openapi-document` 10/0/0, and every other `tapestry-explorer-*` suite.
  - **The stubs** refused `docker` seven times, each from a live case that then skips, the same seven probes as story 4's runs. `curl` was never called.
- [ ] **Full `npm test`:** not run here, for the reason under Safety. CI's `stack-free` check runs the whole gate on the pull request.
- [x] **harness-lint:** `harness-lint: clean (0 violations)` on `50bcf8292`.
- [x] **Browser run** (Implementation, `tmp/explorer-5/browser/notes.md`): a build served by a fake that reaches no instance. Rover, the concept header of dog, a never-built word and a word with all three marks matched R3-Rover, R3-WordMixed, R3-WordFails and R3-Marks. The loading and failed states and the links in were checked, in Dark at full width and in Light at 760 px.
- [ ] **The check figures on the owner's instance.** Not run here. See "Manual checks still open".

## Spec adherence

- [x] Every acceptance criterion has a passing test (the plan's coverage map: WA, WL, WP, VN, CK, NC, CG25 to CG28).
- [x] No criterion is silently dropped. Blocking 2 below asks for a part of "Designed states" that its tests did not pin.
- [x] No behavior added that isn't in the story.

## ADR adherence

- [ ] Files changed match the ADR's implementation notes, with these departures:
  - Blocking 1: values that hold a list or an object are not in mono (Decision 5).
  - `ui/vite.config.js` registers `@tapestry/explorerWord` in `build.commonjsOptions.include`, the pattern every other `@tapestry` lib uses. The ADR's note names `optimizeDeps.include`, which the config has no block for. The code is right and the note's wording is off.
  - `KindLine.jsx` takes parts, so K5 can set the concept in bold. This is the smallest change K5 needs, and its callers are unchanged.
  - `clients/cli/skill/SKILL.md` names the three reads, which its suite HM23 asks of every operation. `docs/STACK.md`'s built count also corrects the import and export counts, which were already stale (65: graph 47, rules 4, import 2, export 2, lifecycle 10).
  - `explorerWords.js` exports `SHOW_DETAILS`, X33's second string, beside WORDS, because story 1's W1 pins `WORDS.X33` to "Try again". The string is verbatim. It adds W3, the marks' three words, which Decision 8 does not list.
- [x] Layering and module boundaries are respected. The reads sit in the graph catalog and the page reads through `readAll.js`.
- [x] No new dependencies.

## Concept-graph integrity

- [x] No handle is written. Every read resolves headers from the graph. No file holds a 64-character hex (S4, VN9, CK17, NC9).
- [x] No concept definition changed, so no firmware reinstall is needed.
- [x] The reads use the Concept Graph's own walks (`_walk.js`, `_concepts.js`), not BIBLE.md.

## Things tests can't catch

- [x] No secrets, no debug logging, no commented-out code.
- [x] Error paths: D59's order holds in `check-node.js:74-80`. An unusable schema wins over a missing Tapestry JSON, missing wins over unreadable, and unreadable wins over the check. The exception is Non-blocking 3.
- [x] Races: `OneWord` is keyed by the word's key, every read has a `live` guard, each Try again repeats its own read alone, and `check-node` is not sent when there are no rows. The address rewrite uses `replace` and stops once `from` is the concept seen.
- [x] Security: `node` must match the key pattern; every statement only matches and returns, in a read session; no `dangerouslySetInnerHTML`, and every fill renders as a text node.

## House rules check

- [x] Concept Graph API authority respected.
- [x] No new lint, typecheck or build tooling.
- [x] The assistant's key is never hardcoded. Every Explorer read sends `pov=everyone` and no Explorer file reads `PovContext`.

## Product-guide adherence

- [x] Copy matches the words file verbatim, the new RS4 and RS5 included (checked string by string by the page's reviewer, and by WL20).
- [ ] Design-guide patterns: Blocking 2 (B34's caption for "Which concepts it belongs to").

## Findings

### Blocking

1. **`src/lib/explorerWord.js:108-113`.** ADR Decision 5 shows a value that holds a list or an object "as JSON in mono" (ADR line 142). `reasonsOf` marks only `path` (RS2, RS6) and `name` (RS3) as mono. So the JSON of a list or an object reads in body text: RS6's `{what it holds}` for an `enum` against a list, `{value}` for a `const` whose constant is an object, and `{what it holds}` for an empty list. The plan narrowed the ADR here, and the code followed the plan. Asked change: the Tester adds a test (WL24) that a value slot whose value is a list or an object is in `mono`, and that a string or a number is not. The Implementer then marks those slots. The plan's `mono` line follows the ADR.
2. **`ui/src/pages/explorer/WordConcepts.jsx:56-60`.** "Which concepts it belongs to" shows its title and bars while it reads, with no status region and no caption. The criterion "Designed states" asks each part for "its designed state (B34)". The design guide's B34 entry says "The caption always says what the Explorer is reading, and assistive technology announces it as a status" (design guide line 948). A screen reader hears the title and then nothing. Story 3's review raised the same gap for Overview's cards. Asked change: the Tester extends WP15 so that, while the read runs, the card's status region holds "Reading the concepts this word belongs to…" (X85's fourth form with `FILLS.wordConcepts`), and the region stays mounted in every state. The Implementer then adds it, as `ConceptOverview.jsx` does.

### Non-blocking

The owner fixes findings before the pull request, so each one below is asked too.

1. **`src/lib/explorerWord.js:217` (`wordOutcome`).** It reads every 404 and every 400 as "not found". Story 3's `pageOutcome` (`explorerConcept.js:146-149`) reads not found only from `unknown-node`, or `invalid-input` naming its own input. If a deploy left the route unloaded, its 404 would say "No node in this graph has this tapestryKey." of every word, which is false. The Tester flagged this at Test Design, and the plan kept the broad rule. Asked change: the plan follows `pageOutcome` (`unknown-node`; `invalid-input` with `input` `node`); WL22 adds a 404 with no code, read as failed; the code follows.
2. **`src/lib/explorerWord.js:190` (`orderChecks`).** It pairs a row with a check by the JSON Schema node's key alone. One JSON Schema node pointing to two headers gives two rows, and both would take the first concept's check. Asked change: also match `check.concept.tapestryKey === row.concept`; WL23 adds the case.
3. **`src/operations/catalog/graph/check-node.js:168` and `list-node-concepts.js`.** If the store can't decode one entry, `store.get` throws, the whole read fails, and the page shows X36. D59's third rule says a Tapestry JSON that can't be read gives "Could not be checked" with RS10, for that word alone. Asked change: a store that won't open still fails the read (ADR Decision 3); one entry that won't decode reads as `json: 'unreadable'` (and `wordTypes: null`). Add a test (CK20) if the store can be made to hold an entry it can't decode; if it can't, say so in the plan.
4. **`ui/src/pages/explorer/explorer.css`.** `.explorer-reason` and `.explorer-square-tag` set no `overflow-wrap`. The JSON of a `const` on a whole section, or a long word type, has no spaces and runs past the card at 760 px. Asked change: `overflow-wrap: anywhere` on both, checked in the browser.
5. **`src/lib/explorerWord.js:97, 141`.** The comment says `findingReason` gives null "when it gives none", and it never does, so the `.filter(Boolean)` after it does nothing. Asked change: make the comment and the code agree.
6. **`src/operations/catalog/graph/_word.js:44`.** `nameOrder` copies the private one in `_conceptParts.js:156`. Asked change: export that one and use it.
7. **`src/operations/catalog/graph/_schemas.js:30` and `_conceptParts.js:28`.** Two header comment lines changed only their alignment. Asked change: put them back.

### Noted, no change asked

- **The point of view does not judge the node.** The three reads take `pov` and answer it, and an untrusted author's node still gets its concepts and marks under the owner's view. `src/operations/reads.js` C6 settles this: "the node the read is about is never left out, since the caller named it". Concepts, sets and JSON Schema nodes are structure (`_word.js:27`). The Explorer sends `pov=everyone`. A sentence in ADR Decision 2 saying so would save the next reader the question. It is asked as part of round 2's docs.
- **The walk W1 can list many paths through a knot of sets** (`_word.js:57-59`). `WITH DISTINCT h, s` comes after the variable-length step. Graph describe-node's and list-elements' walks up from a node have the same shape, and the loops sweep holds (SW24, SW32). The measure belongs with those reads, not this story.
- **A JSON Schema marked `$async: true`** compiles to a validator that returns a Promise, which counts as true. `validatorOf` (`_schemas.js:258`, from 2026-11-17) so reads it as "Passes" for both rule 4 and the marks, where D59's first rule says "Could not be checked". This is older code that this story newly reaches. Ledger row `2026-12-11-async-schema-always-passes` (cleanup).
- **An element held only through a set keyed `{}`** gets `element: false` in `list-concept-relationships.js:68`, while `list-elements` lists it. So the Elements table links it and the Relationships table shows it as plain text. No instance holds such a set today.

### Harness friction

1. The scoped gate went red on a check that fails on every branch on this machine: row `2026-12-11-failure-walk-home-lmdb-check` (meta), opened at Implementation.

## Manual checks still open

- **The check figures**, on the owner's instance, read only, on the owner's yes: Rover, the concept header of dog, tapestry protocol from tapestry's Elements, and the record. The three new reads run on no instance until a deploy. So the figures come from the reads Planning used, or from staging after the merge, as stories 3 and 4's came.

## Verdict

**CHANGES_REQUESTED**

Two findings block. One is a departure from ADR Decision 5's look for JSON values. The other is B34's caption missing from one card, which the "Designed states" criterion names. Both are small, and the rest of the diff meets the story, the ADR and the plan. The seven non-blocking asks go into the same round, because the owner fixes findings before the pull request.

## Round 2 (2026-12-11)

**Diff:** `git diff e3697defe..3e358cf63`, on top of round 1's diff. Three commits:
- `4495c9ab4`: ADR 0005's Amendment 1, round 1's decisions, for the owner's ratification.
- `7468f5489`: the tests. WL24, WL22, WL23 and WL6's two mono cases in the pure-module suite; WP15 in the page suite; CK20 in `check-node`; NC10 in `list-node-concepts`; `seed.spoil()` in `test/helpers/wordGraph.js`, which writes three bytes the store's MessagePack can't decode. The test plan records each, and its red run.
- `3e358cf63`: the fix. `explorerWord.js` (`monoWith`, `wordOutcome`, `orderChecks`, the comment), `_word.js`'s `storedJsonOf`, which `check-node.js` and `list-node-concepts.js` call, `WordConcepts.jsx`'s status region, `explorer.css`, `nameOrder` exported from `_conceptParts.js`, and the two header lines put back. The Implementer left two lines for the story's Deviations; I took them out of the story and into this review and Loom, as story 4's practice is.

**Against:** round 1's two blocking findings and seven asked non-blocking ones, Amendment 1, the story, the test plan and the design guide.

**Method.** As in round 1, with one independent reviewer, as story 4's round 2 had. I edited the CSS during the fix (the wrap rule's reach and the square tag's `min-height`), so I am not independent of it. The reviewer read the three commits with no word of the Implementer's view, ran nothing, and wrote nothing. I checked each of its findings against the code, the plan and the lmdb module.

### Quality gates (run by reviewer, not trusted)

- [x] **Scoped gate, run `20261211T232752Z-66663-b9fa`.** `gate:status` reads: `20261211T232752Z-66663-b9fa [explorer-5-review-r2] started 2026-12-11T23:27:52.396Z on 3e358cf6 — FAIL, exit 1, 5803 passed, 1 failed, 179 skipped, 320/320 suites; failed: failure-answers-walk`. The list derived again from `779b9d98e..3e358cf63` is round 1's 102 entries. The three new tests (WL24, CK20, NC10) account for the three passes over round 1's count. The one failure is again "no ~/.tapestry/lmdb" on this machine. Alone with `HOME` set to a new empty folder, the suite passed 21 of 21 and left the folder empty. The stubs refused `docker` seven times, as in round 1. `curl` was never called.
  - The story's suites: `check-node` 20/0, `list-node-concepts` 10/0, `list-validation-nodes` 11/0, `list-concept-relationships` 21/0, `loops-sweep` 33/0, `element-schemas` 14/0, `tapestry-explorer-word-lib` 27/0, `-word` 18/0, `-concept` 28/0, `-wiring` 11/0; the guards `list-elements` 30/0, `describe-node` 18/0, `external-cli` 55/0, `openapi-coverage` 13/0, `openapi-document` 10/0.
- [x] **The new tests fail on the old code.** The Tester's run (test plan, Verification, "Review round 1"): WL24, WL6, WL22 and WL23 failed in the pure-module suite (23/4), WP15 in the page suite (17/1), CK20 in `check-node` (19/1) and NC10 in `list-node-concepts` (9/1), each for its finding's reason. Each guard beside them passed.
- [ ] **Full `npm test`:** not run here, for round 1's reason.
- [x] **harness-lint:** clean (0 violations) at `3e358cf63`.
- [x] **Browser run** (`tmp/explorer-5/browser/notes.md`, "Review round 2"): a build of the fixed files, served by the fake, in Light at 760 px. The fake gained an object constant with a long key, a held list, and a word type of 100 characters with no space. The object and the list show as JSON in mono, and text values stay plain. The long JSON, the long square tag, and X137 naming that word type each wrap inside the card; before the wrap rule reached `.explorer-word-cards`, X137 ran past it. The page has no sideways scroll. The card "Which concepts it belongs to" holds one status region after its title. One-line square tags keep the 20 px box.

### Round 1's findings

| Finding | Result |
|---|---|
| Blocking 1: list and object values not in mono | Fixed. `monoWith` (`explorerWord.js:61-63`) marks each value slot whose value is a list or an object (`:116`, `:118`, `:122`). WL24 fails if every value goes mono, if an enum's `{value}` goes mono, or if `sentenceOf` drops mono. |
| Blocking 2: no B34 caption on "Which concepts it belongs to" | Fixed. `WordConcepts.jsx:62` places Reading's `Status` right after the title, as `ConceptOverview.jsx:153-159` does, with X85's fourth form while reading and empty after. WP15 pins its place, its caption, and that it stays mounted after the read lands, fails, and is tried again. |
| Non-blocking 1: `wordOutcome` | Fixed, `explorerWord.js:228-230`, as `pageOutcome` reads it. WL22. |
| Non-blocking 2: `orderChecks` | Fixed, `explorerWord.js:199-200`. WL23, in either order. |
| Non-blocking 3: an entry the store can't decode | Fixed, `_word.js:109-116`: the store opens outside the catch. CK20 and NC10 pin the word reading `unreadable`, rule 1 still winning over rule 3, and a store that can't open still answering 500. D59's order (`check-node.js:74-79`) is unchanged. See Non-blocking 1 below. |
| Non-blocking 4: long runs overflow the card | Fixed, and wider than asked: the browser run found X137 overflowing too, so the rule sits on `.explorer-word-cards` and `.explorer-title-fail`. `.explorer-square-tag` takes `min-height` in place of `height`, so a tag that wraps grows. See Non-blocking 3 below. |
| Non-blocking 5: the comment and `.filter(Boolean)` | Fixed, `explorerWord.js:104`, `:150`. |
| Non-blocking 6: `nameOrder` copied | Fixed, `_conceptParts.js:379`, `_word.js:40`. The new requires make no loop. |
| Non-blocking 7: two header lines realigned | Put back. |
| Noted: what the point of view decides | Written into Amendment 1's first bullet. |

### Blocking

None.

### Non-blocking

The owner fixes findings before the pull request, so each one below is asked too.

1. **The catch in `storedJsonOf` is wider than Amendment 1 says** (`_word.js:113`). Once the store has opened, any error from reading the entry is caught, an LMDB fault such as a full reader table or a damaged page included. So a fault in the whole store would show "Could not be checked" with RS10 on every word, with no "Try again". Amendment 1 promises that only for an entry the store can't decode. lmdb's `get` reads the bytes and then decodes them (`node_modules/lmdb/dist/index.cjs:1701-1720`), and its documented `getBinary` reads the bytes alone. Asked change: in the catch, read the entry again with `getBinary`. If that throws, the store itself failed, so the error fails the read. If it gives bytes, only their decoding failed, and the word reads `unreadable`. A test pins it, stubbing the store so that both reads throw. Amendment 1's bullet says so.
2. **Docs that lag the code.**
   - The test plan's line 53 still names `optimizeDeps.include`, which Amendment 1 corrected in the ADR.
   - ADR Decision 3 (line 105) says the store is read through `_schemas.js`'s `tapestryJsonOf`. The reads now go through `_word.js`'s `storedJsonOf`, which Amendment 1's bullet should name.
   - The plan's line 401 says the Tester's throwaway fix sat in `_schemas.js`. It should say that the build placed it in `_word.js`, so that `tapestryJsonOf`'s other callers are unchanged.
3. **The square tag's height** (`explorer.css:896`). The design guide's Square tag is "a box 20 px high". With `min-height`, a word type too long for one line grows its box, a case the guide doesn't name. One-line tags are unchanged. Asked change: record it in Amendment 1 and in the comment at `explorer.css:876-878`. It goes to the product team at the book's close, since engineering doesn't write the design guide.
4. **`_conceptParts.js`'s header** doesn't list the newly exported `nameOrder`. Asked change: add its line.

### Noted, no change asked

- **The two lines the Implementer wrote into the story.** They are this round's deviations: the catch in `_word.js` rather than `tapestryJsonOf`, and the square tag's height. They go into the Loom deviations, with round 1's list.

### Completion detection

The story's book, `engineering-team/audits/tapestry-explorer-first-version/book.md`, is open. This epic's queue stories 5 and 6 (the tier and fields, the failing words of a concept) are still to come, so the book is not complete.

### Harness friction

1. None new. The scoped gate's one failure is round 1's ledger row `2026-12-11-failure-walk-home-lmdb-check`.

### Verdict (round 2)

**PASS.** Both blocking findings and all seven asked ones are fixed, and each fix that asked for a test has one that fails on the old code. Nothing new blocks. The four non-blocking asks are small: one narrows a catch, and three are docs. They go into the same round's follow-up, since the owner fixes findings before the pull request.

### Round 2's asked changes, checked

The owner asked for all four fixes before the pull request. Two commits:
- `5df944c10`: CK21 in `check-node`. It calls `_word.js`'s `storedJsonOf` in a child with the store module's `get` and `getDb` stubbed, three ways: bytes that read but won't decode give `{ problem }`; a store whose raw read throws too throws that error; a store that can't open throws. On `3e358cf63`, the second case failed for Non-blocking 1's reason alone (`check-node` 20 passed, 1 failed), and the other two passed. The plan names CK21 and its red run, and its two lagging lines follow the code.
- `80ace017d`: the fix. When the entry's read throws, `storedJsonOf` reads the raw bytes again with lmdb's `getBinary` (`_word.js`), so an LMDB fault fails the read. Amendment 1's bullet names `storedJsonOf` and its rule, and a new bullet records the square tag that grows when it wraps. The CSS comment and `_conceptParts.js`'s header (`nameOrder`) follow.

| Ask | Result |
|---|---|
| Non-blocking 1: the catch | Fixed. CK21 passes, and CK20 still does. On the real store, the raw read of a spoiled entry gives bytes, so its word reads unreadable. |
| Non-blocking 2: docs that lag | Fixed: the plan's build note, Amendment 1 naming `storedJsonOf`, and the plan's line on where the catch sits. |
| Non-blocking 3: the square tag | Recorded in Amendment 1 and in the CSS comment. It goes to the product team at the book's close. |
| Non-blocking 4: the header | Fixed. |

- [x] **Scoped gate, run `20261211T234447Z-94704-cd0b`** on `80ace017`: `FAIL, exit 1, 5804 passed, 1 failed, 179 skipped, 320/320 suites; failed: failure-answers-walk`. That is round 2's list of 102 entries, and the one more pass is CK21. The failure is again "no ~/.tapestry/lmdb" on this machine. The stubs refused `docker` seven times, and `curl` was never called.
- [x] **harness-lint:** clean at `80ace017d`.

### The merge of staging, checked

Staging had moved 49 commits since the branch took it (`aa39473f7`, TapestryProtocol/tapestry#404). Merge `c40a869b0` is clean. Three files changed on both sides, and git joined each one:
- `docs/GRAPH_OPERATIONS_CATALOG.md` counts 84 operations, staging's 81 and this story's three, with 20 graph reads.
- `clients/cli/skill/SKILL.md` lists the three reads beside staging's lines.
- `test/registry.js` holds this story's two suites beside staging's.

- [x] **Scoped gate, run `20261211T234830Z-74430-2d6a`** on `c40a869b`: `FAIL, exit 1, 5842 passed, 1 failed, 179 skipped, 323/323 suites; failed: failure-answers-walk`. The list, derived again from `origin/staging...HEAD`, is round 2's 102 entries plus two of staging's new suites, `cypher-shell-helper-retired` and `scripts-nothing-runs-are-gone`, which read every ledger row. Both pass. The failure is again "no ~/.tapestry/lmdb" on this machine. The stubs refused `docker` seven times, and `curl` was never called.
