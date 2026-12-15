# Review: Story 4 — Advanced, "Neo4j properties"

**Reviewer:** Claude (acting as Reviewer)
**Date:** 2026-12-13
**Diff:** `git diff 66dd859cd...a35658c8a` on `A11.17-advanced-neo4j-properties` (story 2990ce49e, ADR ab7f1d029, tests abc813ea3, implementation a35658c8a). Loom A11.17.

## Quality gates (run by reviewer, not trusted)

- [x] **Test gate:** scoped, not `npm test`. This Mac's local tapestry container is the owner's agent-memory instance, so the full gate never runs here. The suite list comes from the final diff: the 79 top-level suites that read a changed file (the Explorer's words, address, trail, pages and routes, `src/operations/reads.js`, the catalog, STACK.md, SKILL.md, `vite.config.js`), plus the operations folder, where every operation suite runs because `reads.js` changed. They ran through the gate engine inside the safe wrapper (curl and docker stubbed, a dead conf, every endpoint dead).
  - Implementer's run at a35658c8a, `20261213T150217Z-48026-0e3f`: `Overall: FAIL — 5492 passed, 8 failed, 90 skipped across 312 suites`.
  - Reviewer's run at a35658c8a, `20261213T151006Z-14157-fa4b`: `Overall: FAIL — 5491 passed, 9 failed, 90 skipped across 312 suites`. The ninth failure was `harness-lint` L15: the Reviewer had added this review's ledger row to OPEN.md's closed table while the run was going. The row now lives at `ledger/2026-12-13-stack-md-built-count-unchecked.md`. Then `bash scripts/harness-lint.sh` exited 0, and the harness-lint suite run alone gave 85 passed, 0 failed.
  - Apart from that, every failure in both runs is in `safe-to-merge-check` (B1–B3, B5, B6, B8–B10). That suite shells out to the real `curl`, which the wrapper stubs, so it fails on this Mac whatever the diff holds. It reads no file this story changes. `operations/graph/describe-node` passed 18 of 18.
- [ ] `npm run test:playwright`: not run. It targets the live stack on `:7778`, the agent-memory instance.
- [x] **UI build:** `npx vite build` into the scratchpad succeeded. The bundle holds `explorerAdvanced` (its `1e11` threshold) and the read's path, with no raw `require` left.
- [x] **Check figures on the owner's instance:** read-only, at Review. `describe-properties`' own `run`, from this branch, sent every statement to david.tapestry.ninja's public read endpoint. The assistant key came from the instance at runtime. Script and result: `tmp/a11-17-owner-check/` (gitignored; copied to the main checkout's tmp/ before the worktree goes). Every figure in the story holds:
  - **JSON Schema node of written content** (`0227ccfa-…`): labels ListItem, JSONSchema, TapestryNode; "this instance's assistant", `a7173e2c…`; tag nodes 7, ordered d, description, json, name, o, z, z; 8 properties (created_at 1795110103, tapestryJsonUpdatedAt 1797101930); element id `4:48890623-5340-4776-a924-86eff079a7b4:5174`.
  - **Concept header tag by another author** (`bcf39326-…`): "another author", `82b75e47…`.
  - **Name tag node of "The RHF probability interpretation"** (`728c9b5a-…`): "No author recorded"; 4 properties (tapestryKey, type, uuid, value); element id `…:24593`.
  - **Json tag node of "installed firmware"** (`964552a6-…`): its value is 409,029 characters.
  - **A person node:** "No author recorded"; properties pubkey and tapestryKey. **A change entry:** "No author recorded"; its list property typed `LIST<STRING NOT NULL> NOT NULL`.
  - The read's Cypher runs on the instance's Neo4j 5: `valueType`, `elementId` and the `STARTS WITH 'STRING'` CASE. On that instance created_at and kind are stored as FLOAT, not INTEGER; the page draws them the same.
- [x] _Lint not configured — skipped._
- [x] _Typecheck not configured — skipped._

