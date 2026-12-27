# ADR 0001: The Graphical View of a graph: a searched arrangement, on the shared drawing

**Status:** Accepted (the owner, 2026-12-25: "Approve it"). Amended 2026-12-26 after review 1, on the owner's yes: Decision 2
points 2 and 4 to 7, Decision 3's count of what a line passes behind, and `words.line` in Decision 4.
**Date:** 2026-12-25
**Story:** `engineering-team/stories/graph-graphical-view/1-graphical-view-of-a-graph.md`

## Context

The story adds a third picture to a graph's Picture tab. It wants the data of "Concept headers only", the feel of the
one-concept Graphical View, and an arrangement the owner has approved
(`engineering-team/audits/graph-graphical-view/approved-mockup.html`), worked out in at most 1 second (AC-10).

**What the code has**

- **The data.** `GET /api/tapestry/graph/concept-integration` answers the concepts and the three kinds of line, for the whole
  graph and for a tapestry. `foldHubs` in `src/lib/explorerHeadersPicture.js` folds busy concepts' lines into counts.
- **The drawing.** `WholePicture.jsx` holds the zoom buttons, "Put back", the drags and the selection. It draws through
  `ConceptGraphCanvas.jsx`: HTML buttons for nodes over one SVG, with drag, pan, wheel zoom, keyboard order and the preview.
  Two views share it, a concept's and a word's. It places nothing itself. Shapes, sizes and lines come from
  `src/lib/explorerConceptGraph.js`, keyed by kind of node.
- **The previews.** `PreviewPanel.jsx` already has `headers-concept`, `headers-line`, `headers-self-instance` and
  `own-properties`. `HeadersPicture.jsx` builds what they take inside its own handlers.

**The hard part is the arrangement.** The mockup's came from a search that re-scored the whole picture on every trial move.
Repeat runs took 7 to 99 seconds.

**Constraints.** Layout modules are pure CommonJS in `src/lib/` with Node tests. No new build tooling. Engineering doesn't
write into `product-team/`. The local stack was off, so no handle was checked against a live graph. No concept definition
changes.

## Options considered

### The arrangement

- **A: rules for families, then a short search that scores only what a move changes.** The story's directions and triangles
  are built by rule, and the search only decides where whole families stand. *For:* it is the approved picture's own method,
  and the directions can't be lost to a bad search. *Against:* more code than a fixed layout, and the time grows with the
  graph, so it needs a cap.
- **B: rows and columns by rule alone**, as "Concept headers only" does. *For:* instant. *Against:* that picture is what the
  owner finds hard to read, and one fixed order can't favor both kinds of direction and few crossings.
- **C: work it out ahead of time on the server and store it.** *For:* opening is instant. *Against:* D63 has the lines worked
  out on opening and never stored. A stored arrangement goes stale with every change, and storing one is a write the
  Explorer doesn't make.
- **D: a layout package** (ELK, dagre). *For:* tested code. *Against:* a new package of some size, and none has the triangle
  rule, so the families would still be ours to build.

### The drawing

- **E: extend the shared canvas.** *For:* one set of drag, pan, zoom and keyboard code, and the same feel by construction.
  *Against:* a mistake can reach the two views that ship.
- **F: a canvas of its own.** *For:* no risk to the others. *Against:* about 280 lines written twice, which would drift apart.

## Decision

**A and E.** A throwaway trial of A, run on the saved graph, met every check figure of AC-3 to AC-5 within the second.

| | Limit | Approved mockup | Trial, six starts | Trial, four altered graphs |
|---|---|---|---|---|
| "Subsumes" down-left | 27 of 27 | 27 | 27 | all |
| "Has as an instance" down-right | 8 of 9 | 8 | 8 | all but the same one |
| "Provides values for" rightward | 42 of 48 | 42 | 42 | all but six |
| Vertical lines more down than sideways | 21 of 36 | 21 | 21 | not a limit there |
| Pairs of lines crossing | 33 | 33 | 26 to 33 | 12 to 33 |
| Lines behind a concept | 8 | 8 | 0 to 2 | 0 to 2 |
| Concepts overlapping | 0 | 0 | 0 | 0 |
| Time to work out | 1 s | 7 to 99 s | 0.6 s by the clock | not timed by the clock |

