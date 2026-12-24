# ADR 0001: The Overview reads what its sub-tab reads, and counts with its module

**Status:** Accepted (by the owner, 2026-12-24: "Design approved. Proceed.")
**Date:** 2026-12-24
**Story:** `engineering-team/stories/graph-health-overview/1-json-schemas-on-the-overview.md`

## Context

- **The sub-tab is built.** `JsonSchemasAudit.jsx` follows `graph check-json-schemas` to its last page. `auditOf` in `src/lib/explorerJsonSchemas.js` turns the concepts into the summary, the choices with their counts, and the rows. The table's choice stands in the address, so `/explorer/health-audit/json-schemas?choice=differs` already opens the rows that differ.
- **The Overview is a placeholder,** `HealthAuditPart part="overview"` in `HealthAuditPage.jsx`, for the whole graph and for a tapestry alike.
- **The look exists.** A concept's own Health Audit tab draws a mark, a label and its sentences for each check (`ConceptHealthAudit.jsx`, the CSS classes `explorer-health-rows` and `explorer-health-entry`).
- **The story's rule for the mark disagrees with a concept's own tab.** AC3 says "Could not be checked" when the only problem is a JSON Schema that can't be compared. In `judgeSchemas`, most of those can't be compared because an earlier result failed: nothing in the Tapestry LMDB, a JSON Schema that can't be used, or no primary property. The concept's own tab says "Fails" for each of them, and so does a mark in the table's row. Only a property tree that is too large or that can't be read is truly unchecked. See Decision 2.

## Options considered

### Option A: the browser reads the same pages and counts with `auditOf`
- For: one count for both, so AC5 holds by construction. No server change.
- Against: the Overview sends each page's rows to use only their counts. The owner's graph is two pages.

### Option B: a new read that answers the counts alone
- For: a small answer.
- Against: the server judges every JSON Schema all the same, so it saves little time. The counting rules, now in one browser module, would stand in two places.

### Option C: the Overview and the sub-tab share one kept result
- For: the sub-tab opens at once after the Overview.
- Against: it can show an old result. The owner accepted a fresh read on each visit (story, open question 2).

## Decision

We chose **Option A**.

### Decision 1: one read, one count

The Overview sends the sub-tab's own read, with the same path and query, through `useReadAll`, and passes every page to `auditOf`. Both take them from one place, a small hook, `useJsonSchemas(onReadStatus)`, so they can't drift apart. A 401 or a 403 goes to the page's gate.

### Decision 2: the mark, which corrects AC3

`auditOf` gains `mark`, for the whole graph:

| Mark | When |
|---|---|
| "Fails" | any row has a result that fails (JSON Schema, Primary property or Match), or its concept has more than one JSON Schema |
| "Could not be checked" | nothing fails, and some row's Match could not be checked: a property tree that is too large or can't be read |
| "Passes" | every row matches, and no concept has more than one |
| none | there is no row |

This is stricter than the story, which had "Could not be checked" for every JSON Schema that can't be compared. With the story's rule the Overview would say "Could not be checked" of a graph whose one fault a concept's own tab calls "Fails". The counts and their words don't change: such a JSON Schema still counts under "Can't be compared".

### Decision 3: the rows

A new pure module, `src/lib/explorerGraphHealth.js`, exports `overviewOf(audit, WORDS)`. It gives five rows in the story's order, each `{ id, label, mark, line, links }`. `audit` is `auditOf`'s answer, or null while there is none.

- A check not built has no mark, the line "Not built yet" (HA15) and no links.
- The JSON Schemas row has the summary (HA26), or HA37 with no row at all. Its links are one for each problem choice with a count, in the sub-tab's order and words (HA27), each with `choice`, then HA38 with none.
- Node Status's story adds its result here, and the overall line.

### Decision 4: the tab

A new component, `HealthAuditOverview.jsx`, draws the title "Overview", the rows and the stats, with the concept tab's classes.

- The route's index element shows it for the whole graph, and `HealthAuditPart part="overview"` with a tapestry in view, as `HealthAuditJsonSchemas` does.
- **While reading,** the JSON Schemas row says "Reading the JSON Schemas of this graph…" (X85, HA36). **On failure** it holds the failure panel, "The Explorer could not read the JSON Schemas of this graph." (X43) with "Try again". Neither shows a mark, a count or a link.
- The links are plain links to `healthAuditPath(null, 'json-schemas')`, with `?choice=` for a problem. They are pushed, so Back returns to the Overview.
- **The stats** follow the rows: HA39, "Not built yet", and HA7's list.

### Decision 5: words

| Id | Where | Text | From |
|---|---|---|---|
| HA37 | the row's sentence with no JSON Schema | "This graph has no JSON Schemas." | story |
| HA38 | the row's last link | "Open the full table" | story |
| HA39 | over the stats | "Database stats" | story |

The rows' names are HA14's "Orphans", "Validation", "Uniqueness" and "Reduction", and HA2's "JSON Schemas and Property Trees". HA1 and HA3 to HA6 stay for a tapestry's Overview.

## Consequences

- **Enables:** Node Status's summary is one more row's result.
- **The Health Audit tab now reads as soon as it opens,** since it opens on the Overview. That is about 2 seconds for 94 concepts, measured from outside the instance, with the rest of the page in view meanwhile. On the first visit after a restart it also holds the server for about 0.3 s a page, as the sub-tab does.
- **It reads again when the sub-tab opens,** by the owner's choice.
- **With no JSON Schema at all,** the sub-tab still says "0 of 0 JSON Schemas match their property trees." Story AC8 leaves the sub-tabs as they are.
- **Firmware reinstall required?** No. No server file changes.

## Implementation notes

- **New:** `src/lib/explorerGraphHealth.js`, with its alias in `ui/vite.config.js`; `ui/src/pages/explorer/HealthAuditOverview.jsx`; `ui/src/pages/explorer/useJsonSchemas.js`.
- **Changed:** `explorerJsonSchemas.js` (`mark`), `JsonSchemasAudit.jsx` (the hook), `HealthAuditPage.jsx` and `explorerRoutes.jsx` (the index element), `explorerWords.js` (HA37 to HA39), `explorer.css`.
- **Product team's change, with the code:** HA37 to HA39 in the words file, and the Overview in the design guide.
- **Tests that must change (Test Design):** `tapestry-explorer-picture` PP1a, which expects the Overview's plan and one read in all; any suite that pins `auditOf`'s exact members.

## Out of scope

- The other checks, Node Status, an overall line, the stats themselves, a tapestry's Overview, and "Check again".
