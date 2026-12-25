# ADR 0003: The Overview runs Node Status's own reader, and counts with its module

**Status:** Accepted (by the owner, 2026-12-25: "Approved. Proceed.")
**Date:** 2026-12-25
**Story:** `engineering-team/stories/graph-health-overview/3-node-status-on-the-overview.md`

## Context

- **Node Status is built.** `useNodeStatus.js` reads `graph list-node-status`, then sends the words to `graph check-validation`, 100 a request and three requests at once. `statusOf` in `src/lib/explorerNodeStatus.js` turns the answers into the four checks (mark and sentence) and the table's choices (words and counts).
- **The Overview is ready for it.** ADR 0001 Decision 3 left room: `overviewOf` in `src/lib/explorerGraphHealth.js` gives the five rows, four of them "Not built yet".
- **The table's choice stands in the address,** so `/explorer/health-audit/node-status?choice=orphan` already opens the orphans alone. An address that asks for a choice that waits for validation keeps it (ADR 0002 Amendment 1).
- **The owner's picks,** approved with the story: validation runs each time the Overview opens, every orphan counts, and the overall line has no mark.
- **Running both reads at once slows neither.** Measured on staging on 2026-12-25, three times each: Node Status took 3.1 to 3.7 s alone and 3.3 to 3.4 s beside the JSON Schemas read, which took 0.3 to 0.4 s either way.

## Options considered

### Option A: the Overview uses `useNodeStatus` and `statusOf`
- For: one reader and one count for both tabs, so AC6 holds by construction. No server change.
- Against: the Overview receives every row and uses only the counts, and all of it is read again when Node Status opens.

### Option B: a new read that answers the four results alone
- For: one small answer.
- Against: checking every word takes seconds, so one request would hold until the end, with no progress to show (AC4). The counting rules would stand in two places.

### Option C: the two tabs share one kept result
- For: Node Status opens at once after the Overview.
- Against: it can show an old result. The owner chose a fresh read on every visit.

## Decision

We chose **Option A**.

### Decision 1: the reads

`HealthAuditOverview.jsx` calls `useJsonSchemas` and `useNodeStatus` side by side. Neither waits for the other. A 401 or a 403 from either goes to the page's gate. Leaving the tab starts no more requests, as on Node Status.

### Decision 2: the rows

`overviewOf({ schemas, nodes }, WORDS)` answers `{ line, rows }`, in place of `overviewOf(audit, WORDS)`.

- **What comes in.** `schemas` is `{ state, audit }`, with `auditOf`'s answer or null. `nodes` is `{ state, status, words }`: the first read's state, `statusOf`'s answer or null, and how far validation is (`checking`, `in` or `failed`).
- **What each row says of itself.** Each row gains `state`: `reading`, `failed`, `checking`, `stopped` or `in`. The component draws from that alone. Only Validation can be `checking` or `stopped`.
- **Mark and sentence** are `statusOf`'s own, unchanged.
- **Links** are `statusOf`'s choices, with their words and counts:

| Row | Choices |
|---|---|
| Orphans | `orphan` |
| Validation | `fails`, `unchecked` |
| Uniqueness | `key` |
| Reduction | `reduced` |

- **Validation's links wait until it is done.** After a stop there are none, since Node Status would check again and count differently.
- **Each link gains `part`,** the sub-tab it opens.

### Decision 3: the overall line

It counts Orphans, Validation, Uniqueness and JSON Schemas. Reduction never counts.

| A check | Counts as |
|---|---|
| marked "Passes" | passes |
| marked "Fails" | doesn't pass |
| marked "Could not be checked" | couldn't be checked |
| its read failed, or validation stopped partway | couldn't be checked |
| Validation, when the graph has too many words to list | couldn't be checked |
| Validation with no words, or JSON Schemas with none | not counted, in {m} either |

- While any check is `reading` or `checking`, the line is "Checking…" (X104).
- With "Try again" it says "Checking…" once more, until that read ends.
- To tell "too many words" from "no words", both without a mark, `statusOf`'s Validation check gains `short: true` for the first. Node Status doesn't draw it.

### Decision 4: the tab

- **The overall line** stands under the title "Overview". It is a status region, so a screen reader hears "Checking…" and then the result. Validation's counting is not announced.
- **While the nodes are read,** each of the four rows says "Reading the nodes of this graph…" (X85, HA52).
- **When that read fails,** each of the four rows says "The Explorer could not read the nodes of this graph." (X43, HA52) with "Try again". Any of the four buttons reads again for all four. Only the first is an alert, so a screen reader hears it once: `FailurePanel` gains `quiet`, which leaves the alert role out.
- **When validation stops,** its row keeps its count so far, and holds Node Status's own panel (HA54) with "Try again", which goes on from there.
- **The JSON Schemas row** and its own status region, and the database stats, stay as they are.
- A link is pushed, so Back returns to the Overview, which reads again.

### Decision 5: words

| Id | Where | Text | From |
|---|---|---|---|
| HA56 | the overall line: all pass · several don't · one doesn't · after either, or alone, those that couldn't be checked | "All {m} checks pass." · "{n} of {m} checks don't pass." · "1 of {m} checks doesn't pass." · "{n} couldn't be checked." | story |

Everything else is in the words file already. "Not built yet" (HA15) stays for the stats.

## Consequences

- **Enables:** one look says whether the graph is healthy. It completes the book's acceptance frame.
- **The Health Audit tab does more work as soon as it opens.** On david.tapestry.ninja, that is 33 more requests over about 7 s, each time the Overview opens.
- **Opening Node Status from the Overview checks every word again,** by the owner's choice.
- **"All 4 checks pass." can't show** on an instance with tags, people, change entries or score cards outside every concept, by the owner's choice.
- **Firmware reinstall required?** No. No server file changes.

## Implementation notes

- **Changed:** `src/lib/explorerGraphHealth.js` (`overviewOf`), `src/lib/explorerNodeStatus.js` (`short`), `src/lib/explorerWords.js` (HA56), `ui/src/pages/explorer/HealthAuditOverview.jsx`, `ui/src/pages/explorer/FailurePanel.jsx` (`quiet`), `ui/src/pages/explorer/explorer.css`.
- **Unchanged:** `useNodeStatus.js`, `useJsonSchemas.js`, `NodeStatus.jsx`, and every server file.
- **Product team's change, with the code:** HA56 in the words file, and the Overview in the design guide.
- **Tests that must change (Test Design):** `graph-health-overview-lib` and `graph-health-overview`, which pin four rows "Not built yet", `overviewOf`'s old shape and one read in all; `tapestry-explorer-picture` PP1a, which counts the Overview's reads; the words table in `graph-node-status-lib` if HA56 joins it.

## Out of scope

- A mark on the Health Audit tab itself, the database stats, a tapestry's Overview, and "Check again".
- The keyboard focus lost at "Try again": ledger row `2026-12-24-try-again-loses-keyboard-focus`.
