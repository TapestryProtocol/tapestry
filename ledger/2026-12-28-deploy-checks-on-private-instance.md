# The safe-to-merge check and the smoke test can't read a private instance, and staging is one

**Id:** 2026-12-28-deploy-checks-on-private-instance
**Type:** meta
**Opened:** 2026-12-28 (shipping story `concept-graphical-view` #2 to staging)
**Status:** OPEN
**Done:** —

**What was seen.** Staging answers only its owner and admins. `scripts/check-safe-to-merge.sh https://staging.brainstorm.world` got 401
`sign-in-required` three times and ended with exit 2, which means stop and ask the operator. The smoke test's Tier 1 poll, its pages and
its public APIs are closed the same way, and so is `/`, where Tier 3 reads the bundle's name. ADR `security-auth-exposure/0012` names
the script's need of a session as a consequence. `docs/SAFE_TO_MERGE.md`, `docs/SMOKE_TEST.md` and the cycle skills don't say it.

**What was done instead.** On the owner's word, the same status was read through their signed-in Chrome, right before the merge.
A request from a page of the instance (`fetch('/api/deploy-safety/status')`) was answered. The same address opened directly in the tab
was refused, though the browser was signed in.

**Fix shape.** Either the status says safe or unsafe to everyone, which is the owner's decision, or the script takes a session without
showing it on the command line or in its journal. A missing answer must stay "not safe". Then the three documents say how to run each
tier on a private instance. `/api/ready`, `/api/auth/status` and `/sign-in` stay open there (`ALWAYS_OPEN` in `src/lib/readAccess.js`).

**Pointer:** `scripts/check-safe-to-merge.sh`; `docs/SAFE_TO_MERGE.md`; `docs/SMOKE_TEST.md`; `.claude/skills/cycle-staging/SKILL.md`; `engineering-team/decisions/security-auth-exposure/0012-a-brain-is-private-and-every-door-asks-one-policy.md`.
