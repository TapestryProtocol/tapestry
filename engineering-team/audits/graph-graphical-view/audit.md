# Build Audit: The Graphical View of a graph

**Book:** `engineering-team/audits/graph-graphical-view/book.md`
**Date:** 2026-12-27
**Branch / commit range:** `460615b7a^..1c633a91d` on `feat/graph-graphical-view`, merged to `staging` in TapestryProtocol/tapestry#668 (`833dd78e0`)
**Provenance:** Acceptance-frame
**Confidence:** high. One story, reviewed twice, deployed and tried on staging.

> The as-built record. It proposes nothing; `prd-seed.md` does that.

## 1. What shipped

One story, `stories/graph-graphical-view/1-graphical-view-of-a-graph.md`:

- **A third picture on a graph's Picture tab, "Graphical View",** for the whole graph or a tapestry, with its own address. The tab still opens on "Concepts with their supersets", and "Concept headers only" stays.
- **An arrangement where direction means something.** "Subsumes" and "has as an instance" run down, and "provides values for" runs left to right. A line breaks its direction only where the lines conflict, and no two concepts overlap.
- **Triangles that look the same each time:** A upper left, B upper right, the Cs below both.
- **A picture you can work in:** drag, pan, zoom, pinch, "Fit all" and "Put back".
- **Three kinds of line,** each with its own color, dash pattern and arrowhead. Each can be hidden.
- **Counts for the busiest concepts,** whose lines can be drawn when wanted.
- **A wide side panel** for a concept or a line. A concept's has a second tab, "Tapestry JSON".

## 2. Epics & stories rolled up

### Epic: `graph-graphical-view`
| Story | Delivered | Status | Review |
|---|---|---|---|
| #1 graphical-view-of-a-graph | The view | Done | `reviews/graph-graphical-view/1-graphical-view-of-a-graph.md`: round 1 CHANGES_REQUESTED, round 2 PASS |

## 3. As-built inventory

28 files, 3,644 lines added and 72 removed.

- **User-facing:** the address `/explorer/picture?picture=graphical`. New: `GraphGraphical.jsx`, `useIntegrationRead.js` and `explorer-graphical.css`' rules for this view. Changed: `PicturePage.jsx`, `HeadersPicture.jsx`, `PreviewPanel.jsx`.
- **Shared with the Graphical Views of a concept and a word:** `WholePicture.jsx`, `ConceptGraphCanvas.jsx`, `explorerConceptGraph.js`. Pinching with two fingers is new for all three.
- **The arrangement:** `src/lib/explorerIntegrationGraph.js`, a pure module.
- **Domain, data and contracts:** none. The view makes the read "Concept headers only" makes, `graph concept-integration`, and writes nothing. No concept definition, server route, package or event kind changed, and no firmware reinstall is needed.

## 4. Deviations from intent

| # | Specified (anchor) | Built | Type | Rationale (source) | Product impact | Carry-forward |
|---|---|---|---|---|---|---|
| 1 | AC-9: the same preview as "Concept headers only" | The same words in a wider panel, with a concept's Tapestry JSON | added-beyond-scope | The owner's yes, 2026-12-26, to match a concept's own Graphical View (story § Deviations) | More to read about a concept. Opening the panel narrows the picture, so its right side can go out of view until "Fit all" | § 6, 2 |
| 2 | Frame: directions and triangles "wherever the graph allows" | The first build held them for the saved graph and not for others. A last step, settling, now holds them for any graph | constraint-discovered | Review 1; ADR 0001, amendment | A densely joined graph is drawn wider and with more crossings | — |
| 3 | The approved mockup | The same rules, frame, triangles and strip. The largest group stands differently | intentional-change | The mockup's method took 7 to 99 seconds; this takes about half a second or less (ADR, Consequences) | None on the rules the owner set | — |
| 4 | Cs in one row under A and B | A C can leave its row where another concept also subsumes one of its instances | constraint-discovered | Review 2, non-blocking 3; ADR, Consequences | None in the saved graph | — |
| 5 | Frame: "subsumes" runs down | "Word subsumes concept header" can run upward in a small tapestry, because of a line folded into a count | constraint-discovered | Review 2, non-blocking 4; ADR, Consequences | The reader sees no reason for it until the count's lines are drawn | — |

