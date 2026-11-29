# ADR 0005: The owner's public answer names their own Tapestry Assistant, the owner's session says when their key slot can't be read, and the SBA tab's sections rewrite My Assistant's words by one rule

**Status:** Accepted
**Date:** 2026-11-29
**Story:** `engineering-team/stories/owner-assistant/5-say-which-assistant-each-screen-means.md`

## Context

Story 5 (Loom G5.9.e) makes every screen say which assistant it means. Code was read on this branch at `8fa6536d2`, which is `origin/staging` (`c751c1cfa`) plus the story. The story touches no concept, so the concept graph wasn't probed. No concept, schema, firmware or wire format changes.

The rule is assistant-terms/0001's decision 3: a string about the instance's key says SBA, and a string about a person's own assistant says whose Tapestry Assistant it is. The words are the story's § Words, approved with it.

**How Avatar knows an assistant today** (`ui/src/components/Avatar.jsx`).
- `isOwnerTA` is `pubkey === useConfig().taPubkey`. `taPubkey` comes from `GET /api/assistant/pubkey`, which is public, so it is the SBA for every viewer.
- Any other assistant is badged when the roster lists it (`useAssistantRoster()`, `GET /api/assistant/roster`, public and session-shaped).
- The roster names the SBA for the owner. Story 2 kept it so, since it matches authored content to its person. Two suites pin that: `owner-assistant-own-key-wiring` V5 (`roster.js` and `listInstanceAssistants` never call the own lookups) and `author-scoped-inspection-roster` S6 (a row has exactly four fields).
- So the owner's own Tapestry Assistant is in nothing Avatar reads. It is never badged.
- ConfigContext is where instance identity lives (ADR ta-avatar/0001, sub-decision A1). It fetches `GET /api/owner/pubkey` once at startup. That route is public and answers `{ success, pubkey }` (`src/api/owner/index.js:12-18`).

**What is public about the owner's own already.** `GET /api/assistant/status?customerPubkey=<owner>` is a public read (`routeAccess.js:117`). For the owner it answers the own lookup's pubkey (`getOwnAssistantKeys`, `index.js:350-354,401`) and `ownAssistantAsked` (`:441`). The key also publishes its own profile, relay list, Duty Menu, self-Map, and its "My Tapestry Owner" tagging of the owner. So which key is the owner's own, and whether they have asked, are public facts today.

**How the key store tells an unreadable slot** (`src/utils/secureKeyStorage.js`).
- A record file is one encrypted envelope. Inside it, `privkey` and `nsec` are encrypted again.
- `getStoredPubkey` and `getStoredRole` open the envelope and leave the private fields encrypted (`:288-332`). `hasStoredFile` reads nothing (`:307-313`).
- `askForOwnAssistant` calls a slot unreadable when a file exists and `getRelayKeys` gives no key with a hex pubkey and private key (`assistantKeys.js:166-175`). It returns `{ unreadable: true }`, and provision-key answers 409 `owner-key-unreadable` (`index.js:567-572`).
- An unreadable slot has no readable role. So `hasAskedForOwnAssistant` says no, and every own lookup gives the SBA (ADR 0003 Amendment 1).

**How the three surfaces learn the owner's state.**
- **The session** (`getUserClassification.js:26-50`, `AuthContext.jsx:66-77,170-180`) carries `assistantPubkey` (the SBA for the owner) and `ownAssistantPubkey` (their own once asked, else the same key). `mayCreateAssistant` (`avatarMenuLinks.js:84-88`) reads "the owner before the ask" from those two being equal.
- **The profile editor** reads its target's status. `status.isOwner` and, for the owner, `status.ownAssistantAsked`.
- **Account Setup** reads sign-in only. Its state rule is pure and never waits on `/api/setup/status` (ADR setup-create-account/0001 § Decision 1; `setup-create-account` D3 pins it). It returns `'done'` whenever the user holds an assistant (`createAccountState.js:27`).
- **Brainstorm Settings** reads nothing about the assistant. Its card is one fixed sentence (`BrainstormSettings.jsx:478-486`), pinned word for word by `assistant-management-page` W6.

