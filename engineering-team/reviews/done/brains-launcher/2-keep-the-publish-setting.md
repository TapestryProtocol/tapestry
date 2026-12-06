# Review: Story 2 — A brain keeps its publish setting, and a launch can ask to publish outside

**Reviewer:** Claude (acting as Reviewer)
**Date:** 2026-12-02
**Diff:** `git diff origin/staging...HEAD` (base `1f6f2f4f8`, head `af7d08780`; four commits: story `6fa7a2116`, ADR
`6c5efc836`, tests `4b65b8938`, implementation `af7d08780`)
**Story:** `engineering-team/stories/brains-launcher/2-keep-the-publish-setting.md`
**ADR:** `engineering-team/decisions/brains-launcher/0002-the-brains-env-holds-its-publish-setting.md`
**Test plan:** `engineering-team/stories/brains-launcher/2-keep-the-publish-setting.test-plan.md`

## Quality gates (run by reviewer, not trusted)

- [x] **Launcher suite** (`cd deploy/launcher && npm test`, which runs `node --test "test/*.test.js"`): **159 tests, 159
      pass, 0 fail, 0 skipped**. This is the suite that covers the story. `nostr-tools` resolved through the worktree's
      root `node_modules` symlink to the main checkout, at 2.10.4, the version `deploy/launcher/package.json` pins.
- [x] **Root gate** (`npm test`, read with `npm run gate:status`), run on a clean tree at `af7d0878`:
      `20261203T002404Z-92531-6b87 started 2026-12-03T00:24:04.404Z on af7d0878 — FAIL, exit 1, 9119 passed, 77 failed, 569 skipped, 488/488 suites`.
      Record: `tmp/gate-runs/20261203T002404Z-92531-6b87.json` (`git.dirty: false`).
      All 17 failing suites are environmental and none can be affected by this diff, which touches only `deploy/` and
      `engineering-team/`:
      - 8 × `operations/export/*`: `Cannot find package 'micromark'`. The worktree's root `node_modules` is a symlink to
        the main checkout's, which predates staging's `package.json`.
      - `router-stream-limit-on-connect`: the strfry router-patch suite that fails in every local worktree (the known
        local failure).
      - `pin-a-tag`, `event-tagging-for-tag`, `unified-tags-directory`, `brain-first-tapestry-authoring`,
        `dictionary-concepts`, `information-for-agents`, `summaries-element-count`, `assistant-taggings-publish`: live
        tier against `localhost:7778`, which bind-mounts the main checkout. The failures are null responses, timeouts,
        `docker exec` failures and "expected many concepts; got 9" (the near-empty local graph).
      - None of the 17 failing suites' files mention `deploy/` or `launcher` (`/usr/bin/grep -l` found none). The root
        suites that do cover the launcher, `brains-launcher-repo` and `brains-launcher-service`, PASS, as do
        `deploy-safety-status` and `deploy-safety-sees-installs`.
- [x] **Browser check** (headless Chromium via Playwright, on the launcher's `public/` with `window.nostr` stubbed and
      `/api/*` intercepted). The box loads unticked. Clicking the label ticks it. A ticked launch posts
      `{"slug":"ticked","publishOutside":true}`. The box is unticked again after a launch that succeeds. An unticked
      launch posts `{"slug":"unticked","publishOutside":false}`. Retry posts `{"slug":"oldone"}`. Functionally correct.
      The layout is not: see Blocking 1.
