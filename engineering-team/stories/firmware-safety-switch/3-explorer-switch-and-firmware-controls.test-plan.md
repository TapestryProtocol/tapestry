# Test Plan: Story 3 — The switch and firmware's controls in the Explorer

**Story:** `engineering-team/stories/firmware-safety-switch/3-explorer-switch-and-firmware-controls.md`
**ADR:** `engineering-team/decisions/firmware-safety-switch/0003-explorer-follows-firmware-safety.md`
**Date:** 2026-12-20

Every suite here is stack-free.

**New suites.** Each is registered in `test/registry.js`.
- `test/tapestry-explorer-firmware-safety-lib.test.js`: the pure safety module, the change helpers' `locked` input, and the words. Unit tests.
- `test/tapestry-explorer-firmware-safety-menu.test.js`: the shared menu's three additions, the provider and the switch group, rendered in Node. Component tests, with the harness of `tapestry-explorer-menu.test.js`.

**New cases in existing suites, with today's assertions re-aimed.**
- **Explorer page suites:** each gains a few cases. Where a suite asserts one of the seven retiring sentences, it now asserts the sentence's new id and the line that follows it.
- `test/tapestry-explorer-wiring.test.js`: S4 allows the switch's two calls.
- `test/operations/graph/firmware-safety-locks.test.js`: the delete answers' `firmware` fact.

## Names this plan fixes

The ADR leaves these to the plan. The tests hold the implementation to them.

**`src/lib/explorerSafety.js` exports twelve names:** `safetyStart`, `locked`, `safetyRead`, `gateStatus`, `changeAsked`, `changeKept`, `changeSent`, `changeDone`, `groupView`, `LOCK_CODES`, `lockSentence`, `lockFollow`.

- **Answers.** `safetyRead(state, answer)` and `changeDone(state, answer)` take `answer = { status, body, networkError }`, the raw result of one call.
- **`gateStatus(answer)`** gives 401 or 403 for a gate answer, else null. For a gate answer:
  - `safetyRead` gives the state unchanged;
  - `changeDone` gives `change: null` and `failure: null`.
- **`changeAsked(state, to)`** changes nothing when `status` isn't `'in'`, when a change is already `'sending'`, or when `to === state.on`.
- **State keys:** `status`, `on`, `version`, `change`, `failure`. While `status` is `'failed'` or `'reading'`, `on` is `true`.
- **`groupView(state, role, WORDS)` gives:**

  ```
  { head,                      // CH320[0]
    body,                      // 'reading' | 'unread' | 'switch'
    unread,                    // { title: CH329[0], sentence: CH329[1], tryAgain: X33 } or null
    switch,                    // { name: CH320[0], checked, halves: [CH320[1], CH320[2]], pressed: 'On'|'Off',
                               //   disabled, label: null | CH327 } or null
    line,                      // CH321[0] while safety is on, CH321[1] while off; null unless body is 'switch'
    ownerOnly,                 // CH322 for an admin, else null
    confirm,                   // { title: CH323, sentence: CH324, confirm: CH325[0] | CH325[1], keep: CH326,
                               //   sending } or null
    failure }                  // { title: CH328[0], sentence: CH328[1|2|3] with {state}, tryAgain: X33 | null } or null
  ```

  `pressed` and `halves` hold the words themselves. `{state}` is "on" or "off", as the graph holds it.
- **`lockSentence(code, place, fills, WORDS)`** gives runs in explorerChange's `fillRuns` form: `[{ text, bold, mono }]`. `place` is `'move'` or `'take-out'`.
- **`lockFollow({ role, sentOff }, WORDS)`** gives parts, each `{ text }` or `{ control }`.

**`ui/src/pages/explorer/FirmwareSafetyContext.jsx` exports** `FirmwareSafetyContext` (the React context), `FirmwareSafetyProvider`, `useFirmwareSafety`, `useSafetyFollow` and `DEFAULT_SAFETY`.
- **The context value:** `status`, `on`, `locked`, `version`, `change`, `failure`, `role`, `ask`, `keep`, `confirm`, `tryAgain`, `recheck`, `openSwitch`, `openRequest`, `focusHandled`.
- **`DEFAULT_SAFETY`** is the value with no provider: `status: 'in'`, `on: true`, `locked: true`, `version: 0`, `role: null`, every function a no-op, `openRequest: 0`.
- **How page suites use it.** They wrap their stand-in for ExplorerPage's outlet in `<FirmwareSafetyContext.Provider value={{ ...DEFAULT_SAFETY, ...overrides }}>`, and load the module lazily. A case that passes no value never loads it, so every case that runs today keeps running.

**`ui/src/pages/explorer/FirmwareSafetyGroup.jsx`:**
- The switch is a `button` with `role="switch"`, `aria-checked` set to "true" or "false", and `aria-label` CH320[0].
- An admin's switch carries `aria-disabled="true"`.
- The confirm's title has `tabIndex={-1}`.
- Both failure panels have `role="alert"`.
- The group's root carries the class `explorer-safety`.

**`ui/src/pages/explorer/LockLine.jsx`:**
- It draws the sentence's runs, then CH340 when `sentOff`, then for the owner a `button type="button"` reading CH330, or for an admin the text CH331.
- Its root carries the class `explorer-lock-line`.

**`useChange.js`:** a lock refusal's answer is `{ kind: 'refused', code, …, lock: { code, sentOff } }`.

**BrainstormUserMenu's new props:** `extraSection` and `openSignal`.

