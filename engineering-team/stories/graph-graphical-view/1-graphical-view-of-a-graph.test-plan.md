# Test Plan: Story 1 — "Graphical View" on a graph's Picture tab

**Story:** `engineering-team/stories/graph-graphical-view/1-graphical-view-of-a-graph.md`
**ADR:** `engineering-team/decisions/graph-graphical-view/0001-the-arrangement-and-the-shared-drawing.md`
**Date:** 2026-12-25

Two suites, both stack-free. `L` tests drive the pure module and the address (`test/graph-graphical-view-lib.test.js`). `U`
tests render the Picture tab in Node (`test/graph-graphical-view.test.js`). The arrangement is measured from outside: the
suite works out directions, crossings and overlaps itself, from where the cards stand and how the lines run.

## Coverage map

| Criterion | Tests | What they check |
|---|---|---|
| AC-1, the choice | GGV-L1, U1 | The address, for the whole graph and a tapestry; three choices in order; the tab still opens on the first; each choice is a plain link, so Back works |
| AC-2, the same data | GGV-L3, L14, U2, U9 | Every concept and every line of the read, each once; eight lines to themselves as small loops; one read and no write |
| AC-3, directions | GGV-L5, L9, L10, L13, L19, L20, L21 | 27 of 27, 8 of 9 (node type to word), at least 42 of 48, at least 21 of 36; where lines conflict, only the conflict breaks a direction |
| AC-4, triangles | GGV-L6, L9, L11, L18 | Every triangle in the graph, found by its lines; several Cs in one row; the frame of concept header and word |
| AC-5, easy to follow | GGV-L7, L9, L12, L17, L20, L21, L23 | No overlap; 28 in the strip, in name order; at most 33 crossings and 8 lines behind a concept |
| AC-6, distinct lines | GGV-L13, U3, U13, U15 | Color in Light and Dark, dash pattern, head; the key's three buttons hide and show a kind and move nothing |
| AC-7, busy concepts | GGV-L4, U4 | 61 and 91; selecting draws the folded lines; one control draws or folds all; nothing moves or is arranged again |
| AC-8, moving around | GGV-L15, L16, U5, U6, U7, U14 | Drag, "Put back", forgotten after leaving; opens whole; buttons, wheel, ground, pinch |
| AC-9, reading about it | GGV-U8, U9, U10 | The same preview as "Concept headers only" opens for the same concept, line or loop, compared directly; buttons with names |
| AC-10, opening | GGV-L2, L8, L12, L17, L22, U2, U11, U12 | The same each time; bounded steps; reading, failed, refused, no concepts, no lines |

## Edge cases

- [x] The saved graph altered four ways, one with a fourth triangle (L9). The story's figures bind the saved graph only, so
      here the crossings may reach 40, a bound this plan sets. The directions, the overlaps and the lines behind a concept
      keep the story's figures.
- [x] Loops of "subsumes" and of "provides values for", a pair joined by two kinds, values both ways (L10).
- [x] Two As over one B; nine Cs in one row (L11).
- [x] One concept, no concept, no line, and the three saved tapestries, which have no frame (L12, U12).
- [x] Eight made-up graphs, half of them with two or three busy concepts, one of which can fold two kinds (L17).
- [x] An answer that fails and then comes; one that is refused; a graph that can't be reached (U11).
- [x] The wheel before the picture has the focus; one finger on a touch screen (U6, U7).

## Names this plan fixes

The ADR names the module's functions. These are what the tests read besides:

- **`buildIntegrationGraph`** gives `nodes` as `{ key, kind: 'card', name, w, h }` and `edges` as `{ id, type, from, to, folded }`.
  `folded` is a list of concept keys, empty or absent on a line that is drawn at rest.
