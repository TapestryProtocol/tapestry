# The graph-health-audit book closed on its unmerged branch, with two checks owed after the merge

**Id:** 2026-12-24-json-schemas-audit-close-awaits-staging
**Type:** cleanup
**Opened:** 2026-12-24 (book close `graph-health-audit`)
**Status:** DONE
**Done:** 2026-12-25. The epic's folders moved under `done/`, in the close of the book `graph-health-overview`.

Story `graph-health-audit` #1 and the book's close are on `claude/youthful-cori-vtauec`, and reach `staging` in one pull request.

After the merge:
- **On staging:** open the whole graph's Health Audit, "JSON Schemas and Property Trees", signed in as an admin. Its counts should be right for that graph. Time the first visit after a restart and a later one: the read has never run inside an instance.
- **On david.tapestry.ninja, once it has this code:** on 2026-12-24 it was "87 of 92 JSON Schemas match their property trees.", 2 differ and 3 have no section. The graph may have moved since; read what differs before calling it a fault.
- **Retire the epic:** move its story, ADR and review folders under `done/`, unless a suite reads them by path.

**Progress (2026-12-24):** merged into `staging` as TapestryProtocol/tapestry#631 (`88f3e51ee`), and deployed. The owner opened the tab on both instances, and it works inside each.
- **Staging:** 3 of 46 JSON Schemas match. 40 have no property nodes and 3 have no fields to look for. The firmware installer (`src/firmware/install.js`) was read, not run: it makes no property node for a JSON Schema's fields, which would explain the 40.
- **david.tapestry.ninja:** 87 of 92, 2 and 3, as on 2026-12-24 before the merge.
- **The time a visit takes,** measured 2026-12-24 in a signed-in browser from outside, to the summary line: staging 2.6 s, then 1.6 s on reload (47 JSON Schemas by then, 4 matching); david.tapestry.ninja 4.0 s, then 2.1 s. Neither instance had just restarted, so a first visit after a restart is still not measured.
- **A first visit after a deploy,** 2026-12-25, with the finished Overview: the JSON Schemas row was in after 4.2 s on staging and 5.7 s on david.tapestry.ninja.

**Pointer:** `engineering-team/audits/graph-health-audit/audit.md` § 5
