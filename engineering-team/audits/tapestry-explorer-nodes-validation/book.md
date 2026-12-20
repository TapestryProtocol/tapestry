# Book of Work: Tapestry Explorer, a validation column on the Nodes tab

**Slug:** tapestry-explorer-nodes-validation
**Status:** Closed
**Opened:** 2026-12-19
**Closed:** 2026-12-20, on the unmerged branch `feat/explorer-nodes-validation` (row `2026-12-20-nodes-validation-close-awaits-staging` tracks the merge)

## Intent anchor

**Acceptance frame (no PRD).** The owner's ask, 2026-12-19, restated and confirmed in conversation. The Explorer's PRD (`product-team/prd/tapestry-explorer.md`) does not hold it; its rules on marks still bind. Completion is *judged* against the bullets below. Judged complete at the close, 2026-12-20: every bullet was met by story `tapestry-explorer-validation` #1 (audit § 1).

### Acceptance frame

- [x] On the whole graph's Nodes tab, each word shows whether it passes its validation nodes (today, the JSON Schemas of its concepts), with the first reason when it does not. A node that is not a word shows nothing, since it has nothing to check yet.
- [x] The words of the page in view are checked on every visit, with nothing to press, and no result is kept between visits.
- [x] A "Check every word" button checks every word in the graph, shows its progress, then gives counts of each mark and lets the reader list only the words that fail, or sort them first.
- [x] The Explorer still only reads.

## Epics in this book

- `tapestry-explorer-validation`: validation across the graph, starting with the Nodes tab's column.

## Provenance

- **Mode:** Acceptance-frame
- **Confidence at close:** medium. All four bullets are met in the code (audit § 1), held by the suites and four review rounds. Unverified: the Light and Dark look by eye (story criterion 5), the check figures on david.tapestry.ninja, and the staging timing. All three are owed at or after the merge.

## Close artifacts *(filled by `/close-book`)*

- Build audit: `engineering-team/audits/tapestry-explorer-nodes-validation/audit.md`
- Product feedback: `engineering-team/audits/tapestry-explorer-nodes-validation/prd-seed.md`
