# Test Plan: Story 8, Threads in the concepts list and on Home

Story: `engineering-team/stories/brain-home/8-threads-in-the-concepts-list-and-on-home.md`
ADR: `engineering-team/decisions/brain-home/0005-threads-beside-two-lists.md`
Date: 2026-12-30
Status: Waiting for the owners' approval

## Coverage map

All eighteen tests are in `test/brain-threads.test.js`. The last column is a second check: one fault put into the finished code, and the tests that then failed. A dash means that no fault was tried for that test.

| Criterion | Test | With one fault put in |
|---|---|---|
| AC1, AC2 | TH1: which thread passes over which concept | - |
| AC3 | TH2: no threads while one row is unknown | - |
| AC1, AC2 | TH3: the threads agree with the choices for each answer the read can give | - |
| AC4 | TH4: on Home each row has exactly one thread | the two threads exchanged: TH4, TH5 |
| AC4 | TH5: Home, drawn with its reads answered, gives the layer the threads that its rows say in words | every row given as yours: TH5 |
| AC4 | TH6: a row of Home carries whose it is | the row without it: TH5, TH6 |
| AC5 | TH7: threads, then bars, then the pieces that pass over | the pieces drawn before the bars: TH7 |
| AC2, AC5 | TH8: a chosen bar and one that can't be used | - |
| AC6 | TH9: Linen's violet and pale threads, and a thread with no row left out | - |
| AC7 | TH10: no thread reaches the words, in either look, at each width of the lane | the drawing ignores the lane: TH10, TH14, TH18 |
| AC2 | TH11: each choice has its own drawing in its own place | - |
| AC11 | TH12: without a look or rows nothing is drawn | - |
| AC10 | TH13: hidden from a screen reader, no pointer, no room | not marked as hidden: TH13 |
| AC9 | TH14: drawn again after each kind of change | the look not followed: TH14. The lane not read from the page: TH14 |
| AC11 | TH15: only the concepts list asks for threads | - |
| AC9, AC10 | TH16: no animation, a colour for each part, and nothing with forced colours | the rule for forced colours broken: TH16 |
| AC5 | TH17: no seam where a thread passes from one row to the next | the pieces end on the line between rows: TH17 |
| AC8 | TH18: the lane against the launch page's, read from its sheet | either lane as it was before: TH18 |

## Verification

TH1 to TH16 were written before the code. The first run, shortened:

```
  FAIL  TH12: no skin, no rows, or rows and facts that do not match: nothing is drawn
        Cannot find module '../src/lib/threads.js'
  FAIL  TH13: the drawing is hidden from a screen reader and takes no pointer and no room
        jsxRender: ui/src/skins/Loom.jsx does not exist
  FAIL  TH15: only the concepts list asks for threads, and every other Explorer table draws no layer
        who asks: want ["ConceptsTable.jsx"], got []
  FAIL  TH16: neither sheet moves a drawing, both paint each class the drawing uses, and a window with its own forced colours has none
        ui/src/skins/kilim.css paints the drawing

brain-threads: 0 passed, 16 failed
```

TH17, TH18 and the part of TH14 about the lane came later, before the change they test:

```
  FAIL  TH17: a thread over two rows that follow each other has no seam between them: each piece begins half a pixel before the line between its rows and ends half a pixel after it
        the line at 46.8; the pieces end at 46.8 and begin at 46.8
  FAIL  TH18: in a narrow window each list has the lane the launch page gives a name of its size, and the threads narrow with the lane
        skin 1, home: a 16 px name wants 44.44444444444444, and the lane is 50
  FAIL  TH14: it is drawn again when the rows, what they say, their size or the look change, and nothing is left of the last drawing
        a lane that narrowed
```

The present TH5 was written after Home had its threads, so it passed as soon as its stand-in for the server was right. The fault in the table shows that it can fail. An earlier TH5 tested the way that the owners did not choose, and went with it.

## Changed tests

- LN6 in `test/tapestry-explorer-linen.test.js` and LS12 in `test/brain-look-switch.test.js` allow `ui/src/skins/worn.js` to name the look's attribute, and fail if that file sets it.
- `test/tapestry-explorer-kilim.test.js` and `test/brain-pages-kilim.test.js` list the new rules that one look has and the other has not.

## Checked in a browser

Chromium against a stand-in for the server.

- 100 pictures of Home and the concepts list, in both looks, Light and Dark, at 320, 390, 700, 820 and 1440 px. They include names of over 100 characters, an address with no spaces, and names in Arabic. No thread touches a word: the nearest is 9.7 px away. The lowest contrast of a word on a bar is 7.05:1, and no page is wider than it was.
- axe-core on the same pages finds the two faults it found before: an empty table heading, and content outside a landmark.
- On Home in Kilim the longest name takes 5 lines at 320 px and 4 at 390 px. Without threads it takes 4 and 3. In Linen it takes 4 lines at both widths, against 4 and 3 without threads.
- The places where a Kilim thread passes from one row to the next, at 100%, 125% and 200% on the concepts list in Light and Dark and on Home in Light: no pixel along the middle of a thread has another colour.
- After a change of size, look, Light or Dark, choice or filter, the drawing is the same markup as on a page opened fresh. After a choice and a filter the letters of the table's headings differ slightly in their edges from a fresh page. The page did this before the story too, and does it with the drawing taken off.
- Without a look, 44 of 50 pictures are the same file as before the story. Six differ by at most 44 pixels and two levels of colour. Taken again four times, each of the six had takes that matched, and in four of them the earlier build differed from itself by as much.
- With forced colours the drawing is not shown, and in neither look does it have an animation.

## Not covered

- A running brain, and any browser but Chromium.
- A screen reader.
- How a page looks. No test in this repo opens a browser, so a change that only looks wrong passes.
- The curves of the launch page's drawing against this one.

## How to run

```
node test/brain-threads.test.js
```
