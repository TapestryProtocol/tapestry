# ADR 0003: The Explorer reads firmware safety once, and its firmware branches follow it

**Status:** Accepted (David, 2026-12-20, at the Architecture gate: "Approve the ADR"; deviations (a) and (b) ratified); Amendment 1 ratified at the test gate (David, 2026-12-20: "Approve the tests"); Amendment 2 (review round 2) for the owner to ratify at the Review gate
**Date:** 2026-12-20
**Story:** `engineering-team/stories/firmware-safety-switch/3-explorer-switch-and-firmware-controls.md` (Loom A12.15.c)

## Context

Story 2 (ADR 0002) put the switch on the server.
- **The routes.** `GET /api/firmware-safety` answers `{ success, on, source }` to the owner, the admins and direct-local callers (`OWNER_READ`). `PUT /api/firmware-safety` takes exactly `{ on }`, from the owner only (`OWNER_ONLY_ACTION`). It answers 400 `bad-request`, 500 `settings-unreadable`, or 200 with the fresh read (`src/api/firmware-safety/index.js:47-81`).
- **The locks.** With safety off, the four locks (`firmware-concept`, `firmware-membership`, `firmware-link`, `firmware-node`) stop refusing. A load-bearing few still refuse, with `load-bearing`, unless `acceptBreaking` is sent.
- **The reads.** Some follow the switch (ADR 0002 § 4): list-element-moves, list-set-links, describe-section's `rename` and `fields`, and the delete dry runs. Facts stay facts: list-concepts' and describe-concept's `firmware`, and describe-section's `whose`.

Story 3 brings the Explorer into line with the switch. The design addition, which the owner approved on 2026-12-20 with decisions 50 to 58, binds every look and word: the guide's subsection "Firmware safety, and firmware's own items (A12.15)", and words CH320 to CH341 for this story.

### Concepts

No concept definition changes. The owner's first use is `39998:<SBA>:relationship-type`: moving its elements between its sets. The Explorer never names a concept or the SBA pubkey in code. It learns which items are firmware's from what the operations answer.

### What the Explorer holds today (branch `A12.15.c-explorer-switch`, at staging `feea41d8f` plus docs)

**Where the switch would go.**
- The Explorer's frame mounts the product's shared account menu, `ui/src/components/BrainstormUserMenu.jsx`, with six props that fit it to a host page (`ExplorerFrame.jsx:68-80`).
- The menu has no slot for content of a host's own. Its Esc handler closes the whole menu (`BrainstormUserMenu.jsx:66-78`).
- `closeSignal` closes the menu from outside. Nothing opens it from outside.

**What pages learn.**
- `ExplorerPage.jsx:144` puts `{ onReadStatus, role }` in the outlet's context.
- Its providers are GraphProvider, ToastProvider, TrailContext, SearchFocusContext and PanelsProvider. None reads an instance setting.
- Nothing in `ui/src` reads `/api/firmware-safety`.
- Every write goes through `useChange.js`, the only place that POSTs (`tapestry-explorer-wiring` S4).

**The firmware branches.** Each was read for this ADR. `EC` is `src/lib/explorerChange.js` and `ex/` is `ui/src/pages/explorer/`.

| # | Branch | It reads | Follows the switch? |
|---|---|---|---|
| 1 | concept title row, CH12/CH13 (`EC:1362-1369` conceptControls, `ex/ConceptHead.jsx`) | list-concepts row `firmware` | no: a fact |
| 2 | Properties card, CH162 and every control (`EC:1133-1139` propertiesWriter, `ex/PropertiesTable.jsx`) | describe-concept `firmware` | no: a fact |
| 3 | the offer to make a description optional, CH71 (`EC:570-581` descriptionOffer, `ex/NewElementForm.jsx`, `ex/useDescriptionOffer.js`) | describe-concept `firmware` | no: a fact |
| 4a | CH252 under an edit's title (`EC:1575-1578` sectionEdit) | describe-section `whose` | no: a fact |
| 4b | CH253 under the name (`EC:1577`) | describe-section `rename` | yes |
| 4c | CH251, and no CH3 (`EC:1582`) | describe-section `fields` | yes |
| 6 | CH14 on a word (`ex/useDeleteWord.js`, `EC:637-640` deleteShown) | delete-node's dry run | yes |
| 7 | the take-out, CH242 (`EC:1315` takeOutRefusal, PLACE_WORDS `EC:1227`) | the refusal code | yes |
| 8 | the move, CH135 (`EC:1689-1704` moveControls, `EC:1904` moveSentence) | list-element-moves `refused` | yes |
| 9 | a set link's take-out, CH120 (`EC:894` setPlaces `outOf`, `ex/SetWhere.jsx`) | list-set-links `links[].firmware` | yes |
| 10 | a set's delete, CH111 (`EC:894` `remove`) | list-set-links `deleteRefused` | yes |

