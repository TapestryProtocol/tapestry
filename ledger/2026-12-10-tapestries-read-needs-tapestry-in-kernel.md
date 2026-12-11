# graph list-tapestries finds no tapestry once firmwareUuid moves onto the installed-firmware reader, unless tapestry joins its kernel

**Id:** 2026-12-10-tapestries-read-needs-tapestry-in-kernel
**Type:** bug
**Opened:** 2026-12-10 (tapestry-explorer-read #3, review round 1, Non-blocking 6)
**Status:** DONE
**Done:** 2026-12-11 (tapestry-explorer-read #3, at the merge of staging): the owner ruled to add `tapestry` to the reader's table, `KERNEL.slugs` in `src/lib/installedFirmware.js`, which now holds seventeen slugs (ADR tapestry-explorer-read/0003, Amendment 3).

`graph list-tapestries` (`src/operations/catalog/graph/list-tapestries.js`) finds the firmware concept tapestry through `firmwareUuid('tapestry')` from `./_concepts`. With no such header it answers no rows and no refusal (ADR tapestry-explorer-read/0003 Decision 4).

A planned change moves `firmwareUuid` onto `src/lib/installedFirmware.js`'s `conceptAddress`, the installed-firmware reader of ADR `graph-operations-first-slice/0080`. Whoever makes that change starts from that reader. It answers a slug outside its kernel of 16 slugs only when the instance's installed-firmware list names the header, and `tapestry` is outside the kernel. On an instance with no installed list, `firmwareUuid('tapestry')` would then answer null. The read would return nothing, and every concept's Overview would read "No tapestry lists this concept." (X98), which is false there.

Today's tests guard it in part: `test/helpers/conceptPageGraph.js` seeds the header at `39998:<SBA>:tapestry` and writes no installed list, so the tests of `test/operations/graph/list-tapestries.test.js` that need the header fail under that change unless the seed writes a list: LT2 to LT5, LT7, LT9 (its cursors) and LT15. LT6 and LT8 expect no rows and pass either way.

Fix shape, for the author of that change: add `tapestry` to the kernel, or keep a path that finds the header on an instance with no installed list. Then close this row.

**Pointer:** `engineering-team/reviews/tapestry-explorer-read/3-one-concept-its-overview-elements-and-sets.md`, Non-blocking 6