**The switch's looks the tests read:**
- The pressed half carries the class `is-active`, as the "Searching as" pair's does. The menu suite also accepts `is-pressed` or `data-pressed="true"`.
- The skeleton bar carries Skeleton.jsx's `explorer-bar`.
- "Disabled" is the `disabled` attribute or `aria-disabled="true"`.
- The menu suite's fake DOM moves focus as a browser does: a control that turns disabled hands focus to the body. So the group puts focus back on the switch when a change's answer comes (ADR Amendment 1, item 7).

**Page suites re-render** through a test-local `setSafety(p, values)` (or `resafe`), which sets the stand-in's provider value. The page stays mounted.

**The retired rows** hold no string, as CH20's and CH29's do (ADR Amendment 1). A suite that read one of the seven ids as words now reads its new id.

**The confirm card's CH341** reads `outcome.data.firmware === true`. The confirm outcome already carries `data`, so no outcome reader changes.

## Coverage map

| Criterion | Cases | File | Level |
|---|---|---|---|
| AC-1 Where it stands, who sees what | FL7, FL10; SG1, SG2; SM1 | lib, menu | unit, component |
| AC-2 Turning off asks once | FL4, FL5, FL8; SG4, SG5 | lib, menu | unit, component |
| AC-3 Turning on asks nothing | FL4, FL8; SG6 | lib, menu | unit, component |
| AC-4 The switch shows the server's state | FL2, FL3, FL6, FL9; SG3, SG7, SG12 | lib, menu | unit, component |
| AC-5 The page follows at once | FL3; SG9, SG10; RS3, SS2, MS1, PS1, DS3, ES3 | lib, menu, pages | unit, component |
| AC-6 Firmware's items get the instance's own controls | FB1–FB4; RS1, PS-P1, DO-S1, ES1, MS2 | lib, pages | unit, component |
| AC-7 A firmware delete's confirm says it comes back | RS2, SS3, DS2; L11a–L11d | pages, operations | component, integration |
| AC-8 A load-bearing write, until story 4 | FB6; DS1, SS4 | lib, pages | unit, component |
| AC-9 The lock line | FL11, FL12, FB4, FB5, FW2; re-aimed PP2, VP2, DO, ST10, MV6, PL17, EP; PS-P2; SG8 | lib, pages, menu | unit, component |
| AC-10 Nothing else changes | FW3; every existing case of every page suite, run with no safety value (the default, locked) | lib, pages | unit, component |
| AC-11 An edited item reads as locked | covered by AC-9's cases: the Explorer draws an edited firmware item from the same facts and reads, so the default context locks it | pages | component |
| AC-12 A switch flipped elsewhere | FL11, FL12; SS1, ES2 | lib, pages | unit, component |
| AC-13 Words and looks | FW1, FW2, FW3; SG1 (a real switch), SG4, SG5 (focus), SG11 (narrow) | lib, menu | unit, component |

Light and Dark against the drawing, the 2 px focus outline and the 44 px targets are checked at review, in the browser, against `FirmwareSafety.dc.html`. Stack-free tests can't measure them.

## `test/tapestry-explorer-firmware-safety-lib.test.js` (new)