Three branches are not locks and stay as they are:
- CH148, CH151 and CH152 say who made a concept;
- `firmwareEnumerated` makes fields read-only for any concept whose ENUMERATES link is firmware's form.

**Five findings shape the design.**
- **describe-concept's `writable` never reaches the Explorer.** It is computed at `describe-concept.js:299` but isn't in the answer (`:318-334`). So branches 1 to 4a can't follow the switch through a read. They read a fact, and the switch has to reach them on the client.
- **Three per-visit memories keep a control hidden after a lock refusal.** `placing.refused` (`ex/WordPage.jsx:195-200`), `gone` (`ex/WordConcepts.jsx:152`, from MOVE_FIXED) and `refusedLinks` (`ex/SetsTable.jsx:81`). Each switch-following read also re-reads only on its own trigger. A flip re-reads nothing today.
- **CH14 never shows for a load-bearing element with safety off.** delete-node runs the load-bearing check in its dry run too (`delete-node.js:211-214`). The page's check is refused, and `deleteShown` hides the control. The guide wants the control, then "{name} is not deleted" with CH54, as sets and concepts already get.
- **No read tells the Explorer a set or an element is firmware's while safety is off.**
  - list-set-links answers `firmware: false` with safety off.
  - The word page's node facts (`src/operations/reads.js:233-243`) carry `own` and no `firmware`.
  - The delete answers' note says "the next firmware install puts it back" on a real delete only (`_removal.js:591`), and the Explorer never reads notes.

  So CH341 (AC-7) has nothing to stand on for an element or a set.
- **CH4, "Add a field to {concept}", isn't built.** It is story `tapestry-explorer-change` #17, which is approved and not built (`ChangeForm.jsx:49,74-76` leaves its slot empty).

**The temporary file controls hold no firmware lock.** `TemporaryFileControls.jsx:25-34` checks only the role. The routes it calls, `/api/tapestry/export/file` and `/api/tapestry/import/file`, have no firmware-safety call and none of the four codes. The story's question about them is answered no, and nothing changes there.

**Tests.** Page suites render `explorerRoutes.jsx` under a stand-in for ExplorerPage: `ToastProvider` and an `Outlet` with `{ onReadStatus, role }`. Their fakes serve only `/api/tapestry/graph/` and fail on any other address. So whatever a page reads from a new provider needs a default that leaves today's behavior as it is.

## Options considered

### Option A: one safety state for the whole Explorer; fact branches combine their fact with it; switch-following reads re-read when it changes (chosen)

- **One state.** A provider in ExplorerPage reads `GET /api/firmware-safety` as the Explorer opens, and again as each page opens. It also sends the owner's `PUT`.
- **What a page reads.** `locked` and a `version` that rises each time `locked` changes.
- **Fact branches** (1 to 4a) become `firmware && locked`.
- **Switch-following reads** re-read quietly when `version` rises, and the three memories drop their lock entries.
- **Lock refusals.** `useChange.js` notes the state each write was sent under, so a lock refusal says whether the page had read safety off. If it had, the state is read again.
- **The menu** gains one generic slot, so the switch stays the Explorer's own.

**Pros:**
- Every look in the design follows: the tab, the scroll and an open form stay in place.
- The operations' answers stay what ADR 0002 made them, with one small addition (below).
- With no provider, the default is "locked, version 0", which is today's behavior. Every existing suite stands.

**Cons:**
- Many files change, each a little: four switch-following readers and seven sentence places.

### Option B: remount the page in view when the state changes

Key the outlet by the safety state, so every read runs again under the new state.