The altered graphs drop or add one to three concepts. Six lines ran leftward in each, though not always the same six: where a
family and a concept beside it supply each other, either can stand at the left. The three saved tapestries, which have no
frame, drew with nothing leftward but one line of a two-way pair, and nothing behind a concept. The time is Node's on the owner's Mac under heavy load, and processor
time over all the runs was 0.5 to 1.1 s. The mockup's crossings were counted on its own curves, the trial's on the curves of
Decision 3.

### Decision 1: the address and the choice

`pictureChoiceOf` answers `'graphical'` for `picture=graphical`, and `picturePath` writes it. Every other address keeps its
meaning. `PicturePage.jsx` adds a third choice, labelled with the "Graphical View" that `GRAPHICAL_WORDS.tab` holds.

### Decision 2: the arrangement, a pure module (`src/lib/explorerIntegrationGraph.js`)

It takes the read's answer and `foldHubs`' result, and gives the nodes, the lines and their places. It requires nothing.

1. **The frame.** A concept whose "has as an instance" lines fold stands at the top left, and one whose "subsumes" lines fold
   at the top right. Any further one stands beside it. A group with a drawn line to a framing concept stands right under it.
   With no such concept there is no frame.
2. **Families, by rule.** B stands at the upper right. What it subsumes stands in a row to its lower left, each with its own
   family under it. Every A that has some of that row as instances stands to the upper left. The row's drop is 0.56 of its
   width, from 125 to 400 px. Where a concept could belong to two families, the first by the read's name order takes it. A loop
   is entered at its first concept by name.
   - **One concept over both A and B.** Where a concept subsumes the B of a triangle, at any depth, and its A too, it leaves A
     to B's family, so the triangle keeps its shape under it. An A that subsumes something itself keeps a family of its own.
   - **A row's order.** The families in a row stand in the order the lines between them ask for, whichever of their concepts
     those lines join. Where the lines go round, one gives way as in point 7. Where no line says, what B also supplies comes
     last and larger families first.
3. **Groups, by search.** Families joined by drawn lines form a group. The search moves whole families, never a concept within
   one. A move is scored on the lines and families it touches, and known scores are kept. The score adds up overlap, lines
   that run against their direction, crossings, lines behind a concept, length and spread.
4. **Attempts.** Six short ones for a group of more than four families, two for a smaller one, and two for one with more than
   100 lines. Each is settled (point 7) before they are compared, so only arrangements that hold can win. The best is the one
   with the lowest sum: 5000 for each line against its direction, 400 for each line behind a concept and 200 for each
   crossing, both counted *as Decision 3 draws them*, and a little for size. So one line more against its direction can win
   only where it saves 25 crossings or more. The weight on direction matters: without it, one start in five sent a seventh
   line leftward.
5. **The same every time.** The lines are put in the read's own order first (by origin, kind and destination), so the order
   they arrive in doesn't matter. The concepts' order does, and is the read's. The search counts steps and never reads the clock. Its random numbers come from a fixed start, by
   whole-number arithmetic. It uses only `+ - * /` and exact functions (`min`, `max`, `abs`, `round`, `floor`, `sqrt`, `imul`),
   because `exp`, `pow` and `hypot` can differ between browsers. A worse move is taken when it costs less than a limit that
   shrinks to zero, which needs no `exp`.
6. **The page.** The largest group stands at the left and the others in shelves beside it, at the width that best fills a
   2-to-1 box. The strip stands at the bottom, in name order, headed by X259 and X260, or X261 when no line is drawn at all.
7. **Settling: what holds for any graph.** The rules and the search make a good arrangement but guarantee nothing. A last step
   does. It decides which lines can all follow their direction: it takes them one at a time and leaves out a line only where
   that line would close a loop with lines already taken. The vertical kinds go before "provides values for", and lines that
   already follow go before lines that don't. Then it moves cards right until every line taken runs the right way, and down
   until every vertical one does and no two cards overlap. Each card moves after those it must stand beyond, so one pass is
   enough. Folded lines are taken only where they already follow. An arrangement with nothing wrong is left as it is, and the
   saved graph is one. It runs on each attempt, and once more on the whole page for the frame's own lines.

