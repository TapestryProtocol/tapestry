# Story 5: Say which assistant each screen means, and offer the owner their own in Account Setup

**Status:** Done
**Created:** 2026-11-29
**Type:** Feature

## Background

ADR [owner-assistant/0001](../../decisions/owner-assistant/0001-the-owner-gets-a-tapestry-assistant-of-their-own.md) (Loom G5.9) gives an instance's owner a Tapestry Assistant of their own, apart from the instance's Second Brain Assistant (SBA).
- Story 2 (G5.9.b, on staging) lets the owner ask for one, from the Edit Assistant Profile page.
- Story 4 (G5.9.d, on staging) gives the SBA's own events an owner-only Settings tab.

The screens still speak as if the owner's assistant and the instance's were one key:
- **Avatars.** The SBA borrows the owner's picture, labelled "Tapestry Assistant of <owner>". The owner's own Tapestry Assistant isn't marked as an assistant at all.
- **The profile editor.**
  - For the owner, its heading and line describe "this instance's Tapestry Assistant", even after the owner has their own.
  - On the SBA tab, it uses the same words.
- **Brainstorm Settings.** Its "Your Tapestry Assistant" card sends an owner who hasn't asked to the SBA, without saying so.
- **Account Setup's first step.** It tells that owner "This instance holds your Tapestry Assistant", which means the SBA, and offers them nothing.
- **The SBA tab's sections.** They kept the My Assistant pages' words ("your Assistant's Treasure Map", and so on), as story 4 recorded.
- **Memo 143 on G5.9.e** (from story 2's review):
  - When the owner's key slot holds a file the instance can't read, the ask is refused only after the press.
  - The refusal's "Restoring a backup of this instance repairs it" promises more than a restore does.

The rule is assistant-terms/0001's (decision 3): **a string about the instance's key says SBA, and a string about a person's own assistant says whose Tapestry Assistant it is.**

This is Loom G5.9.e. The owner split it out of G5.9.b on 2026-11-28 (memo 142) and assigned it on 2026-11-29. That day the owner chose three things:
- **Account Setup's offer is optional.** The first step stays done for an owner who hasn't asked, and the Setup Alert doesn't change. So no owner is prompted after an upgrade.
- **The SBA's avatar gets its own label.** It shows its own picture, and the owner's picture only when it has none.
- **This story covers its own screens only.** Memo 140's wider pass on G5.8 keeps the rest.

Who is affected: an instance's owner, and everyone who sees the SBA's or the owner's assistant's avatar. Admins' and customers' own words don't change.

## User-facing description

As an instance's owner, I want every screen to say whether it means the instance's Second Brain Assistant or my own Tapestry Assistant. I also want Account Setup to offer me one of my own. That way I can tell which key a page acts on and which key signs what I publish, and I can get my own without hunting for the button.

As anyone looking at an instance, I want the SBA's avatar to say it is the instance's assistant, and the owner's own assistant's avatar to say whose it is.

## Acceptance criteria

The exact words are in § Words below and are approved with this story. "Before the ask" means the owner hasn't asked for a Tapestry Assistant of their own, so the SBA acts for them. "After the ask" means they have one.

- [ ] **AC-1: avatars say which assistant.**
  - The SBA's avatar is badged and labelled "Second Brain Assistant", for every viewer, signed in or not.
  - It shows the SBA's own published picture. When the SBA has none, it shows the owner's picture, as today. With neither, the lettered circle is as today.
  - After the ask, the owner's own Tapestry Assistant's avatar is badged and labelled "Tapestry Assistant of <owner's name>", with its own picture.
  - Every other assistant's avatar is unchanged.
- [ ] **AC-2: the profile editor names the assistant it edits.** It shows the heading and line from § Words for its case:
  - on the Edit Assistant Profile page, for the owner before the ask (it edits the SBA);
  - on the same page, for the owner after the ask (it edits their own);
  - on the SBA tab, whatever the owner's state;
  - and wherever the SBA's key is missing.
  - An admin's and a customer's words don't change.
- [ ] **AC-3: an unreadable key slot is told before the press.**
  - When the owner's key slot holds a file the instance can't read, every place that offers the owner a Tapestry Assistant of their own shows § Words' unreadable line instead of the button. That covers the profile editor, Brainstorm Settings and Account Setup.
  - The refusal the server sends when the owner asks anyway says the same thing.
  - It doesn't claim that any restore repairs the slot.
- [ ] **AC-4: Brainstorm Settings' assistant card.**
  - Before the ask, the owner's card says the SBA acts for them, and points to the Edit Assistant Profile page, where they can get their own.
  - After the ask, and for everyone else, the card is unchanged.
- [ ] **AC-5: Account Setup offers the owner their own.**
  - Before the ask, the owner's "Create your account" page names the SBA as the assistant acting for them, with its name and npub. It offers "Get a Tapestry Assistant of my own".
  - Pressing it asks as the profile editor's button does, and lands where the may-create flow lands.
  - Step 1 still counts as done for that owner, on /setup and in the Setup Alert, before and after the press.
  - On /setup, step 1's done sentence for that owner is § Words' SBA sentence. After the ask, the owner's page and sentence are the ones everyone else with an assistant sees.
- [ ] **AC-6: the SBA tab's sections speak of the SBA.**
  - On the SBA tab, the profile checklist, Outbox Relays, Duty Menu and self-Map sections say "the Second Brain Assistant" wherever their My Assistant twin says "your Assistant".
  - That includes the headings, the explainers, the status and result lines, and the buttons.
  - On the My Assistant pages, those words are unchanged.
- [ ] **AC-7: nothing else changes.**
  - No route, parameter, identifier, key file or stored value is renamed.
  - What the pages do, and which key each signs with, is unchanged.
  - The words named out of scope below are unchanged.

## Words

Placeholders in angle brackets. "<owner>" is the owner's display name, or "this instance's owner" when they have none.

**Avatars**
- SBA: "Second Brain Assistant".
- The owner's own, after the ask: "Tapestry Assistant of <owner>".

**Profile editor**
- **Owner, before the ask** (Edit Assistant Profile page):
  - heading: "🤖 Second Brain Assistant Profile"
  - line: "The kind 0 profile of this instance's Second Brain Assistant (SBA), the key that signs the instance's own events. It acts for you until you get a Tapestry Assistant of your own."
- **Owner, after the ask** (Edit Assistant Profile page):
  - heading: "🤖 Your Tapestry Assistant Profile"
  - line: "The kind 0 profile of your Tapestry Assistant, the key this instance holds for you."
- **The SBA tab:**
  - heading: "🤖 Second Brain Assistant Profile"
  - line: "The kind 0 profile of this instance's Second Brain Assistant (SBA), the key that signs the instance's own events."
- **The SBA's key missing:**
  - heading: "🤖 Second Brain Assistant Profile"
  - line: "This instance's Second Brain Assistant key is missing. It is created when the instance is first set up and can't be created from this page. It has to be restored on the server before its profile can be managed here."

**The unreadable line** (editor, Brainstorm Settings, Account Setup, and the server's refusal)
- "Your key slot holds a key this instance can't read, so a Tapestry Assistant of your own can't be made here, and nothing was changed. Until it is repaired, your pages act on the Second Brain Assistant. Restoring a backup of this instance that holds your Tapestry Assistant's key repairs it."

**Brainstorm Settings**, owner before the ask
- header: "Your Tapestry Assistant" (unchanged)
- body: "You don't have a Tapestry Assistant of your own yet, so this instance's Second Brain Assistant acts for you. Get one of your own on the Edit Assistant Profile page."
- link: "🤖 Edit Assistant Profile" (unchanged)

**Account Setup**, owner before the ask
- the page:
  - "This instance's Second Brain Assistant acts for you for now:" followed by its name and npub;
  - "You can get a Tapestry Assistant of your own: your profile, relay list, Duty Menu and self-Map then belong to it.";
  - button: "Get a Tapestry Assistant of my own", "Asking…" while it works;
  - on failure: "Your Tapestry Assistant couldn't be made: " followed by the reason.
- step 1's done sentence on /setup: "This instance's Second Brain Assistant acts for you, until you get a Tapestry Assistant of your own."

**The SBA tab's sections.** Each says "the Second Brain Assistant" (or "the Second Brain Assistant's") where its My Assistant twin says "your Assistant" (or "your Assistant's"). The sentence is otherwise the same. Two lines are rewritten whole:
- the self-Map's instance line: "The Second Brain Assistant's Treasure Map is this instance's own Treasure Map. Its <n> other entries are this instance's choices, not the Second Brain Assistant's own duties, and this page never changes them."
- its explainer: "The duties your Treasure Map gives the Second Brain Assistant, and which of them are live now."

The SBA tab's own words from story 4 stand as final: the tab label, the heading, the whose line and the owner-only line.

## Concepts touched

None. No concept, schema or firmware change, and no wire-format change. Only words, and one offer on a page.

## Out of scope

- **G5.9.c's words.** It changes what these say is true, so it owns them:
  - the Activate step's words;
  - the profile editor's ask panel's line on what moves and what stays ("…while your concepts, curated lists and scores stay with the instance's");
  - any line about which key signs the owner's scores.
- **Memo 140's wider pass on G5.8:**
  - AuthorCell;
  - API error messages, other than the unreadable-slot refusal;
  - the OpenAPI descriptions;
  - setup's log lines;
  - the default profile offered to the SBA;
  - the key module's header comment.
- **The My Assistant pages other than the profile editor.** Before the ask, they keep "your Assistant" for the owner: the SBA acts for the owner then, so the words are true.
- **Renaming anything** that isn't words a person reads.
- **Admins' and customers' words.**
- **Undoing the ask, or repairing an unreadable slot** from the UI.

## Also carried here

Two code comments that G5.9.d's review found wrong. They aren't words a person reads, but G5.9.d's deviations hand them to this story:
- the route table's note on the owner-only level, which reads as if admins are admitted;
- the profile editor's header note, which says it edits "your own" assistant.

## Open questions

None for the owner. The owner settled the offer, the SBA's avatar and the scope on 2026-11-29. These are the Architect's:
- **How every viewer's avatar learns which key is the owner's own Tapestry Assistant.** Today's roster names the SBA for the owner (story 2, AC-5).
- **How the editor and Account Setup learn that the owner's slot is unreadable before the press.**
- **How the SBA tab's sections get their words without changing the My Assistant pages' words.**

## Deviations

Small judgement calls made in Implementation (none changes the ADR's design):

- **`ownerAssistantState` and `mayCreateAssistant` agree only for sessions AuthContext builds.** ADR decision 2 says `mayCreateAssistant(owner)` is true exactly for `'before-ask'` and `'unreadable'`. The Tester found it holds only when `ownAssistantPubkey` is set, which AuthContext always does (it falls back to `assistantPubkey`). For an owner session with `assistantPubkey` set and `ownAssistantPubkey` unset, the code follows the ADR's order as written: `ownerAssistantState` answers `'before-ask'` and `mayCreateAssistant` answers false. Then /setup's step 1 and Brainstorm Settings' card say the SBA's words, while the Create your account page is `'done'` and the editor offers no ask, since both read `mayCreateAssistant`. No real session reaches this. The function's comment says the two agree "for a session as AuthContext builds it".
- **The refusal's constant is `OWNER_KEY_UNREADABLE`.** The ADR names no constant. It is exported from `src/api/assistant/index.js` beside the handlers. The server's copy and `WHICH_ASSISTANT_COPY.unreadable` are two homes for one line, kept equal by `owner-assistant-which-server` P2: the CommonJS server doesn't import the UI's ESM module.
- **`say` is applied where a line is drawn.** On the SBA tab the publish subject handed to `describeServerPublish` isn't rewritten. The report's message is, where the report draws it, and that covers the subject's fallback ("… was not published.") too. The output is the same, because the rule never re-matches its own words. The raw view's marks and labels go through `say` as well. The raw JSON doesn't (ADR decision 3).
- **`refreshUser()` refreshes the owner's own assistant for everyone.** It calls `refreshOwnerAssistant?.()` after its classification read, awaited and wrapped, whoever is signed in. That is one more `/api/owner/pubkey` read after a customer's or an admin's create, which answers the same.
- **The editor's no-key branch keys on the case.** Its condition went from `status.isOwner` to `profileEditorCase(…) === 'sba-missing'`. That is the same for the owner's page. On the SBA tab it would also cover a viewer who isn't the owner, which the owner-only route never serves.
- **Account Setup's done row before the ask always says the SBA sentence.** `OwnerBeforeAsk` passes `sbaDoneText` to `DoneRow` rather than asking `ownerAssistantState` again. Its state is reached only when the owner may create one, which is `'before-ask'` or `'unreadable'` for a real session. The unreadable line on that page is a `bs-assistant-note`, not a `bs-error`: nothing has been pressed yet.
- **`doneSentence` takes `user` as a third argument** (`doneSentence(key, status, user)`), with no new comment line, so the change stays on the two lines and the one call the ADR names for G5.9.c's merge.
- **OpenAPI gains only `ownKeyUnreadable`.** `GET /api/owner/pubkey` has no entry in `openapi.yaml`, so its new `ownAssistantPubkey` field isn't documented there. Adding the route would change OpenAPI's known gaps, which the ADR keeps unchanged.

## Linked artifacts

- Decision: [ADR owner-assistant/0001](../../decisions/owner-assistant/0001-the-owner-gets-a-tapestry-assistant-of-their-own.md), [0003](../../decisions/owner-assistant/0003-a-lookup-for-the-owners-own-assistant.md) (and its Amendment 1, the unreadable slot) and [0004](../../decisions/owner-assistant/0004-the-sbas-own-routes-and-a-settings-tab-that-reuses-my-assistants-parts.md); [ADR assistant-terms/0001](../../decisions/assistant-terms/0001-the-instances-own-assistant-is-its-second-brain-assistant.md) (the words)
- Loom task: G5.9.e (memos 142 on G5.9.b and 143 on G5.9.e)
- ADR: [owner-assistant/0005](../../decisions/owner-assistant/0005-tell-the-two-assistants-apart-by-a-public-field-a-session-flag-and-one-word-rule.md)
- Test plan: [5-say-which-assistant-each-screen-means.test-plan.md](./5-say-which-assistant-each-screen-means.test-plan.md)
- Review: [5-say-which-assistant-each-screen-means.md](../../reviews/owner-assistant/5-say-which-assistant-each-screen-means.md)
