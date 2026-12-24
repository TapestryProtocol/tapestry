# The graph-health-audit book closed on its unmerged branch, with two checks owed after the merge

**Id:** 2026-12-24-json-schemas-audit-close-awaits-staging
**Type:** cleanup
**Opened:** 2026-12-24 (book close `graph-health-audit`)
**Status:** OPEN
**Done:** —

Story `graph-health-audit` #1 and the book's close are on `claude/youthful-cori-vtauec`, and reach `staging` in one pull request.

After the merge:
- **On staging:** open the whole graph's Health Audit, "JSON Schemas and Property Trees", signed in as an admin. Its counts should be right for that graph. Time the first visit after a restart and a later one: the read has never run inside an instance.
- **On david.tapestry.ninja, once it has this code:** on 2026-12-24 it was "87 of 92 JSON Schemas match their property trees.", 2 differ and 3 have no section. The graph may have moved since; read what differs before calling it a fault.
- **Retire the epic:** move its story, ADR and review folders under `done/`, unless a suite reads them by path.

**Pointer:** `engineering-team/audits/graph-health-audit/audit.md` § 5
