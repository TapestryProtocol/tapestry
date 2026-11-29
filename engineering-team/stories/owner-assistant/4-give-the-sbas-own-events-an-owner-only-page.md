# Story 4: Give the SBA's own events an owner-only page in Settings

**Status:** Done
**Created:** 2026-11-29
**Type:** Feature

## Background

ADR [owner-assistant/0001](../../decisions/owner-assistant/0001-the-owner-gets-a-tapestry-assistant-of-their-own.md) (Loom G5.9) gives an instance's owner a Tapestry Assistant of their own, apart from the instance's Second Brain Assistant (SBA). Story 2 (G5.9.b, on staging) lets the owner ask for it. Once they have asked, the My Assistant pages act on the owner's own key: the profile, the relay list, the Duty Menu and the self-Map.

So today, once the owner has asked, nothing publishes the SBA's own events:
- its profile (kind 0);
- its relay list (kind 10002);
- its Duty Menu (kind 39999);
- its self-Map (kind 10040).

The SBA still signs the owner's work and scores, and the instance's own Map, so readers still need those events to be current. That is part of why the owner held main.

This story is Loom G5.9.d. The owner split it out of G5.9.b on 2026-11-28 (memo 142) and assigned it on 2026-11-29. G5.9.c, the move of the owner's scores, waits on it: the SBA has to drop its score entries from its self-Map before it stops publishing the owner's scores.

The owner chose two things on 2026-11-29:
- **The page lives in the owner's Settings,** beside Assistant Duties.
- **Each section does what its My Assistant page does,** by reusing those pages' parts. This is not a show-and-republish first pass.

Who is affected: an instance's owner, before and after they ask. Nobody else.

## User-facing description

As an instance's owner, I want a page in Settings where I manage the instance's own assistant: its profile and picture, its relay list, its Duty Menu and its self-Map. That way it keeps its public face current after I've taken a Tapestry Assistant of my own, and I can hand my scores over to my own assistant later.

## Acceptance criteria

- [ ] **AC-1: the owner finds the page in Settings.**
  - Settings has a page for the instance's own assistant, reachable from Settings' own navigation, beside Assistant Duties.
  - It names the SBA and shows its pubkey. Whose assistant it is shows on the page, so it can't be mistaken for the owner's own Tapestry Assistant.
- [ ] **AC-2: the profile.**
  - The page shows the SBA's published profile and lets the owner edit and publish it, picture included, as the Edit Assistant Profile page does for a person's own assistant.
  - What it publishes is signed by the SBA's key, never the owner's own Tapestry Assistant's.
- [ ] **AC-3: the relay list.** The page shows the relays the SBA's newest relay list names, and lets the owner edit and publish it, as the Outbox Relays page does. It is signed by the SBA.
- [ ] **AC-4: the Duty Menu.** The page shows whether the SBA's Duty Menu is published and current, and lets the owner publish it, as the Duty Menu page does. It is signed by the SBA.
- [ ] **AC-5: the self-Map.**
  - The page shows what the SBA's self-Map should say and what it says now, and has the Treasure Map page's on/off switch. What it signs is signed by the SBA.
  - What the self-Map should say is what the owner's Map gives the SBA, less what isn't live. Once the owner's Map names their own Tapestry Assistant for scores (G5.9.c), pressing the switch re-signs the SBA's self-Map without them.
  - As first written, this criterion had a switch per category. The Treasure Map page has one switch, and what it claims is computed. ADR owner-assistant/0004 decision 6 corrected it, with the owner's approval.
- [ ] **AC-6: only the owner.**
  - Settings admits admins as well as the owner today (`ui/src/pages/settings/Index.jsx`), and customers not at all. This page is the owner's alone: an admin doesn't see it in Settings' navigation, and an admin who opens its address is told it is the owner's.
  - Every route behind the page refuses anyone but the owner's own signed-in session, whatever the request says. An admin is refused as the generic signer refuses one (ADR security-auth-exposure/0005, decision 3).
  - Nobody can use the page to sign as any key but the SBA.
- [ ] **AC-7: before and after the ask.**
  - Before the owner asks for a Tapestry Assistant of their own, the page acts on the SBA, which is then the same key the My Assistant pages act on. The two show the same state.
  - After the ask, the page still acts on the SBA, and the My Assistant pages act on the owner's own.
- [ ] **AC-8: nothing else changes.**
  - The My Assistant pages, their routes and the attention hub behave as they do today, for the owner and for everyone else.
  - The generic signer's refusal to sign a kind-0 profile stays.