**Undocumented work:** none.

**Changed after the second review:** the wide panel (`36a638e18`) and hiding a concept's lines on its Tapestry JSON tab (`1c633a91d`). No separate reviewer read them. They are a few lines each, have tests (GGV-U8, U9 and U16), and were tried on staging.

## 5. Quality state at close

- **Full test gate:** passed on GitHub for the pull request's last commit, all six parts and their summary. On the owner's Mac the full gate never came out clean; review 2 traced each of its 17 failing suites to something other than this change.
- **This close's own gate:** the view's suites, those of the views it shares code with, and the four that check these documents: `20261227T063827Z-97389-573b [ggv-book-close]`, PASS, 269 passed, 0 failed, 11/11 suites. `harness-lint` is clean. The close changes documents alone, so the full gate is left to its pull request.
- **On staging, 2026-12-26,** signed in, in Chrome, changing nothing: 60 concepts and no overlap. Dragging, "Put back", both kinds of panel, and the other pictures work. No page errors.
- **Not tried:** a real pinch, on a trackpad or a phone. A two-finger pinch was only simulated.
- **Not on production.** No promotion was asked for.
- **Known and accepted:** two lines of the saved graph pass behind a concept where another way just clears it (review 2, non-blocking 5).
- **Debt:** a graph about three times the size of the owner's takes about 2.7 seconds of processor time and is untidy (ADR, Consequences).
- **Epic close-out:** the epic is Done. Its folders stay outside `done/`, since two suites' headers and two open ledger rows cite them (§ 7, F6).

## 6. Carry-forward register

- [ ] **1. Words and colors.** The product team gives the view's strings their ids and adds the view to the design guide (ledger row `2026-12-25-a-graphs-graphical-view-awaits-design`).
- [ ] **2. The side panel.** The product team writes the wide panel and its tabs into the design guide (ledger row `2026-12-26-graphical-view-panel-shows-json`).
- [ ] **3. "Concept headers only".** The owner decides whether it is retired, and which picture the tab opens on.
- [ ] **4. A real pinch,** on a trackpad and a phone (§ 5).
- [ ] **5. The filter box and the trust lens,** which this view doesn't have (story § Out of scope).
- [ ] **6. Much larger graphs** (§ 5, Debt).

## 7. Process findings (harness)

`scripts/harness-stats.sh` at retro time: 551 reviews parsed, a 2% final kick-back rate. This book had one review with two rounds.

| # | Finding | Source | Terminal state |
|---|---|---|---|
| F1 | A gate run that slept through the night reads as a failure of the code | Review 1, Harness friction 1 | Already OPEN.md row `2026-12-01-slept-gate-run-reads-as-fail` |
| F2 | One live suite with no time limit held the whole gate open for over 45 minutes | Review 1, Harness friction 2 | OPEN.md row `2026-12-26-stuck-live-suite-holds-gate-open`, opened by this book |
| F3 | Live suites fail instead of skipping when the local stack is slow or runs another branch | Reviews 1 and 2 | Already OPEN.md row `2026-09-20-live-tier-fails-on-stale-stack` |
| F4 | Time limits fail on a loaded machine, and the record doesn't say it was loaded | Review 2, Harness friction 1 | Already OPEN.md row `2026-12-04-co-tenant-gate-load-fails-suites` |
| F5 | The criteria stated rules for any graph, and the tests tried mostly one. The reviewer's made-up graphs found what they missed | Review 1, both blocking findings | Declined: the review did its job, and tests L18 to L21 now try many graphs. Worth a row if it happens again |
| F6 | The epic's folders can't move to `done/` while suites and open rows cite them | This close, § 5 | Recurrence added to OPEN.md row `2026-09-20-epic-retirement-breaks-suite-paths` |
| F7 | Two small code changes landed after the last review | This close, § 4 | Declined: the owner asked for the panel and the merge in one yes, and § 4 records it |
