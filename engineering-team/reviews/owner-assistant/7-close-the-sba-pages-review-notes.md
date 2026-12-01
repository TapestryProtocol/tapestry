# Review: Story 7 — Close the SBA page's review notes: two surviving mutants, W5's posters, and the Alert after an SBA-tab publish

**Reviewer:** Claude (acting as Reviewer)
**Date:** 2026-12-01
**Diff:** `git diff 6e280aa26..8d301b2f8` (HEAD 8d301b2f8; 6e280aa26 is origin/staging, the branch point). The commits: story 0b8072493, story approved a71f60879, tests dcdbc8501, implementation 8d301b2f8. The implementation commit changes no file under `test/` (`git show --stat 8d301b2f8`: the story, `AssistantProfileEditor.jsx`, `AssistantAttentionContext.jsx`).

## Quality gates (run by reviewer, not trusted)

- [x] `npm test`, run as `GATE_LABEL=owner-assistant-7-review npm test` on a clean tree, before anything was written:

  `20261201T060945Z-83934-0301 [owner-assistant-7-review] started 2026-12-01T06:09:46.000Z on 8d301b2f — FAIL, exit 1, 8990 passed, 55 failed, 659 skipped, 485/485 suites; failed: router-stream-limit-on-connect, operations/export/markdown-links, operations/export/nostr-agent-through-cli, operations/export/nostr-letters, operations/export/nostr-links, operations/export/nostr-own, operations/export/nostr-send, operations/export/nostr-shared-concepts, operations/export/nostr`

  - **The nine failures are the environmental ones, and nothing else failed.**
    - The eight `operations/export/*` suites fail on `Cannot find package 'micromark'`.
    - `router-stream-limit-on-connect` fails on BSD sed ("the patch must succeed on strfry 1.1.0's connOpen").
    - The diff touches none of their files: no `package.json`, nothing under `src/lib/` or `src/api/strfry/`, no router patch.
  - **The run record is clean.** No suite has `error` or `envChanged`, and `strayErrors` is `[]`. There are 485 suites, one more than at the branch point: the registry gains only this story's suite (371 to 372 entries).
  - **The suites this story adds or touches, and their neighbours, all pass:**

    | Suite | Passed / failed / skipped |
    |---|---|
    | `owner-assistant-attention-catch-up` (new) | 7 / 0 / 0 |
    | `owner-assistant-sba-routes` (K9, T5 added) | 24 / 0 / 0 |
    | `one-writer-assistant-profile` (W5 tightened) | 17 / 0 / 0 |
    | `assistant-attention` | 38 / 0 / 1 |
    | `assistant-trusted-content` | 30 / 0 / 0 |
    | `treasure-map-needs-attention` | 6 / 0 / 0 |
    | `owner-assistant-sba-settings` | 17 / 0 / 0 |
    | `owner-assistant-sba-access` | 8 / 0 / 0 |
    | `owner-assistant-which-screens` | 31 / 0 / 0 |
    | `assistant-profile-checklist-page` | 14 / 0 / 0 |
    | `assistant-duty-menu-page` | 15 / 0 / 0 |
    | `assistant-self-map-page` | 31 / 0 / 0 |
    | `assistant-relay-list-publish` | 32 / 0 / 1 |
    | `my-assistant-page` | 31 / 0 / 0 |
    | `owner-assistant-own-key-wiring` | 16 / 0 / 0 |
    | `owner-assistant-score-surfaces` | 41 / 0 / 0 |

- [x] UI build: from `ui/`, `npx vite build --outDir <scratchpad>/ui-build-review-7 --emptyOutDir` exits 0. The only warning is the chunk-size one that was already there.
- [ ] `npm run test:playwright`: not run. `playwright.config.js` targets `localhost:7778`, and the local stack serves the main checkout, not this worktree, so a run there would test another branch. Story 4's browser check (its review's finding 6) stays the epic's open item, out of this story's scope.
- [ ] _Lint not configured — skipped._
- [ ] _Typecheck not configured — skipped._
- [ ] _Build not configured — skipped._

