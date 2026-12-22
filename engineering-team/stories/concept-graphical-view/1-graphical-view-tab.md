# Story 1: The tab "Graphical View" on a concept's page

**Status:** Done
**Approved:** David, 2026-12-21: "I approve all 3." (the story, the ADR and the test plan)
**Created:** 2026-12-22
**Type:** Feature

**Epic:** `concept-graphical-view` (#1), `engineering-team/epics/concept-graphical-view.md`

## Background

The owner's words, 2026-12-21:

- The tab: "Currently, when I am looking at a single concept […] I see 7 tabs […]. I would like to create an eighth tab:
  Graphical View. Eventually, this tab will replace the Pictures tab, but for now, we will keep the Pictures tab as it is."
- The layout: "I like that the nodes have different colors and different shapes and can be dragged around. […] I like the
  concept header to be slightly more prominent (larger) than other nodes. And I want its superset node to be immediately
  below it, and its validation node (usually the JSON Schema node) to be to its left. Then I want the set tree and elements
  to extend down from the superset node, and the property tree to extend to the left of the JSON Schema node."
- The node styles: "property nodes are rectangular. And Superset nodes are round, but slightly bigger than Set nodes. Let's
  give Set and Superset an almost-white background, with Superset closer to white than Set nodes."
- An element in two sets: "Keep one node" (lines that cross are fine).

## User-facing description

As the owner or an admin looking at one concept, I want a tab that draws the whole concept in an arrangement that never
changes, so that I can find my bearings at once and see its sets, its elements and its property tree together.

## Acceptance criteria

- [x] AC-1: A concept's page has an eighth tab, "Graphical View", after "Pictures". Its address,
      `/explorer/concept/{key}/graphical`, opens it directly and keeps the trail. The other seven tabs, "Pictures"
      included, do not change.
- [x] AC-2: The concept header is the largest node. Its superset is straight below it. Its JSON Schema node, the validation
      node, is straight to its left. These three places are the same for every concept. A concept with no JSON Schema node
      keeps the place, drawn empty and named "not set".
- [x] AC-3: Sets (IS_A_SUPERSET_OF) and elements (HAS_ELEMENT) extend down from the superset, each element under a set that
      holds it. The property tree (IS_A_PROPERTY_OF) extends left from the JSON Schema node. No two nodes overlap.
- [x] AC-4: Every node is drawn once. An element in several sets stands under the first, with a line from each of the
      others.
- [x] AC-5: Property nodes are rectangles. A superset is round and slightly larger than a set, which is round too. Both are
      almost white, the superset closer to white. Each kind has its own color or shape, and a key names each kind drawn.
- [x] AC-6: Every node can be dragged, and its lines follow. "Put back" returns every node to its place.
- [x] AC-7: Pressing a node opens the Explorer's preview panel on it, with "Open", and lights its lines. Pressing a line
      opens the preview of that relationship. The nodes are buttons that Tab reaches, each named by its name and its role.
- [x] AC-8: A concept that fits opens whole. A larger one opens at a readable size on the header, the superset and the JSON
      Schema node. "Zoom in", "Zoom out" and "Fit all" work, and so does dragging the ground.
- [x] AC-9: A concept with very many elements stays usable: each set draws up to 48 elements and the view up to 400, and
      each set that holds more says how many more, linking to the Sets tab on that set.
- [x] AC-10: While the concept reads, the card says so. A failed read of the core nodes, the sets or the properties shows
      the failure with "Try again". A failed read of the elements leaves the rest drawn and says so, with "Try again".

## Concepts touched

Read only. Each handle takes the instance's assistant key, resolved at runtime.

- `39998:<SBA>:concept-header`, `39998:<SBA>:superset`, `39998:<SBA>:set`, `39998:<SBA>:json-schema`,
  `39998:<SBA>:property`, `39998:<SBA>:primary-property`: the nodes drawn, by the roles the reads give them.

## Out of scope

- Any change to "Pictures", and replacing it.
- A concept header with no superset: its page has two tabs today, and still has.
- Changing the graph from this view, and saving where a reader drags a node.
- Whether each element passes its schemas. Elements shows that.
- The other four core nodes (the set of properties and the three graphs). Core nodes lists them.

## Open questions

- The tab's name is in the owner's capitals, "Graphical View". The Explorer's other names use sentence case ("Core nodes").
- Where the design guide's rules for pictures and the owner's words differ, this story follows his words. The product team
  still has to write the exception into the guide.

## Linked artifacts
- ADR: `engineering-team/decisions/concept-graphical-view/0001-a-concept-drawn-whole.md`
- Test plan: `engineering-team/stories/concept-graphical-view/1-graphical-view-tab.test-plan.md`
- Review: `engineering-team/reviews/concept-graphical-view/1-graphical-view-tab.md`