| Id | AC | What it checks |
|---|---|---|
| FL1 | ADR § 1 | `src/lib/explorerSafety.js` exists, is plain CommonJS with no require or import, and exports the twelve names. |
| FL2 | AC-4 | `safetyStart()` gives `{ status: 'reading', on: true, version: 0, change: null, failure: null }`. `locked` is true while reading, for `in`/on and for `failed`, and false only for `in`/off. |
| FL3 | AC-4, AC-5 | `safetyRead`, as a sequence. 200 `{ success: true, on: false }` gives `in`, off, version 1. The same again leaves version at 1. `on: true` gives version 2. A network failure from off gives `failed`, `on: true`, and version rises. A 200 with no boolean `on` gives `failed`. A read leaves `change` as it was. 401 and 403 leave the state unchanged, and `gateStatus` gives the status. |
| FL4 | AC-2, AC-3 | `changeAsked`. On, asked off, gives `change: { to: false, phase: 'confirm' }`. Off, asked on, gives `{ to: true, phase: 'sending' }`. It clears `failure`. It changes nothing while reading, after a failed read, while a change is sending, or when `to` equals `on`. |
| FL5 | AC-2 | `changeKept` gives `change: null`. `changeSent` turns `'confirm'` into `'sending'`. |
| FL6 | AC-4 | `changeDone`. A 200 with a boolean `on` gives `in`, that `on`, `change: null`, `failure: null`, and version rising when `locked` changes. Otherwise `on` is kept and `change` is null, with `failure`: `'unreached'` for a network failure or no status, `'settings'` for 500 `settings-unreadable`, and `'other'` for a 400, a 502 with no code, or a 200 with no boolean `on`. 401 and 403 give no failure. |
| FL7 | AC-1, AC-13 | `groupView` for the owner. While reading, `body: 'reading'`, and `switch`, `line` and `unread` are null. After a failed read, `body: 'unread'` with CH329's title and sentence and X33. On: the switch named CH320, checked, halves "On" and "Off", "On" pressed, not disabled, no label, and the line CH321[0]. Off: unchecked, "Off" pressed, and CH321[1]. `ownerOnly` is null throughout. |
| FL8 | AC-2, AC-3 | `groupView` with a change. Confirming: the confirm holds CH323, CH324, CH325[0] and CH326, not sending, and the switch still checked. Sending off: CH325[1], `sending: true`, and the switch disabled. Sending on: no confirm, the switch's label CH327, disabled. |
| FL9 | AC-4 | `groupView` with a failure. `'unreached'` with on gives CH328's title and its first sentence with "on", and X33. `'settings'` with off gives the second sentence with "off", and X33. `'other'` gives the third sentence and no "Try again". |
| FL10 | AC-1 | `groupView` for an admin. The switch is disabled, `ownerOnly` is CH322, and there is no confirm even when `change` is set. |
| FL11 | AC-9, AC-12 | `LOCK_CODES` holds exactly the four codes. `lockSentence`: `firmware-link` gives CH333 with {name} and {parent}. `firmware-membership` in a move gives CH334 with {name} and {set}. In a take-out it gives CH336, with {concept} in bold runs. `firmware-node` gives CH339[0]. `firmware-concept` gives CH339[1], with {concept} bold. `not-own-node`, `load-bearing` and null give null. |
| FL12 | AC-9, AC-12 | `lockFollow`. The owner with `sentOff` gives `[{ text: CH340 }, { control: CH330 }]`. The owner without it gives `[{ control: CH330 }]`. An admin with `sentOff` gives `[{ text: CH340 }, { text: CH331 }]`. |
| FB1 | AC-6 | `conceptControls(role, row, false)`: a firmware row authored as the assistant gives rename and delete. With two arguments, or with `locked` true, it gives neither. A firmware row with `nameKeyed`, unlocked, still gives neither. An own row is unchanged by `locked`. |
| FB2 | AC-6 | `propertiesWriter`: `{ firmware: true, locked: false }` for a writer gives `'controls'`. With no `locked`, it gives `'firmware'`. |
| FB3 | AC-6 | `descriptionOffer`: `{ firmware: true, locked: false }` gives `show: 'offer'`. With no `locked`, it gives `show: 'firmware'`. |
| FB4 | AC-6, AC-9 | `sectionEdit`. With `whose: 'firmware'`, unlocked, there is no CH252. With no `locked`, CH252. With `rename: 'no'`, the name line is CH338 filled. With `fields: 'firmware-node'`, the line is CH337 filled. |
| FB5 | AC-9 | `moveSentence` for `firmware-membership` gives CH334 filled. `takeOutRefusal` for `firmware-membership` gives CH336. `PLACE_WORDS.CH336` equals the words file's row, and PLACE_WORDS holds no CH242. |
| FB6 | AC-8 | `deleteShown`: `{ kind: 'refused', code: 'load-bearing' }` gives true. `firmware-node`, `not-own-node` and a refusal with no code give false. `would-delete` and `blocked` still give true. |
| FW1 | AC-13 | WORDS holds CH320 to CH341, each equal to the words file's row: a row of several strings as a list, in order. WORDS holds none of CH342 to CH353. |
| FW2 | AC-9 | The words file's rows CH71, CH120, CH135, CH162, CH242, CH251 and CH253 each read "retired" at the start of their "Where it stands" cell. WORDS holds none of them. No file under `ui/src/pages/explorer/` or `src/lib/explorer*.js` names any of them outside a comment. |
| FW3 | AC-10, AC-13 | CH321 to CH329 are named only in `src/lib/explorerSafety.js`, `src/lib/explorerWords.js` and `FirmwareSafetyGroup.jsx`. CH330, CH331 and CH340 are named only there, in `LockLine.jsx`, and in the lib. No page draws the switch's words. |

## `test/tapestry-explorer-firmware-safety-menu.test.js` (new)

**The harness** is `tapestry-explorer-menu.test.js`'s, copied: the fake document and window, focus recorded through refs, and a fetch stub that throws on any address it doesn't serve. It adds:
- **The switch's calls.** `GET /api/firmware-safety` answers from a per-case script, and `PUT /api/firmware-safety` records each body and answers from a script.
- **What it renders.** ExplorerFrame inside FirmwareSafetyProvider, with a gate holding owner or admin, under a stub router whose path a case can change.

| Id | AC | What it checks |
|---|---|---|
| SM1 | AC-1 (guard) | With none of the new props, BrainstormUserMenu renders as today: no section after "Searching as" but the links, and Esc closes the menu. **Passes now.** |
| SM2 | ADR § 2 | `extraSection` is drawn in a `bs-usermenu-section` of its own, directly after the section holding "Searching as" and X6, and before the personal links. |
| SM3 | ADR § 2 | `openSignal`: a change after mount opens the closed menu. Mounting with a value of 3 leaves it closed. |
| SM4 | ADR § 2 | An Esc whose event a handler inside `extraSection` called `preventDefault()` on leaves the menu open. The next Esc closes it. |
| SG1 | AC-1, AC-13 | **The owner.** One GET when the frame opens with the gate open. The open menu holds the group, head CH320, after "Searching as" and X6 and before "My Profile". The `role="switch"` button has `aria-checked="true"` and `aria-label` CH320, reads "On" and "Off", and draws "On" pressed. CH321[0] stands under it. There is no CH322. |
| SG2 | AC-1 | **An admin.** The switch has `aria-disabled="true"`, and CH322 stands under CH321. A press sends no PUT and opens no confirm. |
| SG3 | AC-4 | **Reading.** A menu opened before the GET answers shows the head over a skeleton bar, with no switch and no CH321. **A failed read** (500, or fetch throws) shows CH329's panel, `role="alert"`, with "Try again" and no CH321. "Try again" sends a second GET, and its success shows the switch. |
| SG4 | AC-2, AC-13 | **The confirm.** The owner presses with safety on. The confirm opens under the switch: CH323 focused (`tabIndex -1`), CH324, CH325 and CH326. The switch still reads checked, and no PUT has gone. CH326 closes it, sends nothing, and puts focus on the switch. Reopened, Esc closes the confirm alone: the menu stays open, with focus on the switch. A second Esc closes the menu. |
| SG5 | AC-2 | **Turning off.** CH325 sends one PUT with the body exactly `{"on":false}`. While it is out, CH325 reads "Turning safety off…", and it, CH326 and the switch are disabled. On a 200 `{ success: true, on: false, source: 'owner' }`: the confirm is gone, `aria-checked="false"`, "Off" pressed, CH321[1], focus on the switch, the menu open, and no toast. |
| SG6 | AC-3 | **Turning on.** With safety off, a press sends PUT `{"on":true}` at once, with no confirm. While it is out, the switch reads CH327 and is disabled. Then "On" pressed, CH321[0], and focus on the switch. |
| SG7 | AC-4 | **Failures.** A thrown fetch gives CH328's title and first sentence with "on", "Try again", `role="alert"`, and the switch still on. "Try again" sends `{"on":false}` again, with no confirm. 500 `settings-unreadable` gives the second sentence and "Try again". 400 gives the third sentence, with no "Try again". A failed turn-on says "off". The next press of the switch clears the panel. |
| SG8 | AC-9 | **Open on request.** A probe beside the frame calls `useFirmwareSafety().openSwitch()`, as LockLine's CH330 does. The closed menu opens, and focus is on the switch. |
| SG9 | AC-5 | **The state follows.** A probe under the provider reads `useFirmwareSafety()`. It reads `locked` true and version 0, then after turning off `locked` false and version 1, then after turning on `locked` true and version 2. |
| SG10 | AC-5 | **Re-read per page.** A change of the stub router's path sends another GET. One that answers off, after the page read on, raises version. |
| SG11 | AC-13 | **Narrow.** In a window under 1024 px, the group still follows "Searching as", and the confirm stands inside the menu. |
| SG12 | AC-4 | **The gate.** A 401 on the GET goes to `onReadStatus(401)`. |

