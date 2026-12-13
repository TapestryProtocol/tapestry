# Review: Story 2, Opening a node from its tapestryKey, and Not found (rounds 1 to 6)

**Reviewer:** Claude (acting as Reviewer)
**Date:** 2026-12-12
**Diff:** `git diff edc2858f0...5cef488f6` (tests `2538e36bb`, code `5cef488f6`), branch `A11.8-open-by-key-not-found`, Loom A11.8

**Safety.** This machine's `tapestry` container is a live private instance, so I ran no full `npm test`. Every test process went through the safe wrapper (`tmp/explorer-connections-2/safe/safe-run.sh`, gitignored):
- `curl` and `docker` stubbed first on `PATH`;
- a conf file whose Neo4j address is a closed port;
- every endpoint variable on a closed port;
- the container variables unset.

**Method.** The Implementer and the Reviewer are the same session here, as in story 1. An independent reviewer read the diff, the story, ADR 0004 with Amendment 1, the test plan, the binding guides and R3-NotFound, with none of the Implementer's reasoning. It read files only, ran nothing and wrote nothing. I checked each of its findings against the code. I ran the built page in a browser against a fake that reaches no instance. What holds is below.

## Quality gates (run by reviewer, not trusted)

- [x] **Scoped gate, run `20261213T025049Z-66820-1d1d`.** `gate:status` reads: `20261213T025049Z-66820-1d1d [explorer-connections-2-review] started 2026-12-13T02:50:49.816Z on 5cef488f — FAIL, exit 1, 6343 passed, 9 failed, 194 skipped, 344/344 suites; failed: failure-answers-walk, safe-to-merge-check`.
  - **The list.** `tmp/explorer-connections-2/review/derive.js` (gitignored) is story 1's script with this story's names added (`nodeAddressOf`, `NoNode`, `NotFound`, `SKILL.md`, `help-matches-answers`). It takes CI's operations entries, the suites that scan every test file or ledger row, every suite the story added or changed, and every registered suite whose source names a changed file or a touched name: 120 entries. The `operations` entry runs every file under `test/operations/`.
  - **`failure-answers-walk`** failed only its check that `~/.tapestry/lmdb` does not exist. This machine has held that folder since 2026-03-23. Run alone with `HOME` set to a new empty folder, it passed 21 of 21 and left the folder empty.
  - **`safe-to-merge-check`** failed 8 of 17 because the wrapper's `curl` stub refuses the script's requests to the suite's own in-process server on 127.0.0.1. I ran it again with the real `curl` and every other guard in place (`safe-run-nocurl.sh`): it passed 17 of 17 (`tmp/explorer-connections-2/review/safe-to-merge-realcurl.log`). Its source curls only 127.0.0.1 servers it starts itself.
  - **The story's own suites:**
    - `tapestry-explorer-node-address-lib` 13/0/0 and `tapestry-explorer-trail` 23/0/0;
    - every other `tapestry-explorer-*` suite;
    - `external-cli` 55/0/0, including SK3, which holds every `` `tapestry …` `` span in the skill to a real command;
    - `operations/help-matches-answers` 24/0/0, whose HM18 moved the skill's new section (ADR adherence, below).
  - **The stubs** refused `docker` 8 times, each from a live case that then skips. They refused `curl` only in `safe-to-merge-check`.
- [ ] **Full `npm test`:** not run here, for the reason under Safety. CI's `stack-free` check runs the whole gate on the pull request.
- [x] **harness-lint:** `harness-lint: clean (0 violations)`.
- [x] **UI build and lint.** `vite build` succeeds (`tmp/explorer-connections-2/browser/build.log`). ESLint reports no error in `NoNode.jsx` or `NotFound.jsx`. `WordPage.jsx` (3), `ConceptPage.jsx` (1) and `explorerRoutes.jsx` (1) report the same errors they reported at `edc2858f0`, at moved lines.
- [x] **Browser run** (`tmp/explorer-connections-2/browser/notes.md`, gitignored). This branch's build ran against story 1's fake, which reaches no instance, plus Rex: Rover's copy under a key that holds letters. Real react-router-dom, in Dark at 1280 px and Light at 760 px.
  - **P14:**
    - The sample key gives one card with R3-NotFound's measures: title 16 px at 600; lines 14 px, no wider than 768 px; the key in IBM Plex Mono, wrapping anywhere; "Go to Concepts" 44 px high in the accent.
    - main holds X49, X50, X51's first string and the link, and nothing else. The trail reads "Whole graph" alone, and "Copy link" stands.
  - **The move to the short address:**
    - From /explorer/concepts, `/explorer/node/A1B2…5D.?route=concepts&from=x` became `/explorer/node/a1b2…5d` with no query. Rex opened with the trail of rule (f), and Back returned to /explorer/concepts.
    - `{key}/more/x`, `%22{key}%22`, `%3C{key}%3E` and `x/{KEY}` did the same.
  - **The card:**
    - `hello/world`, two keys in two segments, `hello` and `a%20b/c%25zz` show the card naming what the address held, with the trail "Whole graph".
    - In Light, a gone concept's Elements tab with a route shows the card with no tabs. Nothing scrolls sideways at 760 px.
  - **States:** with the read slowed: "Whole graph › a1b2c3d4", the key in mono, "Reading this word…", the bar and the mounted card of bars. With the read failed: X43 and "Try again".
  - **What it found:** Blocking 1, Non-blocking 1 and Non-blocking 2 below.

## Spec adherence

- [x] **Criteria 1, 2, 3, 4, 6 and 7** each have a passing test (test plan, Coverage map). The browser run agrees for 1, 3, 4 and 6.
- [ ] **Criterion 5** fails for one form of "two keys": Blocking 1.
- [ ] **Criterion 7:** the skill's section says what the criterion asks, but its web address is wrong when the agent chose another instance: Blocking 2.
- [x] **No behavior beyond the story.** The reader, the guard, the route `node/:key/*`, NoNode, the skill section and the catalog bullet are what the ADR asks for.

## ADR adherence

- [x] **Decisions 1 to 4 with Amendment 1:**
  - `nodeAddressOf` answers `open`, `found`, `none`, `empty` or null as Amendment 1 lists them (`src/lib/explorerAddress.js:140-150`).
  - The guard reads `useLocation().pathname`, which react-router-dom 7 keeps percent-encoded, and the reader decodes each segment. `found` is a `<Navigate replace>` to the short address in small letters, which reads as `open`, so nothing loops (`ui/src/pages/explorer/WordPage.jsx:114-120`).
  - The route `node/:key/*` follows `node/:key` (`explorerRoutes.jsx`). The harness ranks the routes as react-router-dom's `computeScore` does: 28, 27, and 12 for the catch-all.
  - The reading state is unchanged (Decision 4).
- [x] **Decision 3:** NoNode draws P14 from tokens only, so Light and Dark hold. NotFound keeps no-superset, other-kind and not-word.
- [ ] **Decision 2's "it sends no read"** fails for two keys joined by ".": Blocking 1.
- [x] **Decision 5, with a deviation the Implementer recorded.** The skill's section stands before "## Answers, refusals and exit codes", not directly before "## Never". `operations/help-matches-answers` HM18 holds the headings from "Answers, refusals and exit codes" to "Never" as one run, so the section could not go between them. The section is still before "Never", as LK1 checks, and commit `5cef488f6` says why. This deviation goes into Loom's deviations for A11.8.
- [x] **Files** match the ADR's implementation notes. No new dependency, and no change to `package.json` or `ui/package.json`.

## Concept-graph integrity

- [x] No concept, handle or firmware changes. The Explorer reads what story 7's pages read.
- [x] No hardcoded SBA pubkey in the diff.

## Things tests can't catch

