# Story 1: The picture "Concept headers only"

**Status:** Approved
**Created:** 2026-12-19
**Type:** Feature

**Epic:** `tapestry-explorer-concept-headers-only` (#1), `engineering-team/epics/tapestry-explorer-concept-headers-only.md`
**Book:** `engineering-team/audits/tapestry-explorer-concept-headers-only/book.md` (PRD-backed)
**Loom:** A11.35, "The picture 'Concept headers only'" (https://loom.brainstorm.world/t/A11.35), proposed from P-224. Done when this story is Done and merged into staging.
**Depends on:** `tapestry-explorer-search-tapestries` #3 (the picture of a graph and its reusable pieces), #4 (a tapestry as the graph in view) and `tapestry-explorer-finish` #1 (the preview panel), all Done and on staging. On Loom, A11.21 and A11.34 are done.
**PRD:** `product-team/prd/tapestry-explorer.md` §5.7 (the second picture), §6 ("Relationship type", "Join between two concepts", "Plain sentence"), §7.3 (worked out when read), §9, and the owner's decisions D63 to D77, with D2, D3 and D60.
**Brief:** `product-team/discoveries/tapestry-explorer-concept-headers-only.md` (the owner's five decisions, D63 to D67).
**Guides (binding at review):** `product-team/guides/tapestry-explorer-design-guide.md`: the Pictures entries "Count on a card" and "Concept headers only", the block "The picture 'Concept headers only'" in B22, this picture's rows in B14, B24, B34 and B35, "Names for the lines in a picture", and the screen inventory's "Beside the canvas · the picture 'Concept headers only'". Its words file `product-team/guides/tapestry-explorer-design-words.md` on every string, verbatim and by id: §5.21 X248 to X268, §4.5 RT14 to RT17 (and RT1 to RT4 in a line's preview), §4.8 L26 to L30, and the shared X33, X79, X180, X181, X183, X184 with L24, X189, X190, X194, L8, L9 and L16. `product-team/guides/tapestry-explorer-style-guide.md` on voice.
**Drawings:** `product-team/guides/tapestry-explorer-wireframes-concept-headers-only/ConceptHeadersOnly.html`, fifteen states, Light and Dark, 1440 and 760 px (PRD D68). Where the page and the guides differ, the guides bind.

## Background

The whole graph's tab "Picture" shows each concept header paired with its superset. One dashed line marks every join between two concepts, whatever its kind, and lines between pairs show only for the concept a reader selects (D45, design call 48). So the picture cannot say which kind of integration joins two concepts, and it never shows the whole shape at once.

The owner asked for the graph as its concept headers alone, joined by one kind of line for each kind of integration in the concept graph's vocabulary: SUBSUMES (by subset), HAS_INSTANCE (by element) and PROVIDES_VALUES_FOR (by values). The brief settled what the picture is (D63 to D67), and the design round drew its screens and fixed its words (D68 to D77). This story builds it, as a second picture in a graph's tab "Picture", on the whole graph and on a tapestry alike.

The lines are worked out from the graph each time the picture opens and are never stored (D63), so a line is never stale and nothing of the owner's is lost. On david.tapestry.ninja 237 one-off edges of the three types are stored; the picture ignores them, and removing them waits on the owner's yes.

The paths it serves (PRD §4): The Owner Organizing Their Graph, step 3 (Seeing how it hangs together); The Builder Checking the Graph, step 1 (First opening).

## User-facing description

As an instance's owner or one of its admins, I want to switch a graph's "Picture" tab to "Concept headers only" and see every concept header at once, joined by solid, dotted and dashed lines for SUBSUMES, HAS_INSTANCE and PROVIDES_VALUES_FOR, with the busiest concepts folded into a count on their card, so that I can see which kind of integration joins my concepts, and spot repeated shapes, without tracing keys across tables.

## Acceptance criteria

Strings are verbatim from the words file, with their ids. Every color and size comes from the Explorer's tokens, in Light and in Dark, save the whole-pixel positions and sizes the layout works out. No piece holds a transition or an animation (B35). The check figures come from the saved read of the owner's instance made on 2026-12-19, which also laid out the clickable page.

- [ ] **The two pictures and their addresses.** Given a graph's tab "Picture", the whole graph's or a tapestry's, then two choice links stand under the card's title, "Concepts with their supersets" and "Concept headers only" (X248), 44 px high, the one in view plain, semibold and marked current. The tab opens on "Concepts with their supersets", which is unchanged in every way (D64, D76). Choosing "Concept headers only" adds `picture=headers` to the tab's address and a browser history entry; reopening that address opens it, and an address with no picture opens "Concepts with their supersets" (B24). Under the links stands "Every line shows. Select a concept to pick out its lines." (X249), then the filter box "Filter these concepts by name" (X79), the scroll box named "Picture of {name}" (L8), and the foot. At reading size the whole graph's box is at most 640 px high and scrolls both ways; a tapestry's picture shows whole and scrolls sideways only where it is wider than the box.

- [ ] **Cards, and three kinds of line worked out when the picture opens.** Given the graph in view, when the picture opens, then it draws one node card for each concept header in the graph in view, from every author (D2), with the role "concept header" (X183), and no superset, set, property or element. It works out every line from the graph by B22's rules, reads no stored SUBSUMES, HAS_INSTANCE or PROVIDES_VALUES_FOR relationship, and writes nothing (D3, D63):
  1. **SUBSUMES** from A to B: A's superset sits above B's through IS_A_SUPERSET_OF, and no other concept's superset lies between them on at least one route.
  2. **HAS_INSTANCE** from A to B: B's concept header is an element, through HAS_ELEMENT, of A's superset or of a set under it, and no other concept's superset lies between them on at least one route.
  3. **PROVIDES_VALUES_FOR** from A to B: A's superset ENUMERATES a property in B's property tree, or B's JSON Schema node. It has no rule of nearest.
  4. **Inside a tapestry** the nearest-only rule counts only the tapestry's own concepts (D66): a tapestry that holds written content and draft nip but not custom nip draws written content SUBSUMES draft nip, and that line's preview lists the route through custom nip.
  5. **No line to itself** (D77): a concept that provides values for itself carries "Takes values from itself · {n} properties" (X184, named L24), and a concept that has itself as an instance carries "Has itself as an instance" (X258, named L28), each in the place of a line.

  Check figures, before any count folds: 92 cards; 88 SUBSUMES; 101 HAS_INSTANCE, concept header's own among them; 55 PROVIDES_VALUES_FOR, 7 of them a concept to itself (grok bot, memory fact, physics document, physics glossary entry, physics idea, physics manuscript, ruling). The 237 stored one-off edges change none of these figures.

- [ ] **Hubs fold into a count on their card.** Given the lines in view, then the lines of one kind that leave one concept fold into a count on its card when they reach more than a quarter of the concepts in view and at least 10, and so do the lines of one kind that arrive at one concept (D65, D71). Both counts look at every line in view, and a line that either end folds is not drawn. A count is a toggle text button, `body-small`, 36 px high, in `--text-link`, reading X252 for leaving lines or X253 for arriving ones, named L27. Under it the card names the concepts in view that the count leaves out, in name order, when there are 5 or fewer (X254, X256), or says that none is (X255, X257); past 5 it names none (D73). For SUBSUMES "left out" means not under the concept (leaving) or not over it (arriving) at any depth, and for the other two kinds it means no such line. A card's rows run: leaving counts, then arriving counts, each in the order SUBSUMES, HAS_INSTANCE, PROVIDES_VALUES_FOR, then X184, then X258, and the card grows by each row. Check figures: word reads "subsumes 61 concepts" over "Not under word: graperank, ruling, web of trust"; concept header reads "has 91 concepts as instances" over "Every other concept here is an instance of concept header."; no arriving count; once they fold, 84 lines are drawn (27 SUBSUMES, 9 HAS_INSTANCE, 48 PROVIDES_VALUES_FOR) and 28 cards have no line of their own.

- [ ] **The layout: lines, groups, families and the band.** Given the picture at reading size, then cards and lines stand as the design guide's entry "Concept headers only" gives them, with every measure there:
  1. **Lines.** SUBSUMES is solid, HAS_INSTANCE dotted (2 px dashes, 4 px gaps) and PROVIDES_VALUES_FOR dashed (6 px dashes, 6 px gaps), all in `--text-muted` at 2 px (D70). Each is a chain of straight segments in the gutters' lanes, 16 px apart, that crosses no card, with a filled head on its last segment, never dashed, whose tip stops 1 px short of the card it points at. SUBSUMES leaves a card's bottom edge and enters the top edge at a third of the width, HAS_INSTANCE at two thirds. PROVIDES_VALUES_FOR runs sideways between the middles of facing side edges, or between two right edges through the right gutter where both cards stand in one column; a side edge with values lines running both ways takes them at its upper and lower thirds (D77). Lines of one kind that leave one card, or arrive at one card, share one trunk until they part.
  2. **Groups and families** (D69). Cards the drawn lines join form a group: the group holding a count first, then the largest, two of a size by the name of their first concept. Inside a group each card hangs under its first parent by SUBSUMES, or else by HAS_INSTANCE, as a tree; a family that provides values for another stands to its left.
  3. **The band** (D69, D77). The cards with no line of their own once the counts fold stand last, in name order, 48 px apart, five to a row or one row of fewer, under a hairline rule 48 px below the groups, with the heading X259 and, when a count folds any line, the caption X260.

  Check figures, matching the clickable page: the whole graph's picture is 5,304 by 3,856 px with 84 lines; the tapestry bot team's is 1,224 by 456 px with six cards, nine PROVIDES_VALUES_FOR lines and X184 on grok bot, memory fact and ruling; the tapestry physics's is 816 by 444 px with three cards, two PROVIDES_VALUES_FOR lines one each way between physics glossary entry and physics manuscript at the upper and lower thirds of their facing edges, X184 on both, and physics stub alone in the band.

- [ ] **Selecting, the previews, the filter and the kinds in the foot.** Given the picture, then:
  1. **A concept.** Pressing a card's name (a toggle button) lights its lines in `--text-link` at 3 px over the rest, turns every other line `--border-hairline`, mutes the names of the cards no lit line joins, and opens the preview panel on the concept: a concept's preview, then "Its lines in this picture" (X265) with a label for each kind of line it has, leaving and arriving, and the names of the concepts at the other end as links; X267 in the place of the names where a count folds that kind; X266 for a concept with no line (B14).
  2. **A line.** Pressing its line target (44 by 44 px, on a segment of its line, named L26) lights that line alone and opens its preview: the title X264, its sentence (RT14 to RT17, RT17 where A's superset enumerates B's JSON Schema node and no property of B), then "Behind this line" (X268) with each relationship that makes it, one row each: its type as stored, as a link named L30, and its sentence (RT1 to RT4). Where several routes make one line, each shows.
  3. **A count.** Pressing it gives the cards it stands for the selection tint (`--tone-brand-bg`, edge `--tone-brand-border`), mutes every other card but its own, turns the count semibold in `--text-body`, and opens its preview: L27 as the title, the card's line of names where it has one, then every concept the count stands for, in name order, each a link.
  4. **An own-line button.** Pressing X184 or X258 opens the preview on the relationships behind it (B14). The preview of a line, of a count and of an own-line button has "Close" and no "Open"; a selected concept's preview has both, as a concept's does (X194; amended at review round 1, the owner's answer "Yes, follow the guide", ADR Amendment 2).
  5. **The filter** mutes the names of the cards that do not match, and every card keeps its place.
  6. **The foot**, in order: the legend X250, a sample of each of the three lines with its head and then the last item; X181; the text buttons X180; "Relationship types" (L9) over X251 as choice buttons in `mono`, all three pressed as the picture opens; and last "Concepts lists these concepts as a table." (X263) with the link "Open Concepts". Unpressing a kind hides its lines, its counts with their lines of names, and its own-line buttons, and every card keeps its size and its place.

- [ ] **"Fit all" keeps the lines.** Given the picture, when the reader presses "Fit all", then it shows the same layout scaled down to the width of the box and never above its own size: each card a mark of its own size and place in the three looks of the Fit all entry, every line 1 px with no head, a lit line 2 px in `--text-link`, and the selected concept's name in a 24 px band under its mark at `caption` size. The plot is one image named L29, and its marks and lines are no controls (D72). "Reading size" returns, and of the two the one in use is plain current text. The picture opens at reading size. "Zoom in", "Zoom out" and dragging work as in the other picture, and the wheel zooms only while the picture has focus.

- [ ] **Keyboard order and accessible names.** Given the picture, then Tab moves through the cards in name order, each card's name, then its counts, then its own-line buttons, and then through the line targets, ordered by the name of the concept each line runs from, then by kind (SUBSUMES, HAS_INSTANCE, PROVIDES_VALUES_FOR), then by the name of the concept it runs to (B22, B35). Each line takes L26 and no other name, a count L27, X258 L28, X184 L24, the Fit all plot L29, and each relationship link in a line's preview L30.

- [ ] **States, and speed at staging's size.** Given the picture, then while it reads the head stays and "Drawing the picture of {name}…" (X189) stands over three still bars of 312 by 16 px in the place of the filter row, the box and the foot. When the read fails, X262 stands with the link "Open Concepts" and "Try again" (X33), which repeats the read. A tapestry that lists no concept reads X190; a whole graph with no concept shows the nothing-to-show block of the other picture (L16 with "this graph", and "Open Concepts"). With concepts and no line at all once the counts fold, every card stands in name order under "No line joins any two of these concepts." (X261), with no rule over it (D74). The reads start from the concept headers and never scan every node: on staging, about 3.9 million nodes, the whole picture answers within 2 seconds (D60, D63), measured there, read only and with the owner's yes, before Review, with the figures recorded.

## Concepts touched

The Explorer reads these firmware concepts and writes none of them (PRD §7.5). Each handle takes the instance's assistant key, resolved at runtime and never hardcoded (house rule).

- `39998:<SBA>:concept-header`: the cards, one for each concept header in the graph in view.
- `39998:<SBA>:superset` and `39998:<SBA>:set`: the class threads (IS_THE_CONCEPT_FOR, IS_A_SUPERSET_OF, HAS_ELEMENT) that SUBSUMES and HAS_INSTANCE are worked out from, and the routes a line's preview lists.
- `39998:<SBA>:property` and `39998:<SBA>:json-schema`: the targets of ENUMERATES (with IS_A_PROPERTY_OF and IS_THE_JSON_SCHEMA_FOR) that PROVIDES_VALUES_FOR is worked out from.
- `39998:<SBA>:tapestry`: a tapestry as the graph in view, whose own concepts decide "nearest" inside it (D66).
- `39998:<SBA>:relationship-type`: not read. The three relationship type elements the owner declared on david.tapestry.ninja stay as the graph's own declaration, and the picture takes none of its words from them (D63).

## Out of scope

- Any change to "Concepts with their supersets", its dashed join (D45) and open question 20 (D64).
- Removing the 237 one-off edges stored on david.tapestry.ninja (OPEN.md row `2026-12-20-remove-oneoff-concept-integration-edges`, the owner's yes), and whether firmware declares the three relationship types (OPEN.md row `2026-12-20-integration-types-in-firmware`).
- Every change to the graph, every publish and every read of a relay (D3).
- A layout for phones (D57). A window under 760 px keeps the narrow layout, as the clickable page draws it (B23).
- A concept's three pictures (`tapestry-explorer-search-tapestries` #6), unchanged.

## Open questions

**Left to Architecture (D63, Loom A11.35):** whether the lines come from a new read in the graph operations, which agents and hand-written tools could then use too, or from the Explorer alone.

**Planning notes, settled at planning:**

1. **One story, not split.** Its eight criteria exceed the harness's rule of thumb of about five. It stays one story because Loom A11.35 is one build task, done in one pull request, and the owner approved the design whole.
2. **A concept's superset that enumerates its own JSON Schema node, and no property of its own:** no such case on the owner's instance on 2026-12-19. It follows the first picture (ADR `tapestry-explorer-search-tapestries/0001`, statement 6): no line, and X184 counts properties only, as RT16's note counts them.
3. **The measure on staging** reads only, and needs the owner's yes before it runs (the four Tapestry servers' admin key; a count there needs his yes).

## Deviations

Logged at Implementation (2026-12-20). None changes a criterion or the ADR's design.

- **Loops in a class thread.** Where one loops, two concepts can each subsume the other, which would stop the reference layout. Placement leaves out the lines that close a loop, and a vertical line that would run up takes the long way round through the gutters. The saved read has no loop, and its figures don't change.
- **Lane ties.** Where two lines want the same lane, the one first in the read's order gets it. 16 of the whole graph's 244 lines take another lane in the same gutter than on the clickable page, with 268 crossings against its 272. Every size matches.
- **Lines out of view.** `foldHubs` ignores a line one of whose ends isn't among the concepts in view.
- **A line's target with nowhere to go.** If every place along a line touches a card, its target goes at the middle of its first segment. The reference page drew no target there.
- **The drawn line stops 10 px back from the head's tip**, at its base, so the dashes don't show through the head. The page stopped it 9 px back.
- **A concept's line to itself (PROVIDES_VALUES_FOR)** is dropped only when its sole route is ENUMERATES into the concept's own JSON Schema node (properties 0), as planning note 2 says. A line to itself with properties keeps its schema route as well.
- **`kept` and `leftOut` inside a tapestry.** `kept` counts the member headers the point of view keeps. `leftOut` counts the headers the tapestry's list names, matched by uuid, that it leaves out.
- **Statement 3 returns `labels(x)`**, as Decision 1 words it. The rule doesn't use it.
- **Two short cuts, same answer.** Statement 4b runs only when statement 3 found a HAS_ELEMENT, and with no superset the read stops after statement 2, with no lines.
- **`readTapestryScope`'s description lookup now runs after the uuid lookup**, because `readTapestryMembers` (Decision 3) leaves the description out. `describe-tapestry` and `search-explorer` give the same answers.
- **`PreviewPanel.jsx` imports `Parts`**, which the existing relationship preview used without importing.
- **Two slips in the screens suite's own setup** were fixed without changing an assertion. The test plan records them under "Corrections made in Implementation".
- **On the owner's instance the picture shows 98 cards, not 92.** The 6 more are ListHeader-only copies of six tag concepts, which the design's read left out and "Concepts with their supersets" already shows. Joined to nothing, they push two counts past 5 left out, so word's line "Not under word: graperank, ruling, web of trust" and concept header's "Every other concept here is an instance of concept header." no longer show there. The owner kept them (2026-12-20, "Keep them, 98"), and again once told of the two lines (review round 1, "Still keep them"). The check figures above stay the saved read's.
- **On staging, statements 5 and 6 open on the `ENUMERATES` relationship type,** not on a label as Decision 6 words it. The ADR's "Measured" section has the figures.

## Linked artifacts
- ADR: `engineering-team/decisions/tapestry-explorer-concept-headers-only/0001-the-picture-concept-headers-only.md`
- Test plan: `engineering-team/stories/tapestry-explorer-concept-headers-only/1-the-picture-concept-headers-only.test-plan.md`
- Review: `engineering-team/reviews/tapestry-explorer-concept-headers-only/1-the-picture-concept-headers-only.md`