- [x] **Mutation check** on a scratch copy of `deploy/`. These mutants were killed: reading the value after the purge
      (2 tests fail), dropping the `?? 'true'` fallback in `brains.js` (1), `!!` instead of `=== true` in `http.js` (1),
      `restore` ignoring the `.env` value (3), normalising instead of carrying the raw string (1), Retry using a fixed
      value (2), `renderBrain` hard-coding `'true'` (6), the box pre-ticked in `index.html` (1), `page.js` posting
      `{ slug }` (1), and `create` not passing the value on (3). These survived: `brains.js` truthy instead of
      `=== true` (harmless, because `http.js` already makes it a boolean), dropping `?? 'true'` in `restore` (equivalent,
      because `renderBrain`'s default applies to `undefined`), and `page.js` sending `publishOutside = true` regardless of
      the box (see Non-blocking 1).
- [x] _Lint not configured — skipped._
- [x] _Typecheck not configured — skipped._
- [x] _Build not configured — skipped._

## Spec adherence
- [x] Every acceptance criterion has a passing test.
  - AC-1 (default unchanged): `brains.test.js` "#2 AC1" ×2, `compose.test.js` "#2 AC1", `render.test.js` "#2: with no
    publish setting…", `http.test.js` "#2 AC1: only the JSON value true…", and the static form test. The browser check
    confirms the box starts unticked and an unticked launch posts `false`.
  - AC-2 (launch publishing outside): `brains.test.js`, `compose.test.js` and `http.test.js` "#2 AC2". The browser check
    confirms the ticked launch posts `true`. The live `/api/publish-policy` answer is deferred to the droplet check in
    the test plan's "Not covered here". That is acceptable: the template passes `${BRAINSTORM_PUBLISH_LOCAL_ONLY}` into
    the container (`deploy/templates/brain.compose.yml:24`), and the app treats only the exact string `'true'` as
    local-only (`src/api/publish-policy/index.js:31-35`).
  - AC-3 (a roll keeps it): the `compose.test.js` restore tests, the hand-edit test included. A roll is `backend.restore`
    (`brains.js:260`), the same verb these tests exercise.
  - AC-4 (destroy and restore keep it): the same restore verb (`brains.js:212`).
  - AC-5 (brains from before): `compose.test.js` "#2 AC5" ×2: a missing line gives `'true'`, and an odd value is kept.
- [x] No criterion is silently dropped.
- [x] No behaviour beyond the story. Retry and Start fresh carrying the value over is the ADR's reading of "keeps its
      value", and the story's out-of-scope line ("a one-time `.env` edit … which this story makes last") requires it.

## ADR adherence
- [x] Files changed match the ADR's implementation notes: `render.js`, `compose.js` (with the header comment updated
      for `create` and the new verb), `brains.js`, `http.js`, `index.html`, `page.js`, `RUNBOOK.md`, and the four test
      files. **One file is outside the list:** `deploy/launcher/public/page.css:22` (a new `label.check` rule). The ADR
      doesn't list it, and it is the source of Blocking 1.
- [x] Layering is respected. `brains.js` reaches the `.env` only through the new backend verb `readPublishLocalOnly`.
      Only `compose.js` touches files.
- [x] No new dependencies.
- [x] Option A is implemented as decided. The value is carried as the raw string (`compose.js:132`), and it is read
      before the purge (`brains.js:67-69`, ahead of `backend.purge` at line 69).

## Concept-graph integrity
- [x] N/A: no concepts or handles are touched.
- [x] No firmware reinstall needed (ADR: "Firmware reinstall required? No.").
- [x] N/A: no code orients on the concept graph.

## Things tests can't catch
- [x] No secrets in committed files.
- [x] No leftover debug logging or `console.log`.
- [x] No commented-out code.
- [x] Error paths are handled. If `readPublishLocalOnly` throws, it does so inside `runCreate`'s `try`, so the brain
      goes `failed`. A `.env` with no line becomes `'true'`.
- [x] Concurrency: the read and the purge run in the same queued job for the slug, so nothing can write `.env` between
      them.
- [x] Security. The request body can't widen a brain's reach beyond what the owner asked for: only the JSON value
      `true` maps to `'false'` (`http.js:68`), and the request never puts a string into `.env`. The only values
      `create` can write from a request are the literals `'true'` and `'false'` (`brains.js:172`). A raw value carried
      from `.env` comes from an operator's own edit, and `parseEnv` splits on `\n`, so no new line can be injected.

## House rules check
- [x] Concept Graph API authority respected (nothing touched).
- [x] No new lint, typecheck or build tooling.

## Product-guide adherence *(when the story traces to a PRD)*
- [x] N/A: no PRD. The wording follows the ADR exactly: the label "Publish to outside relays" and the hint text match
      `index.html:34-35`.

## Findings