## Spec adherence

- [x] Every acceptance criterion has a passing test.
- [x] No criterion is silently dropped.
- [x] No behaviour beyond the story. The two misleading comments from review 4 are left alone, as the story's Out of scope says.

| AC | Where it's built | What tests it |
|---|---|---|
| AC-1: a caller's `getAssistantKeys` never chooses the key (M8) | Already built: `src/api/sba/index.js:35` applies the bound lookup after `...deps` | K9 (`test/owner-assistant-sba-routes.test.js:339`): the four publish routes and status, before and after the ask; the caller's lookup is never asked |
| AC-2: the viewer is the session's (M16) | Already built: `src/api/sba/index.js:41` reads only `session.pubkey` | T5 (`:441`): five viewer-ish query names and a body `viewer`; signed-out sessions run no check |
| AC-3: W5 names its posters and definers | Test only | W5 (`test/one-writer-assistant-profile.test.js:653`): the files naming `publishProfile` must be exactly the two posters and the two targets, and only the targets define `publishProfile:` |
| AC-4: before the ask, a tab refresh also re-asks the app-wide answer | `ui/src/context/AssistantAttentionContext.jsx:47` (the provider reads the one it sits in), `:86-90` (`refreshWithOuter` chains when `sameKey`), `:107-110` (hands it out, with `assistantPubkey`) | A1, E2 |
| AC-5: after the ask, only the tab's answer | `:36` (`sameKey`: case-insensitive, a missing or empty key never matches) | A2, E3 |
| AC-6: every other page as today | The app's provider has no outer, so `outerRefresh` is null and `refreshWithOuter` is its own `refresh` | A3, for the owner before and after the ask and for a customer |
| AC-7: the editor's publish re-asks its page's answer | `ui/src/components/AssistantProfileEditor.jsx:106` (`useAssistantAttention()`), `:273` (`attention.refresh()` after a successful publish and its `loadStatus()`) | E1 (Edit Assistant Profile, three users), E2, E3 (SBA tab), E4 (a refusal re-asks nothing, on both pages) |
| AC-8: nothing else changes | — | The gate above and the UI build |

**AC-5's premise, checked on the server.** After the ask, nothing the SBA tab publishes feeds the app-wide answer:
- `/api/assistant/attention` computes the four identity actions for the owner's own key (`src/api/assistant/attention.js:379`).
- Its Trusted Content check reads the viewer's own Map, a kind 10040 by the owner (`src/api/assistant/trustedContent.js:88`), never one the SBA signs.
- So skipping the outer re-ask after the ask loses nothing.

**Mutants.** Each was applied to the code, run against the named suites through their `run()`, and reverted with `git checkout -- <file>`. After each revert, `git status --short` and `git diff --stat` were empty. The W5 mutant's file was deleted.

| # | Mutant | Result |
|---|---|---|
| M8 | `src/api/sba/index.js:35`: `{ getAssistantKeys: …, ...deps }` | killed: K9 alone (23 / 1) |
| M16 | `:41`: viewer from `req.query.viewer`, falling back to the session | killed: T5 alone (23 / 1) |
| M16b | `:41`: viewer from `req.body.viewer` when signed in | killed: T5 |
| W5 | a third file, `ui/src/pages/scratch-g59f/Alias.jsx`, copies `useAssistantTarget().api.publishProfile` into `where` and fetches it | killed by the new W5 (16 / 1). The old W5, from `6e280aa26`, passed it (17 / 0): the gap review 4 found |
| U1 | both UI files back to `dcdbc8501` (no implementation) | A1, E1, E2, E3 fail; A2, A3, E4 pass, as the test plan's Verification says |
| U2 | always chain: `outerRefresh = outer ? outer.refresh : null` | killed: A2, E3 |
| U3 | the editor's `attention.refresh()` moved into `finally` | killed: E4 (both pages) |
| U4 | the listener calls `refreshWithOuter()` | killed by text only: `assistant-trusted-content` D1 and `treasure-map-needs-attention` S4. The new suite's stub never announces |
| U5 | the own `refresh` itself chains, under its old name, so the listener chains too | **survived** (non-blocking 4) |
| U6 | `sameKey = (a, b) => a === b` | **survived** (non-blocking 4) |

