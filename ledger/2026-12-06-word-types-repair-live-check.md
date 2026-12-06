# Story graph-operations-first-slice #54's live check (`rules repair` of word types, then `update-node` on an app-made tapestry, on a running stack) never ran

**Id:** 2026-12-06-word-types-repair-live-check
**Type:** feature
**Opened:** 2026-12-06 (story graph-operations-first-slice #54, review round 1, non-blocking 4)
**Status:** OPEN
**Done:** —

**What's missing.** The test plan's live check for AC5, the owner's case, on Neo4j, nginx and the relay rather than the stack-free fake graph:
- a tapestry made in the app's "New tapestry", whose `word.wordTypes` the app writes as `["word"]`;
- `graph update-node` on its graph section, refused `invalid-fields` naming `wordTypes`;
- `rules repair --rule word-types-hold-concept-keys --scope <its key>`, which adds `graph` and `tapestry`;
- the same `update-node` call, now answered `updated`.

**Why it didn't run.** The session that built the story had no Docker, so no scratch stack. The stack-free suite runs these steps over the fake graph (`test/operations/rules/word-types-repair.test.js`, WR11), with the app's own `buildTapestryDraft` and a graph schema carrying the install's wordType conditionals, and passes. The review (round 1) passed WR11 and named this gap.

**Fix shape.** Either run the steps on a scratch stack (`scripts/scratch-stack.sh`), or let the owner's first real use stand for it once the change reaches a hosted Tapestry: on david.tapestry.ninja, `tapestry rules repair --rule word-types-hold-concept-keys --scope graph` should fix 39 nodes (47 keys) and leave 48 of firmware's and 1 of another author's (the story's Background), after which `graph update-node` can change the "firmware" tapestry's member list. Close this row with that run's answer.

**Pointer:** `engineering-team/stories/graph-operations-first-slice/54-repair-gives-nodes-their-word-types.test-plan.md` ("Live check"); review `engineering-team/reviews/graph-operations-first-slice/54-repair-gives-nodes-their-word-types.md`.