## Existing suites: new cases and re-aims

**How each page suite gains a safety value.** A case passes `safety: { … }`, and the suite's stand-in wraps its outlet in `FirmwareSafetyContext.Provider`, loading `FirmwareSafetyContext.jsx` only then. "Unlocked" below means `{ locked: false, on: false, role }`. A spy stands for `recheck` or `openSwitch` where a case says so.

**What "followed by" means.** Wherever a case asserts a lock sentence, "followed by" means, in reading order:
- CH340, only where the case says so;
- then CH330 as a button for the owner, whose press calls `openSwitch`;
- or CH331 as text for an admin.

**`tapestry-explorer-rename-delete-concept.test.js`:**
- **RS1 (AC-6).** A firmware concept row (`firmware: true`, `authorAs: 'assistant'`), unlocked, shows CH12 and CH13 on the title row. The same row with no safety value shows neither, which **passes now**.
- **RS2 (AC-7).** Delete, unlocked, on a dry run answering `would-delete` with `firmware: true`: the card holds CH341's second form, with the concept bold, after the list and before CH58. An answer with `firmware: false` holds no CH341.
- **RS3 (AC-5).** Rendered locked, then again with `locked: false` and version 1: CH12 and CH13 appear, and no second list-concepts read is sent.

**`tapestry-explorer-properties.test.js`:**
- **Re-aim PP2:** CH162 becomes CH335, followed by CH330 for the owner and CH331 for an admin.
- **PS-P1 (AC-6).** The firmware concept, unlocked: CH7 and each row's controls show, and there is no CH335.
- **PS-P2 (AC-9).** The owner's CH330 calls `openSwitch` once.

**`tapestry-explorer-values.test.js`:** re-aim VP2's CH162 to CH335.

**`tapestry-explorer-description-optional.test.js`:**
- **Re-aim** CH71 to CH332, followed.
- **DO-S1 (AC-6).** The firmware concept, unlocked: the offer CH19 shows in CH332's place.

**`tapestry-explorer-change-lib.test.js`:** re-aim each retiring id that the suite reads as words, and check that WORDS no longer holds it.
- CW5: CH332 in CH71's place.
- CW8: CH333 in CH120's place.
- CW9: CH334 in CH135's place.
- CW10: CH335 in CH162's place.
- CL47: moveSentence gives CH334 for `firmware-membership`.

**`tapestry-explorer-edit-word-lib.test.js`:** re-aim CH251 to CH337 and CH253 to CH338.

**`tapestry-explorer-edit-word.test.js`:**
- **Re-aim** CH251 to CH337 and CH253 to CH338, each followed.
- **ES1 (AC-6).** One of firmware's elements, unlocked, with describe-section answering `whose: 'firmware'`, `rename: 'yes'` and no firmware-node: the edit form has no CH252, no CH338 and no CH337, and the name input is editable.
- **ES2 (AC-12, decision 54).**
  - An edit form opened unlocked stays open, with what was typed, when the value turns locked with version 1.
  - Its save refused `firmware-node` while locked shows CH339[0], followed by CH330, with no CH340. `recheck` isn't called.
  - The same save sent while unlocked shows CH339[0], then CH340, then CH330, and `recheck` is called once.
- **ES3 (AC-5).** A version change sends describe-section again.

**`tapestry-explorer-sets-change.test.js`:**
- **Re-aim ST10:** `firmware-link` gives CH333, followed.
- **SS1 (AC-12).** A take-out refused `firmware-link` while unlocked: CH333, CH340, CH330, and `recheck` called once. While locked: CH333 and CH330, with no CH340 and no `recheck`.
- **SS2 (AC-5).** A version change sends list-set-links again. A line hidden after a `firmware-link` refusal shows CH113 again once the new read answers `firmware: false`.
- **SS3 (AC-7).** CH111 on a set whose dry run answers `would-delete` with `firmware: true`: CH341's first form after the list and before CH58.
- **SS4 (AC-8).** A dry run refused `load-bearing`: the delete's refusal title over CH54, with `load-bearing` under CH53. Nothing is deleted.