W5's whole-word match on real code: ten files under `ui/src` name `publishProfileTag`, `publishProfileTagAssertion` or `publishProfileTagAssertionWithReport`, and W5 passes. No `.ts`, `.tsx`, `.cjs`, `.vue` or `.svelte` file exists under `ui/src` or `public/`, so the suite's extension filter misses nothing.

## ADR adherence

- [x] No ADR. The story is a Bug under Standard, and its "Why no ADR" holds: three notes are tests only, and review 4 named the fourth's fix.
- [x] ADR 0004 decision 3 is extended, not changed. "Without them it behaves exactly as today" still holds. The app's provider has no outer, so what it hands out is its own `refresh`. The only addition is `assistantPubkey` in the value, which `useAssistantAttention()` doesn't pass on. The context isn't exported, so nothing else reads it.
- [x] No new dependencies.
- [x] Deviations: the four recorded ones match the diff.
  - **The provider chains by key.** As written, at `:47` and `:86-90`.
  - **The listener stays own-only, under the name `refresh`.** This is at `:95-105`. The first implementation gate run, `20261201T055153Z-65459-64c7`, failed exactly D1 and S4 on the listener's text, and the next, `20261201T055902Z-70427-8520`, failed only the nine.
  - **The editor's `want()` adds no request.** On Edit Assistant Profile the page renders `TopBar` (`EditProfile.jsx:65`), whose `BrainstormUserMenu` mounts `TopBarAlert` for every signed-in viewer (`BrainstormUserMenu.jsx:231`). `TopBarAlert` already calls `useAssistantAttention()` (`TopBarAlert.jsx:39`), and the editor renders only for a signed-in viewer. On the SBA tab, `ProfileChecklistPanel` already wants the tab's answer (`ProfileChecklist.jsx:95`).
  - **No baseline `npm test` before coding.** Recorded as such.

## Concept-graph integrity

- [x] No concept, schema, firmware or wire-format change. There are no handles to check and no firmware reinstall.
- [x] Not applicable: no concept lookups.

## Things tests can't catch

- [x] No secrets. There is no 64-hex literal in the diff: the tests' keys are `'1a'.repeat(32)` and the like, or generated. The SBA's pubkey is still read at runtime (`SbaSettings.jsx:35`, `useConfig().taPubkey`).
- [x] No debug logging, `TODO` or commented-out code. The one added `console.log` is the new suite's runner header, as in the sibling suites' runners.
- [x] **The harness against a browser.** `test/helpers/jsxRender.js` is not React. I checked each place where that could matter:
  - **Context.** The inner provider's `useContext` runs before it pushes its own value. The harness does the same (`jsxRender.js:194-198`), so it reads the outer provider, as React does.
  - **Batching.** The app is React 19 under `createRoot` (`ui/src/main.jsx:2,11`), so the two `setAttempt` calls in `refreshWithOuter` render once. The harness applies them unbatched but renders on the next settle turn. Either way each provider's request key moves once: one fetch each, which is what A1 and E2 count.
  - **Effect order.** The harness runs a parent's effects before its children's; React runs children's first. Nothing here depends on the order: `want()` and the provider's fetch effect meet on the next render either way.
  - **What the counts stand for.** The probes count requests, not pixels. `TopBarAlert` reads the outer provider. While the answer is re-checked its pill hides (`ui/src/utils/topBarAlert.js:38`), then it shows the new answer. Every refresh has always done this, so that is the intended catch-up, not a regression.
- [x] **No loops, no doubled requests.**
  - Chaining only goes outward, and the app's provider has no outer.
  - The inner provider now re-renders when the outer's value changes, but no effect of its own depends on that value. `refreshWithOuter`'s identity changes only when `outerRefresh` does, that is, when the keys start or stop matching.
  - A1 and E2 pin exactly one more request of each answer.
  - One redundant request is possible in a degraded state (non-blocking 3).
