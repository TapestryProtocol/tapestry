# The seven-criterion cap on a story brief works against the rule that every string comes verbatim from the words file

**Id:** 2026-12-09-story-cap-fights-verbatim-strings
**Type:** meta
**Opened:** 2026-12-09 (product retro at the Story Decomposition gate, tapestry-explorer)
**Status:** OPEN
**Done:** —

**What was seen.** The Tapestry Explorer's words file binds every string by id, and the story-brief template caps a story at seven criteria. To keep a story at seven, its criteria grew into paragraphs that carry up to six quoted strings each, and the checks still split one story (old story 22 into stories 22 and 23). A criterion that holds six strings is hard to test as one item: a tester cannot tell which string failed.

**Fix shape.** Let a brief list the strings it introduces apart from its criteria, by id, and count criteria by behavior. One option: a "**Strings:**" field in `product-team/templates/story-brief.md`, checked by the Tester against the words file.

**Pointer:** `product-team/stories-queue.md` (Tapestry Explorer section, stories 1 to 6 show the pattern).
