# Test Plan: Story 7 — Delete a node, saying first what goes with it

**Story:** `engineering-team/stories/tapestry-explorer-change/7-delete-a-node.md`
**ADR:** `engineering-team/decisions/tapestry-explorer-change/0007-delete-a-node.md`
**Date:** 2026-12-15

## Coverage map

| Criterion | Tests | Test file | Level |
|---|---|---|---|
| AC1 Who sees the control | DN1 (the owner and an admin: "Delete Rover…" (CH14) is the title row's last child, an `explorer-text-control` with `aria-expanded` false, and only once the page's dry run answers; one dry run, a JSON POST of exactly `{ node, dryRun: true }`); DN2 (no control and no call to `delete-node` for a signed-in reader, a reader with no role, another author's word, a superset, and Rover's Advanced; no control, after one dry run, for `firmware-node`, a 500, a failed fetch and `already-gone`); CL21 (`deleteAsks`: each role, `own`, and every `place.as` the read gives); CL22 (`deleteShown`) | `test/tapestry-explorer-delete-node.test.js`, `test/tapestry-explorer-change-lib.test.js` | page, unit |
| AC2 The confirm card | DN3 (a second dry run on the press; the control open, with `aria-expanded` true and `explorer-control-open`; a `Card` with `explorer-confirm-card` between `.explorer-head` and the tabs; CH55 an `h2` with `tabIndex` -1, which takes focus; CH56; the rows "Rover LIVES_ON the farm", "Rover CHILD_OF Bella", "Max FRIEND_OF Rover" and "1 tag", each type in mono; CH58; CH59 the page's one filled `Button`; CH60 an `explorer-text-control`; no failure class or red in the card; none of the operation's words); DN4 (Keep, Esc on the title, and the control again each close the card, send nothing, and put focus back on the control, which reads as closed); DN5 (while the press's dry run is out: the title over still bars, no CH56, no CH59); DN6 (13 rows: the first 10, then "and 3 more" (CH57); a tag's relationship as "pet REFERENCES Max" with `pet` in a square tag; a node with no name as its key cut to 8, in mono); CL23 (`deleteRows`); CW6 (the words, CH142 among them) | same | page, unit |
| AC3 Blocked | DN7 (a blocked dry run shows the control; the press opens a role `alert` with the failure look, titled CH50's title, with CH50's sentence and one row, CH137's form for more with "3 nodes" and "Max and Bella"; no CH59 and no CH60); DN13 (blocked by one node: the row is CH137's form for one node, naming Max, with no count); CL24 (`blockedFills`: one node's name alone, "{n} nodes" in en-US digits, two names, a key cut to 8) | same | page, unit |
| AC4 Deleted | DN8 (CH59 and CH60 disabled while the delete goes; one JSON POST of exactly `{ node }`; then `/explorer/concept/tk-dog/elements`, as a new entry; the toast CH138 with "Saved." in bold, "See the change" (CH34) to `/explorer/node/tk-change-1`, and "Close" named by CH64; focus on `.explorer-change-head` with `tabIndex` -1; Rover gone from the table); DN9 (`letterRemains`: CH138, a space, then CH139); CL25 (`deleteOutcome`: `deleted` with the first concept, `letterRemains` and `change`, and with no concepts) | same | page, unit |
| AC5 Already gone | DN10 (from the delete, and from the press's dry run: dog's Elements tab, CH140, "Close" alone with no link); CL25 (`gone`) | same | page, unit |
| AC6 Any other refusal | DN11 (`protected-concept` with `concepts`: CH47 naming dog, under CH50's title, no "Try again", the page stays; a 500 and a failed fetch on the delete: CH52 with "Try again", which sends the same body and then deletes; a 500 on the press's dry run: "Try again" sends the dry run again and the card lists; `holds-elements` on the delete and `too-many-relationships` on the press's dry run: CH54, and CH53 opening the code alone in mono; a 401 goes to `onReadStatus`; none of the operation's words, and no command name); CL25 (`held`, `unreached`, `refused`, an outcome it does not know); CL26 (`answerOf` keeps `concepts` on `held`) | same | page, unit |
| AC7 Looks and reach | DN12 (in `explorer.css`: `.explorer-title-row > .explorer-delete-control` with `margin-inline-start: auto`; `.explorer-text-control.explorer-control-open` with `hsl(var(--foreground))` and a font weight; `.explorer-confirm-card` with `max-width: var(--container-prose)` and `padding: var(--space-6)`; `.explorer-confirm-list li` with `min-height: var(--control-h)`; `.explorer-confirm-actions` wrapping; no color literal and no motion from the control's rule to the file's end; `useChange.js` takes `keepToast`; `ToastProvider`'s `show` takes `{ path }`; `ConfirmDelete.jsx` exists); DN3 (no red, the 44 px text controls by class) | `test/tapestry-explorer-delete-node.test.js` | source, page |
| The Explorer's addresses | S4: the address list gains `/api/tapestry/graph/delete-node`, which `useChange.js` alone sends. | `test/tapestry-explorer-wiring.test.js` | source |
| The words | W2: every string in `WORDS`, CH137's two forms and CH142's two among them, is one of its row's quoted strings. No new gap. | `test/tapestry-explorer-lib.test.js` | unit |

## Fixtures

The fake graph holds dog and five of its nodes:

- **Rover**, one of the instance's own words, as the ConfirmDelete drawing has it: LIVES_ON the farm, CHILD_OF Bella, and Max FRIEND_OF Rover, with one tag.
- **Biscuit**, with twelve relationships and two tags. The first is one of its tag's relationships (`pet` REFERENCES Max), the second goes to a node with no name, and ten go to Pup 1 to Pup 10.
- **Rex**, another author's word (`own` false). Its dry run would be refused with `not-own-node`, but the page never sends it.
- **Fido**, one of firmware's own elements, which the page cannot tell. Its dry run answers `firmware-node`.
- **dog's superset**, whose `place.as` is `superset`.

The fake's `delete-node` answers as the operation does:
- with `dryRun: true`, `would-delete` with the word's relationships and tag count;
- without it, `deleted`, and the word leaves the graph, so dog's Elements table no longer lists it and a second call answers `already-gone`.

`BLOCKED` is a dry run answer with one `holds-elements` reason, three nodes, Max, Bella and Spot.

## Words the plan pins

- **CH142** is `["1 tag", "{n} tags"]`, the row's first two strings, without the form that names the tags, as ADR 0007 Decision 3 rules. CW6 checks the words file still leads the row with them.
- **CH137** is `[one node, more]`. DN7 fills the form for more with "3 nodes"; DN13 and CL24 pin the form for one node.
- **The toast with CH139** reads CH138, one space, then CH139 (DN9).

## Where the plan places what the ADR leaves open

The owner may change any of these at this gate.

- **The relationship rows.** A row's words are its two ends and its type, each separated by a space: "Rover LIVES_ON the farm". The type stands in an element with the class `mono` or a `code` element.
- **The tag end.** The tag's type stands in the Explorer's square tag (`explorer-square-tag`), the class `SquareTag.jsx` gives.
- **The tags row** is an `li` like the others, so it counts among the 10.
- **Where focus goes.** On opening, focus goes to CH55, an `h2`. On closing, it goes to the control. After the delete, it goes to the Elements card's `.explorer-change-head`.
- **Esc** is pressed on the card's title. The test lets it bubble, so a handler on the card serves.
- **The blocked panel and every failure** stand as a role `alert` with a heading. The plan does not pin whether that alert sits inside the `Card`.
- **"Try again" on a failed dry run** sends the dry run again, and the card then lists (DN11).
- **The superset page** reads `describe-part` for its tab. The fake refuses it, and the head still draws.

## The earlier suites this story changes

- **`test/tapestry-explorer-change-lib.test.js`** gains CL21 to CL26 and CW6 after story 6's CW5, with a header paragraph. Earlier tests are untouched.
- **`test/tapestry-explorer-lib.test.js`, W2.** Its gap comparison now uses `JSON.stringify` rather than `!==`, so a gap that is an array can stand. The three string gaps read as before. (It first gained a gap, `CH56tags`; that went when the words file added CH142.)
- **`test/tapestry-explorer-wiring.test.js`, S4.** The address list gains `delete-node`. S4 fails until an Explorer file names it.
- **`test/registry.js`** registers `tapestry-explorer-delete-node.test.js` after `tapestry-explorer-description-optional.test.js`.
- **The word page's other suites** are unchanged. None passes a role in its outlet context, so no page there sends a dry run.

## Edge cases

- [x] The page's dry run still out: no control (DN1).
- [x] The page's dry run refused, failed or not sent: no control (DN2).
- [x] A blocked dry run: the control shows (DN7).
- [x] The press's dry run answers `already-gone`: the concept's page (DN10).
- [x] Exactly 10 rows: all of them, the tags row last, with no "and n more" (CL23).
- [x] A relationship from the word to itself (CL23).
- [x] A deleted answer with no concepts: `deleteOutcome` gives `concept: null` (CL25). The page's fallback, the Concepts table, is not rendered by any test.
- [x] A `protected-concept` refusal with no `concepts`: `{ kind: 'held' }` as CL7 has it (CL26).
- [ ] Another reader adding a relationship between the two dry runs. The second dry run lists it (DN3 checks that a fresh dry run is sent and listed), but no test changes the graph between them.
- [ ] Concept Graph API unavailable: not applicable, since every suite here is stack-free.

## Not covered here

- **Light and Dark, a real 1024 px and 760 px window, and the 2 px focus outline as drawn.** Node has no layout. DN12 checks the rules in source, as story 4's NE14 and story 6's DO15 do. A browser smoke test on the local stack belongs before review.
- **The toast surviving its navigation in a browser.** DN8 renders it after the move, through the stand-in router and the real `ToastProvider`.

## Test infrastructure

- **Framework:** Node's built-in runner through `test/registry.js`.
- **Page rendering:** `test/helpers/jsxRender.js`, with story 4's harness copied. The new suite's header lists what changed. The stand-in router keeps a navigation's `state`, so the concept's page reads its focus target.
- **Firmware state:** none. Every suite is stack-free.

## How to run

```
node test/tapestry-explorer-change-lib.test.js
node test/tapestry-explorer-delete-node.test.js
node test/tapestry-explorer-wiring.test.js
node test/tapestry-explorer-lib.test.js
npm test
```

## Verification

The new tests fail with the current code, each because story 7 is missing. Confirmed on 2026-12-15, on `e3c5a6b34` plus this phase's test changes:

```
tapestry-explorer-change #4: the rules every change shares: 25 passed, 7 failed
  CL21 to CL25  explorerChange.js exports no function deleteAsks (deleteShown, deleteRows, blockedFills, deleteOutcome)
  CL26  answerOf keeps a protected-concept refusal's concepts on held: got { kind: 'held' }
  CW6   WORDS has no CH14; … WORDS has no CH140; WORDS.CH56tags is ["{n} tags", "1 tag"]; got undefined
tapestry-explorer-change #7: delete a node, saying first what goes with it: 0 passed, 12 failed
  DN1   the title row holds "Delete Rover…" (CH14); it reads "Rover"; one dry run when the page opens; got 0
  DN2   (firmware-node, a 500, a failed fetch, already-gone): the page asks the dry run once; got 0
  DN3 to DN11  the title row holds "Delete Rover…" (CH14); its words: "Rover"
  DN12  explorer.css has no rule for .explorer-title-row > .explorer-delete-control; …
tapestry-explorer-wiring: 10 passed, 1 failed
  S4    no Explorer file names /api/tapestry/graph/delete-node
tapestry-explorer-lib: 8 passed, 0 failed
```

DN2's cases that ask for no call pass now and are guards. Its cases that ask for one dry run fail until the page sends it.

## Corrections made at Implementation

Three fixes to the copied harness in `test/tapestry-explorer-delete-node.test.js`, made before any of its tests had run against the built page. None changes what a test asks.

1. **`failure()`** looked "Try again" up by X33's whole row, a list, so it never found the button. It now uses the row's first string, as story 4's tests do inline.
2. **DN3 and DN4** compared the focused element by identity, but each commit gives the tree new nodes. They now compare its type and its words, as story 4's suite does.
3. **`panelOf`** read a panel's title only from a heading. It now reads `.explorer-failure-title` first, the line `ChangeFailure` draws. So the plan's line above, that each failure stands "as a role `alert` with a heading", reads: a role `alert` with its title in `.explorer-failure-title`.

4. **CH142 and CH137's form for one node** (commit "impl: CH142 for the tags row and CH137's one-node form"). The words file added both before review. CW6 now holds `WORDS.CH142` and both forms of `WORDS.CH137` to the words file and checks that `CH56tags` is gone; W2 loses the `CH56tags` gap; CL24 expects `{ one, count, first }`, with a case for one node with no name; DN3 and DN6 read the tags row from CH142; DN7 fills CH137's form for more; DN13, new, opens a card blocked by one node and expects the form for one node.
5. **Review 1** (commit "impl: fix review 1 of delete-a-node"). Two page tests are new. DN14 opens the card, closes it and opens it again while the first press's dry run is held. It expects no failure panel, no third dry run, and the card's list once the held dry run answers. *Later (2026-12-21, story firmware-safety-switch #3, review rounds 11 and 12):* no third dry run while the held one is out; once it answers, the reopened card sends its own, the third. DN15 leaves the page for Rex's while the delete is held. It expects no move to dog's Elements tab, no focus move, and CH138's toast where the reader is. Both failed on `864f5ad43`. No test covers closing the card when the word is read again (see the story's Deviations).
