# Test Plan: Story 5 — Say which assistant each screen means, and offer the owner their own in Account Setup

**Story:** `engineering-team/stories/owner-assistant/5-say-which-assistant-each-screen-means.md`
**ADR:** `engineering-team/decisions/owner-assistant/0005-tell-the-two-assistants-apart-by-a-public-field-a-session-flag-and-one-word-rule.md`
**Date:** 2026-11-29
**Branch / base:** `G5.9.e-say-which-assistant` at `4c6381aa3`

Three new suites, one new helper, two Node suites re-aimed, and three Playwright specs re-aimed and extended. Everything in the gate is stack-free: no live-tier test was written, so none was skipped for want of the stack.

| Suite | What it covers | Level |
|---|---|---|
| `test/owner-assistant-which-words.test.js` | `ui/src/utils/whichAssistant.js` (new): every § Words string, `avatarLabel`, `profileEditorCase`, `sbaWords`, `wordsFor`, `sbaInstanceLine`. `ownerAssistantState`. The setup page's state, copy and step 1 sentence. | ESM unit |
| `test/owner-assistant-which-server.test.js` | `isOwnKeySlotUnreadable` over a real key store in a temp folder. `user-classification`'s `ownKeyUnreadable`. `GET /api/owner/pubkey`'s `ownAssistantPubkey`. The refusal's line and its one constant. The API document. | unit, dependency-injected |
| `test/owner-assistant-which-screens.test.js` | The screens, rendered in Node: Avatar, ConfigContext, AuthContext, the profile editor, Brainstorm Settings' card, the Create your account page, `/setup`, and the SBA tab's four sections. Plus the ADR's `say` sentinel. | rendered component + one source sentinel |

## Why the screens are rendered, not read

The task is to pin behaviour from outside where possible and to use a source sentinel only where the ADR asks for one. The JSX can't run under the Node runner as it is. So `test/helpers/jsxRender.js` (new) renders it:
- It transpiles each `ui/src` file with the root `typescript` dependency, which the source suites already use to parse JSX.
- It evaluates the file with a `require` that hands back the stubs a test names (contexts, `react-router-dom`, hooks, `TopBar`). Every other `ui/src` import is loaded for real, the same way. `@tapestry/*` maps to `src/lib`, as the Vite alias does.
- A small renderer calls function components, keeps hook state by place in the tree, runs effects, and renders again until the tree is still. Buttons, inputs and forms can be pressed.

It is not React and needs no new dependency. A test reads what the component draws, which is text, labels and pictures, and what it sends, through a stand-in `fetch`. The one source test is M5, the sentinel the ADR asks for (decision 3: "A source sentinel has to guard that").

## Coverage map

