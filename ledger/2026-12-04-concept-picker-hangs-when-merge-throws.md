# The Tapestries concept picker shows "Loading concepts…" forever when building its options throws

**Id:** 2026-12-04-concept-picker-hangs-when-merge-throws
**Type:** bug
**Opened:** 2026-12-04 (tapestries #8 review, book graph-only-concepts-in-tapestries)
**Status:** OPEN
**Done:** —

`ui/src/pages/tapestries/useConceptOptions.js:28–47` awaits both loads and then calls `mergeConceptOptions` with no `try / finally`; the hook it replaced had one. The merge's sort calls `a.name.localeCompare` (`ui/src/pages/tapestries/conceptOptions.mjs:86`), and a header whose `conceptHeader.oNames.singular` is a truthy non-string (a number, an object) gives a non-string name, so the sort throws, `setConceptsLoading(false)` is never reached, and no error is shown. Before story #8 the same data showed an error message. Reproduced 2026-12-04 with three headers, one named `7`: `a.name.localeCompare is not a function`. Only the instance's own concept data can trigger it.

Fix shape: wrap the merge in `try / catch / finally` as the old hook did (error shown, loading cleared), or make the option's name a string in `optionFromHeader`; add a unit test with a non-string `oNames.singular`.

**Pointer:** engineering-team/reviews/done/tapestries/8-graph-only-concepts-in-tapestries.md, non-blocking 1