**`tapestry-explorer-move-element.test.js`:**
- **Re-aim MV6:** CH135 becomes CH334, followed.
- **MS1 (AC-5).** A version change sends list-element-moves again. The control hidden after a `firmware-membership` refusal shows again once the new read answers no refusal.
- **MS2 (AC-6).** A membership whose moves answer no refusal, as with safety off: the move control shows, the move goes through, and the card shows the new set.

**`tapestry-explorer-place-node-lib.test.js`:** re-aim PC10 and PW1's CH242 to CH336.

**`tapestry-explorer-place-node.test.js`:**
- **Re-aim PL17:** CH336, followed.
- **PS1 (AC-5).** A version change drops the `firmware-membership` entry from `placing.refused`, and CH6 shows on that line again.

**`tapestry-explorer-delete-node.test.js`:**
- **DS1 (AC-8).** A check refused `load-bearing` shows CH14. Pressing it shows the card's refusal panel, with CH54 and `load-bearing` under CH53. Nothing is deleted.
- **DS2 (AC-7).** A dry run answering `would-delete` with `firmware: true`: CH341's first form after the list and before CH58.
- **DS3 (AC-5).** A version change sends the check again. A card open for an own word stays open when the new check still shows CH14.

**`tapestry-explorer-wiring.test.js`:** re-aim S4 so that `/api/firmware-safety` is allowed, GET and PUT, from `FirmwareSafetyContext.jsx` alone. Every other file naming it fails S4. The rule that only useChange.js may POST stands.

**`test/operations/graph/firmware-safety-locks.test.js`** (through `test/operations.test.js`, with `X-Test-Firmware-Safety: off`):
- **L11a (AC-7).** delete-node on one of firmware's own elements that isn't load-bearing answers `firmware: true` in its dry run and in its delete. An own element answers `firmware: false`.
- **L11b (AC-7).** delete-set does the same for one of firmware's sets that isn't load-bearing, and an own set.
- **L11c (AC-7).** delete-concept does the same for a firmware concept outside `KERNEL.slugs`, and an own concept.
- **L11d (AC-7).** Each of the three declarations' result schemas lists `firmware` as a required boolean.

## Cases from the review (round 1)

Review round 1 (`engineering-team/reviews/firmware-safety-switch/3-explorer-switch-and-firmware-controls.md`) asked for changes. The owner chose to have the findings fixed, tests first. Each case below failed at 227973b5b for the missing behaviour and passes after the fix; each suite's header lists its cases and an EXPECTED NOW paragraph for the round.

- **Finding 1 → RD18 re-aimed, RS5, RS6, DS4, SS5, PS-P4, DO-S2, CL48.** A refusal for `firmware-node` or `firmware-concept` reads, in ChangeFailure's panel, CH339's form, then CH340 only for a change sent while the page read safety off, then CH330 (the owner) or CH331 (an admin); no CH54, no CH53, no "Try again"; `recheck` once when sent unlocked, never when sent locked. RS5 is the rename (a form kept by decision 54), RS6 the concept delete card, DS4 the element delete card, SS5 a set's delete card, PS-P4 a property write, DO-S2 the description offer. CL48 holds that `deleteOutcome`, `conceptDeleteOutcome` and `setOutcome` keep a refusal's `lock`. RD18's "any other code" sample is now `not-own-concept`, since `firmware-node` is no longer "any other".
- **Finding 2 → ES4.** An edit opened while safety is on takes describe-section's next answer when safety goes off (the name input, no CH252, no CH338 or CH330), keeping what was typed; safety coming back on closes nothing in it.
- **Finding 3 → SG13.** A confirm closed by a click outside the menu doesn't come back when the menu reopens.
- **Finding 4 → PS-P6.** A kept add form or change card closed while safety is on puts focus on the card's head, and safety going off again moves no focus. The suite's `attachRefs` now clears a ref whose element left the tree, as React does.
- **Finding 7 → SG14.** A re-read that answers while the PUT is out is dropped; the PUT's answer stands.
- **Finding 8 → RS7, PS-P5.** The concept delete card and the property delete card, open with safety off, close with their control as safety comes back on, and don't come back when it goes off again; no second dry run.
- **Finding 9 → PS-P7.** A kept add form keeps its "Where the property goes" choice (CH171) and what was typed.
- **Finding 13 → L11e to L11j** (locks suite). The `firmware` value on delete-node's, delete-set's and delete-concept's already-gone and blocked answers, each for firmware's item and an own one.

Findings 6 and 10 are recorded as deviations in the story; findings 5 (the browser check), 11 (the Deviations section), 12 (left as the ADR fixes `groupView`) and 14 (recorded only) need no case.

## Cases from the review (round 2)

Review round 2 (the same review file, `## Round 2`) asked for changes. The owner chose to have the findings fixed, tests first. ADR 0003 Amendment 2, for the owner to ratify at the Review gate, sets the rule. In every case safety really comes on, with its `version` raised, and the page follows. In each but PS-P10, a guard checks that the control has gone before the card is asserted on; PS-P10 asserts the close itself (corrected after review round 4, nit 21). In the finding 15 cases (RS8, DS5, SS6, PS-P8) it comes on through `recheck`, AC-12's own re-read: after a timer, or at once in SS6. In the others (RS9, DS6, SS7, SS8, PS-P9, PS-P10) it comes on through the owner's switch. Each case failed at 4261147d1 for the missing behaviour, except PS-P10: round 1's fix already closed a property's card with its control without moving focus, so PS-P10 passes there and stands as a guard for item 3 (corrected after review round 3, finding 19).