- **`layoutIntegrationGraph`** gives `places` (a Map of each card's middle), `bounds`, `whole` and `steps`.
- **The card** is the shared drawing's node button (`explorer-whole-node`), with its name as its `title`, and its count in its
  text and its accessible name.
- **The key's three buttons** carry `data-type` and `aria-pressed`. The fourth is worded by `INTEGRATION_WORDS.drawFolded`.
- **Pinching** is heard by `touchstart`, `touchmove` and `touchend` listeners added by hand to the drawing's box, as the wheel
  is. A finger's pointer events stop when the browser takes over a scroll, so they can't carry it.

## Test infrastructure

- Node runner; both suites are in `test/registry.js`. No live API, no firmware state, no Playwright spec.
- Fixture: `test/fixtures/concept-headers-only/owner-2026-12-19.json`, through `test/helpers/conceptHeadersFixture.js`.
- `test/tapestry-explorer-wiring.test.js` S2 now also asks for the alias `@tapestry/explorerIntegrationGraph` and its place in
  the build.
- **No other suite changes.** The ADR expected HL3 and HP1 to need the third choice. They look each choice up by its name, so
  they hold as they are, and U1 covers the third. The suites of the two views that share the drawing must also pass
  unchanged: `concept-graphical-view-lib`, `concept-graphical-view`, `word-atoms-lib`, `word-atoms`.

## What these tests can't show: for Review, in a browser

- The arrangement takes at most 1 second on the saved graph (AC-10). The tests bound its steps to 15,000, since a clock is
  unreliable on a busy machine. The trial took 11,856 steps in about 0.6 s.
- Names fit in their cards and can be read once zoomed in; the lines can be told apart in Light, in Dark and in gray (AC-6).
- Tab reaches the cards, the focus shows, and Enter selects (AC-9).
- A real pinch, on a trackpad and on a touch screen (AC-8).
- The owner looks at the largest group, which is arranged differently from the mockup.

## How to run

```
node test/graph-graphical-view-lib.test.js
node test/graph-graphical-view.test.js
node test/tapestry-explorer-wiring.test.js
```

## Can the tests be met, and do they catch mistakes?

Checked with throwaway code outside the repository, the ADR's trial with a rough page over it. It isn't kept and isn't the
implementation.

- **They can be met.** 33 of 34 passed. The other, L2, asks the module to need no other file, which the trial does.
- **They catch mistakes.** Six bad arrangements (mirrored, two concepts swapped, one moved onto another, a plain grid, one
  pixel different at each opening, no way round concepts) and nine broken pages each failed the test meant for them.

## Verification

The new tests fail with the current code. Confirmed on 2026-12-25 on commit `a3189273d` with these test files over it:

```
graph-graphical-view-lib: 0 passed, 20 failed
  GGV-L1   picture=graphical is the choice "graphical"; got "supersets"
  GGV-L16  a layout that asks to open whole, in 1100 by 640: all of it in sight at 0.900
  the rest src/lib/explorerIntegrationGraph.js does not exist yet
graph-graphical-view: 0 passed, 14 failed
  GGV-U1   the three choices in order; got ["Concepts with their supersets","Concept headers only"]
  GGV-U13  explorer-graphical.css gives SUBSUMES a color
  GGV-U14  fingers 1.3 times as far apart zoom in 1.3 times; got 1.00
  the rest picture=graphical opens no picture of its own
tapestry-explorer-wiring: S2 alone fails: no alias '@tapestry/explorerIntegrationGraph'
```

Of the 112 Explorer and appearance suites run that day, these three fail and 109 pass. The full `npm test` was not run.

## Added after review 1 (2026-12-26)

Review 1 found two rules that hold for the saved graph and fail for others, and three smaller points. None of the tests above
puts a concept over both the A and the B of a triangle, and none has a graph the size and density that overlaps. So the general
claims of AC-3 to AC-5 are now checked as general claims.

| Test | Pins | Failed first because |
|---|---|---|
| GGV-L18 | A triangle keeps its shape under a concept over both its A and its B: the owner's two, and every order of four names | dog breed stood to the right of dog |
| GGV-L19 | A row stands in the order its lines ask for: the bot team under word, and a chain of five | four lines ran leftward with nothing forcing them |
| GGV-L20 | On 24 tapestries cut from the saved graph and 28 made-up graphs of up to 60 concepts and 120 lines: a line runs against its direction only where turning it round would close a loop with lines that follow theirs, and no two concepts overlap | both: needless backward lines, and overlapping cards |
| GGV-L21 | The same where concepts are busy, and the strip stays at the bottom | the frame stood where a line needed it not to |
| GGV-L22 | The order the lines arrive in changes nothing | the saved graph was arranged differently |
| GGV-L23 | Lines behind a concept are counted along the whole curve: at most 5 on the saved graph | 6 |
| GGV-U15, and a check in GGV-U14 | Pointing at a line says the key's words here, and what it said before in the other views | it said `PROVIDES_VALUES_FOR` |

## Added after review 2

- **GGV-L18** also checks what settling can't put right: under word and concept header, graph type and graph's four stand in one row, and with B two steps down A stands level with B. Each fails when its rule of the ADR's point 2 is taken out.
- **GGV-U8 and GGV-U9** expect the same previews as before, now in the wide panel, and a concept's with its Tapestry JSON. "Concept headers only" keeps the panel it had.
- **GGV-U16 (AC-9)** opens the real preview panel on a concept of the view: "Overview" ends with its lines in this picture, and "Tapestry JSON" shows the JSON alone.