- [x] No secrets, debug logging or commented-out code in the diff.
- [x] **Malformed percent sequences** don't throw. `decoded()` keeps the raw segment (NA9). Non-blocking 3 covers one case where the key is then missed.
- [x] **StrictMode and remounts.** The double effect replaces the same history entry twice. `OneWord` is keyed by the key, so a new key starts a fresh read.
- [x] **The gate.** The guard renders only inside the owner-or-admin outlet. A refused or signed-out reader reads nothing at any address, as NK2 holds.

## House rules check

- [x] Concept Graph API authority respected. No new lint, typecheck or build tooling.

## Product-guide adherence

- [x] **Copy.** X49, X50 (split at `{tapestryKey}`), X51's first and third strings, X85's fourth and X43 are verbatim. "Search the whole graph" is absent, as planning Q2 settled.
- [x] **Design guide.** P14 matches R3-NotFound's structure and measures: the design system's Card, the `explorer-nothing` block, the `h1` in `body`, prose width, and the key in mono, wrapping anywhere. The link computes `display: flex` rather than `inline-flex`, because a flex column blockifies its children; R3-NotFound's own markup does the same.

## Findings

### Blocking

1. **`ui/src/pages/explorer/useTrail.js:83-88, 116-120`: two keys joined by "." show a wrong trail and send a read.**
   - **What happens.** At `/explorer/node/{k1}.{k2}`, the reader answers `none` and the card shows. But `pageOf` takes `k1.k2` as the node's key. `useTrail` writes it as the page step and reads it back through `readRoute`, which splits on ".". So the trail reads "Whole graph › {k1's name} › {k2 cut to 8}", with "Whole graph" and k1 as links, and one `graph resolve` read goes out for k1. The browser run shows exactly this.
   - **Why it blocks.** Criterion 5 says two keys open "the not-found page of criterion 3", whose trail reads "Whole graph" as the current page with no link. Decision 2 says the `none` form sends no read. NK5's held cases join keys only with "/" or ",", so no test catches it.
   - **Asked change.** The trail of a `none` address is "Whole graph" alone, and it reads nothing. Either the page step comes only from a key that reads as one step of its kind, or useTrail takes the page's form from the reader. Add `` `${K.rover}.${K.dog}` `` (or the REX pair) to NK5's held list, checking the trail and that no read goes out.
2. **`clients/cli/skill/SKILL.md:117` (and ADR Decision 5, which it copies): the web address is wrong when the agent chose another instance.**
   - **What happens.** The section says the web address "is the origin you chose with `tapestry use <url>`". The same skill, at line 65, says `--instance` and `TAPESTRY_INSTANCE` win over that default. An agent that wrote through `--instance` would hand its person a link to its default instance. That link opens the not-found card, or the wrong graph.
   - **Why it blocks.** Criterion 7 exists so that agents hand correct links. This sentence gives a wrong one in a case the skill itself documents.
   - **Asked change.** Say the web address is the origin of the instance the command ran against: `--instance`, `TAPESTRY_INSTANCE`, or the default from `tapestry use <url>`. Keep the localhost sentence. Amend Decision 5's wording to match. SK3 still holds, since `--instance` is a known global flag.

### Non-blocking

1. **`src/lib/explorerAddress.js:142` against `pageOf` (`:119`): a capitalised prefix opens the page with only "Whole graph" as its trail.**
   - The reader and react-router-dom match `explorer` and `node` in any case, so `/Explorer/Node/{key}` answers `open`. But `pageOf` matches them case-sensitively, so the trail reads "Whole graph" alone where rule (f) is expected, and the address stays. This was so before the story, and NA10 pins `open`.
   - **Optional improvement.** An Architect call: answer `found` unless the first two segments are exactly `explorer` and `node`, so the page moves to the short address. That also matches criterion 5's "the address the browser then shows". Update NA10 and amend the ADR if taken.
2. **ADR Decision 1 and NA3: "a doubled slash counts for nothing" holds only for the reader.** react-router-dom's `node/:key` cannot match an empty segment, so `/explorer/node//{key}` opens the Concepts table through the catch-all, and the guard never runs (browser run). No criterion names a doubled slash, and no rendered test claims it.
   - **Optional improvement:** say so in the ADR and the test plan.
3. **`src/lib/explorerAddress.js:136-138, 145-146`: one bad percent escape hides a key that is plainly there.** When a segment fails to decode, the whole segment stays raw. `%3C{key}%3E%` then puts `3C` against the key, so the hex run is 38 characters and no key is found. The card names the raw text.
   - **Optional improvement:** decode each valid `%XX` on its own, and add the case to NA9.