- **Finding 15 → RS8, DS5, SS6, PS-P8** (Amendment 2 items 1 and 4). The concept's, a word's, a set's (Sets tab) and a property's delete card: a dry run sent while the page read safety off is refused by a firmware lock, and the re-read comes back on. The card and its lock panel still stand: the sentence, CH340, then CH330 for the owner or CH331 for an admin. Esc then closes it and puts focus on a place still drawn: the concept's title, the word's title, the Sets card's head, or the Properties card's head. Nothing more is sent. DS5 also covers the word's re-read: refreshWord, then a new check that hides "Delete {name}…".
- **Item 2 → RS9, DS6, SS8, PS-P9** (finding 17 for PS-P9). A delete held unanswered when safety comes on: the card stays while its delete is out. Its answer decides. A lock refusal shows its panel, and a 500 shows its own panel (CH52 with "Try again"), each staying until Esc. A deletion moves on as it does today; PS-P9 checks the CH185 toast and focus on the card's head.
- **Finding 16 → SS7** (item 3). A set's card on the Sets tab, open with safety off, closes when safety comes on. Once safety is off again, no card stands, the control reads closed, and no second dry run is sent until a press.
- **Item 3 → PS-P10.** A property's card that was never kept (reading, asking to confirm, or showing a 500 from its dry run) closes with its control and moves no focus. Until review round 9 the case stopped when safety came on, where a hidden card looks closed; its last step now checks the card was closed, not hidden (round 9, below).

The delete-node and rename-delete-concept suites' `attachRefs` now clear a ref whose element has left the tree, as the properties suite's did in round 1.

## Cases from the review (round 3)

Review round 3 passed, with two nits. The owner chose to have them fixed, tests first.

- **Finding 18 → PS-P11** (Amendment 2, items 2 and 3). A property's delete held as safety came on, answered with a 500 after safety went off again and its control came back: when safety comes on again, the card, no longer held, closes with its control and moves no focus. It failed at 85b2c9401, the card staying with the 500's panel.
- **Finding 19** corrected the round 2 section's first paragraph above. No case.

## Cases from the review (round 4)

Review round 4 passed, with two nits, fixed in the same fix round.

- **Nit 20 → SS9, PS-P12** (Amendment 2, item 2). A set's and a property's delete, held as safety came on, answers a 500 while the control is gone; safety goes off and on again. The 500's panel still stands, until Esc puts focus on the head row or the card's head. Each failed at 2b1dc1b8b. Round 3's fix had dropped the Properties card's held mark whenever its control came back, and the Sets card had done the same since round 2; both now drop it only while the delete is still out.
- **Nit 21** corrected the round 2 section's first paragraph. No case.

## Cases from the review (round 5)

Review round 5 asked for changes: two regressions from round 4's fix and an older gap. The owner chose one rule, ADR 0003 Amendment 2 item 5: a card is kept for one send.

- **Finding 22 → SS10.** After a kept 500 panel and safety off, working dogs' card opens, then firmware breeds' again, asking to confirm; safety on closes it and moves no focus. It failed at fa33e7104, the card staying with its control gone.
- **Finding 23 → SS11, PS-P13.** After a kept 500 panel and safety off, Try again sends a new delete whose 500 is met with the control drawn; safety on closes the card and moves no focus. Both failed at fa33e7104.
- **Finding 24 → PS-P14.** A 500 met with the control drawn, then Try again: safety on while the retry is out keeps the card, reading CH184, and the retry's 500 stands until Esc puts focus on the card's head. It failed at fa33e7104: ConfirmPropertyDelete reported the retry as reading.
- **SS12** is the same as PS-P14 on the Sets tab. It passed at fa33e7104 and stands as a guard.

## Cases from the review (round 6)

Review round 6 passed. Its finding 25 named three paths of ADR 0003 Amendment 2 item 5 that the code already took but no case covered. Each case below passes, and fails when its path is broken:

- **SS13.** Firmware breeds' delete, out as safety comes on and still out when it goes off, answers a 500 with the control drawn; safety on closes the card and moves no focus. It fails with the Sets tab's kept mark left standing when the control comes back.
- **SS14.** After a kept 500 panel, Try again with the control still gone; its 500 stands through safety off and on, until Esc puts focus on the head row. It fails with a send made while the control is gone left unkept.
- **RS10.** Set's delete on the concept page, on the same path as SS13; safety on closes the card and moves no focus. It fails with the shared hook keeping a delete's answer whether or not the control is drawn when it comes. A word's card uses the same hook.

## Cases from the review (round 7)

Review round 7 passed. Its finding 27: no case checked that a word's delete card closes when its control goes, as the concept page's RS7 and the tabs' SS7 and PS-P5 do.

- **DS7.** Fido's card, asking to confirm, closes when safety comes on and the new check hides "Delete Fido…", moving no focus. When safety goes off again and the control comes back, no card stands: closed, not hidden (ADR 0003 Amendment 2, item 3). It passes, and fails with the card hidden rather than closed (`useDeleteWord.js`'s close taken out).

## Cases from the review (round 8)

Review round 8 passed. Its nit 28: round 7's entry for DS7 ended with a sentence the cases didn't bear out, now cut. Its finding 29: on the concept page and a word's, no case checked that a card showing a failure is closed, not hidden, when its control goes (ADR 0003 Amendment 2, item 3). Each case below passes, and fails with each page's close skipping a card showing a failure (`useDeleteConcept.js` for RS10, `useDeleteWord.js` for DS8):

- **RS10, a last step.** Once safety is off again and "Delete set…" is back, no card stands: the card showing the 500 was closed, not hidden.
- **DS8.** DS7 for a card showing a failure. Fido's card, its dry run met with a 500 while safety is off, shows CH52 with Try again. It closes when safety comes on and the new check hides "Delete Fido…", moving no focus. When safety goes off again and the control comes back, no card stands.

