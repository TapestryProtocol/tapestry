# The main checkout's `node_modules` has no `micromark`, so eight `operations/export/*` suites fail there and in every worktree linked to it, and each review re-attributes them by hand

**Id:** 2026-12-03-main-checkout-lacks-micromark
**Type:** meta
**Opened:** 2026-12-03 (book close `brains-launcher`, retro §7; seen in story 2's review, 2026-12-02)
**Status:** OPEN
**Done:** —

**What was seen.**
- `package.json:79` has declared `"micromark": "4.0.2"` since `26712dede` (2026-11-20, export-nostr,
  graph-operations-first-slice #34). The main checkout's `node_modules` has no `micromark` folder: it was never
  reinstalled after that commit.
- Agent worktrees link `node_modules` to the main checkout's (OPEN.md row
  `2026-11-16-route-walk-needs-node-modules`), so they inherit the gap. In `brains-launcher` story 2's review the root
  gate failed the eight `operations/export/*` suites on `Cannot find module 'micromark'`, on a diff that touched only
  `deploy/launcher/`. The reviewer had to show by hand that none of the failing suites reached the diff.
- CI is unaffected: `test.yml` runs `npm ci`.

**Why it matters.** It adds eight suites to the set every local gate reader must discount, and a Direction-mode Gate 4
reads the same gate. A failure that every reader is trained to ignore hides the next real one.

**Fix shape.**
1. Now: `npm ci` (or `npm install`) in the main checkout, at a moment no co-tenant session is running tests from it.
2. Durable: `npm run gate:status`, or the gate's preflight, compares `package-lock.json`'s top-level packages with what
   `node_modules` holds and names the missing ones before the run, so a stale install reads as "environment: reinstall",
   not as eight failing suites.

**Pointer:** `engineering-team/reviews/done/brains-launcher/2-keep-the-publish-setting.md` § round 1 "Harness friction"
2; `engineering-team/audits/brains-launcher/audit.md` §7.