**The SBA tab's sections.**
- They are the four panels (`ProfileChecklistPanel`, `OutboxRelaysPanel`, `DutyMenuPanel`, `TreasureMapPanel`). Each reads `useAssistantTarget()`, whose `which` is `'own'` or `'sba'`.
- Their words live in four pure copy modules, plus `ACTION.editLink.text` from `actions.js` in the checklist. Pure helpers in those modules return lines from the same objects (`statusLine`, `panelLine`, `inboxLine` and so on). `inboxLine` keeps its two sentences inline.
- Two suites pin those modules' form. `assistant-outbox-relays-page` C1 says `outboxRelaysCopy.js` imports nothing. `assistant-self-map-page` N3 pins `SELF_MAP_COPY`'s keys and the module's exact exports.
- **Some lines a section shows come from the server.** After a press the panels show the route's own summary (`row.message`, through `describeServerPublish`), and a refusal's `error`. The publish routes build them from fixed subjects, such as `"Your Assistant's relay list"` (`relayListPublish.js:46`, `dutyMenuPublish.js:36`, `selfMapPublish.js:47,72-76`). `/api/sba/` runs the same factories, so on the SBA tab those lines say "Your Assistant's" too.
- Only one approved line can't be had by swapping words. The self-Map's instance line drops "also". The explainer line in § Words is exactly what the swap gives.

**G5.9.c is being built in parallel.** It owns `src/api/setup/status.js`, the Activate step and its words, the score readers, and the editor ask panel's line on what moves and what stays (`AssistantProfileEditor.jsx:357-361`).

## Options considered

### Decision 1: how every viewer's avatar learns which key is the owner's own Tapestry Assistant

**1A: the owner's public answer names it.**
- `GET /api/owner/pubkey` answers `ownAssistantPubkey` as well: the owner's own Tapestry Assistant's pubkey once they have asked, else null.
- ConfigContext keeps it beside `ownerPubkey` and `taPubkey`. Avatar compares against it.
- For: one more field on a fetch every viewer already makes, signed in or not. It reads the key's envelope only. It discloses nothing new, as Context shows. The roster isn't touched.
- Against: the public route now reads the key store. Its cost is two small envelope reads, lighter than the status route's, which decrypts the key.

**1B: the roster carries it,** as a field on the owner's row or beside the rows.
- Against: a row has exactly four fields (S6), and `roster.js` and `listInstanceAssistants` must not call the own lookups (V5). The roster means "whose authored content is this". Putting the owner's own key in it invites a later change that moves the owner's authored content to it, which story 2 ruled out.

**1C: read it from published events,** such as the key's "My Tapestry Owner" tagging or the owner's "My Tapestry Assistant" tagging.
- Against: anyone can publish a "My Tapestry Owner" tagging of the owner. Badging on it would let any key wear the owner's assistant badge. The owner's own tagging is optional and often absent. It costs a relay scan on page load. The fact Avatar needs is the instance's own: it holds that key in the owner's slot.

### Decision 2: how the editor, Brainstorm Settings and Account Setup learn, before the press, that the owner's key slot can't be read

**2A: the owner's session says so.**
- `user-classification` adds `ownKeyUnreadable` to the owner's own answer. AuthContext carries it.
- A new `isOwnKeySlotUnreadable(owner)` decides it: a file is in the owner's slot, and its envelope gives no hex pubkey. That is `hasStoredFile` and `getStoredPubkey`. No private field is decrypted.
- One pure rule reads the session for all three surfaces.
- For: no new fetch and no new route. Account Setup stays pure from sign-in. Only the owner learns it: the answer is session-shaped.
- Against: it is as fresh as the session. A slot repaired mid-session shows the line until the next sign-in check.

**2B: the status route says so,** and Settings and Account Setup fetch status.
- Against: status is a public read keyed by `customerPubkey`, so the flag would need its own session gate. Account Setup would wait on a fetch, against ADR setup-create-account/0001. `/api/sba/status` shares the handler.

**2C: `/api/setup/status` says so.**
- Against: that is G5.9.c's file, and only Account Setup reads it.

**2D: only check that a file exists and the owner hasn't asked.**
- Against: a readable key with no role looks the same. The ask would adopt that key, so the line would tell the owner something false.

### Decision 3: how the SBA tab's sections get their words