### Decision 3: lines choose a way round

Vertical lines are straight. "Provides values for" leaves a right side and enters a left side on a curve. Each tries a fixed
list of curves, bowed up or down by set amounts, and takes the one that passes behind the fewest concepts, then crosses the
fewest lines, then is shortest. Whether it passes behind one is judged on every piece of the curve, not on its points alone. A line that must run backward goes round a side. On the saved graph this
leaves 5 lines behind a concept, for about 30 ms. The trial's "0 to 2" in the table above was counted on the curve's points
alone, which misses some. A dragged concept's lines take the plain curve until "Put back", as in the one-concept view. A
curve reaches the canvas as a list of points, so the canvas needs nothing new for it.

### Decision 4: the shared canvas learns five things, each off unless asked for

`WholePicture.jsx` and `ConceptGraphCanvas.jsx` gain:

- **`linePoints`**, a prop that defaults to today's function.
- **`words.line(edge)`**, what pointing at a line says. Without it a line still says its stored type, as in the other two views.
- **A node of kind `card`**: a box with its name inside, sized by the node's own `w` and `h`, with an optional line under the
  name for its count.
- **`edge.folded`**, the keys of the concepts that folded a line. Such a line shows only while one of them, or the line itself,
  is selected. The page clears it to draw them all.
- **`layout.whole`**, which opens the view on everything, and `layout.captions`, words placed on the ground.

Pinching with two fingers on a touch screen is new for all three views, because the shared view has only the trackpad's pinch,
which arrives as a wheel. A finger on the ground still scrolls. Wheel zoom keeps the Explorer's rule that the picture has focus
first.

### Decision 5: the page (`ui/src/pages/explorer/GraphGraphical.jsx`)

It makes the one read, as `HeadersPicture.jsx` does, and draws with `PictureCard` and `WholePicture`. The key is three toggle
buttons, one for each kind of line, and a fourth draws or folds the busy concepts' lines. The arrangement depends on the read
alone, so none of these moves a concept or runs the search again.

What the previews take moves out of `HeadersPicture.jsx` into three pure functions in `explorerHeadersPicture.js`
(`conceptPreview`, `linePreview`, `ownPreview`), which both pictures call. "Concept headers only" keeps its behavior.

*Added 2026-12-26, on the owner's yes:* this view opens those previews in the wide panel, and a concept's with the tab
"Tapestry JSON", as a concept's own "Graphical View" has since that day (ledger row
`2026-12-26-graphical-view-panel-shows-json`). It only sets the two flags `PreviewPanel.jsx` already takes.

### Decision 6: colors

The view has its own, as custom properties in `explorer-graphical.css`. These are the mockup's, checked for color blindness:
green `#0f9d74` solid for "subsumes", orange `#d27f0c` (dark `#d28e05`) dotted for "has as an instance", violet `#7c4dff` (dark
`#9887ef`) dashed for "provides values for".

This departs from PRD D70, which makes every line of "Concept headers only" gray, for the new view alone and on the owner's
words. ADR `tapestry-explorer-concept-headers-only/0001` stands unchanged.

### Amendment, 2026-12-26: why settling, and not only the two rules

Review 1 found triangles drawn backward where one concept subsumes both A and B, and overlapping cards in graphs of 25 to 60
concepts. Measured on more graphs, the first problem was wider. In tapestries cut from the saved graph, word among their 5 to 16
concepts, 87 of 120 had a line running against its direction with nothing forcing it. The rules of point 2 alone mend most of those lines
(59 are left, of 313) but not most of those graphs (55 still have one). The search moves whole families, so some lines can't
be met by moving families alone. AC-3 to AC-5 state rules for any graph, so
something has to enforce them.