| Criterion | Test (abridged) | File | Level |
|---|---|---|---|
| **AC-1** SBA labelled "Second Brain Assistant", every viewer | A1 `for any viewer, signed in or not, the SBA's avatar is badged and labelled "Second Brain Assistant"…` | screens | rendered |
| AC-1 its own picture, else the owner's, else the letter | A1; A2 `a picture of the SBA's own that fails to load falls through to the owner's, and then to the letter` | screens | rendered |
| AC-1 the owner's own, after the ask | A3 `…badged and labelled "Tapestry Assistant of <owner>", with its own picture and letter, never the owner's` | screens | rendered |
| AC-1 nobody else wears it | A4 `before the ask no key wears the owner's-own badge…`; A5 guard `every other avatar is unchanged` | screens | rendered |
| AC-1 the label | W2 (the avatar words); W3 `avatarLabel gives each kind its label…` | words | unit |
| AC-1 how every viewer learns the key | O1 `GET /api/owner/pubkey answers ownAssistantPubkey… never the SBA`; O2 (the null fallback; a throw gives null); O3 guard (404 unchanged) | server | unit |
| AC-1 | C1 `ConfigContext offers ownerOwnAssistantPubkey from the /api/owner/pubkey answer it already fetches, once…`; C2 `refreshOwnerAssistant()…`; C4 `refreshUser() also refreshes the owner's own assistant…` | screens | rendered |
| AC-1 (browser) | re-aimed `ta-badged-avatar.spec.js` B2; new B7, B8 | Playwright | browser |
| **AC-2** the editor's four cases | W4 `profileEditorCase answers the ADR's table…`; W2 (the four `{ heading, line }`) | words | unit |
| AC-2 owner before the ask | E1 `…"🤖 Second Brain Assistant Profile" and § Words' line — and the old … words are gone` | screens | rendered |
| AC-2 owner after the ask | E2 | screens | rendered |
| AC-2 the SBA tab, any state | E3 `…whatever the owner's state… and never offers the ask` | screens | rendered |
| AC-2 the SBA's key missing | E4 `wherever the SBA's key is missing — on the SBA tab, and on the owner's page…` | screens | rendered |
| AC-2 admins' and customers' words | E5 guard | screens | rendered |
| **AC-3** told before the press | W5 `ownerAssistantState…`; W6 (`mayCreateAssistant` agrees, and is unchanged) | words | unit |
| AC-3 the check | K1–K6 (see Edge cases) | server | unit, temp key store |
| AC-3 the session | U1 `before the ask, the owner's … answer carries ownKeyUnreadable…`; U2 (false after the ask, not checked); U3 (a throw gives false); U4 guard (no one else has it) | server | unit |
| AC-3 the session, in the UI | C3 `AuthContext carries ownKeyUnreadable in both places it builds the user…` | screens | rendered |
| AC-3 the editor | E6 `…the unreadable line in place of the button…` | screens | rendered |
| AC-3 Brainstorm Settings | S2 | screens | rendered |
| AC-3 Account Setup | P6 (line instead of the button); P4 (a press refused `owner-key-unreadable`) | screens | rendered |
| AC-3 the server's refusal says the same | P1 `provision-key refuses… with … § Words' unreadable line, held in one exported constant…`; P2 `…the API's constant equals WHICH_ASSISTANT_COPY.unreadable` | server | unit |
| AC-3 no restore promise | P1 (the line is exactly § Words'); re-aimed own-key P5 | server | unit |
| AC-3 (browser) | new `setup-create-account.spec.js` B17 | Playwright | browser |
| **AC-4** before the ask | S1 `…the owner's "Your Tapestry Assistant" card says the SBA acts for them…`; W2 (`settingsBeforeAsk`) | screens / words | rendered / unit |
| AC-4 after the ask and everyone else | S3 guard | screens | rendered |
| **AC-5** the state | W12 `createAccountState gives the owner before the ask (and with an unreadable slot) 'owner-before-ask'…`; re-aimed setup-create-account C2, C3 | words | unit |
| AC-5 the words | W13 (the page's five strings); W14 (`sbaDoneText`, `doneText` unchanged) | words | unit |
| AC-5 the page names the SBA, offers the button | P1 `…names the SBA as acting for them — its name and npub — offers "Get a Tapestry Assistant of my own"…` | screens | rendered |
| AC-5 pressing asks as the editor does, and lands where may-create lands | P2 (one POST to provision-key, "Asking…", `refreshUser`, the editor); P3 (another tab's ask is success) | screens | rendered |
| AC-5 failure words | P4; P5 `any other failure reads "Your Tapestry Assistant couldn't be made: " and its reason…` | screens | rendered |
| AC-5 step 1 stays done | G1 guard (status.js, before and after); P1, P6 (the page's done row) | server / screens | unit / rendered |
| AC-5 /setup's sentence | I1 `/setup's step 1 done sentence is the SBA sentence for the owner before the ask…` | screens | rendered |
| AC-5 after the ask, everyone's page | P7 | screens | rendered |
| AC-5 (browser) | new `setup-create-account.spec.js` B15, B16; re-aimed B4 and `setup-status.spec.js` B3 | Playwright | browser |
| **AC-6** the rule | W7 `sbaWords says "the Second Brain Assistant" where a sentence says "your Assistant"…`; W8 `wordsFor('sba')… wordsFor('own') changes nothing` | words | unit |
| AC-6 every line the four sections' copy and helpers give | W9 `sbaWords leaves no "your Assistant" in any line the four sections give…` | words | unit |
| AC-6 the two whole lines | W10 (the explainer); W11 (`sbaInstanceLine`) | words | unit |
| AC-6 on the tab, every drawn line, server lines too; My Assistant unchanged | M1 Outbox Relays, M2 Duty Menu, M3 self-Map, M4 profile checklist | screens | rendered |
| AC-6 the sentinel the ADR asks for | M5 `sentinel — … say is wordsFor(target.which), and every line the panel and its small parts draw passes through it…` | screens | source (TypeScript checker) |
| **AC-7** nothing renamed, same keys | O4 guard (the three routes keep their entries); P1 (409 and `owner-key-unreadable` kept); O1 (`pubkey` kept); W6 (`mayCreateAssistant` unchanged); C1 (every Config field kept) | server / words / screens | unit |
| AC-7 words out of scope unchanged | E5, S3, P7, A5 guards; M1–M4's My Assistant half | screens | rendered |
| AC-7 the API document | O5 `the API document names ownKeyUnreadable… owner answers only` | server | source |
| AC-7, and the rest | the census below: every other suite stays green on a throwaway build of the ADR | (existing) | — |

**What fails now, by test** (run on `4c6381aa3` plus these test changes):

- **words, 0 passed / 14 failed.**
  - W1–W4 and W7–W11 fail on `ui/src/utils/whichAssistant.js does not exist yet`.
  - W5 and W6 fail on `ui/src/config/avatarMenuLinks.js must export ownerAssistantState(…)`. W6's `mayCreateAssistant` half is a guard and passes.
  - W12 fails on `the owner before the ask: expected "owner-before-ask", got "done"`.
  - W13 and W14 fail on the missing copy, e.g. `CREATE_ACCOUNT_STEP.sbaDoneText: expected "…", got undefined`.
- **server, 4 passed / 14 failed.**
  - K1–K6 fail on `src/utils/assistantKeys.js must export isOwnKeySlotUnreadable(pubkey, deps)`.
  - U1–U3 fail on the missing field, e.g. `ownKeyUnreadable must be true, a boolean; got undefined`, and on `the check was asked once; asked []`.
  - O1 and O2 fail on `no ownAssistantPubkey in {"success":true,"pubkey":…}`.
  - O5 fails on `user-classification's schema has no ownKeyUnreadable property`.
  - P1 fails on today's line, `got "Your assistant's key slot holds a key this instance can't read, so nothing was changed. Restoring a backup of this instance repairs it."`.
  - P2 fails on `whichAssistant.js does not exist yet`.
  - U4, O3, O4 and G1 are guards and pass.
- **screens, 4 passed / 27 failed.**
  - A1–A4 fail on today's label and picture order, e.g. `got {"label":"Tapestry Assistant of Thelonious Greenhouse",…,"src":"/__fixture__/owner.png"}`, or the owner's own unbadged.
  - C1–C4 fail on `ownerOwnAssistantPubkey … got undefined`, `ConfigContext must offer refreshOwnerAssistant()`, `user.ownKeyUnreadable true; got undefined` and `asked 0 times`.
  - E1–E4 and E6 fail on today's words, e.g. `got ["🤖 Tapestry Assistant Profile","The kind 0 profile published by this instance's Tapestry Assistant — …"]`, or on the button still being offered.
  - S1 and S2 fail on today's body.
  - P1–P6 fail because the owner gets today's done page (`no "Get a Tapestry Assistant of my own" button to press`).
  - I1 fails on `got "This instance holds your Tapestry Assistant."`.
  - M1–M4 fail on `SBA tab … still says "your Assistant": […]`.
  - M5 fails on `no const say = wordsFor(target.which)` and `OutboxRelaysPanel draws 22 line(s) without say: …`.
  - A5, E5, S3 and P7 are guards and pass. E6 and P7 also carry guard halves.

## Census of `test/` for the shapes the ADR changes

The ADR changes or adds these shapes:
- `user-classification` and `/api/owner/pubkey` each gain a field;
- the refusal's words;
- `ownerAssistantState`, a fourth Create your account state and step 1's second sentence;
- the editor's words and the case that picks them;
- Avatar's label and picture order;
- the Settings card's body;
- `say(…)` around every line the four panels draw, and a `say` prop on their small parts;
- a bare `user.assistantPubkey` read on the Create your account page, which names the SBA there.

Each hit below is either re-aimed now, to the ADR's shape, or unaffected, with the reason.

**How it was checked.** Two scratch copies of HEAD were exported with `git archive`, outside the worktree. Both carried these test changes.
- **`base`** is HEAD plus the tests.
- **`impl`** is HEAD plus the tests plus a throwaway build of the ADR. The build covered:
  - the server: `isOwnKeySlotUnreadable`, classification's field, the owner route, the refusal's constant and `openapi.yaml`;
  - the new module and the menu rule: `whichAssistant.js` and `ownerAssistantState`;
  - the contexts: ConfigContext and AuthContext;
  - the screens: Avatar, the editor, the Settings card, Account Setup (its state, copy, steps, page and `/setup`), and `say` through the four panels.
- **The full gate on each.** `base` ran as `20261129T173319Z-56071-2f67` and `impl` as `20261129T173938Z-55928-09d6`.
  - **Failing in both, the same tests for the same reasons:** the nine environmental suites, plus five scratch-only ones. Those are `brains-launcher-repo` and the four `appearance-setting*` suites, whose T1/T4 read styles.css from git history that a `git archive` copy lacks. Every other test in those suites passes on `impl`.
  - **Failing only in `base`:** the three new suites.
  - **Failing only in `impl`:** the four suites re-aimed below, plus `operations/graph/update-node-shared` SN11 and `operations/lifecycle/migrate-job` K3/K4. Those two had children that "printed no result" while a parallel session's gate held the load average at 150. Run alone on `impl` they pass, 13/0 and 6/0. Neither reads a file the build touches.
- On `impl`, all three new suites pass (14/0, 18/0, 31/0) and every re-aimed suite passes.
- Mutants run on `impl` were each caught:
  - the check decrypting the private key (K2, K4);
  - the check as ADR option 2D (K1, K3);
  - the owner route without its null fallback (O1, O2);
  - classification checking after the ask (U2);
  - `lostRace` as `MayCreate`'s (P4);
  - `wordsFor('own')` rewriting (M1–M4);
  - Avatar keeping the owner's picture first (A1, A2);
  - `say` around the raw JSON (M3);
  - one line left out of `say` (M3 and M5 both);
  - a bare `user.assistantPubkey` read outside `OwnerBeforeAsk` (own-key-wiring V1, V6).

| Shape | Hit (file: test) | Disposition |
|---|---|---|
| The refusal's words | `owner-assistant-own-key`: **P5** | **Re-aimed.** It pins § Words' unreadable line exactly; its old `/backup\|restor/` check stays. It fails now: "the error is § Words' unreadable line (story 5); got "Your assistant's key slot …"". |
| `ownKeyUnreadable` | `owner-assistant-own-key`: **U1** | **Re-aimed.** The owner after the ask answers `ownKeyUnreadable: false`; the admin and signed-out answers have no such key. It fails now: "got undefined". |
| | `owner-assistant-own-key`: **U2** | **Re-aimed**, a guard: the admin's answer has no `ownKeyUnreadable`. It passes now and after. |
| | `setup-open-sign-up` K3 (the real classification for the owner, with an assistantKeys stub that has no `isOwnKeySlotUnreadable`) | Unaffected, provided the check is wrapped so a throw gives false (ADR Implementation notes; U3 pins it). It passes on `impl`. |
| `'owner-before-ask'` | `setup-create-account`: **C2** | **Re-aimed.** The `user()` fixture carries `ownAssistantPubkey`, as AuthContext builds it. The owner rows are: before the ask, `'owner-before-ask'`; with an unreadable slot, the same; after the ask, `'done'`. It fails now on the two before-the-ask rows. |
| | `setup-create-account`: **C3** | **Re-aimed.** The title said "the owner is never offered provisioning", which AC-5 now contradicts. It now says an owner whose key is missing is never offered it, and the assertion also excludes `'owner-before-ask'`. It passes now and after. |
| | `setup-create-account` C1, C4, D3, D4, D5 | Unaffected. D4 still holds: the rule takes "who may create" from `mayCreateAssistant` and names only `'owner'`. D5 still holds: `sbaDoneText` lives in steps.js. |
| The owner's key-missing words move | `my-assistant-page`: **W10** (the key-missing text rendered only under `status.isOwner`) | **Re-aimed.** While the words are typed into the editor they must stay behind `status.isOwner`. Once moved, the editor must draw them from `WHICH_ASSISTANT_COPY.editor['sba-missing']` through `profileEditorCase`, whose case only the owner and the SBA tab get (W4). E4 and E5 render both sides. It passes now and after. |
| `say(…)` around the copy | `assistant-outbox-relays-page`: **D3** (`placeholder={OUTBOX_RELAYS_COPY.placeholder}`, `aria-label={OUTBOX_RELAYS_COPY.srRemove(…)}`, `srAdd`) | **Re-aimed.** Each may be wrapped in `say(`. It passes now and after. |
| | `assistant-self-map-page`: **D10** (`<Entries entries={selfEntries}`) and **D11** (`aria-label={….boxLabel}`) | **Re-aimed.** `<Entries>` may carry other props (`say`), and the box's label may be `say(….boxLabel)`. Both pass now and after. |
| | The four page suites' other D tests; `assistant-profile-checklist-page` D2 (`ACTION.editLink`); `assistant-duty-menu-page`; `owner-assistant-sba-settings` U5–U11 | Unaffected: run on `impl`, all green. |
| | `assistant-outbox-relays-page` C1 (no imports in the copy module), `assistant-self-map-page` N3 (the copy module's exports) | Unaffected by design: the copy modules don't change (ADR decision 3). |
| A bare `user.assistantPubkey` | `owner-assistant-own-key-wiring`: **V6** (in the personal readers, every read of `user.assistantPubkey` is the fallback after `user.ownAssistantPubkey`) | **Re-aimed.** ADR decision 6 says the Create your account page names the SBA as `user.assistantPubkey`. V6 now allows that one read in `CreateAccount.jsx`, inside `function OwnerBeforeAsk` or as a prop on `<OwnerBeforeAsk …>`. Anywhere else it still fails, which the mutant above confirms. It passes now and after. |
| | `owner-assistant-own-key-wiring` V1, V3, V4, V5 | Unaffected: on `impl`, CreateAccount.jsx still reads `ownAssistantPubkey`. AuthContext's two builders keep theirs. The editor keeps `ownAssistantAsked` and provision-key. `roster.js` and `listInstanceAssistants` are untouched. |
| The editor's ask | `owner-assistant-sba-settings` U7 ("Get a Tapestry Assistant of my own" only under `target.which === 'own'`), U8 | Unaffected: the unreadable branch sits inside the same guard. Green on `impl`. |
| Avatar | `in-app-badged-ta-avatar` S1–S9, R1–R4; `author-scoped-inspection-views` S9 | Unaffected: Avatar still reads `useConfig()` and `useAssistantRoster()`, and holds no pubkey literal. Green on `impl`. |
| | `author-scoped-inspection-roster` S6 (four fields per row) | Unaffected by design: the roster is untouched (decision 1B rejected). |
| ConfigContext | `admin-tools-dashboard-panel` T5, R1 | Unaffected: the existing fetches and fields stay (C1 also pins the fields). |
| Settings' card | `assistant-management-page` W6 (today's sentence, word for word) | Unaffected: the sentence stays inline for everyone after the ask (decision 5). |
| `/api/owner/pubkey` | `admin-action-sweep-access` (public reads), `admin-action-sweep` | Unaffected: it stays a public read (O4). |
| `/setup` | `setup-status` C5, R1, D1–D3; `setup-alert`, `setup-alert-polish` | Unaffected: `doneText` and the other copy are unchanged, and `status.js` doesn't change (G1). |
| The SBA's routes | `owner-assistant-sba-routes`, `one-writer-assistant-profile` W5 | Unaffected by design: the server's publish modules and `src/api/sba/index.js` don't change. |

**Playwright, outside the gate.** CI runs no browser, so these were re-aimed by reading the ADR against each spec, then run against a build of `impl` (see Verification):
- **`tests/brainstorm/ta-badged-avatar.spec.js`.**
  - B2 expects the SBA's label "Second Brain Assistant" and no owner name; AuthorCell's row text is unchanged.
  - New B7: after the ask, the owner's own is badged and named "Tapestry Assistant of <owner>" with its own picture; before the ask, it is unbadged.
  - New B8: the SBA's own picture comes first.
  - The mock's `/api/owner/pubkey` answers `ownAssistantPubkey`.
- **`tests/brainstorm/setup-create-account.spec.js`.**
  - The mock answers `ownAssistantPubkey`, and `ownKeyUnreadable` for the owner, as the server does.
  - B4's owner is the owner after the ask. Before the ask the page offers the owner their own, so `STATES` gains that state, which B12–B14 then cover.
  - New B15: the page names the SBA. New B16: the press. New B17: an unreadable slot, and a refused press.
- **`tests/brainstorm/setup-status.spec.js`.** B3's owner is before the ask, so step 1 reads the SBA sentence.
- **Checked, unaffected:**
  - `my-assistant-page.spec.js` B13 (`/key is missing/` and no "Your Tapestry Assistant Profile" for the owner) still holds.
  - `setup-open-sign-up.spec.js`'s `DONE_TEXT` is a customer's.

## Seams the Implementer builds to

The ADR names most of these. Where it leaves a choice open, the tests take the reading below.

**Server**

1. **`isOwnKeySlotUnreadable(pubkey, deps)`**, exported from `src/utils/assistantKeys.js`.
   - Its deps are `ownDeps`'s: `getOwnerPubkey` and `openStore`. With none given it reads the configured owner and the default key store (K6).
   - It answers a boolean. It is true only for the owner's slot holding a file whose envelope gives no 64-hex pubkey.
   - It may call `hasStoredFile` and `getStoredPubkey`. It never calls `getRelayKeys`, and it decrypts at most two envelopes (K4).
2. **`user-classification`.** The owner's answer carries `ownKeyUnreadable: true | false`. It is asked once, as `isOwnKeySlotUnreadable(<session pubkey>)`, only when `ownAssistantPubkey === assistantPubkey`. No other answer has the key (U1–U4).
3. **`GET /api/owner/pubkey`.** The handler may be async; the tests await it. It answers `{ success: true, pubkey, ownAssistantPubkey }`, with the own lookup called as `getOwnAssistantPubkeyFor(owner, { getAssistantPubkeyFor: async () => null })` (O2 checks the fallback answers null).
4. **The refusal's constant.** The ADR names no constant, so the tests find it by value. `src/api/assistant/index.js` exports exactly one value equal to § Words' unreadable line (P1), and exactly one exported string mentioning "key slot" (P2).
5. **`src/api/openapi.yaml`.** user-classification's schema gains `ownKeyUnreadable: { type: boolean, description: "Owner answers only. …" }` (O5).

**UI**

6. **`ui/src/utils/whichAssistant.js`.**
   - It has no imports. It exports `WHICH_ASSISTANT_COPY`, `avatarLabel`, `profileEditorCase`, `sbaWords`, `wordsFor` and `sbaInstanceLine`.
   - `WHICH_ASSISTANT_COPY` is `{ avatar: { sba, ownersOwn(owner), other }, editor: { 'owner-before', 'owner-after', 'sba-tab', 'sba-missing' }, unreadable, settingsBeforeAsk }`. Each editor entry is `{ heading, line }`.
   - `avatarLabel({ isSba, isOwnersOwn, isAssistant, ownerName })` supplies "this instance's owner" for an empty name. It gives no label (undefined or null) when none of the three is true (W3).
7. **`ownerAssistantState(user)`** in `avatarMenuLinks.js`, as ADR decision 2 orders it (W5).
8. **ConfigContext** adds `ownerOwnAssistantPubkey` and `refreshOwnerAssistant()`. It still fetches `/api/owner/pubkey` once at start (C1).
9. **AuthContext** builds `ownKeyUnreadable: <answer>.ownKeyUnreadable === true` in both builders. `refreshUser()` calls `useConfig().refreshOwnerAssistant?.()` once (C3, C4).
10. **Avatar.** Its label comes from `avatarLabel`. Its pictures are as decision 1 orders them. It still reads `useConfig()` and `useAssistantRoster()`, and it reads no session (A1 renders it signed out).
11. **The editor** reads `useAuth()`. Its headings and lines follow `profileEditorCase` and `WHICH_ASSISTANT_COPY.editor`. With `ownerAssistantState(user) === 'unreadable'` it draws the unreadable line where the ask's button would be (E6).
12. **Brainstorm Settings' card.** It keeps its header and link. The body is `settingsBeforeAsk`, the unreadable line, or today's sentence (S1–S3).
13. **Account Setup.**
    - `createAccountState` returns `'owner-before-ask'` (W12).
    - `createAccountCopy.js` holds `sbaActsLine`, `ownOfferLine`, `askButton`, `asking` and `askFailedPrefix` (W13).
    - `CREATE_ACCOUNT_STEP.sbaDoneText` holds step 1's SBA sentence (W14).
    - The page draws the SBA's name after `sbaActsLine` in one element, and its npub in another, as `Done` does (P1).
    - The unreadable line is drawn as its own line (P6).
    - The failure is `askFailedPrefix` plus the reason, in one element (P4, P5).
14. **`/setup`.** `doneSentence` chooses `sbaDoneText` for `'before-ask'` and `'unreadable'` (I1). The test reads the rendered step, so the signature is the Implementer's.
15. **The four panels.**
    - Each has `const say = wordsFor(target.which)`, with `wordsFor` imported from `../../utils/whichAssistant`.
    - Every text slot each panel and its small parts draw is said (M5). Small parts get `say` as a prop.
    - The self-Map's instance line is `sbaInstanceLine(n)`, chosen under a `which === 'sba'` condition.
    - The raw view's JSON, `rawTreasureMapText(…)`, is the event as it came and is not passed through `say` (M3 checks it; M5 exempts it).

**What M5 counts as a line.** A line is anything a panel draws that comes from one of these:
- the four copy modules' imports (except `rawTreasureMapText`);
- the module's `ACTION` (the checklist's editor link);
- a server field (`.message`, `.error`, `.info` on anything but the file's own constant objects, such as `TONE_ICON`).

It counts as drawn whether it is drawn directly or through a local, a state, a local function, a parameter or a small part's prop that holds one. A text slot is any of these:
- a JSX child expression;
- an `aria-label`, `title`, `placeholder` or `alt` attribute;
- typed JSX text saying "your Assistant".

`say(…)` makes a line said, whether it is applied where the line is drawn or where it is set.
- **On HEAD** it lists 22, 14, 34 and 16 unsaid lines in the Outbox Relays, Duty Menu, self-Map and checklist panels. Each was read by hand: every one is a line the panel draws, and none is a false hit.
- **On the throwaway build** it found the one line the build had missed, `aria-label={raw.boxLabel}`. M3's render caught the same line.

## Edge cases

- [x] **The residual case** (ADR decision 2).
  - An envelope that gives a pubkey but whose private fields don't decrypt, or are missing, makes the check say false, so the button shows. The ask then refuses with `{ unreadable: true }` and writes nothing (K2).
  - Over all nine slot shapes, the check says "unreadable" only where the ask refuses as unreadable, and says false wherever the ask works (K3).
- [x] **Slots that can't be read.** A file under another master key, bytes that don't parse, an envelope with no pubkey, and a pubkey that isn't 64 hex (K1).
- [x] **No private field decrypted.** `getRelayKeys` is never called, at most two envelopes are opened, and nothing decrypted equals the slot's `privkey` or `nsec` (K4).
- [x] **Only the owner.** A customer's unreadable slot, no owner configured (`null`, `''`, `'unassigned'`) and no pubkey all give false. The owner's pubkey in capitals is the owner (K5).
- [x] **Throws.** The store, `hasStoredFile`, `getStoredPubkey` or `getOwnerPubkey` throwing gives false (K6). The check throwing in classification gives `ownKeyUnreadable: false` and a normal answer (U3). The own lookup throwing in the owner's answer gives `ownAssistantPubkey: null` (O2).
- [x] **A stale flag.** After the ask, `ownKeyUnreadable: true` still reads `'after-ask'` (W5) and `'done'` (W12). The SBA's key missing beats unreadable (W5, W12).
- [x] **The owner's name.** `display_name`, then `name`, then "this instance's owner" (W3, A3).
- [x] **Pictures that fail.** The SBA's own picture fails to the owner's, then to the owner's letter (A2). The owner's own with no picture shows its own letter, never the owner's picture (A3).
- [x] **A stale `ownerOwnAssistantPubkey` naming the SBA.** The SBA stays the SBA (A4). No pubkey is never badged (A4).
- [x] **An older server** with no `ownAssistantPubkey` field gives `null` (C1). An `ownKeyUnreadable` of `'true'` as a string reads false (C3).
- [x] **Two 409s.** Another tab's ask is success (P3); `owner-key-unreadable` is a failure (P4). A 500 and a request that throws are failures with their reasons (P5).
- [x] **"your Assistants"** stays (W7, W9). "your Tapestry Assistant" stays (W7). Non-strings are passed through (W7, W8).
- [x] **The server's lines on the SBA tab.** Summaries and refusals after a press are in the SBA's words (M1–M4: relay list, Duty Menu, self-Map on/off/no-change/refusal, a checklist fix).
- [x] **The raw Treasure Map** is shown exactly as it came, even when the event says "your Assistant" (M3).
- [x] **Every attention phase.** The panels are rendered while checking, failed, unfinished and finished (M1–M4).
- [ ] **Not tested: the two code comments** (ADR decision 7, the story's "Also carried here"). They are not behaviour; the Reviewer reads them.
- [ ] **Not tested: an owner session not shaped as AuthContext builds it** (`ownAssistantPubkey` unset while `assistantPubkey` is set). The ADR's order gives `'before-ask'` there while `mayCreateAssistant` says false. AuthContext always sets both, so W5 and W6 use real sessions only.
- [ ] **Not tested here: the browser.** CI runs no browser. The Playwright changes are listed under Verification.

## Test infrastructure

- **Framework.** The Node runner. `test/registry.js` gains the three suites, after story 4's. Each runs in its own process.
- **The render helper.** `test/helpers/jsxRender.js` is new. It is plain CommonJS over the root `typescript` dependency, adds no dependency, and has no global side effects. Each test makes a fresh environment, and `globalThis.fetch` is stood in for only inside a test and always put back.
- **The key store.** A real `SecureKeyStorage` over `os.tmpdir()` folders with random master keys, as story 2's suite does. The folder is removed after the run.
- **Environment.** `BRAINSTORM_CONF_PATH` is set only inside a test and restored in a `finally`. `require.cache` entries are put back. No suite changes `process.env` for another.
- **Concept Graph API.** Not used: the story touches no concept. No suite needed the stack, so none was skipped.
- **Firmware state.** None required.
- **Fixtures.** Fixture pubkeys (`'2b'.repeat(32)` and so on), never live ones, and real nostr keypairs generated per run for the key store.

## How to run

```
node test/owner-assistant-which-words.test.js
node test/owner-assistant-which-server.test.js
node test/owner-assistant-which-screens.test.js
GATE_LABEL=owner-assistant-5-tests npm test   # then: npm run gate:status -- --label owner-assistant-5-tests
```

The re-aimed suites run through the gate, or with `node -e "require('./test/<file>').run()"`.

The Playwright specs need a built UI. Build with `cd ui && npx vite build`, serve with `npx vite preview --port 4173 --strictPort`, then run:

```
BRAINSTORM_BASE_URL=http://localhost:4173 npx playwright test tests/brainstorm/ta-badged-avatar.spec.js tests/brainstorm/setup-create-account.spec.js tests/brainstorm/setup-status.spec.js
```

## Readings the tests take, and what they can't settle

The ADR's four questions for the owner are built as the ADR reads them. The gate can confirm or change any of them, and each change is a one-line edit to a test:
1. **Brainstorm Settings with an unreadable slot.** The unreadable line replaces the body, with the header and link kept (S2).
2. **The Create your account page's done row** uses step 1's SBA sentence too (P1, P6, and Playwright B15).
3. **Account Setup's key-missing line** (`createAccountCopy.ownerKeyMissing`) is unchanged. The existing `setup-create-account` C5 and Playwright B11 keep it word for word.
4. **"and nothing was changed"** is in the line before the press, as written (W2, E6, S2, P6).

Three things the tests leave open, or can't pin:
- **The refusal's constant has no name in the ADR.** P1 and P2 find it by value: exactly one export equals the line.
- **ADR decision 7's two code comments** are not tested. They are prose for the Reviewer.
- **An owner session with `assistantPubkey` set and `ownAssistantPubkey` unset.** Decision 2's order gives `'before-ask'` there, while `mayCreateAssistant` says false, so the ADR's "true exactly for 'before-ask' and 'unreadable'" holds only for sessions as AuthContext builds them. W5 and W6 test those sessions only, and the ADR may want to say so.

## Verification

Run on 2026-11-29 at `4c6381aa3`, with the working tree holding only these test changes. A parallel session's gate was running on the same machine, with load averages up to 150.

**New suites, each run on its own, at HEAD:**

```
owner-assistant-which-words:   0 passed, 14 failed
owner-assistant-which-server:  4 passed, 14 failed   (U4, O3, O4, G1 guards pass)
owner-assistant-which-screens: 4 passed, 27 failed   (A5, E5, S3, P7 guards pass)
```

Sample failure lines:

```
✗ W1: ui/src/utils/whichAssistant.js loads in Node, imports nothing, and exports …
    ui/src/utils/whichAssistant.js does not exist yet (ADR owner-assistant/0005 decision 3: ui/src/utils/whichAssistant.js, pure, no imports)
✗ W12: createAccountState gives the owner before the ask (and with an unreadable slot) 'owner-before-ask', …
    the owner before the ask: expected "owner-before-ask", got "done"
✗ K1: isOwnKeySlotUnreadable is false for an empty slot and for a readable key, …
    src/utils/assistantKeys.js must export isOwnKeySlotUnreadable(pubkey, deps) (ADR owner-assistant/0005 decision 2); it exports [...]
✗ P1: provision-key refuses an unreadable slot with 409 owner-key-unreadable and § Words' unreadable line, …
    the refusal's error is § Words' unreadable line; got "Your assistant's key slot holds a key this instance can't read, so nothing was changed. Restoring a backup of this instance repairs it."
✗ A1: for any viewer, signed in or not, the SBA's avatar is badged and labelled "Second Brain Assistant", …
    signed out, before the ask, SBA picture set: title and aria-label "Second Brain Assistant"; got {"label":"Tapestry Assistant of Thelonious Greenhouse",…,"src":"/__fixture__/owner.png","letter":null,"badged":true}
✗ E1: on the Edit Assistant Profile page the owner before the ask sees the SBA named — …
    expected ["🤖 Second Brain Assistant Profile","The kind 0 profile of this instance's Second Brain Assistant (SBA), …"]; got ["🤖 Tapestry Assistant Profile","The kind 0 profile published by this instance's Tapestry Assistant — the server-side identity that signs automated events."]
✗ P2: pressing it posts /api/assistant/provision-key once, reads "Asking…" while it works, …
    no "Get a Tapestry Assistant of my own" button to press
✗ M2: on the SBA tab, every line the Duty Menu section draws — …
    SBA tab (scenario 1) still says "your Assistant": ["What your Assistant offers","Duties this instance offers for your Assistant, …", …]
✗ M5: sentinel — in each of the four sections, `say` is wordsFor(target.which), …
    OutboxRelaysPanel: no `const say = wordsFor(target.which)` with wordsFor imported from '../../utils/whichAssistant'
    OutboxRelaysPanel draws 22 line(s) without say: ui/src/pages/assistant/OutboxRelays.jsx:145 {OUTBOX_RELAYS_COPY.panelHeading}; …
```

**Re-aimed suites, through `run()`, at HEAD and on the throwaway build:**

| Suite | HEAD | Build | |
|---|---|---|---|
| `owner-assistant-own-key` | 24 passed, 2 failed | 26 / 0 | P5 and U1 fail now: "the error is § Words' unreadable line (story 5); got …" and "ownKeyUnreadable false; got undefined" |
| `setup-create-account` | 18 passed, 1 failed | 19 / 0 | C2 fails now: "the owner before the ask, …: expected "owner-before-ask", got "done"" |
| `my-assistant-page` | 31 / 0 | 31 / 0 | W10 passes now and after |
| `assistant-outbox-relays-page` | 21 / 0 | 21 / 0 | D3 passes now and after |
| `assistant-self-map-page` | 31 / 0 | 31 / 0 | D10, D11 pass now and after |
| `owner-assistant-own-key-wiring` | 16 / 0 | 16 / 0 | V6 passes now and after |

On the throwaway build the three new suites pass in full: 14/0, 18/0 and 31/0.

**Playwright** (not part of the gate), with `vite build` and `vite preview` from each scratch copy:
- **Against the build**, all five projects: 200 passed, 50 failed.
  - 48 of the failures are every Firefox test: "Executable doesn't exist at …/ms-playwright/firefox-1495/…", because this machine has no Firefox.
  - The other 2 are the existing admin B7 ("the Setup Alert counts one step fewer") on Mobile Chrome and Mobile Safari. It fails the same way against HEAD's build, so it is not this story's.
  - All of B2, B7, B8, B4, B15–B17 and setup-status B3 pass on chromium, webkit, Mobile Chrome and Mobile Safari.
- **Against HEAD's build**, chromium and Mobile Chrome: 77 passed, 23 failed.
  - Every re-aimed or new test fails for its reason, for example:
    - B2: `Expected: "Second Brain Assistant" Received: "Tapestry Assistant of Thelonious Greenhouse"`;
    - B7: "the owner's own Tapestry Assistant wears the badge";
    - B15: the offer line is not visible;
    - setup-status B3: "Expected substring: "This instance's Second Brain Assistant acts for you, …"".
  - B12–B14 fail because their `STATES` now include the owner before the ask.
  - The pre-existing Mobile Chrome B7 also fails.
  - Every other test passes.

**Full gate:**

The run was `GATE_LABEL=owner-assistant-5-tests npm test`, and its verdict was read with `npm run gate:status -- --label owner-assistant-5-tests`:

```
20261129T180503Z-11687-5648 [owner-assistant-5-tests] started 2026-11-29T18:05:03.169Z on 4c6381aa+dirty — FAIL, exit 1, 8819 passed, 113 failed, 659 skipped, 482/482 suites; failed: router-stream-limit-on-connect, setup-create-account, operations/export/markdown-links, operations/export/nostr-agent-through-cli, operations/export/nostr-letters, operations/export/nostr-links, operations/export/nostr-own, operations/export/nostr-send, operations/export/nostr-shared-concepts, operations/export/nostr, owner-assistant-own-key, owner-assistant-which-words, owner-assistant-which-server, owner-assistant-which-screens
```

Fourteen suites failed, every one of them expected:

- **Nine are environmental on this machine and not this story's.** They are `router-stream-limit-on-connect` (BSD sed) and the eight `operations/export/*` suites, which lack micromark. The same nine, and only they, failed on a clean HEAD, `20261129T171308Z-50269-a50d` on `4c6381aa`.
- **Three are the new suites:**
  - `owner-assistant-which-words`, 0/14;
  - `owner-assistant-which-server`, 4/14;
  - `owner-assistant-which-screens`, 4/27.
- **Two are re-aimed suites that fail until the ADR is built:**
  - `owner-assistant-own-key` (P5, U1);
  - `setup-create-account` (C2).

The four other re-aimed suites pass now: `my-assistant-page` 31/0, `assistant-outbox-relays-page` 21/0, `assistant-self-map-page` 31/0 and `owner-assistant-own-key-wiring` 16/0.

In the run record, no suite has an `error`, no suite has `envChanged`, and `strayErrors` is empty.

After the run, one comment in `test/owner-assistant-which-screens.test.js`'s header was corrected, to name its four passing guards. The three new suites were re-run directly, with the same counts: 0/14, 4/14, 4/27.
