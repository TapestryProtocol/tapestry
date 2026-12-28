# Build Audit: The whole graph's Overview and Node Status

**Book:** `engineering-team/audits/graph-health-overview/book.md`
**Date:** 2026-12-25
**Branch / commit range:** three merges to `staging`: TapestryProtocol/tapestry#637 (`674d94957`), #641 (`6c5d68ada`), #645 (`8cf0b85ba`)
**Provenance:** Acceptance-frame
**Confidence:** high. The work is merged, and was checked on both instances after it arrived there

> The as-built record. It proposes nothing.

## 1. What shipped

| Frame bullet | How it is met |
|---|---|
| The Overview shows the summary of "JSON Schemas and Property Trees", and alerts to its problems | A row with a mark, the sub-tab's sentence, and a link for each kind of problem that opens the sub-tab on those rows — `stories/graph-health-overview/1-json-schemas-on-the-overview.md` |
| The Node Status page is built | Four checks, "Orphans", "Validation", "Uniqueness" and "Reduction", over a table with a row for each word and each other orphan — `stories/graph-health-overview/2-node-status.md` |
| The Overview shows the summary of Node Status | Four more rows, and one line for all the checks, such as "3 of 4 checks don't pass." — `stories/graph-health-overview/3-node-status-on-the-overview.md` |

## 2. Epics & stories rolled up

### Epic: `graph-health-overview`
| Story | Delivered | Status | Review |
|---|---|---|---|
| #1 json-schemas-on-the-overview | The Overview, with one check's result | Done | `reviews/graph-health-overview/1-json-schemas-on-the-overview.md` (PASS, two rounds) |
| #2 node-status | The Node Status sub-tab and its two reads | Done | `reviews/graph-health-overview/2-node-status.md` (PASS, two rounds) |
| #3 node-status-on-the-overview | The other four rows and the overall line | Done | `reviews/graph-health-overview/3-node-status-on-the-overview.md` (PASS, with small fixes after it) |

The epic's folders are under `done/` since this close.

## 3. As-built inventory

- **User-facing:** `/explorer/health-audit` (Overview) and `/explorer/health-audit/node-status`, for the whole graph. With a tapestry in view both keep their placeholders. The commands `tapestry graph list-node-status` and `tapestry graph check-validation`.
- **Contracts:** new, `GET /api/tapestry/graph/list-node-status` and `GET /api/tapestry/graph/check-validation`, for the owner and admins. Both only read.
- **Screen code:** new, `src/lib/explorerGraphHealth.js`, `src/lib/explorerNodeStatus.js`, and `HealthAuditOverview.jsx`, `NodeStatus.jsx`, `useNodeStatus.js` and `useJsonSchemas.js` in `ui/src/pages/explorer/`. `FailurePanel` can be quiet, `Status` can take its own look, and a table with a panel says its count in one line.
- **Words and design:** HA37 to HA56, sections 5.26 and 5.27 of the words file, and both sub-tabs in the design guide.
- **Domain:** no concept definition changed. No firmware reinstall is needed.
- **Dependencies:** none added.

## 4. Deviations from intent

| # | Specified (anchor) | Built | Type | Rationale (source) | Product impact | Carry-forward |
|---|---|---|---|---|---|---|
| 1 | The mockup left score cards and other machine records out of the orphans | Every node that no concept reaches counts, whatever its kind | intentional-change | The owner's change when approving story 2, 2026-12-24 | "Orphans" fails on every instance, so the overall line can't say that all checks pass | A concept for score cards |
| 2 | The owner's outline: how many tapestryKeys there are of each kind | Not built | deferred | The kinds are not yet described formally (story 2, Out of scope) | none today | The two kinds of tapestryKey |
| 3 | The owner's outline: nodes not in their reduced state | A count with no mark. Whether a word is ready to be reduced is not said | deferred | It belongs on "Node Reduction" (story 2, Out of scope) | Reduction is never called a fault | Node Reduction |
| 4 | Story 2's limit of 50,000 nodes | 50,000 rows, whatever the graph's size | constraint-discovered | Staging and production hold about 4 million nodes (ADR 0002, approved 2026-12-24) | Node Status works on them | none |
| 5 | A concept's own tab and the whole graph's agree | The Overview says "Fails" where the concept's tab says "Could not be checked", for a JSON Schema that is missing or can't be used | intentional-change | The owner chose it on 2026-12-24 (ADR 0001 Amendment 1) | No concept of david.tapestry.ninja had this on that day | Row `2026-12-24-concept-tab-softer-on-unusable-schema` |