## Cases from the review (round 9)

Review round 9 passed. Its finding 30: ADR 0003 Amendment 2 item 3 names three kinds of card that close with their control, and two were not checked everywhere for "closed, not hidden". A card reading its dry run was checked on no page; a card showing a failure, on neither tab. The cases below make every kind checked on every page. Each passes, and fails with that page's close skipping that kind of card (review round 9's bites W6, C6, S11 and P11 for a card reading its dry run, S10 and P10 for one showing a failure):

- **PS-P10, a last step for each of its three kinds.** Once safety is off again and "Delete alias…" is back, no card stands, nor once a held dry run answers, and no second dry run has gone.
- **SS13, a last step.** Once safety is off again and the control is back, no card stands: the card showing the 500 was closed, not hidden.
- **RS11, DS9 and SS15.** RS7, DS7 and SS7 for a card reading its dry run, on the concept page, a word's and the Sets tab. The card's dry run is held; safety on closes the card, moving no focus. Once safety is off again and the control is back, and once the dry run answers, no card stands. RS11 and SS15 also check that no second dry run has gone; on a word's page each switch change sends the check again, so DS9 doesn't count them.

| Kind of card (item 3) | Concept page | A word's page | Sets tab | Properties tab |
|---|---|---|---|---|
| Reading its dry run | RS11 | DS9 | SS15 | PS-P10 |
| Asking to confirm | RS7 | DS7 | SS7 | PS-P10 |
| Showing a failure | RS10 | DS8 | SS13 | PS-P10 |

## Cases from the review (round 10)

Review round 10 passed. Its finding 31: on the concept page, a press made after a card closed with its control, while that card's dry run was still out, sent no dry run of its own. The card took the old one's answer, though ADR 0003 Amendment 2 item 3 says "a later press runs a new dry run". In the reviewer's probe that answer was a lock refusal, so the card read "Firmware safety came on after this page opened" with safety off. The owner chose to have it fixed. The fix is in the shared hook (`useConfirmDelete`), so item 3 holds as written and no amendment is needed. Round 10's fix marked as stale the dry run a card left out when it closed with its control; round 11 replaced it with one rule for every press (below).

Each case holds the card's first dry run, turns safety on, so the card closes with its control, then off again, and presses the control. The old dry run then answers with a lock refusal, and the next as the graph does:

- **RS12 and DS10**, the concept page and a word's. The press opens the card reading; a new dry run goes, and the card lists its answer with "Delete {name}"; no panel stands. Both failed at f476d050d: the press sent no dry run, and the card showed the old lock refusal. DS10 shows a word's page, which the review didn't probe, had the same gap.
- **SS16 and PS-P15**, the Sets and Properties tabs, the same path. Both passed at f476d050d and stand as guards: the Sets tab waits for the old dry run and then sends its own, and a property's card sends its own as it opens.

## Cases from the review (round 11)

Review round 11 passed, with three findings. The owner chose to have them fixed. One rule now covers all three: **every press waits for any dry run still out, then sends its own, and sends nothing once its page has gone.** It is the Sets tab's rule, and ADR tapestry-explorer-change/0007's "It sends a fresh dry run" on a press. Taking the answer of the dry run out was a later fix for useChange's one call at a time (review 1, blocking 1 of that story), which the wait keeps. Round 10's stale mark (`closeWithControl`, `staleDry`) goes, since the rule covers its path.

- **Finding 32, new with round 10's fix → RS14 and DS12.** A press waiting for an old dry run sent its own after the reader had left the concept page, and starting that send took away the toast on the page they went to. RS14: the reader leaves set's page for cat's and renames cat; once set's old dry run answers, the toast stays and no second dry run for set goes. It failed at b6be0ef2e. DS12 is the same on Fido's page, without the toast; it passed at b6be0ef2e, since a word's page closes the card as it goes, and stands as a guard.
- **Finding 33 → RS13 and DS11.** A card the reader closed while its dry run was out took that dry run's answer after safety came on and went off again. RS13 and DS11 close the card with the control, turn safety on and off, press, and let the old dry run answer a lock refusal: a new dry run goes, the card lists its answer, and no panel stands. RS13 failed at b6be0ef2e; DS11 passed there (round 10's fix closed a word's card through the stale mark, open or not) and stands as a guard.
- **Finding 34 → DN14.** The plan said DN14 checks that a card closed by the reader takes the answer of the dry run out; it checked only the wait. DN14 now also counts the dry runs once the first answers: three, the page's check, the first press's and the reopened card's own. It failed at b6be0ef2e, with two. The round 10 section's sentence is corrected.

## Cases from the review (round 12)

Review round 12 passed, with four findings; the owner chose to have them fixed. The rule of round 11 gains one part, and the Sets tab takes all of it: **the press takes the toast away as it is pressed, since it is the next change, and the dry run it sends once the wait ends leaves the toast as it is.** Each delete's dry-run call is made with `keepToast`, and the press clears the toast itself. A press with no dry run out behaves as before.

Each toast below is a stand-in for another change on the page, shown through a hand on the toast that each suite's harness now holds (`p.toaster`): none of the three suites serves a second change on the page.

