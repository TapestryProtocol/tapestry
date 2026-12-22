# The test plan's reason for SS17's stand-in toast is wrong for the Sets suite, which does serve changes on the tab

**Id:** 2026-12-21-sets-stand-in-toast-reason
**Type:** docs
**Opened:** 2026-12-21 (Loom A12.15.c, story firmware-safety-switch #3, review round 13, finding 39)
**Status:** OPEN
**Done:** —

**What was seen.** The test plan's round 12 section (`engineering-team/stories/firmware-safety-switch/3-explorer-switch-and-firmware-controls.test-plan.md`, "Cases from the review (round 12)") says the toast in RS15, DS13 and SS17 is a stand-in because "none of the three suites serves a second change on the page". The Sets suite does: create-set, link-set and unlink-set (`test/tapestry-explorer-sets-change.test.js`, `kindOf`).
- The reviewer's probe S-R: while herding dogs' press waits, "New set" makes a set and closes the waiting card first (`SetsTable.jsx`, the CH10 handler), so no dry run goes and CH106 stays. "Change where…", another row's press and a rename (which remounts the tab) also close or replace the waiting card first.
- So on the Sets tab, SS17's stand-in stands for no change the Explorer offers there today. It still pins `keepToast` on the Sets tab's dry run, so the rule stays one rule.
- On the concept page and a word's page the stand-in has real counterparts (a change on set's Elements tab; a relationship change on a word's Relationships tab).

**Fix shape:** reword the plan's sentence: the Sets suite serves changes on the tab, but each closes the waiting card first; SS17's toast keeps the Sets tab under the same rule for a change that cannot show today while such a press waits. Docs only; no behaviour changes.

**Pointer:** `engineering-team/reviews/firmware-safety-switch/3-explorer-switch-and-firmware-controls.md`, round 13, finding 39 and probe S-R.