**3A: one word rule, applied where the SBA tab's sections draw a line.**
- A pure `sbaWords(text)` swaps "your Assistant" for "the Second Brain Assistant", keeping the case of the first letter. It leaves "your Assistants" alone.
- `wordsFor(which)` gives `sbaWords` for `'sba'`, and for `'own'` a function that changes nothing.
- Each panel runs every line it draws through `say = wordsFor(target.which)`. That includes its copy, its helpers' lines, and the server's summaries and refusals.
- The self-Map's instance line is chosen whole for the SBA.
- For: the copy modules, their helpers and the server don't change. So C1 and N3 hold, and the API's words stay memo 140's. The SBA's words can't drift from their twin's. The My Assistant pages run the same code with a function that changes nothing.
- Against: a line a panel draws without `say` keeps its twin's words on the SBA tab. A source sentinel has to guard that.

**3B: SBA twins of the copy objects,** derived once, with each helper taking the words to use.
- Against: `outboxRelaysCopy.js` may import nothing (C1), and N3 pins the self-Map module's exports. Every helper's signature changes, and `inboxLine`'s inline sentences move. The server's lines would still need a path of their own.

**3C: hand-written twins.**
- Against: about ninety sentences in two copies, kept in step by hand.

**3D, for the server's lines only: the `/api/sba/` factories take the subject as a dependency.**
- Against: it changes the API's words, which the story leaves to memo 140. It touches three publish modules for a line the UI can already rewrite.

## Decision

We chose **1A, 2A and 3A.**

1. **The owner's own Tapestry Assistant, for every viewer.**
   - `GET /api/owner/pubkey` answers `{ success: true, pubkey, ownAssistantPubkey }`. `ownAssistantPubkey` is `getOwnAssistantPubkeyFor(owner, { getAssistantPubkeyFor: async () => null })`. That gives the key in the owner's slot once they have asked, and null before: never the SBA. Any failure answers null. The route stays a public read.
   - ConfigContext reads it from the same fetch as `ownerOwnAssistantPubkey`, and offers `refreshOwnerAssistant()`, which asks the route again. AuthContext's `refreshUser()` calls it, so the owner's own badge shows right after the ask.
   - **Avatar**, in this order:
     - **The SBA** (`isOwnerTA`, unchanged: `pubkey === taPubkey`): badged, labelled "Second Brain Assistant". Pictures `[profile.picture, ownerProfile.picture]`, so its own first and the owner's when it has none or its own fails. The letter is the owner's, as today.
     - **The owner's own** (`isOwnersOwnTA`: not the SBA, and `pubkey === ownerOwnAssistantPubkey`): badged, labelled "Tapestry Assistant of <owner>". `<owner>` is the owner's `display_name`, then `name`, then "this instance's owner". Its own picture only, and its own letter.
     - **Any other assistant** the roster lists: unchanged.
   - **What this changes in ADR ta-avatar/0001:** the SBA's own picture now comes before the owner's, as the owner chose on 2026-11-29. The component, the badge and ConfigContext's role stand.
   - **Points of view.** The badge reports the instance's own custody of a key, as `taPubkey` does: BIBLE §31's first person, not a trust judgment. It gates no publication and filters nothing. Another instance shows no such badge, and no published claim can earn one.

2. **The unreadable slot, before the press.**
   - **`src/utils/assistantKeys.js`:** `isOwnKeySlotUnreadable(pubkey, deps)` is true only when `pubkey` is the owner's, `hasStoredFile(slot)` is true, and `getStoredPubkey(slot)` gives no hex pubkey. Any throw answers false.
   - **The session:** the owner's `user-classification` answer carries `ownKeyUnreadable`, a boolean. It is checked only before the ask, when `ownAssistantPubkey === assistantPubkey`. Its failure never fails the answer. No one else's answer has the field.
   - **The rule:** `ownerAssistantState(user)` in `avatarMenuLinks.js`, beside `mayCreateAssistant`. It answers `null` for anyone but the owner. For the owner it answers, in this order:
     - `'after-ask'` when `ownAssistantPubkey` is set and differs from `assistantPubkey`;
     - `'missing'` when there is no `assistantPubkey`;
     - `'unreadable'` when `ownKeyUnreadable` is true;
     - `'before-ask'` otherwise.

     `mayCreateAssistant(owner)` is true exactly for `'before-ask'` and `'unreadable'`, and it doesn't change.
   - **The residual case.** The check is a little looser than the ask's. An envelope that gives a pubkey but whose private fields don't decrypt shows the button. The press then gets the 409 with the same line. The check never shows the line when the ask would work.
   - **The server's refusal** keeps 409 and `code: 'owner-key-unreadable'`. Its `error` becomes § Words' unreadable line, held in one module constant. It names no key. It no longer says that any restore repairs the slot.

