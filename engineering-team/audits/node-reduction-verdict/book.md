# Book of Work: Node reduction, can this word be reduced?

**Slug:** node-reduction-verdict
**Status:** Closed
**Opened:** 2026-12-21
**Closed:** 2026-12-25, at the owner's word ("Close the book")
**Gating:** Human-gated. The owner answers every gate.

## Intent anchor

- **Acceptance frame (no PRD).** This is step 2 of the owner's "Node reduction" tab. Step 1 is the closed book `node-reduction-checklist`; its `prd-seed.md` is this book's starting point. The owner's ask, 2026-12-21: "Let's plan step 2 of the Node reduction tab". He then agreed to five points about what *reduced* means, with one change, and to this step's scope: the two property tree rows, plus "can this word be reduced, and if not, why?". Completion is *judged* against the bullets below. Judged complete at the close, 2026-12-25 (audit § 1).

### Acceptance frame

*(Confirmed by the owner at story 1's Planning gate, 2026-12-21, with the last bullet added at his word.)*

- [x] "It has a property tree" and "Its property tree and it match" give real results, in place of step 1's placeholders.
  *Evidence:* story 1, AC3 and AC4; suite `check-reduction-readiness-verdict`.
- [x] The tab says whether the word can be reduced, in words, at the top.
  *Evidence:* story 1; X283. Seen on staging, production and david.tapestry.ninja.
- [x] When it can't, the tab shows each reason, and names the fields behind it.
  *Evidence:* story 1, AC2; the folds "Show details". Seen on staging and production.
- [x] That check changes nothing (story 1).
  *Evidence:* `graph check-reduction-readiness` is a read; RV14 and RA16.
- [x] A word that can be reduced gets its Atoms, value nodes and edges, and nothing is stripped from it (story 2).
  *Evidence:* Holland Lop on david.tapestry.ninja, 2026-12-23, read before and after (story 2, Evidence). The owner: "Holland Lop's atoms look right."
- [x] A word's page draws its Atoms, existing or proposed, beside the property tree of the one concept it is seen from (story 3; added with the story's approval, 2026-12-23).
  *Evidence:* the tab "Graphical View", seen on david.tapestry.ninja and staging at the close (audit § 5).
- [x] A word's Atoms can be created from that picture too, and the confirmation says they are made for all of the word's concepts (story 5; added with the story's approval, 2026-12-25).
  *Evidence:* "nostr.wine" on staging got the Atoms of both its concepts (story 5, Evidence), and the confirmation's sentence was read there at the close (audit § 5).

## Epics in this book
- `node-reduction-verdict` — the property tree rows and whether a word can be reduced, then creating its Atoms, value nodes and edges.

## Provenance
- **Mode:** Acceptance-frame
- **Confidence at close:** high. Every bullet is met, merged, and seen on two instances. Stories 2, 3 and 5 aren't on production, at the owner's word.

## Close artifacts *(filled by `/close-book`)*
- Build audit: `engineering-team/audits/node-reduction-verdict/audit.md`
- Product feedback: `engineering-team/audits/node-reduction-verdict/prd-seed.md`
