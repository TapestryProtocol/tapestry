# Story 7: Close the SBA page's review notes: two surviving mutants, W5's posters, and the Alert after an SBA-tab publish

**Status:** Done
**Created:** 2026-11-30
**Type:** Bug

## Background

Story 4 (Loom G5.9.d) gave the SBA's own events an owner-only tab in Settings. Its review passed, and left four non-blocking notes open ([review](../../reviews/owner-assistant/4-give-the-sbas-own-events-an-owner-only-page.md), findings 2 to 5). Loom G5.9.f collects them:

- **Mutant M8 survives.** No test passes a `getAssistantKeys` in `createSbaHandlers`' deps. So nothing pins that the SBA's bound key lookup is applied on top of what a caller passes (`src/api/sba/index.js`). Today's ready handlers pass no deps, so nothing is exposed. A later caller could be.
- **Mutant M16 survives.** T1's hostile query never names `viewer`. So nothing pins that `/api/sba/attention` takes the viewer from the session, never from the query.
- **W5's poster check is looser than before.** It finds a poster by `fetch(…publishProfile…)`. A file that copies a target's `publishProfile` into a variable with another name before fetching would pass it. Both endpoint strings are still pinned to one home each.
- **The Assistant Alert goes stale after an SBA-tab publish, before the ask.** Each panel on the SBA tab asks only the tab's own attention answer again. Before the owner asks for their own Tapestry Assistant, the SBA *is* their own assistant, so the app-wide answer is about the same key. Yet the Alert and the My Assistant hub keep what they last heard until a reload.

This is Loom G5.9.f. The owner assigned it to themself on 2026-11-30. It is numbered 7, not the 6 the epic's letter rule would give it: the docs story (G5.9.g) already took 6, its place in the epic's list.

## User-facing description

As an instance's owner who hasn't asked for a Tapestry Assistant of their own, when I publish the SBA's relay list, Duty Menu, self-Map or profile from Settings, I want the Assistant Alert to show the change at once, so that it doesn't tell me something still needs attention after I've fixed it.

As a maintainer, I want the tests to fail if the SBA's routes ever let a caller choose the key or the viewer, or if a third page starts posting an assistant's profile, so that the guarantees story 4 relies on can't be lost quietly.

## Acceptance criteria