## Concepts touched

None. No concept, schema or firmware change, and no wire-format change. The events published are the same kinds, built the same way, as the My Assistant pages publish today.

## Out of scope

- **The words.**
  - What the profile section offers as a default for the SBA, such as a profile that describes the instance, is memo 140's story on G5.8. Until then the page offers what the Edit Assistant Profile page offers.
  - The words on Avatar, the profile editor and Settings that say which assistant is meant are G5.9.e's.
- **The SBA's identification taggings.** They tie a person to their own assistant, and aren't among the four events G5.9.d names.
- **The SBA's scores, its Trusted Content publishing, and the hand-over** are G5.9.c's.
- **Admins managing the SBA.** Only the owner may.
- **A banner or alert telling the owner the SBA's events are stale.** The attention hub stays about the person's own assistant.

## Open questions

None open for the owner. The owner chose where the page lives and how much it does on 2026-11-29. These are the Architect's:
- how the page reads the SBA's state, since today's pages read the attention answer about the signed-in person's own assistant;
- how the routes act on the SBA by name: Loom's detail says through `getOwnerAssistantKeys`, never `getAssistantKeys`;
- how a second page that writes the SBA's profile sits with ADR assistant-profile/0005's "an assistant's profile has one writer". Before the ask, both this page and the Edit Assistant Profile page write the SBA's profile.
- the Settings path. A child named `assistant` would collide with the old `settings/assistant` redirect (`ui/src/App.jsx`).

## Deviations

Small judgement calls made in Implementation (none changes the ADR's design):

- **`identityActionsFor` merges the hub's default dependencies itself.** It takes `(input, deps)` and runs `{ ...defaultDeps(), ...deps }`, as `handleAssistantAttention` does. So the SBA module passes only its overrides, and `attention.js` doesn't have to export its defaults. The hub passes its own merged deps, so its answer is unchanged.
- **The tab's "own sections" are hash links.** The SBA page's target has `paths: { dutyMenu: '#sba-duty-menu', editProfile: '#sba-profile-editor' }`. Those are ids on the page's Duty Menu heading and on the editor's wrapper. The router doesn't scroll to a hash, so `SbaSettings.jsx` has a small effect that scrolls to the element its hash names.
- **Placeholder words on the SBA page.** The page has a heading, "🧠 Second Brain Assistant", and one line saying whose assistant it is. Each section has a plain heading: Profile, Outbox Relays, Duty Menu, Self-Map. The owner-only line for anyone else is "🔒 The Second Brain Assistant's page is the owner's alone." The panels keep their My Assistant words. All of these are G5.9.e's to replace.
- **The panels draw nothing without an assistant.** The Outbox Relays, Duty Menu and Treasure Map panels return nothing when their target has no assistant, as their pages' bodies did. The checklist panel still draws its seven panels idle, as its page did. Each page keeps its signed-out and no-assistant lines. The checklist's summary line now comes after those lines in the source. It still renders in the same place, because it shows only when they don't.
- **The Treasure Map page's `DUTY_MENU_PATH` constant is gone.** Its Duty Menu link reads `paths.dutyMenu`, and the target's default holds `${ASSISTANT_MANAGEMENT_PATH}/duty-menu`.
- **`GET /api/sba/status` rebuilds `req.query`.** It sets the query to `{ ...req.query, customerPubkey: <session pubkey> }` rather than assigning a field, so a request with no query object can't throw. Other query keys, such as `defaults=0`, are kept.

## Linked artifacts

- Decision: [ADR owner-assistant/0001](../../decisions/owner-assistant/0001-the-owner-gets-a-tapestry-assistant-of-their-own.md), [0002](../../decisions/owner-assistant/0002-one-authoring-key-lookup-and-guards-at-the-key-layer.md) and [0003](../../decisions/owner-assistant/0003-a-lookup-for-the-owners-own-assistant.md)
- Loom task: G5.9.d (split out in memo 142 on G5.9.b)
- ADR: [owner-assistant/0004](../../decisions/owner-assistant/0004-the-sbas-own-routes-and-a-settings-tab-that-reuses-my-assistants-parts.md)
- Test plan: [4-give-the-sbas-own-events-an-owner-only-page.test-plan.md](./4-give-the-sbas-own-events-an-owner-only-page.test-plan.md)
- Review: [4-give-the-sbas-own-events-an-owner-only-page.md](../../reviews/owner-assistant/4-give-the-sbas-own-events-an-owner-only-page.md)