### Blocking
1. **`deploy/launcher/public/page.css:24` (with the new rule at `:22`)**: the launch page's only new control is laid
   out wrong. The page's generic `input { flex: 0 1 14rem; padding: …; border: …; background: … }` rule also applies to
   the new checkbox. Inside the new `label.check { display: flex }`, the checkbox becomes a 14rem flex item (Playwright
   measured its box at 224 × 13 px). The native box is drawn in the middle of that space, about 110 px in from the
   form's left edge, and the label text "Publish to outside relays" sits about 120 px further right. In a screenshot,
   the box floats under the name field, detached from its label. This is the story's only user-facing addition, and
   it is the choice of whether a brain publishes to public relays, so it must read clearly. Tests can't catch it, and
   the browser check above found it.
   Asked change: keep the generic `input` rule off the checkbox, for example
   `label.check input { flex: none; }`, or scope the `input` rule to text inputs. I checked the first option on a
   scratch copy: the box measures 13 × 13 and sits at the form's left edge, directly beside its label. If `page.css`
   stays in the diff, add it to the ADR's implementation notes, or log it as a deviation.

### Non-blocking
1. **`deploy/launcher/test/http.test.js:227`**: `assert.match(js, /publish-outside/, 'publishOutside must be read from
   the #publish-outside box')` doesn't check what its message says. It is already satisfied by the reset line
   `$('publish-outside').checked = false;` (`page.js:218`). With `page.js:208` mutated to `const publishOutside = true;`,
   a page that publishes every brain outside, the launcher suite still passes 159/159. The code is correct today (the
   browser check confirms it), but this is the AC-1 safety property, and the guard is vacuous. Optional improvement:
   assert the read itself, e.g. `/const publishOutside = \$\('publish-outside'\)\.checked;/`. Worth doing in the same
   round as Blocking 1.
2. **`engineering-team/decisions/brains-launcher/0002-the-brains-env-holds-its-publish-setting.md:61-62`**: the
   Consequences line says the request's box is not consulted for a retry "since Retry and Start fresh send no box".
   But the launch form also reaches the retry path: an owner who types the name of their own failed brain gets
   `brains.create` → `retrying` (`brains.js:148`, `:156-165`), and the form does send the box. For a brain that never
   ran, the box the owner has just ticked or unticked is silently ignored in favour of the earlier `.env` value. That
   can go either way, including publishing outside when they just left the box unticked. It's an edge case and the
   brain holds no data yet, so it isn't blocking. Optional: correct the ADR sentence, or honour an explicit box on a
   retry of a never-ran brain. That needs `http.js` to pass `undefined` rather than `false` when the field is absent,
   so that Retry and the form can be told apart.
3. **`deploy/launcher/lib/brains.js:67`**: a brain left `creating` when the launcher restarted is marked `failed` by
   `reconcile()` (`brains.js:284-286`). If it was still queued behind another brain, its `.env` was never written, and
   its Retry reads `null` and launches it local-only, so the owner's tick is lost. It fails toward local-only, which is
   the safe direction. This one needs no change; it is recorded so the RUNBOOK row's "keeps its value … through …
   Retry" isn't read as absolute.
4. **`deploy/RUNBOOK.md:25`**: the row is accurate. Optional: the story's stopgap is "a one-time `.env` edit on the
   droplet", but the runbook doesn't say where that file is or when the edit takes effect. It takes effect when the
   container is next recreated: the next roll, or `docker compose up -d` in the brain's folder. The launcher's own
   `ensureUp` uses `--no-recreate` (`compose.js:151`). A one-line row in the operations table would close the gap until
   G6.7 ships.
5. **`deploy/launcher/lib/brains.js:172`**: the `=== true` here can't be told apart from a truthy check in any test,
   because its only caller (`http.js:68`) already passes a boolean. It's harmless as defence in depth.

### Harness friction
1. ~~The root gate (`test/test.js`) and CI's `.github/workflows/test.yml` don't run `deploy/launcher`'s own suite, so a
   launcher regression goes unseen unless someone runs `cd deploy/launcher && npm test` by hand.~~ **Retracted in round
   2: this is wrong.** `test/brains-launcher-service.test.js`, which is registered at `test/registry.js:231`, runs every
   `deploy/launcher/test/*.test.js` file under `node --test`. Both root gate records for this branch show it passing
   159/159. CI's `test.yml` runs `npm test` across its two parts, so CI runs the launcher suite as well. I took the
   claim from the review brief and the test plan without checking it. See round 2, Non-blocking R2-1.