**The SBA's key can't be chosen by a caller (M8).**
- [ ] **AC-1.** Given `createSbaHandlers` is passed deps whose `getAssistantKeys` hands out another key (the owner's own), when each publish route runs, before and after the ask, then it signs as the SBA. Then the caller's lookup is never asked. When the status route runs, it answers about the SBA. With the bound lookup applied under the caller's deps (mutant M8), this test fails.

**The SBA's attention takes the viewer from the session (M16).**
- [ ] **AC-2.** Given a request to `/api/sba/attention` whose query names a viewer (a customer's pubkey) besides the assistant keys, when it runs, then the Duty Menu and self-Map checks get the session's pubkey (the owner) as viewer. With the viewer read from the query (mutant M16), this test fails.

**W5 names its allowed posters.**
- [ ] **AC-3.** The one-writer suite names, by file:
  - the two files allowed to post an assistant's profile: the profile editor and the checklist's one-click fixes;
  - the two files allowed to define where it is posted: the own target's default and the SBA's page.

  Any other file under `ui/src` or `public` (the April build in `public/kg` aside) that names `publishProfile` fails it. That includes a file that copies a target's `publishProfile` into another variable before fetching. Names like `publishProfileTagAssertion` don't count. Each endpoint string keeps its one home.

**The Alert catches up after an SBA-tab publish, before the ask.**
- [ ] **AC-4.** Given the owner hasn't asked (their own assistant is the SBA), when a panel on the SBA tab publishes and asks its answer again, then the app-wide answer is asked again too. The Assistant Alert and the My Assistant hub then show the change without a reload.
- [ ] **AC-5.** Given the owner has asked (their own Tapestry Assistant is another key), when a panel on the SBA tab publishes, then only the tab's own answer is asked again. The app-wide answer is about the other key, so it is not asked.
- [ ] **AC-6.** On every other page, asking again behaves as today: there is no second answer, and the app-wide one is asked once.
- [ ] **AC-7.** A publish from the profile editor asks its page's answer again, as the panels' publishes do. On the SBA tab before the ask, AC-4 then covers it. On Edit Assistant Profile, the Alert catches up there too.

**Nothing else changes.**
- [ ] **AC-8.** The suites that pass today still pass: `npm test` fails only the environmental suites it fails on a clean tree, and the UI builds.

## Concepts touched

None. No concept, schema, firmware or wire-format change.

## Out of scope

- **The two misleading code comments** from the same review (the route table's note on owner-only, and the profile editor's header). G5.9.e carried them, as G5.9.d's deviations say.
- **Story 4's browser check** (review finding 6): an admin opening `/tapestry/settings/sba`. It needs a signed-in admin on staging; it stays the epic's open item.
- **A tab or app other than this one.** A publish made elsewhere still shows on the next full page load, as the provider's comment says.
- **Polling, or a server push.** The app still asks again only when something in it says to.

## Why no ADR

Under Standard, a bug may skip Architecture when the fix is obvious. Three of the four notes are tests only. For the fourth, the review names the fix: when the tab's assistant is the person's own, also ask the app-wide answer again. That extends ADR [owner-assistant/0004](../../decisions/owner-assistant/0004-the-sbas-own-routes-and-a-settings-tab-that-reuses-my-assistants-parts.md) decision 3 (a second provider inside the SBA's page) without changing it.

## Open questions

None. On 2026-11-30 the owner approved the story with the profile editor's publish in scope (AC-7): today it asks no attention answer again on either page, so after a profile publish the checklist above it, the Alert and the hub stay stale until a reload, on Edit Assistant Profile as well as the SBA tab.

## Deviations

Small judgement calls made in Implementation. None changes ADR 0004's design.

- **The provider asks the one it sits inside, by key.** `AssistantAttentionProvider` reads the enclosing provider through its own context. The `refresh()` it hands out (`refreshWithOuter` in the file) also calls the outer one's when both ask about the same assistant. The value it provides now carries `assistantPubkey` for that comparison; nothing else reads it. Keys compare case-insensitively, and a missing or empty key never matches, so two providers without an assistant never chain.
- **An announced tagging or Map still asks only the provider's own answer.** The `onEventPublished` listener calls the provider's own `refresh()`, not the chained one. The outer provider hears the same announcement itself, so chaining there would ask it twice. The own one keeps the name `refresh`, so the listener's text is unchanged: `assistant-trusted-content` D1 and `treasure-map-needs-attention` S4 pin it, and failed on the gate's first run when it was renamed.
- **The editor asks again after its status reload.** `publish()` calls `attention.refresh()` after a successful publish and its `loadStatus()`. A refused publish asks nothing (E4). The editor now calls `useAssistantAttention()`, which marks its provider wanted. That adds no request on Edit Assistant Profile: the Assistant Alert, in the header on every page, already wants the app-wide answer. On the SBA tab the checklist panel already wants the tab's.
- **Workflow 4's first step, a baseline `npm test` before coding, was not run.** The new tests' failure was shown at Test Design (the test plan's Verification), and the gate ran in full after the change.

## Linked artifacts

- Loom task: G5.9.f (from G5.9.d's review)
- Review that found these: [4-give-the-sbas-own-events-an-owner-only-page.md](../../reviews/owner-assistant/4-give-the-sbas-own-events-an-owner-only-page.md)
- Decision: [ADR owner-assistant/0004](../../decisions/owner-assistant/0004-the-sbas-own-routes-and-a-settings-tab-that-reuses-my-assistants-parts.md) (no new ADR; see Why no ADR)
- Test plan: [7-close-the-sba-pages-review-notes.test-plan.md](./7-close-the-sba-pages-review-notes.test-plan.md)
- Review: [7-close-the-sba-pages-review-notes.md](../../reviews/owner-assistant/7-close-the-sba-pages-review-notes.md)
