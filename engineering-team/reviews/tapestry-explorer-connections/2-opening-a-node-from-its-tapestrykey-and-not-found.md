# Review: Story 2, Opening a node from its tapestryKey, and Not found (rounds 1 to 3)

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
