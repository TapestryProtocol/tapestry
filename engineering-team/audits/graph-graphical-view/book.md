# Book of Work: The Graphical View of a graph

**Slug:** graph-graphical-view
**Status:** Open
**Opened:** 2026-12-24
**Closed:** —
**Gating:** Human-gated. The owner answers every gate.

## Intent anchor

- **Acceptance frame (no PRD).** The owner's ask, 2026-12-24: a new choice, "Graphical View", beside "Concepts with their
  supersets" and "Concept headers only", with the feel of the existing Graphical View tabs and an arrangement that respects
  vertical and horizontal integrations. He asked for a mockup first and approved it the same day: "Yes, I like this
  arrangement. Proceed." The mockup is `approved-mockup.html` in this folder, a throwaway page and not product code.
  Completion is *judged* against the bullets below.

### Acceptance frame

*(Drafted from the owner's request. It restates story 1, which he approved on 2026-12-25; the frame itself was not put to him
word for word.)*

- [ ] A graph's Picture tab offers "Graphical View" beside the two pictures it has, and both of those stay.
- [ ] Concepts can be dragged, and the view can be zoomed and panned.
- [ ] The three kinds of line can be told apart at a glance.
- [ ] "Subsumes" and "has as an instance" run down, and "provides values for" runs left to right, wherever the graph allows.
- [ ] In a triangle, A stands upper left, B upper right, and the Cs spread out below both.

## Epics in this book
- `graph-graphical-view`: story 1, the view itself.

## Provenance
- **Mode:** Acceptance-frame
- **Confidence at close:** (set at close)

## Close artifacts *(filled by `/close-book`)*
- Build audit: `engineering-team/audits/graph-graphical-view/audit.md`
- Product feedback: `engineering-team/audits/graph-graphical-view/prd-seed.md`