2. A worktree whose `node_modules` is symlinked to the main checkout fails 8 `operations/export/*` suites on a missing
   `micromark`. That adds to the known local-failure set, and every reviewer has to re-attribute it by hand.

## Round 1 verdict
**CHANGES_REQUESTED**

Fix Blocking 1: the checkbox layout at `deploy/launcher/public/page.css:22-24`. Everything else is sound. The logic, the
read-before-purge ordering, the request-body guard, the tests' coverage of every AC, and the runbook row all hold. I
recommend tightening Non-blocking 1 in the same round.

---

## Round 2

**Date:** 2026-12-02
**Diff:** `git diff 1e679c703..d03b0eef1`. One commit, `d03b0eef1`, which changes three files:
`deploy/launcher/public/page.css` (+1), `deploy/launcher/test/http.test.js` (+2/−1), and ADR 0002 (+10/−2).
Nothing else changed since round 1.

### Quality gates (re-run by reviewer)
- [x] **Launcher suite** (`cd deploy/launcher && npm test`): **159 tests, 159 pass, 0 fail, 0 skipped**.
- [x] **Root gate**, re-run on a clean tree at `d03b0eef1`, because the round-2 diff changes a suite file that the root
      gate runs (through `brains-launcher-service`) and an ADR that `harness-lint` reads:
      `20261203T013809Z-14721-2aed started 2026-12-03T01:38:09.261Z on d03b0eef — FAIL, exit 1, 9254 passed, 148 failed, 361 skipped, 488/488 suites`.
      Record: `tmp/gate-runs/20261203T013809Z-14721-2aed.json` (`git.dirty: false`).
      - The suites the diff can reach all PASS: `brains-launcher-service` (159/0), `brains-launcher-repo` (31/0),
        `harness-lint` (85/0) and `harness-stats` (12/0).
      - The other 37 suites fail for reasons outside this diff. 8 `operations/export/*` suites fail on the missing
        `micromark` package, as in round 1, and `router-stream-limit-on-connect` fails as it does in every local
        worktree.
      - The rest are suites that run against the live `localhost:7778` stack, which serves the main checkout. That stack
        was unreachable for much of round 1's run (its live checks skipped). In this run it was up and busy: there were
        `docker exec … ETIMEDOUT` errors, fixtures "already exists" from another session's writes, a near-empty graph
        ("got 9" concepts), and firmware not installed ("the `set` concept's superset is missing").
      - One failure needed checking. `tl-weighted-sum-method` L0 GUARD refuses to run because the local stack answers
        `allowExternalPublish:true`. That is the local dev container's own setting (`BRAINSTORM_PUBLISH_LOCAL_ONLY` is
        unset in the `tapestry` container). The launcher writes `.env` only for brains it runs on the droplet, so this
        diff can't reach it.
      - No failing suite's file mentions `deploy/` or `launcher`.
- [x] **Browser check** (the same Playwright script as round 1, run against the fixed `public/`). The box measures 13 × 13
      at the form's left edge, directly beside "Publish to outside relays". It loads unticked, and clicking the label
      ticks it. The posts are `{"slug":"ticked","publishOutside":true}`, then `{"slug":"unticked","publishOutside":false}`,
      and Retry sends `{"slug":"oldone"}`. The box clears after a successful launch.
- [x] **Mutation check** on the tightened test. Round 1's surviving mutant (`page.js:208` →
      `const publishOutside = true;`) is now killed: 1 test fails ("#2 AC2: the page sends the box…"). See R2-2 for a
      neighbouring mutant that still survives.

