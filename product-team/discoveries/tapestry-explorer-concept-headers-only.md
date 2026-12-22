# Design Brief: Concept headers only, a second picture of the whole graph

**Slug:** tapestry-explorer-concept-headers-only
**Date:** 2026-12-19
**Status:** Draft, for the owner's approval
**Against:** the Tapestry Explorer PRD (`product-team/prd/tapestry-explorer.md`): §5.7 (the picture of a graph), §6 (Join between two concepts, Plain sentence), §7.2 (everyone's point of view) and §7.3 (worked out when read). Design guide B22 (Pictures).
**On Loom on 2026-12-19:** nothing covered it. The nearest items were A11.21 (the picture of a graph, done), A11.24 (one concept's three pictures, done), K5 (horizontal integration, proposed) and the PRD's open question 20 (lines from a superset to a concept header). No open proposal touched it.

This brief settles what the picture is and records the owner's five decisions. It does not yet draw the screens or fix their words. That is a design round of its own, which follows this brief (see "Left to the design round").

## What it is for

The whole graph's tab "Picture" shows each concept header paired with its superset. One dashed line marks every join between two concepts, whether a property of one takes its values from the other or a set of one sits inside a set of the other (D45). Lines between pairs show only for the concept a reader selects (design call 48). So the picture cannot say *which kind* of integration joins two concepts, and it never shows the whole shape at once.

The owner wants to see the graph as its concept headers alone, joined by three kinds of line, one for each kind of integration in the concept graph's vocabulary (NosFabrica/protocols `CONCEPTS.md`):

- **SUBSUMES**, vertical integration by subset: A's superset sits above B's through `IS_A_SUPERSET_OF`. Every element of B is then an element of A. dog SUBSUMES irish setter.
- **HAS_INSTANCE**, vertical integration by element: B's concept header is an element of A, through `HAS_ELEMENT` from A's superset or a set under it. dog breed HAS_INSTANCE irish setter.
- **PROVIDES_VALUES_FOR**, horizontal integration: A's superset `ENUMERATES` a property in B's property tree (or, in firmware's older shape, B's JSON Schema). A's elements are then the allowed values of that property. dog breed PROVIDES_VALUES_FOR dog.

On 2026-12-19 the owner declared the three as elements of firmware's relationship type concept on david.tapestry.ninja, each with `alias` = the line's name and category `conceptIntegration`. They sit in the Set "relationship types for concept integration". Their descriptions state the rules this brief uses.

## Who it serves

The Owner Organizing Their Graph, step 3, "Seeing how it hangs together" (PRD §4). It also serves the Builder Checking the Graph at step 1 (first opening): a builder sees at a glance whether a new concept is joined where they meant it to be.

What the owner gets that the current picture does not give: the kind of each join, and repeated shapes that show up at a glance. On david.tapestry.ninja one shape appears twice. A "type" concept sits beside the concept it describes (dog breed beside dog, graph type beside graph), provides values for it, and has that concept's subsets as instances.

## The owner's decisions

Each was put as a question with options on 2026-12-19, and the owner chose. The product team's recommendation is marked.

### Decision 1. Worked out when the page opens; nothing stored

- **Question:** are the lines stored as relationships in Neo4j and kept current, or worked out from the graph each time the picture opens?
- **Options:**
  - (a) **Store them.** Every graph operation that changes their sources rewrites them: `graph enumerate` and `unenumerate`, `link-set` and `unlink-set`, `add-to-concept`, `delete-node`, `create-set`, imports and the firmware install. *For:* a hand-written Cypher query can `MATCH (a)-[:HAS_INSTANCE]->(b)`, and the graph itself says how its concepts fit together. *Against:* the edges repeat what ENUMERATES, IS_A_SUPERSET_OF and HAS_ELEMENT already say. That means new work on about eight operations and a repair command. Any change made some other way (raw Cypher, the older Dashboard pages) leaves them wrong with no warning. An admin's write cannot add the edges of a protected concept. The Explorer only reads, so something else would have to write them.
  - (b) **Work them out (recommended).** *For:* never stale, and it is the rule the owner confirmed for the Picture tab's joins, counts and marks on 2026-12-11 (§7.3, D57; architecture invariant 3). Nothing of the owner's is lost, because every line comes from the owner's own graph and none from a relay (BIBLE §30). *Against:* a hand-written query cannot match these lines directly.
  - (c) **A refresh command** that rewrites stored edges on demand. Dropped: still stale between refreshes.
- **The owner chose (b).**
- **Evidence:** on 2026-12-19 three reads, one per type and each following the rules in the types' descriptions, reproduced every one of the 237 stored one-off edges (88 SUBSUMES, 100 HAS_INSTANCE, 49 PROVIDES_VALUES_FOR). They found seven more: six PROVIDES_VALUES_FOR from `ruling` that an admin's write had been refused, and `concept header` HAS_INSTANCE itself, which the one-off batch left out. Each read took about 0.36 s from this Mac against 0.18 s for reading the stored edges, so about 0.2 s more, network included.
- **What follows:**
  - The picture reads no stored SUBSUMES, HAS_INSTANCE or PROVIDES_VALUES_FOR relationship. It works out every line itself.
  - The 237 one-off edges on david.tapestry.ninja are to be removed, in a separate change made with the owner's yes. Until then the picture ignores them.
  - The three relationship type elements and their Set stay on david.tapestry.ninja, as the graph's own declaration of the three kinds of line and their rules. The picture does not read its words from them. Its line names, choice buttons and plain sentences live in the words file, like every other string of the Explorer, so the picture works the same on an instance that does not hold the three elements (on 2026-12-19 no other instance did). *(product team's call)* Whether the three elements join firmware, so that every instance declares them, is a separate question for the owner. A firmware change goes through an instance.
  - Agents and hand-written queries that want these lines would need a read in the graph operations that works them out the same way. That read is the natural home of the rules, and the Explorer can use it too. Whether it is built, and when, is engineering's call at the story's architecture.

### Decision 2. A second picture inside the Picture tab

- **Question:** is this a view of its own, or the current Picture tab with three kinds of line?
- **Options:**
  - (a) The current picture, with the dashed join split into three kinds of line. It keeps each header paired with its superset, and each SUBSUMES line repeats the superset-to-superset line beneath it.
  - (b) **Concept headers alone (recommended),** as a second picture inside the whole graph's Picture tab, the way a concept's Pictures tab switches between "Main", "Property tree" and "Set tree" (X179). One picture is "Concepts with their supersets", today's, unchanged. The other is "Concept headers only", new. Both share the filter, the zoom buttons, the foot and the preview panel.
  - (c) The same drawing as a fourth tab beside Concepts, Nodes and Picture. It would duplicate everything the Picture tab already has.
- **The owner chose (b).** Today's picture, its dashed join (D45) and open question 20 stay as they are.
- **Accepted with it:** in "Concept headers only", every line shows at once, because the whole shape is the point. Selecting a concept highlights its lines and fades the rest. Vertical integration runs up and down and horizontal integration runs sideways.

### Decision 3. Hubs fold into a count on their card, by rule

- **Question:** how does the picture show concepts with very many lines? On 2026-12-19 `word` subsumed 61 concepts directly, `concept header` had all 92 headers as instances (itself included), and `project` provided values for 11.
- **Options:**
  - (a) Draw every line. Dropped: `word` and `concept header` alone add 153 lines.
  - (b) **Fold by rule (recommended).** When the lines of one kind that start at one concept reach more than a quarter of the concepts in the picture, and at least 10, they fold into a count on that concept's card. Selecting the count highlights the cards it stands for. When few concepts are not reached, the card names them.
  - (c) Leave the hubs out, with a note and "Show them". This hides the exceptions and needs the hubs' names written into the code.
- **The owner chose (b).**
- **What "reach" means:** the fold's trigger, its count and the cards that selecting the count highlights all use the lines the picture would draw, so only the nearest concepts (decision 4). The concepts the card names as not reached are those the hub does not reach at any depth: for SUBSUMES, the concepts not under the hub through any chain of SUBSUMES lines. For HAS_INSTANCE and PROVIDES_VALUES_FOR there is no depth, so it is the concepts with no such line from the hub. This is how the option was put to the owner ("subsumes 61 concepts", and the three concepts outside `word`).
- **On david.tapestry.ninja:** `word` folds (61 of 92) and so does `concept header` (91 others of 92, and itself). `project` keeps its 11 lines (12% of 92). `word`'s card names the three concepts not under it: graperank, web of trust and ruling. That is the case a concept's Overview already flags with X97, a concept whose elements `word`'s JSON Schema does not check. A rule rather than names means that on another instance, whichever concepts are hubs there fold the same way. "At least 10" keeps a small tapestry from folding.

### Decision 4. The nearest-only rule stays

- **Question:** keep the rule already written in the types' descriptions, which joins two concepts only when no other concept's superset lies between them?
- **What it saves on david.tapestry.ninja:**
  - SUBSUMES: 88 lines with the rule, 117 without. Without it, `word` would join 88 concepts directly instead of 61, and `written content` would join draft nip and nostrhub nip as well as custom nip, which already joins them.
  - HAS_INSTANCE: 101 lines with the rule, 193 without. Without it, `word` would also have every concept as an instance, because its superset sits above `concept header`'s. That second 92-line hub says only that a concept header is a kind of word.
- **The owner chose to keep it.** Each line then says something the others do not, as a family tree draws parents and not grandparents. To see everything above a concept, a reader follows the lines up, or opens the concept's Overview, whose card "Under which concepts" lists the whole chain (X95, X96).
- **Inside a tapestry,** the rule counts the tapestry's own concepts. A concept the tapestry does not hold does not count as lying between two that it does. A tapestry that holds `written content` and `draft nip` but not `custom nip` draws `written content` SUBSUMES `draft nip`, a line the whole graph does not draw, and the line's preview lists the route through `custom nip`. The owner chose this on 2026-12-19 over working the rule out on the whole graph and cutting the result down to the tapestry, which would leave such a tapestry with no line between the two. On the whole graph both readings agree.
- **As the descriptions read:** two concepts are joined when at least one route between them skips every other concept's superset, even if another route does not. PROVIDES_VALUES_FOR has no such rule: it comes straight from each ENUMERATES.

### Decision 5. Protected concepts need nothing

- **Question:** six PROVIDES_VALUES_FOR from `ruling` were left out of the one-off edges, because an admin's write cannot change the owner's protected `ruling` concept. Who writes those?
- **Answer:** no one. It is settled by decision 1, and the owner confirmed it on 2026-12-19. Nothing is written, so `ruling`'s lines show like any others, and reading needs no owner rights.

## How the picture behaves

The owner's decisions above, plus the product team's proposals marked *(proposal)*. The design round confirms or changes the proposals.

- **Where it lives:** the whole graph's tab "Picture" gets two choice links under the card's title: "Concepts with their supersets" and "Concept headers only". Each has its own address, as the three pictures of a concept do (B24). *(proposal: the picture opens on "Concepts with their supersets", so nothing a reader knows today moves.)*
- **Cards:** one card for each concept header in the graph in view, from every author (D2, §7.2). Supersets, sets, properties and elements are not drawn.
- **Lines:** SUBSUMES and HAS_INSTANCE run downward, from A above to B below. PROVIDES_VALUES_FOR runs sideways, from A to B. Each kind has its own look and never relies on color alone. *(proposal: in the mockups SUBSUMES is solid, HAS_INSTANCE dotted, both in one color, and PROVIDES_VALUES_FOR dashed in a second color.)* Every line shows at once.
- **A concept that provides values for itself** draws no line. It carries the text button "Takes values from itself · {n} properties" (X184), as in today's picture. On 2026-12-19 seven concepts did: grok bot, memory fact, physics document, physics glossary entry, physics idea, physics manuscript and ruling. *(proposal)*
- **Hubs:** fold by the rule of decision 3. The folded card reads the count of concepts directly reached and the kind, and names the concepts not reached at any depth when there are few. The concepts under the hub only through others show by their own lines (custom nip under written content, under `word`). *(proposal: "few" means five or fewer.)*
- **Selecting a concept** highlights its lines and fades the rest. The preview panel (B14) opens on the concept.
- **Selecting a line** opens the preview panel on the relationships behind it, one row each with a link to its page: the IS_A_SUPERSET_OF route for SUBSUMES, the HAS_ELEMENT for HAS_INSTANCE, and each ENUMERATES with the property it reaches for PROVIDES_VALUES_FOR. A reader can always see *why* a line is there. *(proposal)*
- **Plain sentences** (D46), from the three types: "Every element of {b} is an element of {a}." for SUBSUMES; "{b} is an element of {a}." for HAS_INSTANCE; "The elements of {a} are the allowed values of {n} properties of {b}." for PROVIDES_VALUES_FOR. *(proposal; final words go to the words file in the design round)*
- **The foot:** as today's (X180 to X182, X188), with the row "Relationship types" holding three choice buttons, SUBSUMES, HAS_INSTANCE and PROVIDES_VALUES_FOR, all pressed at first. Pressing one hides or shows that kind of line.
- **The filter** mutes concepts that do not match and keeps every card in its place, as today.
- **Inside a tapestry** the picture follows the graph in view (5.8): only that tapestry's concept headers, with the nearest-only rule (decision 4) and the hub rule both counted against that tapestry's concepts.
- **Point of view:** everyone's, like every other read in the Explorer (§7.2, D57).
- **Reads, states and speed:** loading, failure and nothing to show as every picture has them (B34). The reads start from concept headers, a few hundred nodes at most, and never scan the whole graph. On staging, where supersets hold millions of elements, the HAS_INSTANCE read has to start from the concept headers' incoming HAS_ELEMENT and not walk out from a superset's elements. The whole picture answers within the 2 seconds the Explorer's reads keep to on a staging-scale graph (the bound in D60), measured before review.

### Sketch

On david.tapestry.ninja, part of the picture, not to scale:

```
 Whole graph · Picture
 Concepts with their supersets  |  Concept headers only
 Filter these concepts by name [            ]

 ┌ word ─────────────────────────┐   ┌ concept header ────┐
 │ subsumes 61 concepts          │   │ all 92 are         │
 │ not under word: graperank,    │   │ instances          │
 │ web of trust, ruling          │   └────────────────────┘
 └───────────────────────────────┘

   dog breed ─ ─ ─ ─▶ dog              graph type ─ ─ ─ ─▶ graph
       ┊               │                  ┊      ┊          │     │
       ┊               │                  ┊      ┊          │     │
       ▼               ▼                  ▼      ▼          ▼     ▼
          irish setter                 concept graph    core nodes graph

   project ─ ─ ─▶ (11 concepts)     grok bot [Takes values from itself · 1 property]

 ── solid: SUBSUMES   ┄┄ dotted: HAS_INSTANCE   ─ ─ dashed: PROVIDES_VALUES_FOR
 Zoom in · Zoom out · Fit all · Reading size
 Relationship types: [SUBSUMES] [HAS_INSTANCE] [PROVIDES_VALUES_FOR]
 Concepts holds the same content as a table. Open Concepts
```

## Facts from the owner's instance (david.tapestry.ninja, 2026-12-19)

- 92 concept headers. Lines worked out by the rules: 88 SUBSUMES, 101 HAS_INSTANCE (with `concept header`'s own), 55 PROVIDES_VALUES_FOR (7 of them a concept providing values for itself).
- After folding `word` and `concept header`: 27 SUBSUMES, 9 HAS_INSTANCE and 48 PROVIDES_VALUES_FOR between two different concepts, 84 lines in all. 28 concepts are joined only through a hub, so they have no line of their own once the hubs fold.
- Concepts with the most lines of one kind to other concepts: `concept header` HAS_INSTANCE 91, `word` SUBSUMES 61, `project` PROVIDES_VALUES_FOR 11, `physics document` SUBSUMES 5 and `ruling` PROVIDES_VALUES_FOR 5. Every other concept has 4 or fewer.
- Only three concepts are not under `word`: graperank, web of trust and ruling.
- The one-off batch that wrote the 237 stored edges was `graph batch` 8c0abf21-a2c4-43a5-a48e-7897ea6c9916. Its edge lists are in the main checkout's `tmp/concept-integration-edges/`.

## What this changes elsewhere

- **The Explorer PRD.** When the story is planned, the five decisions join Appendix A after D62, and §5.7 and §6 ("Join between two concepts", "Relationship type") gain the second picture. Nothing in the first version changes, and no built story reopens.
- **david.tapestry.ninja.** The 237 one-off edges are removed in a separate change, with the owner's yes. The three relationship type elements and their Set stay.
- **The graph operations (A10).** Possibly one new read that works out the three kinds of line, for the Explorer and for agents (decision 1). Engineering decides at the story's architecture.
- **Loom.** The build is roadmap-sized: a proposal for the owner to file once this brief is approved, placed beside A11.

## Left to the design round

The screens and their words come next, through the Explorer's own design process (round 4 of the canvas, or a design-guide section with its screens):

1. **Layout.** Where cards go so that vertical lines run down and horizontal lines run sideways with few crossings, at reading size and at "Fit all". Where the 28 concepts that are joined only through a hub stand. *(proposal: a band at the foot with their count.)*
2. **The folded card.** Its words, what selecting the count shows, and whether lines of one kind *arriving* at one concept fold by the same rule. None did on 2026-12-19.
3. **The words.** The two choice links, the folded card, the plain sentences, the legend and the accessible names, all into the words file.
4. **Keyboard order and accessible names** for cards, counts and lines, following B22 and B35.
5. **A graph with no lines** after folding, as a small tapestry may be: its nothing-to-show state.

## Approaches considered

The decisions above each weighed their options. In short: storing the lines (1a) was set aside for upkeep and silent drift, and the current picture with three line styles (2a) for clutter and repeated lines. Drawing every hub line (3a) was set aside as unreadable, and dropping the nearest-only rule (4) for doubling the lines without adding meaning.
