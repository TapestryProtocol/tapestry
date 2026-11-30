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