### Each round-1 finding, verified
| Round-1 finding | Fix in `d03b0eef1` | Verified |
|---|---|---|
| **Blocking 1**: checkbox stretched by the page-wide `input` rule | `page.css:23` `label.check input { flex: none; }` | **Resolved.** The box is 13 × 13 and sits beside its label in Chromium. The rule follows `label.check` and wins over the generic `input` rule (`:25`) on specificity. |
| Blocking 1, second half: `page.css` not in the ADR's file list | ADR 0002 Implementation notes gain a `page.css` bullet saying it was added after round 1 | **Resolved.** The bullet describes both rules accurately. |
| **Non-blocking 1**: the page test's `/publish-outside/` assertion was vacuous | `http.test.js:227-228` asserts `const publishOutside = $('publish-outside').checked;` | **Resolved.** The mutant is killed, and the regex matches `page.js:208` exactly. |
| **Non-blocking 2**: ADR said the box isn't sent on a retry, but the launch form reaches the retry path | ADR 0002 Consequences, lines 61-64: "a retry never changes the setting", with the form's retry path named (`brains.js:148`) | **Resolved by documentation**, as the owner approved. The claim holds against the code: a retry of a brain that has run goes through `restore`, which carries the `.env` value; a retry of a never-ran brain reads it before the purge (`brains.js:67`). Neither path reads the request's box (`brains.js:156-165`). `brains.js:148` is the `retrying` line. |
| **Non-blocking 3**: a brain failed before its `.env` existed retries local-only | ADR 0002 Consequences, lines 65-67 | **Resolved**, with an accuracy nit in R2-3. |
| Non-blocking 4 (a runbook row for the hand edit) and 5 (`=== true` in `brains.js`) | Left as they are | Accepted; both were optional. |

### New findings (round 2)

#### Blocking
None.

#### Non-blocking
- **R2-1. `engineering-team/stories/brains-launcher/2-keep-the-publish-setting.test-plan.md:57`** says "The root gate
  (`test/test.js`) does not run these, and neither does CI's `test.yml`." That is false. `test/brains-launcher-service.test.js`
  (registered at `test/registry.js:231`) runs the launcher suite in the root gate, and CI runs `npm test`. My round-1
  harness-friction item 1 repeated this claim and is retracted above. Asked change, which can wait for the next touch
  of the file: correct the sentence.
- **R2-2. `deploy/launcher/test/http.test.js:226`**: `/signedFetch\('POST', '\/api\/brains', \{ slug, publishOutside\b/`
  also matches `{ slug, publishOutside: true }`, because `\b` matches before the `:`. With `page.js:212` mutated that
  way, so that the box is read but `true` is always sent, the suite still passes 159/159. This is the same
  widening-by-the-client risk as round 1's item, one token over. Optional: anchor it as `\{ slug, publishOutside \}\)`.
- **R2-3. ADR 0002 lines 65-66**: the parenthetical names one way a brain fails with no `.env`: the launcher restarting
  while the brain is queued. A restart between the purge and the create, during Start fresh or the retry of a brain
  that never ran (`brains.js:67-72`), ends the same way: `reconcile()` marks it failed and the next Retry finds no
  `.env`. That case is a brain that was publishing outside and comes back local-only, which is still the safe
  direction. Optional: write "for example" in front of the parenthetical, or name both cases.

#### Harness friction
1. The review brief's "Environment facts" said the root gate and CI don't run the launcher suite. The test plan says
   the same (R2-1), and I repeated it in round 1 without checking. The brief and the test plan shared one
   unverified claim. This is a candidate `meta` row.
2. The local `:7778` stack's live-tier suites give a different failing set on every run, depending on whether the stack
   is up and what other sessions are writing to it: 17 failed suites in round 1 and 37 in round 2, on diffs that can't
   reach the stack. Telling which failures are environmental takes per-suite reading each time.

## Verdict
**PASS**

Round 1's blocking item is fixed and verified in the browser. Every acceptance criterion has a passing test that
discriminates. The diff matches ADR 0002, `page.css` included. The launcher suite is 159/159, both directly and inside
the root gate. R2-1 to R2-3 are optional.

## On PASS (same commit)
- [ ] Story `**Status:**` flipped to `Done` in place. *(To be applied by the orchestrating session, which per its brief
      owns the story file. The Reviewer was told not to edit it.)*
- [ ] Completion detection performed. *(Reported to the orchestrating session in chat, not recorded here, per the
      template.)*
