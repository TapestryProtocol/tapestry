# On the Sets tab, a dry run that went before the reader left still shows its already-gone toast on the page they went to

**Id:** 2026-12-21-sets-late-already-gone-toast
**Type:** bug
**Opened:** 2026-12-21 (Loom A12.15.c, story firmware-safety-switch #3, review round 13, finding 41; the behaviour predates the story)
**Status:** OPEN
**Done:** —

**What was seen.** Probe S-L: herding dogs' delete dry run goes at once and is held; the reader goes to dog's Overview; the dry run then answers already-gone, and CH140, "Nothing changed. herding dogs was already deleted.", shows on the Overview. Story 3's code and the code before it behave the same.
- The shared delete hook drops such an answer: "Once the page has gone, an answer moves no one: a delete's toast still shows where the reader is…; any other answer is dropped" (`ui/src/pages/explorer/useConfirmDelete.js`, header and `settle`). Story tapestry-explorer-change #7 kept a late *delete's* toast because the delete happened and the reader should learn of it; here only a dry run went.
- The Sets tab's `settle` (`ui/src/pages/explorer/SetsTable.jsx`) has no such check. ADR tapestry-explorer-change/0009 sets no rule for a late answer.

**Why it is not urgent:** it needs a dry run held across leaving the tab and an already-gone answer; the graph is unchanged and the toast is true.

**Fix shape:** `settle` returns once `!mounted.current` unless the answer is a delete's, as the hook does. The `mounted` ref exists since story 3. Add a Sets case on S-L's path.

**Pointer:** `engineering-team/reviews/firmware-safety-switch/3-explorer-switch-and-firmware-controls.md`, round 13, finding 41 and probe S-L.
