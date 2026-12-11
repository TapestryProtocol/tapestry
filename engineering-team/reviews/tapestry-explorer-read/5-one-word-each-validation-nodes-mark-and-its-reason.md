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
