# Story 3: The Overview shows Node Status's results, and one line for all the checks

**Status:** Done
**Approved:** by the owner, 2026-12-25: "Approved. Proceed."
**Created:** 2026-12-25
**Type:** Feature

**Epic:** `graph-health-overview` (#3), `engineering-team/epics/graph-health-overview.md`
**Book:** `engineering-team/audits/graph-health-overview/book.md` (acceptance frame)
**Loom:** none

A string marked *(new words)* binds once the owner approves the story.

## Background

The whole graph's Overview has five rows, one for each check. Only "JSON Schemas and Property Trees" has a result (story #1). The other four say "Not built yet", but their results are now on the Node Status sub-tab (story #2). The owner's third step, 2026-12-24: "let's put the summary from the Node Status page onto the Overview page."

On 2026-12-24, david.tapestry.ninja's results were:

| Check | Mark | Result |
|---|---|---|
| Orphans | Fails | 28,038 nodes in no concept, 15 of them listed |
| Validation | Fails | 562 of 3,253 words don't validate |
| Uniqueness | Passes | all 31,309 nodes |
| JSON Schemas and Property Trees | Fails | 87 of 92 match |
| Reduction | none | 1 of 3,253 words |

## User-facing description

As the owner or an admin of an instance, I want the Health Audit's Overview to show every check's result and how many don't pass, so that one look tells me whether my graph is healthy and where to go when it isn't.

## Acceptance criteria

- [x] **AC1. The four rows.** With the whole graph in view, "Orphans", "Validation", "Uniqueness" and "Reduction" each show the mark and the sentence that Node Status shows. "Not built yet" is gone from them. Reduction carries no mark. The order of the five rows stays.

- [x] **AC2. The way to the problem.** Under a row's sentence stand links in the words of Node Status's buttons, each with its count, and each opening Node Status on those rows alone:
  - Orphans: "Orphans {n}"
  - Validation: "Don't validate {n}" and "Can't be checked {n}"
  - Uniqueness: "tapestryKey problems {n}"
  - Reduction: "Reduced {n}"

  A link with no rows to show is left out.

- [x] **AC3. The overall line.** Above the rows, one line sums up the checks that carry a mark. Reduction never counts.
  - "All {m} checks pass." *(new words)*
  - "{n} of {m} checks don't pass.", or "1 of {m} checks doesn't pass." *(new words)*, counting the rows marked "Fails".
  - "{n} couldn't be checked." *(new words)* follows, or stands alone when nothing fails, for rows marked "Could not be checked" or "Can't be checked" and for rows whose read failed.
  - A check with nothing to check, such as JSON Schemas in a graph with none, isn't counted in {m}.

- [x] **AC4. While it runs.** Each row shows its result as soon as it is in, without waiting for the others. Validation counts on, as on Node Status, with no mark until it is done. Until every check has ended, the overall line says "Checking…" *(new words)* and gives no count.

- [x] **AC5. When a read fails.** The rows that depend on it say so and offer "Try again", with no mark. The other rows keep their results. When validation stops partway, its row says how far it got, and "Try again" goes on from there.

- [x] **AC6. The same numbers.** On an unchanged graph, every mark, sentence and count agrees with the sub-tab it comes from.

- [x] **AC7. What stays.** The row "JSON Schemas and Property Trees", the database stats, the sub-tabs, and a tapestry's Overview don't change. The Overview only reads: it changes nothing and keeps no result.

## Concepts touched

None is changed. The rows come from Node Status's two reads, `graph list-node-status` and `graph check-validation`.

## Out of scope

- **A mark on the Health Audit tab itself,** so that a problem shows before the tab is opened.
- **The database stats,** and a tapestry's Overview and Node Status.
- **A concept for score cards.** The owner will do that later.

## Open questions

Each has a pick, which stands unless the owner says otherwise.

1. **Does validation run every time the Overview opens?** It is the slowest check on david.tapestry.ninja: about 7 seconds and 33 requests. On staging, all of Node Status took 4.6 seconds, and 15 on the first visit after a deploy (2026-12-25). *Pick: yes. The other rows don't wait for it, and nothing old is ever shown.*
2. **Do orphans that are tags, change entries, people or score cards make the check fail here too?** *Pick: yes, as the owner decided for Node Status. So the overall line can't say that all checks pass until those nodes belong to concepts.*
3. **Should the overall line carry a mark of its own?** *Pick: no. The rows' marks stand right under it.*

## Linked artifacts
- ADR: `engineering-team/decisions/graph-health-overview/0003-the-overview-runs-node-status-own-reader.md`
- Test plan: `engineering-team/stories/graph-health-overview/3-node-status-on-the-overview.test-plan.md`
- Review: `engineering-team/reviews/graph-health-overview/3-node-status-on-the-overview.md` (PASS)