4. **Test gaps:**
   - LK2 doesn't check that the catalog says a tool hands the link to a person and opens no page. The text is there; nothing guards it.
   - No rendered test covers a concept address with marks around its key (Decision 2's last bullet). This predates the story.
   - The harness's `matchRoutes` calls `decodeURIComponent` unguarded (`test/tapestry-explorer-trail.test.js:375`), so a rendered malformed-path case throws there, where react-router-dom falls back to the raw path.
5. **Small wording and dead code:**
   - `SKILL.md:120` says "one link for each thing you made or changed". A relationship has no tapestryKey, so "each node" is exact, as the catalog says.
   - `explorerAddress.js:143`: the second `.filter((s) => s !== '')` drops nothing, since a non-empty raw segment never decodes to empty.
   - `explorer.css:722`: `color: var(--text-link)` repeats what `.explorer a` already sets.

### Harness friction

1. None new. The scoped gate list is still derived by a hand-kept script. `safe-to-merge-check` needs the real `curl` under the wrapper, which the safe-wrapper notes already say.

## Verdict

**CHANGES_REQUESTED**: Blocking 1 (criterion 5 and Decision 2) and Blocking 2 (criterion 7 and Decision 5).

Back to Implementation:
- Blocking 1, with its NK5 case.
- Blocking 2, with Decision 5's amendment.
- Any of Non-blocking 1 to 5 the owner takes. Non-blocking 1 needs an Architect call and an NA10 change.

Then round 2 checks each fix as a fresh claim.

---

# Round 2

**Date:** 2026-12-12
**Diff:** `git diff 2a56e45e8...59e7fecaf`: `bfda9c096` (ADR Amendment 2, the test plan's round 1 section, the new and changed tests) and `59e7fecaf` (the fixes)

**Method.** As in round 1, but with a new independent reviewer that had none of round 1's reasoning. It read files only and ran nothing. It checked each of round 1's findings as a fresh claim, including round 1's own suggested wording. Where it could, it read the old code to see whether each new test fails there for its reason. It also looked for faults the fixes bring in. I checked its findings against the code, ran the gate, and ran the built page.

## Quality gates (run by reviewer, not trusted)

- [x] **Scoped gate, run `20261213T031532Z-24130-8f84`.** `gate:status` reads: `20261213T031532Z-24130-8f84 [explorer-connections-2-review-2] started 2026-12-13T03:15:32.764Z on 59e7feca — FAIL, exit 1, 6344 passed, 9 failed, 194 skipped, 344/344 suites; failed: failure-answers-walk, safe-to-merge-check`.
  - The list is round 1's, derived again from `edc2858f0..59e7fecaf` (17 files): 120 entries.
  - The two failures are round 1's, from this machine. `failure-answers-walk` fails on `~/.tapestry/lmdb`. `safe-to-merge-check` fails at the `curl` stub: 9 passed, 8 failed, with the same messages. Round 1 ran both alone and both passed: 21 of 21 with an empty `HOME`, and 17 of 17 with the real `curl`. Neither suite names a file this round changed.
  - The story's suites: `tapestry-explorer-node-address-lib` 13/0/0 and `tapestry-explorer-trail` 24/0/0. Every other `tapestry-explorer-*` suite passes, and so do `external-cli` 55/0/0 and `operations/help-matches-answers` 24/0/0.
  - **Before the fixes**, on `bfda9c096`: NA9, NA10, LK1, NK5 and NK7 failed, each at a check the test plan names. LK2's new checks passed; they guard text that already held.
- [x] **harness-lint:** clean (0 violations).
- [x] **UI build and lint.** `vite build` succeeds (`tmp/explorer-connections-2/browser/build-2.log`). ESLint reports no error in `useTrail.js`, as at `edc2858f0`.
- [x] **Browser run** (`tmp/explorer-connections-2/browser/notes-2.md`, gitignored). The build of `59e7fecaf` ran against the same fake, which reaches no instance.
  - `/explorer/node/{Rex}.{Rover}`, `/explorer/concept/{dog}.{Rover}` and `/explorer/concept/{dog}.` show the card under "Whole graph" with no link. None sends a `graph resolve`, and each keeps its address.
  - `/Explorer/Node/{Rex}`, `/explorer/NODE/{Rex}` and `/explorer/node/%3C{Rex}%3E%` move to the short address, where Rex has the trail of rule (f).
  - Rex's short address, dog's Elements and /explorer/nodes keep their trails.
  - The card's link reads rgb(167, 139, 250) in Dark and rgb(114, 55, 255) in Light, 44 px high, as in round 1.

## Round 1's findings

- [x] **Blocking 1, two keys joined by ".", is fixed** (`ui/src/pages/explorer/useTrail.js:85-95`). The page's own step joins only when it reads back as one step. NK5's held case and NK7 fail on the old code: the trail had two steps with links, and a name read went out. Both pass on the new code.
- [x] **Blocking 2, the web address, is fixed** (`clients/cli/skill/SKILL.md:117`). The order (`--instance`, then `TAPESTRY_INSTANCE`, then the default) matches `clients/cli/src/instance.js:35-40`. The skill still says all four of criterion 7's points, and SK3 holds.
- [x] **Non-blocking 1, the prefix in capitals, is fixed** (`src/lib/explorerAddress.js`). `/Explorer/Node/{key}` answers `found`. Its short address answers `open`, so nothing loops.
- [x] **Non-blocking 2, the doubled slash, is recorded** in Amendment 2, item 3, and in the test plan.
- [x] **Non-blocking 3, decoding, is fixed for the case round 1 named.** A segment that decodes whole gives the same text as before. Nothing is decoded twice, and `%2F` stays inside its segment.
- [x] **Non-blocking 4, the test gaps, are filled:** LK2, NK7, and the harness's fallback decode. Non-blocking 3 below finds one of the new checks weak.
- [x] **Non-blocking 5, wording and dead code, is done.** The link's colour still comes from `.explorer a`, and its hover from `.explorer a:hover`.
- [x] **No regression.** The page-step change alters only a key that reads as two steps or more. Pages with one valid key, the tables, routes with gone steps and the suites' `tk-` keys build the same trail as before.

## Findings

### Blocking

None.

### Non-blocking

1. **`src/lib/explorerAddress.js:146-151`: an escape that stays raw, right before a key, still hides it.** `%A0{key}` finds no key, because `A0` stays against the key. So does a valid character that shares a run with a stray byte, since the whole run falls back escape by escape. The old code did the same.
   - **Optional improvement:** treat an escape that stays raw as a boundary when finding keys, with a case in NA9.
2. **The wording of decoding.** Amendment 2 item 4, the test plan's § Decoding and the module's header say "each valid percent escape decodes on its own". The code decodes each run of escapes as one, and falls back escape by escape only for a run that is not valid UTF-8. The code's comment at `:144` says it right.
   - **Optional improvement:** use that wording in all three places.
3. **`test/tapestry-explorer-node-address-lib.test.js`: LK2's "person" check passes on the bullet's own title**, "for a person".
   - **Optional improvement:** leave the title out of the text the check scans.
4. **NA9's case `%E0%A4%41/{K1}` passes on the old code.** The key in the second segment is found either way. The next case, the held text, is the one that tests the change.
   - **Optional improvement:** drop the first case, or reword its message.
5. **Doc mismatches:**
   - The trail suite's round 1 "EXPECTED NOW" gives NK5's failures in the wrong order: the prefix loop runs before the held list.
   - The test plan's Coverage map still says "NK0 to NK6", without NK7.
   - The harness comment says it keeps a bad path as react-router-dom does. react-router-dom keeps the whole path raw, and the harness keeps each bad segment raw. Every tested case matches the same way.
6. **Optional hardening:**
   - `oneStep` counts the steps but doesn't check their kind. So a node key of `concepts` reads back as a table step, and the trail shows "Concepts" while the page reads. This was so before the story.
   - `nodeAddressOf` compares the raw prefix. So `/explor%65r/node/{key}`, which the router matches, gets null from the reader and a null key in `OneWord`. The address is contrived.
   - The skill's localhost sentence doesn't name `127.0.0.1` or `[::1]`, which "Choose the instance" lists as this machine.

### Harness friction

1. None new.

## Verdict

**PASS.** Round 1's two blocking findings are fixed, and each is tested by a case that fails on the old code for its reason. The five non-blocking findings are fixed or recorded. The story's acceptance criteria hold, and ADR 0004 with Amendments 1 and 2 matches the code. The gate's two failures are this machine's, and both suites pass alone in a clean setup. Round 2's six findings are non-blocking.

---

# Round 3: round 2's findings

**Date:** 2026-12-12
**Diff:** `git diff 79c5eb7d3...92596b2e7`:
- `e68766e8b`: the "Round 2" part of Amendment 2, the test plan's round 2 section, and the tests.
- `7befb4254`: the fixes.
- `f2da1810d` and `92596b2e7`: the one finding of this round.

**Method.** The owner chose to fix round 2's six findings before the pull request. A new independent reviewer read the fixes with none of the earlier rounds' reasoning. It read files only and ran nothing. It checked whether each new test fails on `79c5eb7d3` for its reason, and looked for faults the fixes bring in. I checked its findings against the code, ran the gate, and ran the build of `7befb4254` in a browser.

## Quality gates (run by reviewer, not trusted)

- [x] **Scoped gate, run `20261213T034327Z-46159-924e`.** `gate:status` reads: `20261213T034327Z-46159-924e [explorer-connections-2-review-4] started 2026-12-13T03:43:27.268Z on 92596b2e — FAIL, exit 1, 6345 passed, 9 failed, 194 skipped, 344/344 suites; failed: failure-answers-walk, safe-to-merge-check`.
  - The list was derived again from `edc2858f0..92596b2e7`: 120 entries.
  - The two failures are the same as in rounds 1 and 2, with the same messages. They come from this machine, and both suites pass alone in a clean setup (round 1).
  - The story's suites: `tapestry-explorer-node-address-lib` 13/0/0 and `tapestry-explorer-trail` 25/0/0. All 22 `tapestry-explorer-*` suites, `external-cli` and `operations/help-matches-answers` show 0 failed.
  - **Before the fixes**, on `e68766e8b`: NA9, NA10, LK1, NK5 and NK8 failed, each at the check the test plan names. LK2 passed: it guards text that already held. On `f2da1810d`, NA9 failed at `%25{key}`.
- [x] **harness-lint:** clean (0 violations).
- [x] **UI build and lint.** `vite build` succeeds (`build-3.log` and `build-4.log`). ESLint reports no error in `useTrail.js`.
- [x] **Browser run** (`tmp/explorer-connections-2/browser/notes-3.md`, gitignored). The build of `7befb4254` ran against the same fake.
  - `/explorer/node/%A0{Rex}`, `%E2%80%9C%E2{Rex}`, `/explor%65r/node/{Rex}` and `/explorer/n%6Fde/{Rex}` move to the short address, where Rex has the trail of rule (f).
  - `%E2%80%9C%E2/x` shows the card naming "“%E2/x".
  - With the read slowed, `/explorer/node/concepts` and `/explorer/node/c-{dog}` read "Whole graph" alone, with no `graph resolve`.
  - `92596b2e7` changes only the pure reader, which NA9 covers. It was not run in a browser.

## Round 2's findings

- [x] **1. A raw escape before a key: fixed** (`src/lib/explorerAddress.js`).
  - A run that is not UTF-8 decodes character by character, up to four escapes at a time.
  - An escape that stays as it arrived bounds a run of hex digits when the reader looks for keys.
  - On a segment that decodes whole, `decoded()` gives what `decodeURIComponent` gives. Overlong forms and surrogates stay escape by escape. `%F0%9F%98%80%80` gives the emoji and `%80`.
- [x] **2. The wording of decoding: fixed** in Amendment 2 item 4, the test plan and the module's header. The test messages that kept the old words were reworded in `f2da1810d`.
- [x] **3. LK2's "person": fixed.** The check reads the bullet without its bold title.
- [x] **4. The NA9 case that passed on the old code: dropped.**
- [x] **5. The doc mismatches: fixed.** These are the order of the trail suite's notes, the Coverage map, and the harness comment.
- [x] **6. Hardening: fixed** (Amendment 2, items 6 to 8).
  - `oneStep` checks the step's kind.
  - The prefix is matched as decoded. A `found` moves to the short address, which answers `open`, so nothing loops.
  - The skill names 127.0.0.1 and [::1], matching `clients/cli/src/instance.js:14`.

## Findings

### Blocking

None.

### Fixed in this round

1. **The key scan blanked every `%XX` in the decoded text**, not only escapes kept as they arrived.
   - A `%25` decodes to `%`, so `/explorer/node/%25{key}` became `%12…` to the scan, and the key was lost. At `79c5eb7d3` it answered `found`.
   - The scan now decodes the segments again with a space in place of each escape kept as it arrived (`92596b2e7`). This is what Amendment 2 item 4 and the module's header already said.
   - NA9's new cases `%25{key}` (found) and `{key}/%25{other key}` (none) failed before the fix and pass after.
   - A link escaped twice, such as `%2522{key}%2522`, answers `open` as it did before round 2, and the page shows the card naming it.
2. **Stale test messages and one row of the test plan** were reworded (`f2da1810d`).

### Non-blocking

None open.

### Harness friction

1. None new.

## Verdict

**PASS.** Round 2's six findings are fixed, and so is the one fault the fixes brought in. Each change is tested by a case that fails before it for its reason. The story's criteria hold, and ADR 0004 with Amendments 1 and 2 matches the code. The gate's two failures are this machine's. Story 2 stays Done.

---

## Round 4 (the merge with staging)

**Date:** 2026-12-12
**Diff:** `git diff 310d04dfa f2a36fad4`. The merge `f2a36fad4` brings in `origin/staging` at `8b9ea8cf5` (merge base `d2cf465f0`), where stories 5 and 7 of this epic had landed. It renumbers this story's ADR to 0004, adds its Amendment 3, changes NA6, NA7 and LK2, adds NA12, and adds the test plan's section "The merge with staging (Amendment 3)". This round audits the merge's resolution and Amendment 3 only.

**Method.**
- I did not make the merge. I read `git show --cc f2a36fad4`, then compared each conflicted file both ways: staging against the merge, and round 3 against the merge.
- I checked every citation of 0002 and 0004 across the tree.
- To see what an address does, I ran a scratch copy of the trail suite holding only my 16 probes (`tmp/explorer-connections-2/review/make-r4-probe.js` and `r4-probe.log`, gitignored). It ran through the safe wrapper, on the suite's own harness and fake graph, and changed no file in `test/`.
- No independent checker was used this round.

### Quality gates (gate run read, not trusted)

- [x] **Scoped gate, run `20261213T035830Z-54951-c455`.** The session that made the merge started it, and I was told not to start another. I read its record and its log (`tmp/explorer-connections-2/review/gate-merge.log`) myself. `gate:status` reads: `20261213T035830Z-54951-c455 [a11-8-merge] started 2026-12-13T03:58:30.088Z on f2a36fad — FAIL, exit 1, 6462 passed, 9 failed, 194 skipped, 352/352 suites; failed: failure-answers-walk, safe-to-merge-check`.
  - The list holds 124 entries. It was derived from the 20 files where the merge differs from staging (`changed-merge.txt`), so it takes in stories 5 and 7's suites.
  - The two failures are rounds 1 to 3's, with the same messages. `failure-answers-walk` fails on `~/.tapestry/lmdb`. `safe-to-merge-check` fails at the `curl` stub: 9 passed, 8 failed.
  - This story's suites: `tapestry-explorer-node-address-lib` 14/0/0, so NA12 runs, and `tapestry-explorer-trail` 25/0/0.
  - Story 5's suites: `tapestry-explorer-word-relationships` 10/0/0, `-lib` 6/0/0, and `operations: graph list-node-relationships` 7/0/0.
  - Story 7's suites: `tapestry-explorer-relationship` 11/0/0 and `-lib` 7/0/0.
  - All 25 `tapestry-explorer-*` suites show 0 failed.
- [x] **harness-lint:** clean (0 violations).
- [x] **UI build and lint.** `vite build` of `f2a36fad4` succeeds (`tmp/explorer-connections-2/browser/build-merge.log`). ESLint reports the same errors in the three conflicted UI files as on staging: `WordPage.jsx` 3, `explorerRoutes.jsx` 2 (staging's `ToOverview` and `ToWordOverview`), `useTrail.js` 0.
- [ ] **Browser run:** none this round. The probes ran on the suite's harness instead.

### The merge

- [x] **Nothing of staging's is lost.**
  - The five conflicted files are `explorerAddress.js`, `explorerRoutes.jsx`, `WordPage.jsx`, `useTrail.js` and `test/registry.js`. The merge keeps all of staging's side of them except seven lines, and each of those is a line this story replaces on purpose:
    - the export list, now with `nodeAddressOf`;
    - the route table's comment line for `/explorer/node/{key}`, now two lines plus a line for more path;
    - in `WordPage.jsx`, the router import (now with `Navigate` and without `useParams`), `useParams()` (now the guard), and the not-found body (now `NoNode`);
    - in `useTrail.js`, the concept and node page steps, now through `oneStep`.
  - `registry.js` keeps every line of staging's, and adds this story's entry.
  - `explorer.css`, the skill and the catalog were changed by staging too. There the merge removes no line of staging's and adds this story's lines alone (19, 11 and 1, as in this story's diff from `d2cf465f0`).
  - Staging did not touch the PRD, the queue, `ConceptPage.jsx`, `NotFound.jsx` or the trail suite. There the merge holds this story's diff from `d2cf465f0`, with the same line counts, plus the six renamed citations in the trail suite.
  - The epic file keeps both sides.
- [x] **Story 5's behaviour holds.**
  - `node/:key` keeps its three children (`explorerRoutes.jsx:71-81`), and its from-rewrite keeps `pathname`.
  - `/explorer/node/{key}/relationships` mounts the Relationships tab and sends its read, under rule (f)'s trail (P4). This suite's fake serves no relationships, so the tab shows its failure panel.
  - WRP2 passes: an unknown child keeps its query.
  - By the code, moving between tabs keeps `OneWord`'s key, so it should not mount again or read again. I did not probe a tab switch.
- [x] **Story 7's behaviour holds.** Its route and its relationship trail step are kept. `oneStep` (`useTrail.js:89-93`) sits beside them, and it handles the new step kind: a node key that reads back as an `r-…` step fails `read[0].node === step.node`.
- [x] **This story's guard, card and `oneStep` hold.** The guard (`WordPage.jsx:88-95`) runs before the parent's `Outlet`, so a `found` or a `none` draws no child.
- [x] **Citations.**
  - Every `tapestry-explorer-connections/0002` left in the tree is story 5's. That covers its story, test plan, suites, `list-node-relationships`, `WordOverview`, `WordTabs`, `WordRelationships`, `WordPage.jsx:20`, `vite.config.js:57`, `registry.js:582` and the catalog's row for `list-node-relationships`.
  - The bare "ADR 0002 Decision 4" at `explorer.css:1392` is story 5's too.
  - Every citation of this story's ADR says 0004, and story 7's 0003 is unchanged.
  - The merge also moved three citations in rounds 1 to 3 of this file, as Amendment 3 item 1 says.
- [x] **Amendment 3's claims that hold:**
  - `found` opens the Overview: `/Explorer/Node/{key}/relationships` and `/explorer/node/{KEY}/relationships` move to `/explorer/node/{key}` (P5, P5b).
  - `hello/relationships` reads, then shows the card naming `hello` (P6).
  - `hello/x` is `none`, with no read (P10).
  - `/explorer/node/{key}/more?route=…&from=…` keeps its query for a word (P2).
  - A key with something around it loses its query (NA6's `{key}./more`).
  - NA6, NA7 and NA12 match the code.

### Findings

#### Blocking

1. **`ui/src/pages/explorer/WordPage.jsx:67, 79, 88-95` with `src/lib/explorerAddress.js:226-227`: more path after a correctly written key moves only once the page read answers a word. Amendment 3 says it always moves.**
   - **What happens.** The guard answers `open` for `{key}/more`, so `OneWord` mounts at the long address. Story 5's `*` child, `ToWordOverview`, renders through the `<Outlet>`, and only `CheckedWord` and `UncheckedWord` draw that `<Outlet>`. So for any other outcome nothing moves:
     - **A key that names nothing.** `/explorer/node/{GONE2}/more` shows the card naming the key, but the browser keeps `/explorer/node/{GONE2}/more`, and "Copy link" copies it (P1). At round 3 it moved to `/explorer/node/{GONE2}` first. NK5's `{GONE2 in capitals}.` case says what the story meant: "a mangled key that names nothing moves to its short address too".
     - **While it reads.** The address stays, and the trail reads "Whole graph" alone, not "Whole graph › a1b2c3d4" (P3). `pageOf` reads a node address of four segments with no tab as no page (`explorerAddress.js:154`).
     - **A failed read.** X43 and "Try again" show at the long address, under "Whole graph" alone (P3b).
     - **A node no concept reaches.** The same code path applies. I did not probe it.
   - **Why it blocks.** Amendment 3 is the contract the owner ratifies before the merge into staging.
     - Its item 2 says "Any other path after the key goes to story 5's `*` child", and that child "moves any other path under the word to its Overview" (ADR 0004 lines 261 and 267).
     - It names "One difference from criterion 5", the kept route (line 270).
     - This is a second difference it does not record. Criterion 5 and the owner's Q3 say the browser then shows the short address.
     - The test plan's line 147 says story 5's `*` route "still brings `/explorer/node/{key}/x` to the short address". That is true only for a word.
     - The comments at `explorerRoutes.jsx:33-35, 77-78` say the same.
     - No test opens a key that names nothing, or a held or failed read, with more path after the key.
   - **Asked change.** One of these, ratified by the owner at the gate:
     - **(a), recommended.** The guard sends `{key}` followed by any path that is not a tab to `nodePath(key)` with the address's query, by a replace, before the read. Every outcome then lands on the short address, and Amendment 3's kept route stays. Story 5's WRP2 should still hold, since the query is kept. Amendment 3's text is then true as written.
     - **(b)** Keep the code, and amend Amendment 3 to say the move waits for the word: until then, and when the key names nothing, the read fails or the node is no word, the address stays as it arrived and the trail reads "Whole graph" alone. Correct the two route comments to match.
     - **Either way:** add a rendered case to NK5 (a gone key, then `/more`: the address it ends on and the card) and to NK6 (a held read, then `/more`: the trail). Correct the test plan's line 147.

#### Non-blocking

1. **`src/lib/explorerAddress.js:154, 225`: a tab segment in capital letters.**
   - react-router-dom matches `relationships` in either case, so `/explorer/node/{key}/Relationships` opens the Relationships tab. But the guard and `pageOf` compare the segment as written, so the trail reads "Whole graph" alone and the address keeps its capital (P7). Amendment 3 says any path after the key except `relationships` goes to the `*` child.
   - Also, `hello/Relationships` is `none`: the card names "hello/Relationships" with no read. `hello/relationships` reads and names `hello` (P6, P8).
   - This is the same kind of thing as round 1's Non-blocking 1, the prefix in capitals.
   - **Optional improvement:** an Architect call. For example, a tab segment not written in small letters answers `found`; or Amendment 3 says how such a segment is treated.
2. **`test/tapestry-explorer-node-address-lib.test.js:269-281`: NA12 stands after `module.exports` and the `require.main` launcher.** It runs (14/0/0), because `run()` reads the list as it grows, but it is out of the file's order.
   - **Optional improvement:** move it after NA11.
3. **Stale ranges.** `test/registry.js:579` and the trail suite's header (`test/tapestry-explorer-trail.test.js:11, 80`) still say "NK0 to NK6", but NK7 and NK8 exist. This predates the merge, which changed line 577 of the same `registry.js` comment.
   - **Optional improvement:** say "NK0 to NK8".
4. **An observation, story 5's: no change asked here.** `/explorer/node/{key}/more?from={a concept not the word's}` makes four navigations before it settles on `/explorer/node/{key}?from={first concept}` (P12).
   - The from-rewrite replaces with the long path. Then `ToWordOverview` replaces with the old query, and the rewrite runs again.
   - Every one after the first is a replace, so Back skips them, and nothing loops.
   - By the code, staging does the same for that address, since its word page also mounts at the long address. I did not run staging. Option (a) of Blocking 1 would remove it.

#### Harness friction

1. None new.

### Verdict

**CHANGES_REQUESTED**: Blocking 1. Amendment 3 does not say what the code does for more path after a correctly written key whose page read answers no word. Nothing tests it. The resolution keeps the behaviour of stories 5 and 7 and of this story, and loses nothing of staging's. The citations are right.

Back to Implementation:
- Blocking 1, as (a) or (b), with its NK5 and NK6 cases and the test plan's line 147. If (b), Amendment 3 and the two route comments too.
- Any of Non-blocking 1 to 3 the owner takes. Non-blocking 1 needs an Architect call.

Then round 5 checks each fix as a fresh claim. This commit leaves the story file as it is (harness-lint L14).

---

## Round 5 (review round 4's findings)

**Date:** 2026-12-12
**Diff:** `git diff 1f8972f32 eecdf358d`:
- `5c7420fc4`: Amendment 3, item 2, rewritten for option (a); NA12 rewritten and moved; new cases in NK5 and NK6; NK9; "NK0 to NK9"; the test plan's subsection "Review round 4".
- `eecdf358d`: the fixes in `src/lib/explorerAddress.js` and `ui/src/pages/explorer/WordPage.jsx`, and new comments in `explorerRoutes.jsx`.

**Method.**
- The owner chose option (a) for Blocking 1 and asked for Non-blocking 1 to 4 too. I did not write the tests or the fixes. I checked each fix as a fresh claim, round 4's own suggested wording included.
- To see the tests fail before the fixes, I extracted `5c7420fc4`, which is the new tests on the old code, into `tmp/explorer-connections-2/review/r5-old/` (gitignored). I ran its two suites from there through the safe wrapper. No file in `test/` changed.
- To see what each address does, I ran 34 probes on the trail suite's own harness and fake graph, on both trees (`make-r5-probe.js`, `r5-probe-new.log`, `r5-probe-old.log`, gitignored). They are round 4's P1 to P12 plus 19 new ones, Q1 to Q19.
- No independent checker was used this round.

### Quality gates (gate run read, not trusted)

- [x] **Scoped gate, run `20261213T041621Z-79881-71ec`.** The session that wrote the fixes started it, and I was told not to start another. I read its record and its log (`tmp/explorer-connections-2/review/gate-round4.log`) myself. `gate:status` reads: `20261213T041621Z-79881-71ec [a11-8-round4-fix] started 2026-12-13T04:16:21.661Z on eecdf358 — FAIL, exit 1, 6463 passed, 9 failed, 194 skipped, 352/352 suites; failed: failure-answers-walk, safe-to-merge-check`.
  - **The list.** The tree was clean at `eecdf358d`. The list is round 4's 124 entries, derived from the 20 files where the merge differs from staging. This round's 8 changed files are among those 20. Derived again from the 8 alone, the list has the same 124 entries. The run holds exactly those, plus the 228 suites under `test/operations/`.
  - **The two failures** are the same as in rounds 1 to 4. `failure-answers-walk` fails only on `~/.tapestry/lmdb` (20 passed, 1 failed). `safe-to-merge-check` fails at the `curl` stub (9 passed, 8 failed). This round I ran both alone:
    - `failure-answers-walk` passed 21 of 21 with `HOME` set to a new empty folder, and the folder stayed empty.
    - `safe-to-merge-check` passed 17 of 17 with the real `curl` (`safe-run-nocurl.sh`). Its source curls only 127.0.0.1 servers it starts.
    - Logs: `r5-faw-emptyhome.log` and `r5-stm-realcurl.log`.
  - **This story's suites:** `tapestry-explorer-node-address-lib` 14/0/0, and `tapestry-explorer-trail` 26/0/0, one test more than at the merge (NK9).
  - **Stories 5 and 7:** `tapestry-explorer-word-relationships` 10/0/0, `-lib` 6/0/0, `operations: graph list-node-relationships` 7/0/0; `tapestry-explorer-relationship` 11/0/0, `-lib` 7/0/0.
  - **The rest:** all 25 `tapestry-explorer-*` suites on the list show 0 failed. The 26th, `tapestry-explorer-gate`, is not on the list, because it names no changed file. `external-cli` 55/0/0 and `operations/help-matches-answers` 24/0/0.
  - **Before the fixes**, on the extract of `5c7420fc4`:
    - `tapestry-explorer-node-address-lib`: 13 passed, 1 failed. NA12 fails at `{key}/more`, which the old reader answers `open`, not `more`. The second step in its notes holds too: the old reader answers `none` for `hello/Relationships`.
    - `tapestry-explorer-trail`: 23 passed, 3 failed. NK5 fails at `{gone key}/more`, which stays at the address as it arrived. NK6 fails the same way at `{key}/more` with its read held. NK9 fails at `Relationships`, because the address keeps its capital.
    - Each test fails at the check its notes and the test plan name, and every other test passes.
- [x] **harness-lint:** clean (0 violations).
- [x] **UI build and lint.** `vite build` of `eecdf358d` succeeds (`tmp/explorer-connections-2/browser/build-r5.log`). ESLint reports the same errors as at the merge: `WordPage.jsx` 3, and `explorerRoutes.jsx` 2 (staging's `ToOverview` and `ToWordOverview`). None is on a changed line.
- [ ] **Browser run:** none this round. The probes ran on the suite's harness, as in round 4. The guard's new `<Navigate>` is built like the one for `found` and like `ToWordOverview`. Earlier browser runs exercised the first, and staging runs the second.

### Round 4's findings

- [x] **Blocking 1: fixed by option (a)** (`src/lib/explorerAddress.js:229-233`, `ui/src/pages/explorer/WordPage.jsx:94`).
  - The reader answers `more` for the key written so, followed by anything except `relationships` written so. The guard sends a `more` to `nodePath(key, null, tab)` with the address's query, by a replace, before `OneWord` mounts.
  - Each outcome round 4 found now lands on the short address:
    - a key that names nothing (P1; Q1 with its route kept), then the card;
    - a read still running, with the trail "Whole graph › a1b2c3d4" (P3);
    - a failed read, then X43 (P3b);
    - a node no concept reaches, which round 4 did not probe: `lonely word` at `/more` moves, then shows its not-word page (Q2).
  - Back skips the address as it arrived (P1c, P9). The target answers `open`, so nothing loops.
  - The test plan's line 147 now puts the merge in the past tense, and its subsection "Review round 4" says what round 4 found. The new cases in NK5 and NK6 fail before the fix (above).
- [x] **Non-blocking 1, a tab in capital letters: fixed**, as Amendment 3 now says.
  - `{key}/Relationships` and `{key}/RELATIONSHIPS` answer `more` with the tab. The page moves to `{key}/relationships`, its query kept, with the trail of rule (f) (P7, Q3). Back skips the address as it arrived (Q4).
  - `{key}/RELATIONSHIPS/x` goes to the Overview with its route (Q5). A gone key followed by `/Relationships` moves to the tab, then shows the card (Q11).
  - `hello/Relationships` is now `open`. It reads `hello`, and the card names `hello`, as for `hello/relationships` (P8, P6). Before the fix, the card named "hello/Relationships" and nothing was read.
  - NA12 and NK9 cover it, and NK9 fails before the fix.
- [x] **Non-blocking 2: fixed.** NA12 now stands after LK2 and before the runner.
- [x] **Non-blocking 3: fixed.** `test/registry.js:579` and lines 11 and 80 of the trail suite say "NK0 to NK9". No other stale NK range is left outside the reviews.
- [x] **Non-blocking 4, story 5's four navigations: gone, as round 4 expected.** `{key}/more?from={wrong}` now makes three: the arrival, the guard's replace, and story 5's own rewrite of `from` (P12). The test plan's row says so.

### Amendment 3 as rewritten, against the code

- [x] **The route.** The route table is unchanged; only its comments changed. Story 5's three children bring every path under `node/:key` to `WordPage`, and the guard moves first. In every probe that moves, the guard's replace is the only move, plus story 5's `from` rewrite in P12. So `ToWordOverview` is never reached, as the amendment says.
- [x] **`open`** is one segment holding no key, alone or before the tab in either case (`:229`). It is also the key written so, alone or before `relationships` written so (`:231`).
- [x] **`more`** with the tab in other letters goes to the tab (`:232`, `tabOfSegment` at `:183`). Any other `more` goes to the Overview. Both keep `search`, built as `ToWordOverview` builds it.
- [x] **`found`, `none` and `empty` are unchanged.**
  - `/Explorer/Node/{key}/more?route=…` moves to the short address with no query (Q7).
  - `{key}/{other key}` shows the card with no read (Q10). `hello/x` and `hello/RELATIONSHIPS/x` are `none` (P10, Q12).
  - `{KEY}/relationships` opens the Overview (P5b).
- [x] **The route is kept** when more path follows a key written so (P2, Q1, Q5, Q17).
- [x] **The module's header and the guard's comment** say the same as the amendment.

### Stories 5, 7 and 1

- [x] **Story 5.**
  - `{key}/relationships` opens the tab and sends its read (P4).
  - A switch from the Overview to the tab reads the word once (Q16). Round 4 did not probe this.
  - The guard, not `ToWordOverview`, now moves WRP2's unknown child. It ends on the same address with the same query, and WRP2 passes.
  - The `from` rewrite is unchanged (P11).
- [x] **Story 7.** Its route and its suites are untouched, and both suites pass.
- [x] **Story 1.** Any other path under a concept still goes to its Overview with its route (Q19).
- [x] **Nothing else changed.**
  - 19 of the 34 probes give the same address, navigations, trail, heading and reads on both trees.
  - Five of those 19 are a word with more path after its key: `/more` then Back, `/relationships/x`, `{key}/{key}`, `{key}/{KEY}` and `/%E0`. Story 5's child used to make the same move after the read, and the guard now makes it before. Neither sends a read twice.

### Findings

#### Blocking

None.

#### Non-blocking

1. **`ui/src/pages/explorer/explorerRoutes.jsx:33-36, 78-79`: the comments say the guard moves any other path under a word.**
   - A path that holds a second key, such as `{key}/{other key}` or `{key}/relationships/{other key}`, shows the card with no read (Q10, NA12).
   - The ADR and the guard's comment in `WordPage.jsx` describe this correctly.
   - **Optional improvement:** add "unless it holds another key, which shows the card".
2. **The test plan's record of the reader's tests is behind.**
   - The Coverage map's row for criterion 5 (line 21) lists "NK5, NK7 and NK8, and NA1 to NA10". It is missing NK9, which is tagged AC5, and NA12.
   - The row for Decision 1 (line 24) also stops at NA10.
   - The row for Decision 2 (line 25) still names the route `node/:key/*`, which Amendment 3 removed.
   - In the merge's section, the row at line 143 still says NA12 holds `{key}/more` and the rest as `open`. The subsection "Review round 4" replaces it, but the row doesn't say so, as line 147 now does.
   - **Optional improvement:** update the three rows, and mark line 143 as replaced by "Review round 4".
3. **ADR 0004 line 273, "One difference from criterion 5", names only the kept route.**
   - `{key}/Relationships` now lands on `{key}/relationships`. That is not the short address that criterion 5 says the browser then shows.
   - The `more` bullet states this with its own example, so it is recorded.
   - **Optional improvement:** name it in that paragraph too, so the owner ratifies both as differences.

#### Harness friction

1. None new.

### Verdict

**PASS.** Round 4's Blocking 1 is fixed by option (a), as the owner chose. Every outcome of more path after a key written so now lands on the short address before the page reads, with the query kept. Its new tests fail on `1f8972f32`'s code at the checks they name. Non-blocking 1 to 3 are fixed, and Non-blocking 4's extra navigations are gone. Amendment 3 as rewritten matches the code, and stories 5, 7 and 1 behave as before. The gate's two failures come from this machine, and both suites passed alone in a clean setup this round. The three findings above are non-blocking. This commit leaves the story file as it is (harness-lint L14), so story 2 stays Done.

### Round 5 findings, checked (afc667a9c)

**Date:** 2026-12-12
**Diff:** `git diff bf6a69422 afc667a9c`. It changes three files, with 12 lines added and 11 removed: ADR 0004, the test plan, and the comments in `explorerRoutes.jsx`.

**Method.** I checked each new sentence as a fresh claim, against `nodeAddressOf` (`src/lib/explorerAddress.js:212-236`), the guard (`ui/src/pages/explorer/WordPage.jsx:90-97`) and the two suites. No independent checker was used.

- [x] **No code changed.**
  - The commit changes only those three files. Every changed line in `explorerRoutes.jsx` is inside the `/** */` header or a `//` comment, and with comments stripped the file is identical before and after.
  - No suite matches that file's comments: CG15 strips them first. The trail suite loads the route table, and it still passes 26 of 26 through `safe-run.sh`.
  - No gate run this time. Since round 5's run `20261213T041621Z-79881-71ec` on `eecdf358`, only docs, comments and this review have changed.
- [x] **Non-blocking 1: fixed** (`explorerRoutes.jsx:33-37, 79-80`).
  - The header now says the guard moves a path with no other key to the word's "Overview", or to the tab when the path is the tab in other letters, by a replace with the query kept, and that a second key shows the not-found card. That is what the code does:
    - the key written so, then path holding no other key, is `more` (`explorerAddress.js:230-232`), and the guard sends it to `nodePath(key, null, tab)` plus `search` by a replace (`WordPage.jsx:94`);
    - two keys or more fall to `none` (`:235`), which draws `NoNode` and sends no read (`WordPage.jsx:95`).
  - The child's comment, "moves it or shows the not-found card", holds too. So nothing this story opens reaches `ToWordOverview`.
- [x] **Non-blocking 2: fixed** (test plan lines 21, 24, 25 and 143).
  - **Line 21** adds NK9, tagged `[AC5]` (`test/tapestry-explorer-trail.test.js:1449`), and NA12. Its pointer is right: "Review round 4", which lists both, is a subsection of "The merge with staging" (lines 137 and 149).
  - **Line 24** adds NA12, which tests Amendment 3.
  - **Line 25** names story 5's routes as what replaced `node/:key/*`, as Amendment 3 says (ADR line 264). It credits NK6 with the move before the read, and NK6's held-read case asserts the move "before the read answers". It credits NK9 with the tab in other letters.
  - **Line 143** is marked as replaced by round 4. Its claim holds against the code and against line 155: of NA12's six cases there, all but `{key}/relationships` now answer `more`.
- [x] **Non-blocking 3: fixed** (ADR line 273). "Two differences from criterion 5" now names both.
  - `/explorer/node/{key}/Relationships` is `more` with the tab `relationships` (`:232`, `tabOfSegment` at `:183`). The guard sends it to `/explorer/node/{key}/relationships` (`nodePath` at `:85`).
  - That is not the short address that criterion 5's "The address the browser then shows" promises, so it is a difference.
  - The added "and lands on the short address" is right for `found`, which moves to `nodePath(key)` with no query (`WordPage.jsx:93`).
  - Outside the reviews, no file says "One difference" any more.
- **Left as it was, not a finding.** These still name `node/:key/*`:
  - the ADR's Decision 2 text (lines 54, 109, 171, 181);
  - the test plan's lines 103 and 200.

  They record the design before the merge, which Amendment 3 and the test plan's merge section supersede. Round 5 did not ask for them.
- [x] **harness-lint:** clean (0 violations).

**Verdict: PASS.** All three of round 5's non-blocking findings are fixed, and each new sentence says what the code does. The commit changes docs and comments only. This commit leaves the story file as it is (harness-lint L14), so story 2 stays Done.

---

## Round 6 (the second merge with staging)

**Date:** 2026-12-12
**Diff:** `git show --cc fa4696a8f`, and `git diff afc667a9c fa4696a8f` on this story's files. The merge brings in `origin/staging` at `daab8f02e` (merge base `8b9ea8cf5`). Two stories had landed there: this epic's story 4, links by key in a word (A11.10, ADR `0004-links-by-key-in-a-word`), and tapestry-explorer-nodes story 2, pages for nodes that are not words (A11.15, ADR `tapestry-explorer-nodes/0002`). Only `WordPage.jsx` conflicted. The merge renumbers this story's ADR to 0005 and rewrites Amendment 3 item 1. This round audits the resolution and the renumbering only.

**Method.**
- I did not make the merge. I compared each changed file both ways: staging against the merge, and round 5 (`afc667a9c`) against the merge. File by file, I also compared this story's diff from staging before the merge (`8b9ea8cf5..afc667a9c`) with its diff after it (`daab8f02e..fa4696a8f`).
- I checked every citation of 0002, 0004 and 0005 across the tree.
- To see staging's non-word pages behind the guard, I ran 19 probes on the non-word suite's own harness and fake graph. They ran in a scratch copy of `test/tapestry-explorer-non-word.test.js` that holds only the probes and logs each navigation (`make-r6-probe.js`, `r6-probe.log`, in the session's scratchpad). The copy ran through the safe wrapper, and no file in `test/` changed.
- No independent checker was used this round.

### Quality gates (gate run read, not trusted)

- [x] **Scoped gate, run `20261213T044340Z-23530-a84c`.** The session that made the merge started it, and I was told not to start another. I read its record and its log (`tmp/explorer-connections-2/review/gate-merge2.log`) myself. `gate:status` reads: `20261213T044340Z-23530-a84c [a11-8-merge2] started 2026-12-13T04:43:40.285Z on fa4696a8 — FAIL, exit 1, 6512 passed, 9 failed, 194 skipped, 359/359 suites; failed: failure-answers-walk, safe-to-merge-check`. The record names commit `fa4696a8f` and a clean tree.
  - **The list** has 128 entries, derived from the 20 files where the merge differs from staging (`changed-merge2.txt`). That is round 4's 124 plus four of staging's suites that name a changed file: `tapestry-explorer-links`, `-links-lib`, `-non-word` and `-non-word-lib`. The run holds those, plus the 231 suites under `test/operations/`, which include staging's three new ones.
  - **The two failures** are the same as in rounds 1 to 5. `failure-answers-walk` fails only on `~/.tapestry/lmdb` (20 passed, 1 failed). `safe-to-merge-check` fails at the `curl` stub (9 passed, 8 failed). I ran both alone. `failure-answers-walk` passed 21 of 21 with `HOME` set to a new empty folder, and the folder stayed empty. `safe-to-merge-check` passed 17 of 17 with the real `curl` (`safe-run-nocurl.sh`).
  - **This story's suites:** `tapestry-explorer-node-address-lib` 14/0/0 and `tapestry-explorer-trail` 26/0/0, the same as at round 5.
  - **Staging's suites:**
    - `tapestry-explorer-non-word` 10/0/0 and `-non-word-lib` 7/0/0;
    - `tapestry-explorer-links` 10/0/0 and `-links-lib` 8/0/0;
    - `operations/graph/describe-non-word`, `list-node-links`, `lookup-nodes` and `list-node-fields` show 0 failed.
  - **Stories 5 and 7:** `tapestry-explorer-word-relationships` 10/0/0 and `tapestry-explorer-relationship` 11/0/0.
  - **The rest:** all 29 `tapestry-explorer-*` suites on the list show 0 failed, and so do `external-cli` (55/0/0) and `operations/help-matches-answers` (24/0/0).
- [x] **harness-lint:** clean (0 violations).
- [x] **UI build and lint.** `vite build` of `fa4696a8f` succeeds. It was built into the scratchpad, and the tree stayed clean. ESLint reports the same three errors in `WordPage.jsx` as on staging (`daab8f02e`) and at round 5. They sit 17 lines lower than on staging, and none is on a merged line.
- [ ] **Browser run:** none this round. The probes ran on the non-word suite's harness instead.

### The merge

- [x] **Nothing of staging's `WordPage.jsx` is lost.** Against staging, the merge removes four lines. This story replaces each one on purpose:
  - the router import, now without `useParams`;
  - the address import, now with `nodeAddressOf`;
  - `useParams()` in `WordPage`, now the guard;
  - the not-found body, which was staging's `NotFound` with X49 and X50 and is now `NoNode`. NWP8 wants X49 and X50 for a missing key, and it passes, because `NoNode` draws both.

  Staging's `describe-non-word` read, `KEY_RE`, `isNonWordKind`, `NonWordHead`, `NonWordShell`, the non-word trail step, and the header citing `tapestry-explorer-nodes/0002` are all kept.
- [x] **Nothing else of staging's is lost.** In every other file, the merge's diff from staging matches this story's diff from staging at round 5 line for line, apart from the 0004-to-0005 citations. Staging also changed the skill, the catalog and the registry, and in those files the merge removes no line of staging's.
- [x] **The guard runs before any read, for words and non-words alike** (`ui/src/pages/explorer/WordPage.jsx:111-119`). It returns a `<Navigate replace>` or `NoNode` before `OneWord` mounts. Both reads come only from `OneWord`'s effect: `list-validation-nodes` (`:136`) and staging's `describe-non-word` (`:141`). In the probes:
  - two keys (a tag node's, then a change entry's) and `hello/x` show the card, with no read of either kind (T6, T7);
  - with `describe-non-word` held, a tag node opened at `/more` is already at its short address and reading (U1);
  - with `list-validation-nodes` held, a change entry opened at `/Relationships` is already at `/relationships` (U2).
- [x] **Staging's non-word pages work behind the guard.**
  - **A change entry's `/relationships` redirect.**
    - `{key}/relationships` reads once, and `NonWordShell` sends it to the Overview (S1, as NWP4).
    - `{key}/Relationships` and `/RELATIONSHIPS` make two replaces: the guard's to `/relationships`, then `NonWordShell`'s to the Overview, with the query kept. Each read goes out once, because `OneWord` keeps its key (S2, S3).
    - `/relationships/x` and `/more` go straight to the Overview (S4, S5).
    - `%22{key}%22/relationships` is `found`, so it lands on the Overview with no query (S7).
    - Non-blocking 2 is the one form that misses the redirect.
  - **A non-word page at `{key}/more`.** Each of these moves to the short address first:
    - a tag node with `?route=nodes`, which then shows its page with the query kept (T1);
    - a person node, which then shows its page (T3);
    - a key that names nothing, which then shows the not-found card (V1);
    - a node outside every concept, which then shows the not-word page "Stray Item" (V2).
  - **`{key}/Relationships`.** A tag node, a person node and a placeholder (at `/RELATIONSHIPS`) move to `{key}/relationships`. There the tab is current, and its read goes out once: `HAS_TAG`, `FOLLOWS` and `REFERENCES` respectively (T2, T4, T5).
  - A word at `/more?route=nodes` behaves as it did at round 5 (W1).
  - The trail reads rule F's "Whole graph › Nodes › {worked-out name}" on every non-word page that loaded. It reads "Whole graph › 00000000" while a page reads, and "Whole graph" on the card.
- [ ] **Citations: right everywhere except the review's rounds 1 to 3 (Non-blocking 1).**
  - Outside the review, every citation of this story's ADR says 0005. Its full name is cited in 14 files, including the catalog's bullet, which LK2 checks.
  - Every `tapestry-explorer-connections/0004` left in the tree is story 4's. Every `tapestry-explorer-connections/0002` is story 5's, and every `tapestry-explorer-nodes/0002` is that epic's story 2's.
  - Apart from this story's ADR and this review, only one line naming 0002 or 0004 differs from staging: this story's own test-plan row about the ADR's number. Every file citing story 4's, story 5's or the nodes ADR is identical to staging's, except this review, the catalog, the registry and `WordPage.jsx`. In the last three, the merge adds only this story's lines.
  - The renamed ADR changes only its title, its Number line and Amendment 3 item 1. Item 1's timing holds: story 4 reached staging (#437, 23:11) between round 4's merge (22:57) and round 5's fixes (23:16).

### Findings

#### Blocking

None.

#### Non-blocking

1. **ADR 0005 line 256, Amendment 3 item 1: rounds 1 to 3 of this review still say 0004.**
   - The item says every citation of the ADR says 0005, "except the review's rounds 4 and 5". But lines 13, 195 and 264 of this file, in rounds 1, 2 and 3, still say "ADR 0004". The first merge moved them there from 0002, as round 4 recorded. 0004 now names story 4's ADR.
   - **Optional improvement:** either move those three citations to 0005, as the first merge moved them to 0004, or have item 1 say that rounds 1 to 5 keep older numbers.
2. **An observation about staging's code; no change asked here.** A change entry at `{key}/relationships/`, with a trailing slash, keeps its address and shows its head and "Advanced" over an empty body (S6).
   - `NonWordShell` compares `location.pathname` with `nodePath(key, null, 'relationships')` exactly (`WordPage.jsx:90`).
   - The guard answers `open` here, because empty segments drop (`explorerAddress.js:213, 231`).
   - Going by the code, staging does the same: its `NonWordShell` is the merge's byte for byte, and its `useParams()` hands `OneWord` the same key. I did not run staging.
   - **Optional improvement** (for tapestry-explorer-nodes #2, or an Architect call here): compare the path without a trailing slash, or have the guard answer `more` for a trailing slash after a key written so.

#### Harness friction

1. None new.

### Verdict

**PASS.** The merge loses nothing of staging's: the only lines of staging's `WordPage.jsx` it drops are the four this story replaces. The guard still runs before both reads, for words and non-words alike. Staging's change-entry redirect, its non-word pages at `{key}/more`, and `{key}/Relationships` all land where they should. In the tree, every citation of this story's ADR outside the review says 0005, and story 4's 0004, story 5's 0002 and the nodes epic's 0002 are untouched. The gate's two failures come from this machine, and both suites passed alone in a clean setup this round. The two findings above are non-blocking. This commit leaves the story file as it is (harness-lint L14), so story 2 stays Done.
