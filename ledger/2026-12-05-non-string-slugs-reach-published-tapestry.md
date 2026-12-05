# A concept whose slug fields are not strings can be picked, and the tapestry is published with `[object Object]` in it

**Id:** 2026-12-05-non-string-slugs-reach-published-tapestry
**Type:** bug
**Opened:** 2026-12-05 (review of the concept-picker hang hotfix, commit `84738aaad`)
**Status:** OPEN
**Done:** —

`ui/src/pages/tapestries/conceptOptions.mjs` passes `word.slug` and `conceptHeader.oSlugs.singular` through as they are. With a non-string there, a create (mocked publish) produced a node `slug: {"x":1}` and an import `39999:<TA>:[object Object]-concept-graph`. Non-string naming fields likewise put `[object object]` into the option's search text. Only malformed concept data in the instance's own graph or relay triggers it. Not introduced by the hotfix, which made the same kind of fix for the name only.

Fix shape: coerce the slug fields as the name now is (a non-string falls through to the d-tag), keep only strings in the search text, and extend test P12 to cover them.

**Pointer:** engineering-team/reviews/tapestries/concept-picker-hang-hotfix-2026-12-05.md, non-blocking 4
