# Test Plan: Story 9 — Make a set, put it under another set, take it out, and delete an empty one

**Story:** `engineering-team/stories/tapestry-explorer-change/9-sets.md`
**ADR:** `engineering-team/decisions/tapestry-explorer-change/0009-sets.md`
**Date:** 2026-12-15

## Coverage map

| Criterion | Tests | Test file | Level |
|---|---|---|---|
| AC1 Who sees the controls | ST1 (the owner and an admin: the caption line is the head row, `.explorer-sets-change-head` with `tabIndex` -1, CP4 at its left and "New set" (CH10), a text control, as its last child; one read of `list-set-links` with the concept; "Change where {name} sits" (CH110) then "Delete {name}…" (CH111) in the row's last cell, `.explorer-set-controls`, after "Preview", on working dogs, herding dogs and show dogs; CH110 alone on the firmware set and the peer's set, which `delete-set` refuses; no control on the superset, on the card set, on puppy's superset or on the set under it); ST2 (a signed-in reader and a reader with no role: no CH10, no row control, no links read; while the links read is out, and after a 500, CH10 shows and no row control does; once it answers, the rows take their controls); CL38 (`setPlaces`); LK1 to LK12 (the read); LK13 (`too-many-relationships` and `parentRefused`, added after review 1) | `test/tapestry-explorer-sets-change.test.js`, `test/tapestry-explorer-change-lib.test.js`, `test/operations/graph/list-set-links.test.js` | page, unit, operation |
| AC2 The form of a new set | ST3 (CH10 open: a form under the head, above the table, titled CH103 with the concept's name; focus in Name; CH10 not drawn while it is open; Name's label with CH16; CH17 with the slug in mono, following the typed name; Description a text area; CH104's button reading the superset's name; the filled button CH105 with the typed name, then Cancel (CH27); Cancel closes it at once, sends nothing, and focus returns to CH10); ST4 (the set chooser: CH30's filter; the superset's row first with the caption "superset" (X183), then the concept's own sets by name, each with its key cut to 8 in mono; none of the card set, puppy's superset or the set under it; CH143 with the concept in bold; the filter narrows by name; a choice closes it, the button reads the choice and is named by CH104 then the choice; Esc closes it and focus returns to its button); CL39 (`setChoices`) | `test/tapestry-explorer-sets-change.test.js`, `test/tapestry-explorer-change-lib.test.js` | page, unit |
| AC3 Made, or not | ST5 (one JSON POST of `create-set` with `{ parent, name }`, and `description` when one is typed; "Making {name}…" (CH32) with every control of the form disabled; `created`: the form closes, both reads run again, the new row shows, focus returns to CH10, the toast CH106 with "Saved." in bold and the parent's name, "Open {name}" (CH36) to the new set, "See the change" (CH34) to the change entry and "Close" named by CH64; `already-exists`: CH107 with "Open {name}" to that set and "Close" alone); ST6 (an empty name sends nothing and stands as a problem under Name; `bad-name`: CH108 under Name with `aria-invalid`, `aria-describedby` and focus; `bad-description`: CH109 under Description, the same; `protected-concept`: CH47 naming the concept, at the form's top under CH43; a 500 and a failed fetch: CH52 with "Try again", which sends the same body; `unreached-parent`: CH54 with CH53; a 401 goes to the gate; none of the operation's words); CL40 (`setOutcome`) | same | page, unit |
| AC4 Where a set sits | ST7 (CH110 opens a card in a row of its own under the row, one cell across; its title an `h3`, CH112, takes focus; CH110 `aria-expanded` true and `explorer-control-open`; one line per holder, its name a link, CH113 at its end where the read allows; the firmware line and the peer's line without CH113; CH114 under the list; CH110 again closes it and focus returns to it; one row card at a time); ST8 (CH114's chooser leaves out the set, the sets it sits in, and a stray; a choice sends one POST of `link-set` `{ set, parent }` at once; while it goes every control of the card is `aria-disabled` and a second press sends nothing; `linked`: both reads again, the card stays open with the new line, the toast CH115 with "See the change" and "Close"); ST9 (CH113 sends one POST of `unlink-set` `{ set, parent }`, asking nothing; `unlinked` with `reached` true: CH116; with `reached` false: CH117 with "Delete {name}…" before "See the change", the row stays with "No set" (X148) and its controls though the read no longer lists it, and the toast's control opens the delete confirm on that row; `already-linked` and `already-unlinked`: both reads again and no toast) | `test/tapestry-explorer-sets-change.test.js` | page |
| AC5 Where a set sits, refused | ST10 (the card becomes the panel alone, `role="alert"`, which takes focus, titled CH118: `not-empty` reads CH119 with "3 elements and 3 sets" and CH114 as its way on; `firmware-link` reads CH120 and `peer-link` CH121 with the author cut to 8, and that line shows no CH113 from then on; `protected-concept` CH47; a 500 CH52 with "Try again", which sends the same body; another code CH54 with CH53; a 401 goes to the gate; a later success takes the panel away); CL41 (`holdsWords`) | `test/tapestry-explorer-sets-change.test.js`, `test/tapestry-explorer-change-lib.test.js` | page, unit |
| AC6 Delete a set | ST11 (CH111 sends one POST of `delete-set` `{ set, dryRun: true }` and opens the confirm in the row under it; its title an `h3`, CH55, takes focus; CH111 reads as open; CH56; one row per relationship, the parent link as "dogs `IS_A_SUPERSET_OF` herding dogs" with the type in mono, the tags row CH142; past 10 rows CH57; CH58; CH59 and CH60; CH60 and Esc close it and focus returns to CH111); ST12 (`blocked`: the panel titled CH50 with its sentence, one row per code in the order `not-empty`, `in-use`, `claimed`, `still-linked`, each count added up, CH122 with "2 elements and 1 set", CH123 with 2, CH124, CH125 with 3; no delete button); ST13 (CH59 sends one POST of `{ set }` with no `withLinks` and no `dryRun`; `deleted`: the card closes, both reads again, the row is gone, the toast CH126 with "See the change" and "Close", focus on the head row; `already-gone`: CH140 with "Close" alone; a refused dry run or delete: the panel titled with CH50's title, CH54, CH52 with "Try again", CH47); ST16 (a second CH111 while a dry run is out waits for it, then reads its own answer; added after review 1); CL42 (`setBlockedLines`); CL43 (`setOutcome` over `delete-set`'s answers, `setDeleteRows`) | same | page, unit |
| AC7 Looks and reach | ST14 (in `explorer.css`: the head row with CH10 at `margin-inline-start: auto`; `.explorer-set-controls` with `white-space: nowrap`; `.explorer-set-where` with `max-width: var(--container-prose)`; inside `@media (max-width: 1023px)`, in `.explorer-sets-change-table`, the controls cell across the row at its start, with no height of its own, an empty one with no room, the row card's cell across, while the text controls stand `var(--control-h)` high; no color literal and no motion in the new rules; `NewSetForm.jsx`, `SetChooser.jsx`, `SetWhere.jsx` and `useSetLinks.js` exist; ExplorerTable draws no extra cell and no extra row for a table that passes neither `rowEnd` nor `rowAfter`); ST15 (the table takes `explorer-sets-change-table`; the controls follow the row's links and "Preview" in the tab order; focus kept on the head row when the read draws it again; a refused panel is gone once the card closes; CL44 (`strayRows`)) | `test/tapestry-explorer-sets-change.test.js`, `test/tapestry-explorer-change-lib.test.js` | page, source, unit |
| The Explorer's addresses | S4: the address list gains `list-set-links`, `create-set`, `link-set`, `unlink-set` and `delete-set`. `list-sets` is listed already. | `test/tapestry-explorer-wiring.test.js` | source |
| The words | CW8: CH10, CH103 to CH126, CH143, CH144 and CH145 equal the words file. W2 needs no new entry. | `test/tapestry-explorer-change-lib.test.js` | unit |

## Fixtures

**The operation suite** runs on `test/helpers/classThreadSeed.js`'s `unlinkSetGraph()`, through `cypherGraphFake.js`, since `delete-set`'s statements need the Cypher engine. It adds firmware's concept-header concept, which `delete-set` asks for before it checks its target, and a `created_at` on each lettered node, as an import sets one. The installed-firmware list names every link `CT.firmwareDefinition()` yields, as `unlink-set.test.js` builds it. The concepts read are pet, mammal, firmware's nostr-relay, collection and garden; the suite's header says what each holds. A second run, on a fresh copy, sends `delete-set`'s dry run for every row and `unlink-set` for every link, and holds each answer to the read's facts (LK8).

**The page suite's fake graph** is the concept dog, `tk-dog`, whose superset is dogs, `tk-dogs`. Its sets, as `list-sets` answers them:
- working dogs, under dogs, 3 elements; herding dogs, under working dogs, no elements; show dogs, under dogs and working dogs;
- firmware breeds, firmware's own set under dogs, by a link firmware made (`deleteRefused` `firmware-node`, its link `firmware` true);
- peer pack, another author's lettered set under dogs, whose letter claims the link (`own` false, `deleteRefused` `not-own-node`, its link `peer` the author);
- puppy's superset, under working dogs (`kind` superset, `core` true), and tiny dogs under it;
- a card set under dogs (`kind` other).

`list-set-links` answers those facts. The writes answer as the operations do: `create-set` adds a row under the parent (`created`) or answers `already-exists` for a name the parent already holds; `link-set` adds a holder; `unlink-set` takes one out and answers `reached` false when none is left, after which `list-sets` no longer lists the set; `delete-set` answers its dry run from the row (`would-delete` with the parent link, a membership and 3 tags, or `blocked` for a test's reasons) and deletes. Each recorded change takes the next id, `tk-change-1`, `tk-change-2`.

## Words the plan pins

- **CH117's control** is "Delete {name}…" (CH111), a text control in the toast before "See the change".
- **CH119's and CH122's `{count}`** read in W6 and X94's words, the elements first, joined by " and ": "3 elements and 1 set". With one part only, that part alone.
- **CH121's `{author}`** is the row's author cut to 8 characters and "…".
- **CH123's and CH125's `{count}`** are the number in figures; for one, the words read "1 fields" and "1 other relationships", which the words file gives no other form for.
- **CH106's `{parent}`** is the chosen parent's name; CH107's is the same.

## Where the plan places what the ADR leaves open

The owner may change any of these at this gate.

- **The row's controls** are read by their accessible names: CH110 and CH111 are their own words.
- **The where card's lines** are `li`s of a `ul` in `.explorer-set-where`; a line's CH113 is a text control.
- **The form** is a `form` with `explorer-change-form`, story 4's `ChangeForm`.
- **The set chooser** is a button with `explorer-chooser-button` whose card is `.explorer-chooser`, with rows `explorer-chooser-row` and the caption `explorer-chooser-caption`, as story 8's choosers have them.
- **A stray** is drawn in its place by name among the rows, as every row is.

## The earlier suites this story changes

- **`test/tapestry-explorer-change-lib.test.js`** gains CL38 to CL44 and CW8 after story 8's CW7, with a header paragraph. Earlier tests are untouched.
- **`test/tapestry-explorer-wiring.test.js`, S4.** The address list gains five addresses. S4 fails until an Explorer file names them.
- **`test/registry.js`** registers `tapestry-explorer-sets-change.test.js` after `tapestry-explorer-relationships-change.test.js`. The operation suite is found by `test/operations.test.js`.
- **The concept page suite** (`test/tapestry-explorer-concept.test.js`) and the other suites that draw the Sets tab are unchanged: they pass no writer's role, so the tab shows no control and sends no links read.
- **`test/operations/graph/delete-set.test.js`** is unchanged: `delete-set`'s answers and refusals stay as they are once its target check moves to `_setTarget.js`.

## Edge cases

- [x] A set held by another concept's superset only: no control (ST1, CL38).
- [x] A set reached through two holders: one row, with both lines (ST7).
- [x] The links read out or failed: no row control (ST2).
- [x] A take-out that leaves the set in no set: the row stays (ST9, CL44).
- [x] A take-out of a firmware link or a peer's link refused: that line's control goes (ST10).
- [x] An empty name: nothing sent (ST6).
- [x] A blocked delete with several reasons of one code: one row, the counts added (ST12, CL42).
- [x] One change at a time: a second press while a call goes sends nothing (ST8).
- [ ] A put-in that closes a loop: `link-set` allows it, and the page sends it as any other (no test; ADR 0009 Consequences).
- [ ] Two writers on one tab: each reads the graph again after its own change, and nothing more (out of scope).

## Expected at Test Design

- LK1 to LK12 fail at the missing `src/operations/catalog/graph/list-set-links.js`; LK12 also at the missing `_setTarget.js`.
- ST1 to ST13 fail at the first missing control ("New set" is not on the page, or a row has no "Change where {name} sits"); ST2's reader cases pass as guards.
- ST14 and ST15 fail at the first missing CSS rule or file.
- CL38 to CL44 fail at the missing functions; CW8 at the first missing word.
- S4 fails and names the five addresses.

## Corrections made at Implementation

1. LK8's second run built a fresh seed, and the seed draws new keys each time it is built, so every dry run named keys the graph did not hold and was refused `unknown-node`. It now writes `main()`'s seed to a fresh state file. LK8 asks what it asked before.
2. In ST3 and ST4, a chosen chooser is named through `aria-labelledby`, its words and then the choice (`ChooserFrame`, story 8, review 1, NB1). The two checks now read that name and the button's own words apart. ST4 also reads each row's key cut to 8 with no "…", as every chooser shows it. Neither changes what is asked.

## Corrections made after review 1

3. The words file gained CH144 and CH145, so ST8 and ST9 now expect those toasts, with "Close" alone, where they expected no toast. ST12 and CL42 read the plural forms of CH123 and CH125, and each adds a case with a count of one. CW8 also checks CH144 and CH145.
4. New checks, one for each fix the review asked for. ST9 checks X148 in the where card and focus on its title after a take-out. ST8 checks that CH114 is `aria-disabled`, not disabled, while its call goes, and that focus stays on it. ST14 checks the card's border, radius, gap and padding, the lines' height and hairlines, and the contents of the narrow rule. ST16 (new) holds one dry run while another row's "Delete {name}…" is pressed. LK13 (new) checks `too-many-relationships` and a card-set holder's `parentRefused`. LK3 checks the link's new key, LK8 checks `parentRefused` against `unlink-set`, and CL38 checks that a holder with `parentRefused` gets no take-out line.
5. The reviewer's repro R2 presses show dogs' "Delete {name}…" second. Its second check flags every card that settles on an answer other than the CH56 list. In the fake graph show dogs holds an element, so its dry run answers `blocked`, and R2 flags the settled card. ST16 asks the same question with the rows the other way round: it holds show dogs' dry run and presses herding dogs, whose card reads CH56.