**Undocumented work:** none without a record. #641 also carried a fix to a test of the MCP server, HW8, that this book's gate had shown to be at fault: row `2026-12-25-hw8-write-on-leftover-connection`, and a line in OPERATIONS.md §15.

## 5. Quality state at close

- **Test gate over the closed tree:** `20261225T142253Z-21060-c106` on d4bb26451, PASS, 14823 passed, 0 failed, 665 skipped, 822/822 suites. Only this line has changed since.
- **At the last review:** `20261225T045517Z-18424-3796` on c857e21d4, PASS, 14737 passed, 0 failed, 665 skipped, 814/814 suites.
- **On the instances,** in a signed-in browser from outside, read-only, 2026-12-25:

| | staging | david.tapestry.ninja |
|---|---|---|
| Overall line | 3 of 4 checks don't pass. | 3 of 4 checks don't pass. |
| Orphans | 3,897,875, 15 listed | 28,038, 15 listed |
| Validation | 195 of 555 fail | 562 of 3,253 fail |
| Uniqueness | passes, 3,898,430 | passes, 31,309 |
| JSON Schemas | 4 of 47 match | 87 of 92 match |
| Reduction | 0 of 555 | 1 of 3,253 |
| All checks ended, first visit, then reload | 13.8 s, 4.1 s | 11.8 s, 5.2 s |

- **Not verified:** a real screen reader; production (tapestry.brainstorm.world), which doesn't have this work yet; `npm run test:playwright`, which covers none of it.
- **Known faults and debt:** the four rows in §6 that name a ledger row.
- **By design:** the Overview checks every word each time it opens, and Node Status checks them again, so neither shows an old result.

## 6. Carry-forward register

- [ ] *("Node Reduction" for the whole graph is done, book `graph-node-reduction`.)* The database stats, and all four sub-tabs for one tapestry (row `2026-12-22-health-audit-tab-holds-placeholder`)
- [ ] A concept for score cards (story 2, Out of scope; the owner will do it later)
- [ ] Which of tags, change entries and people should belong to concepts, without which "Orphans" can't pass (ADR 0003, Consequences)
- [ ] Mend what the checks find: on david.tapestry.ninja 562 words that don't validate and 15 listed orphans (story 2, Out of scope)
- [ ] How many tapestryKeys are arbitrary-valued and how many social-valued, once the kinds are described formally (story 2, Out of scope)
- [ ] A mark on the Health Audit tab itself, so that a problem shows before it is opened (stories 1 and 3, Out of scope)
- [ ] A concept's own tab brought into line with the Overview (row `2026-12-24-concept-tab-softer-on-unusable-schema`)
- [ ] The keyboard's place, lost at "Try again" (row `2026-12-24-try-again-loses-keyboard-focus`)
- [ ] Validation's cost on a very large graph (row `2026-12-25-validation-recounts-every-row`)

## 7. Process findings (harness)

| Finding | Source | Terminal state |
|---|---|---|
| Story 2's test plan left out the loops sweep's list (SW24), as in three earlier stories, and it cost a full gate run | Review 2, harness friction 1 | OPEN.md row `2026-12-20-loops-sweep-unnamed-in-harness`, occurrence added |
| A full gate failed on HW8, a test of another area, only under load | Review 2, gates | OPEN.md row `2026-12-25-hw8-write-on-leftover-connection`, DONE, fixed at its root |
| The owner approved ADR 0001 on a reason that was untrue in two of its three cases. An independent reader found it, and the choice was put to the owner again | Review 1, finding 1 | declined: the review is the step meant to catch this, and it did. CJ11 now states where the two tabs differ |
| In each of the three stories, an independent reader of the diff found faults that its author had not | Reviews 1 to 3 | declined: `workflows/5-review.md` already offers an independent check, and one book is too little to make it a rule |

`scripts/harness-stats.sh` at this close: 541 reviews decided, a 2 % kick-back rate, 111 books closed and 19 open, this one counted as closed.
