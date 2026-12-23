# In the sets workspace, a list of more than 200 elements draws every row once the window narrows below 1024 px

**Id:** 2026-12-22-sets-narrowed-list-draws-all
**Type:** bug
**Opened:** 2026-12-22 (concept-sets-workspace #6, review round 3)
**Status:** OPEN
**Done:** —

**What was seen.** On the built page in Chromium, with a made-up concept of 446 elements. Past 200 rows the list should draw only the rows in view:

| Window | Rows drawn |
|---|---|
| opened at 1300 px | 9 |
| then narrowed to 800 px, after 2.5 seconds | **446** |
| opened at 800 px | 1 |

Staging's build does the same, so story 6 didn't cause it. On word, with 2,959 elements, it would draw them all, which may be slow. That wasn't measured.

**Where to look.** Under 1024 px the list changes from its own scroll box to the window's scroll while it is on the page: `<Virtuoso {...(narrow ? { useWindowScroll: true } : { customScrollParent: scroller })}>` (`ui/src/pages/explorer/SetsList.jsx:255-261`). A `key` that changes with `narrow` might be enough, so the list starts afresh. That is untried.

**Pointer:** `ui/src/pages/explorer/SetsList.jsx`; `engineering-team/decisions/concept-sets-workspace/0003-sets-workspace-tree-view.md`; `engineering-team/reviews/concept-sets-workspace/6-set-tags-hold-long-names.md` (Round 3)
