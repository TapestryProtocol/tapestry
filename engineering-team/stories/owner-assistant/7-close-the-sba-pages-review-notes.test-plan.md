# Test Plan: Story 7 — Close the SBA page's review notes

**Story:** `engineering-team/stories/owner-assistant/7-close-the-sba-pages-review-notes.md`
**ADR:** none (a Bug under Standard; see the story's "Why no ADR"). The routes and the second provider are ADR [owner-assistant/0004](../../decisions/owner-assistant/0004-the-sbas-own-routes-and-a-settings-tab-that-reuses-my-assistants-parts.md)'s.
**Date:** 2026-11-30

Two kinds of test here.

- **Mutant-killing tests (AC-1 to AC-3)** pin behaviour the code already has. They pass today. What shows they work is the mutant each one kills, applied to the code, run, and reverted (§ Verification).
- **Failing tests (AC-4 to AC-7)** pin the change. They fail today, because nothing asks the app-wide answer, or any answer, again.

## Coverage map

| Criterion | Test | File | Level |
|---|---|---|---|
| AC-1: a caller's `getAssistantKeys` never chooses the key (M8) | K9 | `test/owner-assistant-sba-routes.test.js` | unit (handlers over stand-in deps) |
| AC-2: the viewer is the session's, never the request's (M16) | T5 | `test/owner-assistant-sba-routes.test.js` | unit |
| AC-3: W5 names its allowed posters and definers | W5 (tightened) | `test/one-writer-assistant-profile.test.js` | source |
| AC-4: before the ask, a refresh inside the SBA tab asks the app-wide answer again too | A1; E2 | `test/owner-assistant-attention-catch-up.test.js` | render (jsxRender) |
| AC-5: after the ask, only the tab's answer is asked again | A2; E3 | same | render |
| AC-6: every other page asks the app-wide answer once, as today | A3 | same | render |
| AC-7: the editor's publish asks its page's answer again | E1, E2, E3; E4 (a refused publish asks nothing) | same | render |
| AC-8: nothing else changes | the full gate (`npm test`) and the UI build | — | gate |

### What each new test does

- **K9.** `createSbaHandlers` is given the usual stand-in deps plus a `getAssistantKeys` that answers the owner's own key, whatever it is asked. Each publish route (profile, relay list, Duty Menu, self-Map) must still sign as the SBA, through `getOwnerAssistantKeys`. The status route must still answer about the SBA. The caller's lookup must never be asked. This runs before and after the ask.
- **T5.**
  - `/api/sba/attention` gets a query naming another viewer (`viewer`, `viewerPubkey`, `pubkey`, `assistantPubkey`, `customerPubkey`) and a body naming one too.
  - The Duty Menu and self-Map checks must get the owner's session pubkey, before and after the ask.
  - With no signed-in session, the same request must answer `signedIn: false`, and no check may run.
- **W5, tightened.** Two lists are named:
  - Every file under `ui/src` and `public/` (`public/kg` aside) whose code, comments removed, names `publishProfile` as a whole word must be one of four: the two posters (`AssistantProfileEditor.jsx`, `ProfileChecklist.jsx`) and the two targets (`AssistantTargetContext.jsx`, `SbaSettings.jsx`).
  - The files that define `publishProfile:` must be exactly the two targets.
  - The old poster check and the two one-home checks stay.
- **A1–A3.**
  - The real `AssistantAttentionProvider` is mounted as the app mounts it, with an Alert probe beside the page. For A1 and A2, a second provider sits inside it, as the SBA tab mounts it: `/api/sba/attention`, the SBA's pubkey, and a panel probe.
  - Each probe calls `useAssistantAttention()`, as the Alert and the panels do.
  - The test waits until both answers are in, calls `refresh()` as a panel does after it writes, settles, and counts requests by path.
- **E1–E4.**
  - The real `AssistantProfileEditor` is mounted on Edit Assistant Profile (the default target, inside the app's provider), or on the SBA tab (the SBA's target, inside the tab's provider, inside the app's).
  - The test presses Publish with the publish route answering success (E4: a refusal), then counts the attention requests.
  - Each run first checks that the press really posted to that target's publish route.

## Edge cases

- [x] **A refresh must not loop.** A1 and E2 want exactly one more request of each answer, so a provider that asked its parent again, and the parent the child, would fail.
- [x] **A refused publish** asks nothing again (E4). The editor's success path is the only one that changes what the checks read.
- [x] **A signed-out request naming a viewer** (T5) is answered signed out with no check, so the viewer can't come from the query even when there is no session.
- [x] **A customer** keeps today's behaviour on every other page (A3) and gets the editor's catch-up on Edit Assistant Profile (E1).
- [x] **The other test-not-run pitfall** (workflow 3): each "nothing happens" assertion is paired with one that the path ran. A2, A3 and E3 check the mount's requests and that the answers are in. E4 checks that the publish was posted. T5 checks that the checks ran.
- [ ] Not covered: the panels' own `attention.refresh()` after a write. That is already pinned by each page's suite (`assistant-duty-menu-page` D4, `assistant-self-map-page`, `assistant-profile-checklist-page` D3, `assistant-relay-list-publish` S4 (the outbox panel)). A1 starts from that call.
- [ ] Not covered: a publish in another tab or app. It is out of scope; it still shows on the next full load.

## Test infrastructure

- Test framework: the Node runner (`npm test`, registry `test/registry.js`); read the result per [Running and reading the test gate](../../README.md#running-and-reading-the-test-gate).
- Render harness: `test/helpers/jsxRender.js` (owner-assistant #5). It needs no new dependency.
- Stand-ins: `useAuth` (sessions shaped as AuthContext builds them: before the ask `ownAssistantPubkey` is the SBA's), `onEventPublished` (never announces), and `fetch` (answers by path and counts).
- No live stack, no concept graph and no firmware. All three suites are stack-free.

## How to run

```
node test/owner-assistant-sba-routes.test.js
node test/one-writer-assistant-profile.test.js
node test/owner-assistant-attention-catch-up.test.js
npm test
```

## Verification

Confirmed on 2026-11-30, on branch `G5.9.f-sba-page-review-notes` at the commit that adds these tests (story at `a71f60879`).

**The new suite fails for the right reason.** Nothing asks an answer again. Its fixtures hold: both answers come in on mount, and the press posts the profile.

```
  ✗ A1: …  the app-wide answer (/api/assistant/attention) is asked again once, since it is about the same key; asked 0 more time(s)
  ✓ A2: …  ✓ A3: … (guards)
  ✗ E1: …  the owner before the ask: the app-wide answer was asked 0 more time(s) after the publish, want 1; … a customer: … 0 …
  ✗ E2: …  the tab's answer was asked 0 more time(s) after the publish, want 1
  ✗ E3: …  the tab's answer was asked 0 more time(s) after the publish, want 1
  ✓ E4: … (guard)
  3 passed, 4 failed
```

**The mutant-killing tests pass today, and each kills its mutant.** Each mutant was applied, run and reverted with `git checkout --`. The reverts were checked clean.

| Mutant | Today | With the mutant |
|---|---|---|
| M8: `const d = { getAssistantKeys: …, ...deps }` in `src/api/sba/index.js` | K9 passes (24/24) | **K9 fails** (23 passed, 1 failed) |
| M16: `const viewer = hex(req.query && req.query.viewer) \|\| (session … )` | T5 passes | **T5 fails** (23 passed, 1 failed) |
| W5: a third file, `ui/src/pages/scratch-g59f/Alias.jsx`, that copies `useAssistantTarget().api.publishProfile` into `where` and posts to it | W5 passes (17/17) | **W5 fails** (16 passed, 1 failed). The old W5 passed it (17/17), which is the gap the review found. |