## Spec adherence
- [x] Every acceptance criterion has a passing test: AC1 AP1, AP2, AL2–AL4, WRP1, NWP4, ONP4, WF (X128), RP1; AC2 AP2, AP3; AC3 AP4, AL8; AC4 AP5, AL5, DP5; AC5 AP6, AL6, DP4; AC6 AP7, AL7, AL8, DP2, DP3, DP6; AC7 AP8, AP9, DP7. Each passes at a35658c8a.
- [x] No criterion is silently dropped. "Each state shows in Light and in Dark" is held by tokens alone: AP9 checks that explorer.css has no `.dark .explorer` selector, and the new CSS uses only tokens. No one has looked at it rendered; no live stack was used.
- [x] No behavior added that isn't in the story. The raw table shows every key whole, a change entry's `byPubkey` and a person node's `pubkey` among them. The story settles that (Planning evidence, lines 103–104), and only the owner and the admins can call the read.

## ADR adherence
- [x] Files changed match the ADR's implementation notes, file for file.
- [x] Decisions 1–8 as written:
  - the address and `addressOf`'s query order (`src/lib/explorerTrail.js:85-89`);
  - `advanced` in `useTrailLinks` and `PLAIN`;
  - `assistantKey()` with `ownKeys()` built on it (`src/operations/reads.js:152-161`);
  - the read's two statements, its answer and its order (`src/operations/catalog/graph/describe-properties.js:117-165`);
  - one shared head function each for a word's head (`WordPage.jsx` `wordHeadOf`) and a non-word node's (`NonWordPage.jsx` `nonWordHeadOf`);
  - `AdvancedShell` in place of the word's and non-word node's shells, so there is no check read and no Outlet (`WordPage.jsx:258-266`);
  - CopyText under CopyLink;
  - the three ways in: `WordTabs.jsx:28`, `WordPage.jsx:134`, `WordFields.jsx:311`.
- [x] **Deviations, all ratified by the owner at the Implementation gate on 2026-12-13 and recorded in the test plan's "Corrections at Implementation":**
  - **Decision 9:** STACK.md reads "78 operations are built: graph 60, … plans 97", not the ADR's "70 … graph 52 … plans 89". The ADR worked its figures out from a STACK.md line that was already 8 behind on staging; the loader registers 78 with this story. The catalog's "At a glance (97 operations)" and "Graph reads (33)" are as the ADR says.
  - **Four test corrections:** DP1's count pins, which CC4 forbids; DP4's z-tag previews; DP7's `missing-input`; AP4's square-tag selector. Each changes how a test reads its fixture, not what it requires.
- [x] Layering: `explorerAdvanced.js` is pure CJS and requires only `./explorerWords`, as Decision 7 says. `explorerTrail.js`'s require of `./explorerAddress` is the precedent. AdvancedPage imports nothing from WordPage, so the two never import each other.
- [x] No new dependencies.

## Concept-graph integrity
- [x] No concept handles are touched, and no concept definition changes. No firmware reinstall is needed.
- [x] The assistant key and the owner key are read at runtime (`R.assistantKey()`, `R.ownerKey()`). No pubkey literal appears under `src/` or `ui/` in the diff. The test fixtures hold made-up keys only.

## Things tests can't catch
- [x] No secrets in committed files.
- [x] No leftover debug logging, `console.log`, TODO or commented-out code in `src/` or `ui/`.
- [x] **Error paths:**
  - a 404 `unknown-node` between the two reads shows the not-found card;
  - a 401 or 403 goes to the gate, and the refused head read sends no describe-properties (AP8);
  - a non-string tag value answers no preview;
  - a temporal or spatial value is answered as its string form, since `toJS` leaves those driver objects as they are (`plain`, `describe-properties.js:27-32`; checked by reading, no stack-free test can hold one).
- [x] **Races:** `useProperties` guards with a `live` flag, resets to reading when the key changes, and "Try again" re-runs the effect. CopyText keeps CopyLink's guards: an unmounted press sets nothing, and a refusal is forgotten when `at` changes.
- [x] **Security:** the key is validated by `keyInput` (KEY_PATTERN) at the boundary. Both statements are parameterised; only the constant `PREVIEW_MAX` is interpolated. Access is `owner-and-admins`, and DP7 checks a stranger's 403.

## House rules check
- [x] Concept Graph API authority respected. The read is a graph operation like its siblings.
- [x] No new lint, typecheck or build tooling.