**Pros:** the smallest diff.

**Cons:**
- It draws the page's skeleton, and loses the scroll and any open form.
- The guide forbids both: "What the page does when the switch changes", and decision 54.

Rejected.

### Option C: make every firmware branch a switch-following read on the server

Send describe-concept's `writable`, and make describe-section's `whose` follow the switch, so the Explorer only re-reads.

**Cons:**
- It turns facts into switch-following answers, which ADR 0002 § 4 kept apart on purpose: agents read those facts.
- It still needs Option A's re-read machinery.

Rejected.

### Sub-choice 1: where the switch sits in the shared menu

- **(i) Generic (chosen).** Add a slot for a host's own group (`extraSection`), a prop that opens the menu (`openSignal`), and an Esc that a host's group can claim.
- **(ii) Firmware-specific.** Add firmware props to the shared menu.

Chosen: (i). The story keeps the switch to the Explorer (question 2), and (ii) would teach the product's shared menu about one Explorer feature.

### Sub-choice 2: how CH341 knows the item is firmware's

- **(i) The answer carries it (chosen).** The three delete answers (delete-node, delete-set, delete-concept) carry `firmware`, on a dry run too. The confirm card already holds the dry run, so it shows CH341 from that answer.
- **(ii) A fact on each read.** Add a `firmware` fact to list-set-links' rows and to the word page's node, and use list-concepts' for a concept.

Chosen: (i). It needs one rule in one place, and it is right by construction: with safety on, the dry run is refused first, so CH341 can only show with safety off.

### Sub-choice 3: when CH340 shows

**Chosen:** CH340 shows when the page had read safety off when the write was sent. That is the words file's own condition ("when the page read safety off and a firmware lock refused the change").
- A take-out pressed with safety on is refused `firmware-membership` and shows CH336 alone. CH6 has no gate ahead of the press.
- A form opened while safety was off, and saved after this tab turned safety on, shows its lock sentence alone (decision 54).

## Decision

We chose **Option A**, with sub-choices 1 (i), 2 (i) and 3.

### 1. The safety state: one pure module, one provider

**`src/lib/explorerSafety.js`** (new). Plain CommonJS with no requires, like the other Explorer libraries (`tapestry-explorer-lib` L1). Words are passed in as `WORDS`.

**The state:** `{ status, on, version, change, failure, readFailed }`.
- `status` is `'reading'`, `'in'` or `'failed'`.
- `change` is `null`, or `{ to, phase: 'confirm' | 'sending' }`.
- `failure` is `null`, or `'unreached' | 'settings' | 'other'`: CH328's three sentences.

**The functions:**
- **`safetyStart()`** gives `{ status: 'reading', on: true, version: 0, change: null, failure: null }`.
- **`locked(state)`** is true unless `status === 'in' && on === false`. While reading, and after a failed read, safety counts as on (AC-4).
- **`safetyRead(state, outcome)`** takes the GET's outcome: `{ on }`, or a failure.
  - It sets `status` and `on`. A failure sets `'failed'` and `on: true`.
  - `version` rises by one when `locked` changes.
  - A read never touches `change`.
- **`changeAsked(state, to)`.** Owner only:
  - safety on, asked off: `change: { to: false, phase: 'confirm' }`;
  - safety off, asked on: `change: { to: true, phase: 'sending' }` (no confirm, AC-3).
  - It clears `failure`.
