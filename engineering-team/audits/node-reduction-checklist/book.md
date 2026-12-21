# Book of Work: Node reduction, the readiness checklist

**Slug:** node-reduction-checklist
**Status:** Closed
**Opened:** 2026-12-20
**Closed:** 2026-12-20, on the unmerged branch `feat/explorer-node-reduction-tab`, which is on this machine only, with no pull request (row `2026-12-21-node-reduction-close-awaits-staging` tracks the merge)

## Intent anchor

- **Acceptance frame (no PRD)** — the owner's ask, restated and confirmed at kickoff. Completion is *judged* against the bullets below. Judged complete at the close, 2026-12-20: story `node-reduction` #1 meets every bullet (`engineering-team/stories/done/node-reduction/1-readiness-checklist.md`; audit § 1).

### Acceptance frame

The owner's ask, 2026-12-20: "For now, let's build the above checklist and make it functional. Let's not do anything more than that yet."

- [x] A word's Advanced has a "Node reduction" tab, beside "Neo4j properties" and "Stored JSON".
  *Evidence:* the third tab (`ADVANCED_TABS`, X198[2], `AdvancedPage.jsx`), on a word only (a node that isn't a word has no tab row, RP12); tests AL1, AL2, AP3 and AP11.
- [x] The tab shows a checklist: whether the word's Tapestry JSON is in the Tapestry LMDB and fits its JSON Schemas; the list of JSON Schemas that have a validation thread to the word; and, for each JSON Schema, whether its Tapestry JSON exists, whether it is a usable JSON Schema, whether it fits its own JSON Schemas, and whether the word fits it.
  *Evidence:* story ACs 2 to 4, worked out by the read `graph check-reduction-readiness` and drawn by `NodeReductionTab.jsx`; tests CR1 to CR18, RX1 to RX10 and RP1 to RP15. Every row reads a JSON Schema from that node's Tapestry JSON, never its json tag (the owner's answers 3 and 8). "Fits its own JSON Schemas" goes one level deep (answer 4).
- [x] Each check shows its result, with a green checkmark when it passes.
  *Evidence:* story AC5 and ADR Decision 8. The "green checkmark" is the Explorer's emerald "Passes" mark, a pill with a filled circle; it is not a literal ✓. The owner was told this. A failing row shows the red "Fails" pill and a row that could not be checked the grey ring, each with a one-line reason. Tests RP4, RP6, RP8 and RP9.
- [x] The two property tree checks (whether a JSON Schema has a property tree, and whether the two match) stand as placeholders until the owner and Claude have discussed them.
  *Evidence:* rows 5 and 6 always read "Could not be checked" with X279, "Not checked yet. This check is still to be worked out." (ADR Decision 5); the read has no member for them. Tests RX8 and RP7.
- [x] Nothing more: no check of whether the node is already reduced, and no way to reduce it.
  *Evidence:* the read opens no write transaction and writes nothing to the store (CR14); every request the tab sends is a GET (RP1, RP3). Nothing else was built (audit § 4).

## Epics in this book
- `node-reduction` — the Node reduction tab; story 1, the readiness checklist.

## Provenance
- **Mode:** Acceptance-frame
- **Confidence at close:** medium. All five bullets are met in the code (audit § 1), held by 43 new tests and a scoped gate of 312 suites with 0 failures. Unverified: nobody has seen the tab in a browser, in Light or in Dark; it has never run against a real instance's graph; and the full gate has not run, so CI on the pull request will be its first full run. All three are owed at or after the merge (row `2026-12-21-node-reduction-close-awaits-staging`).

## Close artifacts *(filled by `/close-book`)*
- Build audit: `engineering-team/audits/node-reduction-checklist/audit.md`
- Product feedback: `engineering-team/audits/node-reduction-checklist/prd-seed.md`