## Product-guide adherence
- [x] Copy is verbatim from the words file. AL1 checks X196–X204, L23 and L25 against `product-team/guides/tapestry-explorer-design-words.md`.
- [x] The new CSS uses the design tokens and existing classes (`explorer-fields`, `explorer-field-list`, `explorer-square-tag`, `explorer-text-control`, `explorer-tab`, `explorer-tab-current`). The reading, failure and not-found states use the existing Status, Bars, FailurePanel and NoNode.

## Findings

### Blocking
None.

### Non-blocking
1. **The branch conflicts with staging in four files.** `origin/staging` (A11.24, A11.25) gains neighbouring lines in `src/lib/explorerAddress.js` (the pictures helpers and `module.exports`), `ui/vite.config.js` (the `explorerPanels` alias), `test/tapestry-explorer-wiring.test.js` (`ALIASED_MODULES`) and `ui/src/pages/explorer/explorer.css` (the end of the file). Each conflict resolves by keeping both sides. Staging adds no operation (its catalog changes touch `_check.js` and `describe-relationship.js`), so the counts stay at 97 and 33, and no word id of this story appears in staging's new words. *Ship step:* merge `origin/staging` into the branch before the PR, recount, and run the scoped gate again on the merged tree.
2. **Code points against UTF-16 units: `src/lib/explorerAdvanced.js:45` and `:77`.** On the owner's instance, Neo4j's `size` and `substring` count code points: `size('😀a')` is 2. `tagEntry` and `rawRows` cut with JavaScript's `slice`, which counts UTF-16 units. An 80-code-point preview that holds a character outside the BMP can therefore lose its last character before the "…". The 300 cut can split a surrogate pair and draw a lone half (�). This is cosmetic, and no test holds such a value. *Optional:* cut by code points (`Array.from(s).slice(0, n).join('')`) in both places.
3. **A change entry's `/relationships?advanced=properties` keeps that path.** In Advanced, NonWordShell's redirect of a change entry's `/relationships` (`WordPage.jsx:125`) is never reached, so the address keeps `/relationships` while "Neo4j properties" shows correctly, and "Copy link" in the context row copies it as it is. The ADR allows it ("An arriving address with `/relationships` and `advanced` opens Advanced too"). Nothing links there. *Optional:* none needed.
4. **ADR Decision 9 still states the stale figures.** The test plan records the correction, and the owner ratified it. *Optional:* the records PR can add one line under the ADR saying so, so that a later reader of the ADR doesn't copy "70 … 52 … 89".

### Harness friction
1. **Nothing checks STACK.md's count of built operations.** On staging it read "69 operations are built: graph 51, … plans 88", while the loader registered 77 and the catalog planned 96. `operations/catalog-counts` checks only the catalog against its rows, and it forbids tests from stating counts. So the line drifted 8 behind unseen, and this story's ADR worked its figures out from it. → OPEN.md row `2026-12-13-stack-md-built-count-unchecked` (meta).
2. DP1's count pins and DP7's `invalid-input` were Test Design slips. The existing guards caught both at Implementation (CC4, and the loader's own `missing-input`). No row.

## Verdict
**PASS**

Every criterion has a test that passes, and the check figures hold on the owner's instance. The design follows ADR 0004, and its one deviation (STACK.md's counts) corrects a stale figure, which the owner ratified. Nothing blocks. Non-blocking 1 is the usual merge of staging before the PR. 2 and 3 are optional.

## After the review (2026-12-13)

Non-blocking 1's merge of staging resolved the four conflicts by keeping both sides, but in `explorer.css` it lost a brace. Git counted the final `}` of both sides' new blocks as shared, so staging's preview rule was left unclosed. The scoped gate passed on the merged tree, since no test read the stylesheet's structure, and the UI was not rebuilt. After #450 deployed, 74% of staging's served CSS was nested inside that rule. TapestryProtocol/tapestry#452 fixed it within the hour and added AP10. The story's Evidence has the detail; OPEN.md row `2026-12-13-merge-resolution-broke-staging-css` holds the harness side.

## On PASS (same commit)
- [x] Story `**Status:**` flipped to `Done` in place.
- [x] Completion detection performed. The result is in the chat, not here.