3. **The SBA tab's sections.**
   - **`ui/src/utils/whichAssistant.js`** (new, pure, no imports) holds:
     - `sbaWords(text)`: `/\b([Yy])our Assistant(?!s)/g` becomes "The Second Brain Assistant" or "the Second Brain Assistant". Anything that isn't a string is returned as it is.
     - `wordsFor(which)`.
     - The SBA's instance line, `sbaInstanceLine(n)`, word for word from § Words.
   - **Each panel** sets `const say = wordsFor(target.which)`. Every line it draws passes through `say`: headings, explainers, notes, status and state lines, reasons, buttons, the raw box's name, publish subjects, results and notices. That includes lines drawn by a panel's small parts, which get `say` as a prop.
   - The checklist's editor link is `say(ACTION.editLink.text)`.
   - **The self-Map's instance line** is `target.which === 'sba' ? sbaInstanceLine(n) : SELF_MAP_COPY.ownerLine(n)`.
   - **Left alone:** the four pages' own top parts (title, description, sign-in and no-assistant lines). They are My Assistant's and never render on the tab. So are the four copy modules, `actions.js`, the server's publish modules and `src/api/sba/index.js`.

4. **The profile editor's four cases.** `profileEditorCase({ which, isOwner, hasRelayKey, ownAssistantAsked })` in `whichAssistant.js` answers:

   | The editor sees | Case | Words (§ Words) |
   |---|---|---|
   | `which === 'sba'`, a key | `'sba-tab'` | SBA tab's heading and line |
   | `which === 'sba'`, no key | `'sba-missing'` | the SBA's key missing |
   | `'own'`, `isOwner`, no key | `'sba-missing'` | the SBA's key missing (before the ask the own lookup is the SBA) |
   | `'own'`, `isOwner`, `ownAssistantAsked === true` | `'owner-after'` | owner after the ask |
   | `'own'`, `isOwner`, otherwise | `'owner-before'` | owner before the ask |
   | `'own'`, not the owner | `null` | today's words, unchanged |

   - The headings and lines live in `WHICH_ASSISTANT_COPY.editor`, keyed by case. The admin's and customer's words stay inline, as today.
   - **The ask panel** keeps its condition (`target.which === 'own' && status.isOwner && status.ownAssistantAsked === false && canCreateAssistant`) and its lead paragraph, which is G5.9.c's. When `ownerAssistantState(user) === 'unreadable'`, the unreadable line takes the place of the button and its error line. Otherwise the button is as today. A refusal after a press shows the server's error, which is now the same line.
   - The editor reads `user` with `useAuth()`.

5. **Brainstorm Settings' card.** The header and the link are unchanged. The body follows `ownerAssistantState(user)`:
   - `'before-ask'`: § Words' Settings body.
   - `'unreadable'`: the unreadable line, in place of that body.
   - anything else: today's sentence, kept inline (W6).

6. **Account Setup.**
   - **The state.** `createAccountState` gains `'owner-before-ask'`, checked right after `'signed-out'` and before `'done'`: `user.classification === 'owner' && mayCreateAssistant(user)`. After the ask, `mayCreateAssistant` is false, so the owner reaches `'done'` and sees what everyone with an assistant sees. "Who may create one" is still `mayCreateAssistant`'s to say (D4).
   - **The page** (`CreateAccount.jsx`, a new `OwnerBeforeAsk` part):
     - the done row, with step 1's SBA sentence;
     - "This instance's Second Brain Assistant acts for you for now:" with the SBA's name, then its npub, as `Done` shows them. The pubkey is `user.assistantPubkey`, the SBA for the owner, read at runtime;
     - the offer line;
     - the button, or the unreadable line when the state is `'unreadable'`.
   - **The press** reuses `usePressToEditor('/api/assistant/provision-key', …)`, as `MayCreate` does. It lands on the Edit Assistant Profile page after `refreshUser()`. But `lostRace` is `res.status === 409 && data?.code !== 'owner-key-unreadable'`: another tab's ask is success, and the unreadable refusal is a failure with its reason. A failure reads "Your Tapestry Assistant couldn't be made: " and the reason.
   - **Step 1 stays done**, before and after the press, on /setup and in the Setup Alert. Both read `/api/setup/status`, whose "account" step is done whenever the own lookup gives a key, and the SBA counts. `status.js` doesn't change.
   - **/setup's done sentence.** `CREATE_ACCOUNT_STEP` gains `sbaDoneText`, § Words' sentence. `doneSentence('account', …)` in `Index.jsx` gives it when `ownerAssistantState(user)` is `'before-ask'` or `'unreadable'`, and `doneText` otherwise. The Create your account page's done row uses the same choice, so both rows say one thing.

