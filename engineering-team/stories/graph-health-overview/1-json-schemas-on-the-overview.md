# Story 1: The whole graph's Overview shows the JSON Schemas result

**Status:** Done
**Approved:** by the owner, 2026-12-24: "Story approved. Proceed."
**Created:** 2026-12-24
**Type:** Feature

**Epic:** `graph-health-overview` (#1), `engineering-team/epics/graph-health-overview.md`
**Book:** `engineering-team/audits/graph-health-overview/book.md` (acceptance frame)
**Loom:** none

A string marked *(new words)* binds: the owner approved it with the story.

## Background

The Overview of the whole graph's Health Audit is a placeholder: it lists in words what it will show one day. The sub-tab beside it, "JSON Schemas and Property Trees", is built (story `graph-health-audit` #1). The owner opened that sub-tab on both instances on 2026-12-24:

| Instance | Match | The rest |
|---|---|---|
| staging.brainstorm.world | 3 of 46 | 40 have no property nodes, 3 have no fields to look for |
| david.tapestry.ninja | 87 of 92 | 2 have no property nodes, 3 have no fields to look for |

The owner settled this on 2026-12-24:

1. The Overview gets this sub-tab's summary first. Node Status is built next, and then its summary joins the Overview.
2. The five concepts with problems on david.tapestry.ninja stay as they are for now: "it may be useful to keep them just to ensure we are alerted to them as intended on the overview page."
3. What each row shows, below: "Looks right."

## User-facing description

As the owner or an admin of an instance, I want the Health Audit's Overview to tell me whether the graph's JSON Schemas match their property trees, so that I am alerted to a problem without opening each sub-tab.

## Acceptance criteria

- [x] **AC1. Five rows.** With the whole graph in view, the Overview shows the audit's five checks as rows, in this order: "Orphans", "Validation", "Uniqueness", "JSON Schemas and Property Trees", "Reduction". They look like the rows on a concept's own Health Audit tab. They take the place of the sentence that the audit is not built, and of the list of planned checks.

- [x] **AC2. The rows not built.** "Orphans", "Validation", "Uniqueness" and "Reduction" say "Not built yet" and carry no mark.

- [x] **AC3. The result.** The row "JSON Schemas and Property Trees" shows the same sentence as its sub-tab, "{n} of {m} JSON Schemas match their property trees.", and one mark:
  - "Fails" when any result of any JSON Schema fails, or any concept has more than one.
  - "Could not be checked" when nothing fails and some JSON Schema's property tree is too large or can't be read. *(These two were corrected with the ADR, Decision 2, which the owner approved on 2026-12-24.)*
  - "Passes" when every JSON Schema matches and no concept has more than one.
  - With no JSON Schema in the graph, it says "This graph has no JSON Schemas." *(new words)* and carries no mark.
  - A concept with no JSON Schema changes no mark, and is not mentioned here.

- [x] **AC4. The problems.** Under the sentence stands each kind of problem the graph has, with its count, in the words of the sub-tab's buttons: "Differ {n}", "No section {n}", "Can't be compared {n}", "More than one on a concept {n}". A kind with none is left out. Each is a link that opens the sub-tab showing those rows alone. A further link, "Open the full table" *(new words)*, opens it with no filter, also when everything matches.

- [x] **AC5. The same numbers.** On an unchanged graph, the mark, the sentence and every count agree with what the sub-tab shows.

- [x] **AC6. Reading and failing.** While the result is read, the row says so and shows no mark and no count. When the read fails, it says so and offers "Try again", with no mark and no count. The rest of the Overview shows in both cases.

- [x] **AC7. The stats.** Below the rows, the planned database stats stay listed, under "Database stats" *(new words)* and "Not built yet".

- [x] **AC8. What stays.** With one tapestry in view, the Overview shows its placeholder as today. The other sub-tabs don't change. The Overview only reads: it changes nothing and keeps no result.

## Concepts touched

Read only, through the sub-tab's own read. Each handle takes the instance's assistant key, resolved at runtime.

- `39998:<SBA>:concept-header`, `39998:<SBA>:json-schema`, `39998:<SBA>:primary-property`, `39998:<SBA>:property`

## Out of scope

- **Node Status,** its design, and its summary on the Overview: this book's next two stories.
- **An overall line,** such as "1 of 2 checks doesn't pass." It comes with Node Status, when there is more than one result.
- **A mark or a count on the Health Audit tab itself,** so that a problem shows before the tab is opened.
- **A tapestry's Overview, the four other checks and the database stats.**
- **Mending the five concepts, and the property trees that a firmware install leaves out.** The owner set both aside on 2026-12-24: the way firmware is installed today will be replaced.
- **"Check again".** Opening the Overview again checks again.

## Open questions

Each has a pick, which stands unless the owner says otherwise.

1. **Does the planned text for the four other checks go?** It explains what each will check, and the rows say only "Not built yet". *Pick: yes, on the whole graph. The text stays in the words file and on a tapestry's Overview, and each check gets its own words when it is built.*
2. **The Overview takes as long to read as the sub-tab, and reads it all again when the sub-tab opens.** About 2 seconds over 94 concepts, measured from outside the instance. *(Measured in the browser on 2026-12-24: 4.0 s on a first visit, 2.1 s on a reload.)* *Pick: accept that, so neither shows an old result.*

## Linked artifacts
- ADR: `engineering-team/decisions/graph-health-overview/0001-the-overview-counts-with-the-sub-tabs-own-module.md`
- Test plan: `engineering-team/stories/graph-health-overview/1-json-schemas-on-the-overview.test-plan.md`
- Review: `engineering-team/reviews/graph-health-overview/1-json-schemas-on-the-overview.md`
