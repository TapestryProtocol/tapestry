# Loading a newer firmware file over an older install can count an outdated copy of a definition as an edit by hand

**Id:** 2026-12-29-weft-load-counts-list-copies
**Type:** bug
**Opened:** 2026-12-29 (story `graph-operations-first-slice` #138, review round 1, finding 7)
**Status:** OPEN
**Done:** —

**What was seen.** Since #138, an object property holds a copy of the full definitions of the properties under it. A concept installed
from a file before that holds their types alone. Load a newer version of that file, with one of those definitions changed, and
the merge takes the old list for the person's own change: `changesKept` is 1 though nobody edited anything, and the list stays as it was.
The reviewer ran it both ways: 1 with #138, 0 without. The Explorer's page for firmware files would then say that a node of yours was kept.

**Why it waits.** No firmware file in the repository has a field under another field, so nothing meets it today.

**Fix shape.** Leave `property.properties` out of the merge, and build it again from the properties under it.

**Pointer:** `src/firmware/v2/target.js` (`buildTarget`); `src/operations/catalog/lifecycle/_renew.js` (`merge`); `engineering-team/reviews/graph-operations-first-slice/138-the-primary-property-holds-its-fields-definitions.md`.