7. **The two code comments.**
   - `src/middleware/routeAccess.js:13-14`: `'owner-only'` admits the owner and direct-local callers, never an admin (`auth.js` refuses an admin 403). The `/api/sba/` routes' guard refuses direct-local callers too.
   - `AssistantProfileEditor.jsx:81-91`:
     - `customerPubkey` is the signed-in person. The editor edits the assistant its target names: the person's own Tapestry Assistant on the Edit Assistant Profile page, which for the owner before the ask is the SBA acting for them; the SBA on the SBA tab.
     - `canCreateAssistant` is true for an admin, a customer, or the owner before the ask.
     - The no-key comment at `:283-285` says the same.
   - Avatar's header comment says which assistant borrows the owner's picture, and when.

## Consequences

- **AC-1 holds for signed-out viewers too.** Both keys come from public answers. The roster and `listInstanceAssistants` are untouched, so story 2's AC-5 holds.
- **Memo 143 is closed.** The unreadable slot is told before the press, in three places, and the refusal no longer promises that any restore repairs it.
- **Nothing new is public.** The owner's own key and whether they have asked were already public through the status route. Whether the slot can't be read is in the owner's own session only.
- **No private field is decrypted** for any new signal. Both open the envelope only, as `getStoredPubkey` does.
- **The SBA tab's words track their twins.** A change to a My Assistant sentence changes the SBA's at once. A new sentence that doesn't say "your Assistant" won't be rewritten, so the story's rule must hold for new copy too.
- **One more key-store read on a public route.** `/api/owner/pubkey` opens the owner's envelope up to twice per call. It is lighter than the status route, which decrypts the key, so no cache is added.
- **Other viewers' tabs** see the owner's own badge on their next load. The owner's own tab sees it at once, through `refreshUser()`.
- **No route, parameter, identifier, key file or stored value is renamed** (AC-7). `isOwnerTA` keeps its name and meaning, the SBA, as `getOwnerAssistantPubkey`'s name does. Two answers gain a field. The route table, the route-walk fixture and OpenAPI's known gaps are unchanged.
- **Firmware reinstall required?** No. No concept, schema or wire-format change.

**Found in passing, for the ledger, not built here:**
- My Assistant's Treasure Map shows its owner note (`AssistantTreasureMap.jsx:265`) to the owner after the ask too. It keys on `user.classification === 'owner'`, not on `answer.instanceMap`, and after the ask the owner's own Map isn't the instance's. It is a My Assistant page, which the story leaves alone.
- The profile publish's subject for the owner is "The Tapestry Assistant's profile" (`profilePublish.js:204-206`), on both tabs and after the ask. It doesn't say "your Assistant", so the word rule doesn't reach it. It is memo 140's.
- With the SBA's key missing, the `/api/sba/` publish routes refuse with "You don't have a Tapestry Assistant on this instance yet." It is memo 140's, an API error message.

## Implementation notes

**Server**
- `src/utils/assistantKeys.js`: `isOwnKeySlotUnreadable(pubkey, deps)` on `ownDeps`, exported. It touches no private field.
- `src/api/auth/getUserClassification.js`: the owner's answer adds `ownKeyUnreadable` (decision 2). Wrap it so a throw gives false.
- `src/api/owner/index.js`: `handleGetOwnerPubkey` becomes async and adds `ownAssistantPubkey` (decision 1). The 404 for no owner is unchanged.
- `src/api/assistant/index.js:571`: the refusal's `error` comes from a module constant holding § Words' unreadable line, exported for a pin. The status and code are unchanged.
- `src/middleware/routeAccess.js:13-14`: the comment.
- `src/api/openapi.yaml`: `ownKeyUnreadable` joins user-classification's schema, "owner answers only", as `signUpOpen` did.

