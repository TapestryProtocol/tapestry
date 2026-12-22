# Source-only tests and stateless stand-ins couldn't see a parent unmount a component mid-action

**Id:** 2026-11-29-stateless-stand-ins-miss-ui-races
**Type:** meta
**Opened:** 2026-11-29 (owner-assistant #3, Loom G5.9.c, review rounds 2 to 4)
**Status:** OPEN
**Done:** —

Three review rounds in a row found the activate page showing the placeholder after a press. The tests passed each time:
- a source-only test of the component couldn't see its parent unmount it;
- a render test whose context stand-in held no state couldn't show a refresh;
- a publish stand-in that neither announced nor waited couldn't show a refresh that started mid-press, which round 2's review had already named as the cause.

The fix came only once the stand-ins held state as the real contexts do (`env.React.useState`, test/owner-assistant-score-surfaces.test.js `livePage`).

Fix shape:
- when a review gives a causal chain, the test plan's row names each link and the stand-in that carries it;
- `test/helpers/jsxRender.js` offers a stateful context stand-in, so the next suite doesn't hand-roll one;
- Phase 3 asks for an in-flight behaviour check for any press that publishes.

**Pointer:** engineering-team/reviews/owner-assistant/3-move-the-owners-scores-and-treasure-map-to-their-own-tapestry-assistant.md, rounds 2 to 4, § Harness friction

**Recurred 2026-12-22 (book `firmware-safety-switch`, audit § 7 F2), in the Explorer's page suites.** Three times across two stories:
- Story firmware-safety-switch #3, round 1, probe E: the render harness sets refs and never clears them on unmount, so no case could see focus sent to a control that had gone.
- The same story, round 2: the page suites' safety stand-in made `recheck` a spy that never moved the switch, so finding 15 passed every case.
- Story firmware-safety-switch #4, round 2: a remount can't be seen, since every commit gives the tree new nodes. RF2b pins the structure that prevents one (a word's title controls stay in one group), not the focus itself. A fix round's first version remounted "Delete {name}…" when the restore control came; it was caught by reading the fix, not by a case.