- [x] **Error paths.** A refused publish throws before `loadStatus()`, so nothing is re-asked (E4). A failed `loadStatus()` catches its own error, and `attention.refresh()` still runs after it, which is harmless.
- [x] **Security.** Nothing in this diff reaches a route or the route table. K9 and T5 pin two guarantees of the owner-only routes that had no test.

## House rules check

- [x] Concept Graph API authority: not engaged; no concepts.
- [x] No new lint, typecheck or build tooling. The new suite reuses `jsxRender.js`, over the existing `typescript` dependency.
- [x] Per-deployment SBA pubkey: no literal.
- [x] ADR 0015's `LEGACY_*` constants are untouched.

## Product-guide adherence

- [x] Not applicable. No PRD backs this story, and it adds no words to any screen.

## Findings

### Blocking

None.

### Non-blocking

1. **The test plan's "Not covered" line misnames one suite** (`7-close-the-sba-pages-review-notes.test-plan.md`, § Edge cases). It says `assistant-outbox-relays-page` pins the outbox panel's `attention.refresh()`. That suite never mentions `refresh`. The pin is `assistant-relay-list-publish` S4 (`test/assistant-relay-list-publish.test.js:611`). The other three named suites do pin theirs. Optional: correct the name.
2. **Story 7's number, and the epic's list.**
   - The story's Background says "the docs story (G5.9.g) took 6, the number ADR 0001 gave it". But ADR 0001 numbers the docs story 4 (`decisions/owner-assistant/0001-…:152`). The 6 comes from the epic's list (`epics/owner-assistant.md:25`).
   - The epic's rule at `:18` (a story takes its Loom letter's number) would give G5.9.f the 6.
   - The epic also has no row for story 7. Stories 4 and 5 each added theirs in their story commits (707be0c09, 8fa6536d2).
   - Optional: fix the sentence, and add the epic's row with the On PASS bookkeeping.
3. **One redundant app-wide request while the SBA's pubkey is unknown.**
   - Until `useConfig().taPubkey` arrives, or if `/api/assistant/pubkey` fails, the tab's provider falls back to the user's own key (`AssistantAttentionContext.jsx:49`, story 4's fallback). So after the ask, `sameKey` matches there.
   - The panels gate on `target.hasAssistant`, which is `!!taPubkey` (`SbaSettings.jsx:38`). The editor doesn't, so an editor publish in that state also re-asks the app-wide answer.
   - That is one extra request about the right key: no loop and no wrong answer.
   - Optional: compare on the `assistantPubkey` prop alone. Or accept it.
4. **Two survivors.**
   - **U5.** A chaining `refresh` under its old name passes every suite, because D1 and S4 pin the listener's text, not what it does. It would be harmless: `onEventPublished` calls its listeners in one synchronous loop (`ui/src/utils/nostrPublish.js:32`), so React batches the outer's two sets into one request.
   - **U6.** `sameKey`'s lowercasing and its missing-key rule are unpinned. Two providers with no key never fetch, so the missing-key rule changes nothing. The lowercasing matters only where the two sources differ in case. `/api/assistant/pubkey` reads `getOwnerAssistantPubkey()`, which takes `TA_PUBKEY` from the environment unchecked (`src/utils/assistantKeys.js:242-244`). The session's key comes from the stored key file instead (`getOwnerAssistantKeys`, `:221-228`). With strict equality, such a deployment would bring back the stale Alert before the ask.
   - Optional: an A1 variant with the SBA's key in capitals on one side would pin the lowercasing. Nothing is needed for U5.

### Harness friction

None new. Playwright targeting the local stack, which serves the main checkout, is already recorded.

## Verdict

**PASS**

## On PASS (same commit)

- [ ] Story `**Status:**` flipped to `Done` in place. Per the brief, the session applies this bookkeeping and commits; the Reviewer leaves the story's Status alone.
- [x] Completion detection performed. The result is in the hand-off to the session, not in this file.