| | Before | With points 2 and 7 |
|---|---|---|
| Graphs with a line needlessly against its direction, of 320 tapestries cut from the saved graph | 98 | 0 |
| The same, of 108 made-up graphs of 6 to 60 concepts and 9 to 120 lines | 101 | 0 |
| Overlapping cards, of the same 428 graphs | 12 | 0 |
| The saved graph: where its concepts stand | | the same |

*Considered and left out:* more search steps (they cost time on every opening and still guarantee nothing), and
settling alone without point 2's rules (it holds the directions but pulls rows and triangles apart to do it).

## Consequences

- No server change, no new package, nothing written to the graph.
- **The page waits while the arrangement is worked out**, for about half a second on the saved graph. "Drawing the picture of
  {name}…" is on screen before it starts. If that ever feels slow, the module can move to a background worker unchanged.
- **Much larger graphs get a less tidy picture.** Three copies of the saved graph joined together (272 concepts) took about 2.7 s
  of processor time and had about 500 crossings. Directions still hold and nothing overlaps. A graph near that size needs a
  further decision.
- **Settling can cost tidiness.** Where it has to move a card, it can take one out of its row, and a densely joined graph gets
  wider and has more crossings than it would with lines running backward.
- **A C can leave its row with nothing forcing it.** Where a C also has an instance that another concept subsumes, and that
  concept's name sorts first, the C goes to that concept's family (point 2) and can stand below the rest of its row. The
  directions still hold. It happens nowhere in the saved graph.
- **A visible line can run backward because of a folded one.** "Word subsumes concept header" runs upward in a few tapestries,
  because concept header has word as an instance and that line is folded into a count. It is a true loop, but the reader sees
  why only after drawing the counts' lines.
- **A change to the graph can rearrange the largest group.** Families and triangles keep their shape, but where they stand can
  differ after a concept is added.
- **The largest group won't match the mockup concept for concept.** The rules, the frame, the triangles and the strip are the
  same. The owner should look at it before it ships.
- A line is pressed with a pointer only, as in the one-concept view. A concept's preview lists its lines for a keyboard.
- New words and colors wait for the product team (a ledger row at Implementation).
- **Firmware reinstall required?** No.

## Implementation notes

- `src/lib/explorerIntegrationGraph.js` (new): `buildIntegrationGraph({ concepts, lines, folds })`,
  `layoutIntegrationGraph(graph)`, `integrationLinePoints(edge, layout, places)`, and `INTEGRATION_WORDS` for the strings the
  words file lacks. The layout also answers `steps`, so that a test can bound the work without a clock.
- Settings the trial used: 300 steps for each family, times `min(1, 900 / lines²)`, or 60 for each family in a group of four or
  fewer. A crossing scores 90 and a line behind a concept 100. The limit on worse moves starts at 250 and falls with the cube of
  what is left. The saved graph took 11,856 steps.
- `src/lib/explorerConceptGraph.js`: `openingView` and `groundOf` honor `layout.whole`. Nothing else changes.
- `src/lib/explorerAddress.js`, `PicturePage.jsx`: Decision 1. `HeadersPicture.jsx`, `explorerHeadersPicture.js`: Decision 5.
- `ui/vite.config.js`: the alias `@tapestry/explorerIntegrationGraph`, and its line in `commonjsOptions.include`.
- `ledger/`: one row for the words and colors, beside `2026-12-22-graphical-view-words-await-design`.

**For the Tester (Phase 3).**

- `HL3` and `HP1` pin two choices and need a third. New suites need their rows in `test/registry.js`.
- Check AC-3 to AC-5 on the saved graph and on altered copies of it, so that they don't rest on one lucky start. Run the
  tapestries bot team and physics, which have no frame.
- Bound the time by `steps`, not by the clock, which a busy machine makes unreliable. Review measures the second in a browser.
- `concept-graphical-view*.test.js` and `word-atoms*.test.js` guard the two views that share the canvas, and must pass unchanged.

## Out of scope

Retiring "Concept headers only"; the filter box and the trust lens; keeping a reader's own arrangement; moving the search to a
background worker; graphs several times the size of the owner's.