- **`changeKept(state)`.** Esc, or "Keep safety on": `change: null`.
- **`changeSent(state)`:** `phase: 'sending'`.
- **`changeDone(state, answer)`.** The PUT's answer:
  - **200 with a boolean `on`:** `status: 'in'`, `on`, `change: null`, `version` rising when `locked` changes.
  - **A network failure, or no status:** `failure: 'unreached'`.
  - **500 `settings-unreadable`:** `failure: 'settings'`.
  - **Anything else** (400, another 5xx, a body that isn't the answer): `failure: 'other'`.
  - **401 or 403:** a gate outcome the provider hands to `onReadStatus`, as every call does.

  On any failure, `change` goes back to `null` and `on` keeps what the graph held (AC-4).
- **`groupView(state, role, WORDS)`** gives what the menu group draws: its head, the switch, its pressed half and its words, the CH321 form, CH322 for an admin, the skeleton, the CH329 panel, the confirm (CH323 to CH326) with its sending words, CH327, and the CH328 panel with `{state}` filled and whether "Try again" shows. The component holds no word of its own.
- **`LOCK_CODES`** is `['firmware-concept', 'firmware-membership', 'firmware-link', 'firmware-node']`.
- **`lockSentence(code, place, fills, WORDS)`** gives the sentence a lock refusal shows, in runs for `**bold**`. The `place` is `'move'` or `'take-out'` for `firmware-membership`.

  | Code | Sentence |
  |---|---|
  | `firmware-link` | CH333 |
  | `firmware-membership`, in a move | CH334 |
  | `firmware-membership`, in a take-out | CH336 |
  | `firmware-node` | CH339's first form |
  | `firmware-concept` | CH339's second form |
  | anything else | null |
- **`lockFollow({ role, sentOff }, WORDS)`** gives what follows a lock sentence, in order:
  1. CH340 when `sentOff`;
  2. then `{ control: CH330 }` for the owner, or the line CH331 for an admin.

  A lock line on a page passes `sentOff: false`.

**`ui/src/pages/explorer/FirmwareSafetyContext.jsx`** (new): `FirmwareSafetyProvider`, modeled on GraphProvider, with `active`, `role` and `onReadStatus` props.
- **When it reads.** It sends the GET when `active` turns true, then again as each Explorer page opens (a change of `location.pathname`), and on `recheck()`.
  - A re-read keeps the state drawn until it answers.
  - An answer that arrives after a newer read started is dropped.
  - A 401 or a 403 goes to `onReadStatus`.
- **When it changes.** It sends the PUT on `confirm()`, after a press that asks no confirm, and on "Try again". It sends one call at a time.
- **What it gives:** `{ ...state, locked, role, ask, keep, confirm, tryAgain, recheck, openSwitch, openRequest, focusHandled }`.
  - `openSwitch()` raises `openRequest`.
  - `focusHandled` is a ref that holds the last request the group answered.
- **The default context**, with no provider: `status: 'in'`, `on: true`, `locked: true`, `version: 0`, and every function a no-op. That is today's Explorer, so a page suite's stand-in needs nothing new.
- **`useFirmwareSafety()`** reads the context.
- **`useSafetyFollow(fn)`** calls `fn` each time `version` rises after the hook mounted, never on mount.

**ExplorerPage** wraps its children in `FirmwareSafetyProvider active={open} role={state} onReadStatus={readStatus}`, inside GraphProvider.

### 2. The switch in the account menu

**`BrainstormUserMenu.jsx`** gains three things. Each defaults to today's menu, so the product's other pages are unchanged.
- **`extraSection`** (a node, default `null`): drawn in a `bs-usermenu-section` of its own, directly after the section holding "Searching as" and `searchingAsNote`.
- **`openSignal`** (a number, default `0`): when it changes after mount, the menu opens. This is `closeSignal`'s mirror.
- **Esc:** the document handler returns at once when `e.defaultPrevented`. A host's group that handles Esc itself calls `preventDefault()`. React's root listener runs before the document's, so the group's Esc closes the confirm and the next Esc closes the menu (guide, "Keyboard, focus").

**ExplorerFrame** passes `extraSection={<FirmwareSafetyGroup />}` and `openSignal={openRequest}`, from `useFirmwareSafety()`. It passes them while the gate holds owner or admin, which is when the menu stands.

**`ui/src/pages/explorer/FirmwareSafetyGroup.jsx`** (new) draws `groupView`.
- **The switch.** One `<button role="switch" aria-checked={on}>`, with the accessible name CH320 "Firmware safety". It has two halves, "On" and "Off", and the half in force is drawn pressed (decision 51).
  - For an admin: `aria-disabled="true"`, `--text-muted`, and no press.
  - While a change is out it is disabled.
- **The confirm.** It stands under the switch (decision 52). On opening, focus goes to its title (`tabIndex={-1}`). Esc or CH326 closes it and puts focus back on the switch. CH325 sends.
- **After a change.** Focus goes back to the switch when off succeeds. Focus stays on the switch when turning on.
- **Opening on request.** When the group mounts, or `openRequest` changes, and `openRequest > focusHandled.current`, it focuses the switch and records the request. This is how CH330 lands (guide, "With safety on").
- **No toast** after either change (decision 53).

**Styles** go in `ex/explorer.css`, scoped under `.explorer`, in the look of `.bs-usermenu-pov-btn`. There is no new token and no motion.

### 3. Fact branches combine the fact with `locked`

Each helper gains a `locked` input that defaults to `true`, so every existing call and lib test keeps today's answer. Each caller passes `useFirmwareSafety().locked`.
- **`conceptControls(role, row, locked = true)`:** `row.firmware === true && locked` returns none. `nameKeyed` still returns none, since its refusal isn't a firmware lock. ConceptHead and useDeleteConcept pass `locked`.
- **`propertiesWriter({ role, authorAs, firmware, locked = true })`:**
  - `'firmware'` only when `firmware === true && locked`;
  - otherwise `'controls'`, for a writer of the instance's key.

  PropertiesTable draws CH335 with a LockLine in CH162's place.
- **`descriptionOffer({ …, firmware, locked = true })`:** `show: 'firmware'` only when `locked`. NewElementForm draws CH332 with a LockLine in CH71's place.
- **`sectionEdit(answer, WORDS, locked = true)`:**
  - CH252 under the edit title only when `whose === 'firmware' && locked` (decision 55).
  - Its `nameLine` (from `rename`) becomes CH338. The `fields === 'firmware-node'` line becomes CH337.
  - Those two follow the server already. They only change words, and take a LockLine.

### 4. Switch-following reads follow a change

Each reader calls `useSafetyFollow` with one function.
- **WordPage (OneWord).** It calls `refreshWord()`. That re-reads the page quietly, and with it the check read, the Fields card's reads, describe-section, and useDeleteWord's check, which keys on `data`. It also drops from `placing.refused` every entry whose code is in `LOCK_CODES`.
- **WordConcepts.** It calls `moves.refresh()` and drops lock-code entries from `gone`.
- **SetsTable.** It calls `setLinks.refresh()` and drops lock-code entries from `refusedLinks`.
- **useDeleteWord.** A re-check that follows a change keeps an open card open, unless its answer hides the control. Today the effect's cleanup closes the card on every re-read: that stays for a re-read of the word itself.

Every re-read keeps what is drawn until its answer is in. An open form is never closed by a change (decision 54).

**CH14 for a load-bearing element.** `deleteShown(answer)` also answers true for `{ kind: 'refused', code: 'load-bearing' }`. Pressing CH14 then runs the card's dry run, which shows "{name} is not deleted" with CH54 and the code under CH53 (AC-8). Story 4 replaces that card with its confirm.

### 5. Lock refusals: one place notes them

**`useChange.js`** reads `useFirmwareSafety()`.
- At send, it records `sentOff = !locked`.
- For an answer `{ kind: 'refused', code }` whose code is in `LOCK_CODES`, it gives `{ ...answer, lock: { code, sentOff } }`.
- When `sentOff` is true, it also calls `recheck()`. The page had read safety off, so the switch has moved since. The re-read's answer raises `version`, and the page follows (AC-12).
- A refusal while the page reads safety on is expected, as the delete check of firmware's element is, so it reads nothing again.

**Where each refusal lands.** Each panel that meets a lock code draws `lockSentence` and then `lockFollow({ role, sentOff })`, under its own title.

| Panel | Code | Sentence |
|---|---|---|
| SetWhere | `firmware-link` | CH333, in CH120's place |
| WordConcepts move | `firmware-membership` | CH334, in CH135's place |
| WordConcepts take-out | `firmware-membership` | CH336, in CH242's place (PLACE_WORDS) |
| ChangeFailure, propertyFailure, EditWordFields' panel | `firmware-node`, `firmware-concept` | CH339 (they show CH54 with the code today) |

There is no "Try again" after a lock sentence. The three memories still hide the refused control for the visit, as today, until a change of the switch drops them.

### 6. The lock line and CH341

**`ui/src/pages/explorer/LockLine.jsx`** (new) draws a lock sentence's runs, then `lockFollow`'s parts. It takes the role from `useFirmwareSafety()`, so a panel passes only the sentence and `sentOff`.
- CH330 is a text control that calls `openSwitch()`. It follows on the sentence's line where it fits, and falls under it at its left edge where it doesn't.
- CH331 is plain text.

It serves the seven places of § 3 and § 5's panels.

**CH341.**
- **The answers.** delete-node, delete-set and delete-concept carry `firmware: <boolean>` in every 200 answer, a dry run's included: whether the item is one of firmware's own.
  - delete-set and delete-concept already pass `firmware` to `carryOut` (`_removal.js:669`). `carryOut` adds it to the answer it builds (`:702`).
  - delete-node sets it from `X.firmwareElementOf(facts.uuid)` in `wouldDelete`, `blockedOf` and the deleted answer.
- **The confirm card.** `deleteOutcome`, `setOutcome` and `conceptDeleteOutcome` pass `firmware` through. The confirm card draws CH341 after the list and before CH58 when the outcome's `firmware` is true: the first form for a node or a set, the second for a concept.

With safety on the dry run is refused first, so CH341 never shows then.

### 7. Words

- **`src/lib/explorerWords.js`** gains CH320 to CH341, verbatim from the words file.
- **The seven old sentences retire,** as the words file says they do once story 3 is built: CH71, CH120, CH135, CH162, CH242, CH251 and CH253.
  - Their rows stay, marked "retired 2026-12-20", in the pattern of CH20 and CH29.
  - WORDS and PLACE_WORDS drop them.
- **Story 4's words, CH342 to CH353, stay out of WORDS** until story 4.

### Amending ADR 0002

**§ 5 said "No answer's schema changes."** From this ADR, the three delete answers gain one boolean, `firmware`, a fact. Nothing in any answer says that safety is off.

## Consequences

**What this enables.**
- The owner turns safety off in the Explorer's menu and moves relationship type's elements between its sets there. Each control, form and refusal is the one the instance's own item gets.
- An admin sees the switch's state.
- A switch flipped from another tab shows at the next refused write, or at the next page opened.

**What stays the same.** With safety on, every page draws what it draws today, apart from:
- the seven sentences, which take their new words;
- the follow-up line (CH330 or CH331);
- CH339 on a lock refusal that showed CH54 before;
- the switch.

No page says that safety is off anywhere but the switch.

**The cost of a flip.** A change of the switch re-reads the parts of the page in view that follow it. Each re-read is quiet and costs one read per part. Opening a page costs one more small read: the switch's GET reads `settings.json`.

**A narrow limit on AC-4.** When the switch's own read fails while the operations' reads succeed, and safety is off on the server:
- the fact branches stay locked;
- the rows read from switch-following answers show what the server would take, since those answers no longer say which rows are firmware's.

The switch is read on every page open, so this lasts until the next read succeeds. Every control it shows is one the server takes. Ratified by the owner as deviation (b) below.

**Deviations, ratified by the owner at the Architecture gate (2026-12-20).**
- **(a) CH4 waits on story 17.** "Add a field to {concept}" isn't built: story `tapestry-explorer-change` #17 is approved and not built. AC-6's line for it can't be met here. Story 17 builds CH4 with this ADR's rule: it hides CH4 for a firmware concept only while `locked`. The words file and the guide already say so.
- **(b) AC-4's narrow limit**, above.

**Debt and follow-ups.**
- Story 4 builds on § 4's `load-bearing` card and § 6's `firmware` fact. Its load-bearing confirm replaces the CH54 panel.
- Story 17's ADR must take `locked` for CH4 and CH276.

**Firmware reinstall required?** No. No concept definition changes.

## Implementation notes

**New files.**
- `src/lib/explorerSafety.js`: § 1, with `module.exports` listing every function and `LOCK_CODES`.
- `ui/src/pages/explorer/FirmwareSafetyContext.jsx`: the provider, `useFirmwareSafety`, `useSafetyFollow`.
- `ui/src/pages/explorer/FirmwareSafetyGroup.jsx`: the menu group.
- `ui/src/pages/explorer/LockLine.jsx`: the lock line.

**Changed files.**
- `ui/src/components/BrainstormUserMenu.jsx`: `extraSection`, `openSignal`, and the `defaultPrevented` check in the Esc handler. Add the three to the props comment.
- `ui/src/pages/explorer/ExplorerPage.jsx`: the provider. `ExplorerFrame.jsx`: the two props.
- `src/lib/explorerChange.js`:
  - `locked` on conceptControls, propertiesWriter, descriptionOffer and sectionEdit;
  - the new ids at the seven places, and CH336 in PLACE_WORDS;
  - `deleteShown`'s load-bearing case;
  - `firmware` through the three delete outcomes.
- **The places a lock sentence stands:** PropertiesTable, NewElementForm and useDescriptionOffer, WordFields, EditWordFields, WordConcepts, SetWhere, SetsTable, ChangeFailure, ConceptHead, useDeleteConcept, ConfirmDelete (CH341).
- **The follow on a change:** WordPage and WordConcepts.
- `ui/src/pages/explorer/useChange.js`: § 5. `useDeleteWord.js`: § 4's re-check.
- `src/lib/explorerWords.js` and `product-team/guides/tapestry-explorer-design-words.md`: § 7, the seven rows marked retired.
- `ui/src/pages/explorer/explorer.css`: the group, the switch, the confirm and the lock line.
- **The three delete operations' answers:**
  - delete-node: `src/operations/catalog/graph/delete-node.js`, `wouldDelete`, `blockedOf` and the deleted answer;
  - delete-set and delete-concept: through `_removal.js`'s `carryOut`.

  Each gains `firmware` in its result schema, required, with a description: "Whether the item is one of firmware's own, which the next firmware install puts back".

**Test-file changes for Phase 3, the Tester's lane.**
- `tapestry-explorer-wiring` S4 gains `GET` and `PUT /api/firmware-safety`, from FirmwareSafetyContext.jsx alone. Its "only useChange.js POSTs" rule stands, since this is a PUT.
- Suites that render ExplorerPage or ExplorerFrame (`top-bar`, `menu`) serve the GET in their fakes.
- The three delete operations' suites, and the OpenAPI checks, see the new `firmware` field.

**Running the gate.** Never run the full `npm test` on this Mac: use the scoped, stubbed gate. The scope is the suites that read the words file, the Explorer suites, the three delete operations' suites, the OpenAPI and catalog checks, `default-deny-mutations`, and the menu's suites.

## Out of scope

- **Story 4.** The load-bearing confirm, "Restore firmware's version", and a membership's way back. Their words are in the words file and stay out of WORDS.
- **CH4 and CH276.** Story `tapestry-explorer-change` #17.
- **The switch on the product's other pages** (story 3, question 2).
- **Polling the switch.** It is read when the Explorer opens, as each page opens, and after a lock refusal sent while the page read safety off. Nothing else re-reads it.
- **Any notice that safety is off** beyond the switch (the switch design's decision 7).

## Amendment 1 (Test Design, 2026-12-20; ratified by the owner at the test gate, "Approve the tests"): names the tests fix

Writing the failing tests showed seven places where this ADR left a name open or said slightly more than the code needs. The test plan's "Names this plan fixes" holds them; this amendment makes them the ADR's.

1. **The state has five keys:** `status`, `on`, `version`, `change`, `failure`. `readFailed` is dropped, since `status: 'failed'` says the same. `safetyRead` and `changeDone` take the raw result of one call, `{ status, body, networkError }`. A twelfth export, **`gateStatus(answer)`**, gives 401 or 403 for a gate answer, else null.
   - For a gate answer, `safetyRead` gives the state unchanged.
   - `changeDone` gives `change: null` and `failure: null`.
   - The provider hands the status to `onReadStatus`.
2. **CH341 reads `outcome.data.firmware`.** A confirm outcome already carries the dry run's `data`, in `deleteOutcome`, `setOutcome` and `conceptDeleteOutcome` alike, so none of the three readers changes. § 6's "pass `firmware` through" is met by `data`.
3. **"Every 200 answer" means every one.** That includes the blocked answers and the already-gone answers: delete-node's repeat answer, and `_removal.js`'s gone answer. Each carries `firmware`, as the result schema requires.
4. **`ui/vite.config.js`** gains the alias `@tapestry/explorerSafety`, as each Explorer library has one.
5. **FirmwareSafetyContext.jsx also exports** `FirmwareSafetyContext`, the React context, and `DEFAULT_SAFETY`. Page suites then hold a safety value with a plain provider.
6. **The switch's pressed half** carries the class `is-active`, as the "Searching as" pair's does. The skeleton bar is Skeleton.jsx's `explorer-bar`.
7. **Focus while a change is out.** A disabled control loses focus in a browser. So when the answer comes, the group puts focus back on the switch, for turning on as for turning off.

**The seven retired rows** read "retired 2026-12-20" at the start of their "Where it stands" cell, and hold no string, as CH20's and CH29's do. Tests that read them as words move to the new ids.

## Amendment 2 (review round 2, 2026-12-20; for the owner to ratify at the Review gate): a card that shows a lock refusal stays

Review round 2's finding 15: AC-12's re-read takes away the control of the card whose change the lock refused. Each of the four delete cards closed with its control, so the lock panel stood for one round trip and told the reader nothing. § 4's rule for useDeleteWord, and round 1's "a confirm card closes with its control" (finding 8), now read as follows, for all four cards: the concept's (useDeleteConcept), a word's (useDeleteWord), a set's on the Sets tab (SetsTable), and a property's (PropertiesTable).

1. **A card shows a lock refusal** when its phase is failed and its outcome carries `lock` (§ 5). It stays when its control goes, until the reader closes it with Esc or leaves the page. Its panel, the lock sentence, then CH340 when it went while the page read safety off, then CH330 or CH331, stands as AC-12 and the guide's "A lock that refuses" say.
2. **A card whose delete is out** stays until the answer comes, and the answer decides. A deletion moves on as it does today. Any panel the answer brings, a lock refusal or another failure, stays until the reader closes it with Esc, even when the control has gone meanwhile. PropertiesTable learns from ConfirmPropertyDelete when its delete is out (review round 2, finding 17).
3. **Every other open card closes with its control**: one reading its dry run, one asking to confirm, and one showing any other failure. Closed means closed, not hidden: the control coming back opens no card, and a later press runs a new dry run. That includes a set's card on the Sets tab (review round 2, finding 16). Such a close moves no focus: the control usually goes because the owner flipped the switch in the account menu, and focus stays there.
4. **Focus when a kept card closes.** It goes to the card's control if that is drawn. Otherwise it goes to a place still drawn: the page's title for the concept's and a word's card, and the card's head for the Sets and Properties cards, as PropertiesTable's kept forms do (review round 1, finding 4).
5. **A card is kept for one send** (review round 5, findings 22 to 24). A new card, or a new send from a card (a press, a confirm, a Try again), starts unkept, unless it goes while the control is gone, when item 2 keeps it for that send. A delete still out when the control comes back is no longer kept, so its answer follows item 3; a panel a kept send's answer brought stays kept until Esc (review round 4, nit 20). On the Sets tab the mark names the card it was set for, so another set's card never inherits it.


## Amendment 3 (2026-12-30; proposed, the owners have not approved it): after a change with no readable answer, the switch is not known

§ 1 and the guide's "Not changed" had `changeDone` keep `on` for every answer but a clean one. When the answer was lost, the switch went on reading "On" or "Off", with CH321's line under it, beside a panel that said nobody knows. The change may have reached the graph.

1. **No readable answer** means: none came, a 408, a 5xx other than `settings-unreadable`, a body that is not a JSON object, or a 2xx that does not say whether safety is on. A 401 or a 403 is still the gate. `failureOf` gives `unreached` for each. A JSON answer that refuses the change still gives `other`, and `on` stays, since the server said it changed nothing.
2. **The state is a failed read's:** `status: 'failed'`, `on: true`, with `failure: 'unreached'`. Firmware's own items lock, as they do whenever the switch could not be read, and `version` rises if they were open.
3. **The menu group draws the panel alone:** CH508, CH328's sentence and "Reload", with no switch and no CH321. The title takes focus when the control that held it is gone.
4. **A read that answers gives the switch back** and drops the failure. "Reload" reads it, and so does opening another Explorer page. No change is sent again on its own.

`explorerChange.answerOf` sorts the answers of every other change by the same rule (story `tapestry-explorer-finish` 11). Its outcome readers give `unreached` too when an answer says it worked with an outcome they do not know; they gave `refused` with no code.
