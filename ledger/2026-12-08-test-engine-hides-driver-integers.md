# The test graph engine hands back plain numbers where the real driver hands back Integer objects, so integer bugs pass stack-free and break live

**Id:** 2026-12-08-test-engine-hides-driver-integers
**Type:** meta
**Opened:** 2026-12-08 (firmware-from-file #1, review round 1)
**Status:** OPEN
**Done:** —

**The mismatch.**
- `test/helpers/cypherEngine.js` keeps every number as a JavaScript number and returns it plain, wherever it sits in a row.
- The real path, neo4j-driver then `toJS` in `src/lib/neo4j-driver.js:153`, converts an Integer only when it is a row's value or an element of a list that is.
- An Integer inside a map stays the driver's `{low, high}` object. That includes a map literal, a list comprehension of maps, or a node's properties spread by `toJS`. `JSON.stringify` then writes it as `{"high":0,"low":3}`.

**How it bit.** Export to file built its records from maps and passed every stack-free test. The review caught it on real Neo4j.

**The narrow fix already in.** `test/helpers/cypherGraphFake.js` now has an opt-in `driver: { integers: true }` switch that shapes rows as the real driver does. Only `file-contents.test.js` FC15 uses it.

**Fix shape (unchosen).**
- Turn the switch on for more suites, or by default, and see what else breaks.
- Or have `toJS` recurse into plain maps. That is a production change, and anything relying on raw Integers today would need checking.

**Pointer:** `test/helpers/cypherGraphFake.js` (`driverShaped`); `engineering-team/reviews/firmware-from-file/1-export-a-tapestry-to-a-file.md`