**UI**
- `ui/src/utils/whichAssistant.js` (new, pure, no imports):
  - `WHICH_ASSISTANT_COPY`: `avatar` (`sba`, `ownersOwn(owner)`, `other: 'Tapestry Assistant'`), `editor` (the four cases' `{ heading, line }`), `unreadable`, `settingsBeforeAsk`;
  - `avatarLabel({ isSba, isOwnersOwn, isAssistant, ownerName })`;
  - `profileEditorCase(...)`, `sbaWords(text)`, `wordsFor(which)`, `sbaInstanceLine(n)`.
- `ui/src/config/avatarMenuLinks.js`: `ownerAssistantState(user)`. `mayCreateAssistant` and `hasMyAssistantPage` are unchanged.
- `ui/src/context/ConfigContext.jsx`: `ownerOwnAssistantPubkey` from the `/api/owner/pubkey` answer it already fetches, and `refreshOwnerAssistant()`. The existing fetches and fields stay (`admin-tools-dashboard-panel` R1).
- `ui/src/context/AuthContext.jsx`: `ownKeyUnreadable: data.ownKeyUnreadable === true` in both places that build the user. `refreshUser()` calls `useConfig().refreshOwnerAssistant?.()`. AuthProvider sits inside ConfigProvider (`main.jsx:14-15`).
- `ui/src/components/Avatar.jsx`: decision 1, with `avatarLabel` for the label. It still reads `useConfig()` (`taPubkey`, `ownerProfile`) and `useAssistantRoster()` (`in-app-badged-ta-avatar` S2, `author-scoped-inspection-views` S9). No pubkey is typed in.
- `ui/src/components/AssistantProfileEditor.jsx`: decision 4 and the JSDoc. Keep the "Get a Tapestry Assistant of my own" literal and its `target.which === 'own'` guard; the unreadable branch sits inside the same guard (`owner-assistant-sba-settings` U7). Keep `ownAssistantAsked` and `/api/assistant/provision-key` (`owner-assistant-own-key-wiring` V4).
- `ui/src/pages/BrainstormSettings.jsx`: decision 5. Today's sentence stays inline.
- `ui/src/pages/setup/createAccountState.js`: the new state, and its comment and return type.
- `ui/src/pages/setup/createAccountCopy.js`: `sbaActsLine`, `ownOfferLine`, `askButton`, `asking`, `askFailedPrefix`, word for word from § Words. The unreadable line is imported from `whichAssistant.js` by the page, not restated here.
- `ui/src/pages/setup/steps.js`: `CREATE_ACCOUNT_STEP.sbaDoneText`. `doneText` is unchanged.
- `ui/src/pages/setup/CreateAccount.jsx`: `OwnerBeforeAsk`, and `DoneRow` takes the sentence to show (default `doneText`).
- `ui/src/pages/setup/Index.jsx`: `doneSentence` takes `user` for the account step.
- The four panels in `ui/src/pages/assistant/{ProfileChecklist,OutboxRelays,DutyMenu,AssistantTreasureMap}.jsx`: decision 3. Only the panel functions and their small parts change. `DutyMenuPanel` already has a local named `words` (`DutyMenu.jsx:126`), so call the function `say`.
- The setup page and the four panels are under the appearance guards (`appearance-setting-working`). Use the classes the pages already use, and inline styles for layout only.

**Where G5.9.c and this story meet.** This story stays out of `src/api/setup/status.js`, the Activate step, the score readers and the publish modules. It shares three files:
- `ui/src/components/AssistantProfileEditor.jsx`. This story changes `:1-4` (imports), near `:94` (`useAuth`), `:81-91`, `:282-296`, `:341-350` and `:362-367`. G5.9.c's line is `:357-361`. `:361` (`</p>`) stays between them.
- `ui/src/pages/setup/steps.js`. This story adds one field after `:21`, inside `CREATE_ACCOUNT_STEP`. G5.9.c's `ACTIVATE_STEP` is `:32-41`.
- `ui/src/pages/setup/Index.jsx`. This story changes the import at `:5-7`, `doneSentence`'s first two lines (`:29-30`) and its call at `:123`. The Activate lines are `:32` and `:127-129`. If G5.9.c also changes `doneSentence`'s signature, resolve by hand: both arguments are needed.

**Tests (Phase 3).** These are a census hint for the Tester. Test files are Phase 3's to change.
- **Likely to need re-aiming:**
  - `test/setup-create-account.test.js`: C2's state table needs rows for the owner before the ask, after it, and with an unreadable slot. Its `user()` fixture sets no `ownAssistantPubkey`, so today's owner row still passes but no longer looks like a real session. C3's title, "the owner is never offered provisioning", now contradicts AC-5, though its assertion still holds.
  - `test/owner-assistant-own-key.test.js`: P5 should pin the exact new line. Its `/backup|restor/` check still passes. U1 and U2 should cover `ownKeyUnreadable`.
- **To check, probably green:**
  - `test/owner-assistant-own-key-wiring.test.js`: V1 and V3 (AuthContext's two user builders), V4, V5.
  - `test/owner-assistant-sba-settings.test.js`: U7 and U8.
  - `test/setup-open-sign-up.test.js`: K3 runs the real classification for the owner, and the new check must not throw. Also its state table.
  - `test/assistant-management-page.test.js` W6.
  - `test/in-app-badged-ta-avatar.test.js` S2.
  - `test/author-scoped-inspection-views.test.js` S9.
  - `test/admin-tools-dashboard-panel.test.js` T5 and R1.
  - `test/setup-status.test.js`: C5, R1, and the Index sentinels.
  - The four page suites' D tests: no sentence typed into a `.jsx`.
  - `test/admin-action-sweep-access.test.js`, for `/api/owner/pubkey` as a public read.
- **Untouched by design:** `assistant-outbox-relays-page` C1, `assistant-self-map-page` N3, `author-scoped-inspection-roster` S6, `owner-assistant-sba-routes`, `one-writer-assistant-profile` W5.
- **New tests this ADR asks for:**
  - every § Words string, word for word;
  - `sbaWords` over every string the four copy modules and their helpers give. No "your Assistant" is left, "your Assistants" stays, and the explainer comes out as § Words has it;
  - a sentinel that every line each panel draws passes through `say`;
  - `ownerAssistantState` and `profileEditorCase` over their cases;
  - `avatarLabel` over the four kinds;
  - `isOwnKeySlotUnreadable`: an empty slot, a readable role-less key, a role key, a file under another master key, non-JSON. It decrypts no private field;
  - `/api/owner/pubkey`: null before the ask, the own key after it, never the SBA;
  - the owner's session carries `ownKeyUnreadable` and no one else's does;
  - Account Setup's `lostRace` treats `owner-key-unreadable` as a failure;
  - the server's line equals the UI's.

## Out of scope

- **G5.9.c's words:** the Activate step, the ask panel's line on what moves and what stays, and any line on which key signs the owner's scores.
- **Memo 140's wider pass:** AuthorCell, API error messages other than the unreadable refusal (the server's summaries keep their words; only the SBA tab's display rewrites them), the OpenAPI descriptions, setup's log lines, the SBA's default profile, and the key module's header comment.
- **The My Assistant pages other than the profile editor,** including the owner note found in passing.
- **Classifying the owner's own key as an assistant for authorship** (`authorScope`, the roster). That is G5.9.c's or later.
- **Repairing an unreadable slot, or undoing the ask,** from the UI.

## Questions for the owner

None blocks the build. Each is a reading of § Words that the gate can confirm or change.
1. **Brainstorm Settings with an unreadable slot.** § Words gives the line but not where it goes on a card with no button. This ADR puts it in place of the before-the-ask body, and keeps the header and link.
2. **The Create your account page's done row.** § Words gives step 1's SBA sentence "on /setup". This ADR uses it on the page's own done row too, which repeats /setup's.
3. **Account Setup's key-missing line** ("This instance's Tapestry Assistant key is missing…", `createAccountCopy.js:25`) still calls the SBA the Tapestry Assistant. § Words gives no new words for it, so it is unchanged. The editor's key-missing words could be reused if the owner wants.
4. **The unreadable line before the press** says "and nothing was changed", which reads like an answer to a press. It is still true, and it is built as written.