- **Finding 35, new with round 11's rule → RS15, DS13 and SS17.** A press that waited left the toast until its dry run went, then took away the one shown while it waited. Each case shows a toast, makes a press that waits, and checks that the toast is gone. It then shows a second toast while the press waits and lets the old dry run answer: the second toast stays, and the card lists the new answer. All three failed at 5c69a619f, at both steps.
- **Finding 36 → RS16 and DS14.** No case pinned the check that stops a press a later one replaced while it waited. Each opens the card three times while the first dry run is out: one new dry run goes once it answers, the last press's. Both passed at 5c69a619f and stand as guards; the reviewer's bite that takes out `mine !== run.current` sends two.
- **Finding 37 → SS18.** The Sets tab still sent after the reader had left. SS18 leaves for dog's Overview (the suite now serves its list-tapestries) while herding dogs' press waits: no dry run for herding dogs goes, and the toast there stays. It failed at 5c69a619f. With it, the round 11 section's "the Sets tab's rule" holds whole.
- **Finding 38**, records outside this story that still said a press takes the answer of the dry run out, is a record change, with no case.

## Edge cases

- [x] An answer to the switch's GET that arrives after a newer GET started is dropped. Covered by SG10's sequence.
- [x] A second press while a change is out sends nothing: FL4, and SG5's disabled switch.
- [x] A switch read that fails after a good one counts safety as on: FL3, the failure from off.
- [x] A page suite with no safety value behaves exactly as today: every existing case in every page suite.

## Test infrastructure

- **Runner:** Node's built-in, through the gate's registry. Every suite is stack-free.
- **On this Mac:** never run the full `npm test`. The scoped gate runs through the stubbed wrapper `/private/tmp/claude-501/s/332368011228/scratchpad/safe/safe-run.sh`, with `node_modules` linked for the run and removed after.
- **Concept Graph API:** not used.
- **Firmware state:** none.
- **Fixtures:** each page suite's own fake graph, plus a firmware concept, set or element where a case needs one. The operations suite uses story 2's firmware fixtures and its `X-Test-Firmware-Safety` header.

## How to run

The scoped gate on this Mac: the two new suites, the re-aimed and extended suites, `tapestry-explorer-lib` (W1, W2), `tapestry-explorer-menu`, `tapestry-explorer-top-bar`, every suite that reads the words file, and `operations.test.js`.

```
GATE_JOBS=6 /private/tmp/claude-501/s/332368011228/scratchpad/safe/safe-run.sh /private/tmp/claude-501/s/332368011228/scratchpad/gate-entries.js a12-15-c <suites…> operations.test.js=operations
```

## Verification

The new tests fail with the current code. Confirmed on 2026-12-20 on commit 76a98e929 (the accepted ADR) with the test files on top, through the safe wrapper: 75 top-level suites plus the operations suites, 346 suites in all.

```
Overall: FAIL — 5048 passed, 75 failed, 21 skipped across 346 suites · record tmp/gate-runs/20261220T221854Z-85259-7f93.json

tapestry-explorer-firmware-safety-lib       1 passed, 20 failed   FL1–FL12 stop at src/lib/explorerSafety.js (missing); FB1–FB6 on today's answers; FW1, FW2 on the words
tapestry-explorer-firmware-safety-menu      1 passed, 15 failed   SM2–SM4 on the missing props; SG1–SG12 stop at FirmwareSafetyContext.jsx (missing)
tapestry-explorer-change-lib               54 passed,  5 failed   CW5, CW8, CW9, CW10 (WORDS lacks the new ids, holds the old); CL47 (the retiring sentence)
tapestry-explorer-rename-delete-concept    28 passed,  3 failed   RS1–RS3 stop at the context file
tapestry-explorer-properties               26 passed,  3 failed   PP2, PS-P1, PS-P2 stop at the context file
tapestry-explorer-values                   14 passed,  1 failed   VP2 (CH162's sentence where CH335 stands)
tapestry-explorer-description-optional     15 passed,  2 failed   DO5, DO-S1 stop at the context file
tapestry-explorer-sets-change              16 passed,  4 failed   ST10, SS1, SS2 stop at the context file; SS3 (no CH341)
tapestry-explorer-move-element             11 passed,  3 failed   MV6, MS1, MS2 stop at the context file
tapestry-explorer-delete-node              15 passed,  3 failed   DS1 (no "Delete Fido…" on load-bearing), DS2 (no CH341); DS3 stops at the context file
tapestry-explorer-place-node-lib           11 passed,  2 failed   PC10 (the retiring sentence), PW1 (WORDS lacks CH336)
tapestry-explorer-place-node               20 passed,  2 failed   PL17, PS1 stop at the context file
tapestry-explorer-edit-word-lib             8 passed,  3 failed   EL1, EL2 (CH251/CH253's sentences), EW1 (WORDS lacks CH337, CH338)
tapestry-explorer-edit-word                16 passed,  5 failed   EP3, EP15, ES1–ES3 stop at the context file
operations/graph/firmware-safety-locks     45 passed,  4 failed   L11a–L11c (no firmware key in any answer), L11d (no firmware in the schemas)
```

**Every other suite in the scope passes**, including tapestry-explorer-wiring (S4 re-aimed) and stack-free-npm-test (G5 sees the two new suites registered). The 75 failure messages hold no harness error: no TypeError, timeout or unhandled rejection.

**Each case that stops at a missing file was also run past it**, by the writer of its suite, in a throwaway copy holding a bare stand-in of the file. There it failed on the behaviour the case names. The menu suite also ran against a throwaway build: all 16 cases passed there, and each of twelve single mistakes put into that build failed at least one case.

**Pass now, by design:**
- SM1, which guards today's menu.
- FW3, vacuously: no file names CH321 yet.
- SS4: a set's refused dry run already shows CH54 under CH50.
- The guard halves inside FB1–FB4 and FB6 (no `locked`, or `locked: true`).
- ES3's half that a value with the same version sends nothing.
- The PS1 half that an author-claim refusal stays for the visit.

These halves pass now inside cases that fail as a whole.
