# The directory browser spec still expects Create New Tapestry to be an inert placeholder

**Id:** 2026-12-05-directory-spec-expects-inert-create-page
**Type:** cleanup
**Opened:** 2026-12-05 (tapestries #9, book tapestries-under-another-authors-concept)
**Status:** OPEN
**Done:** —

`tests/brainstorm/tapestries-nav-and-directory.spec.js` test "AC-5: Create New Tapestry is an inert placeholder" fails in Chromium against a build of `34cb704c6` and against the tapestries #9 build alike. Story #3 made `/tapestry/tapestries/new` a working form, and this test from story #1 was not updated. The spec's other five tests pass.

BIBLE §13's route tree has the same stale wording for `tapestries/new` ("inert placeholder; create/edit authoring deferred").

Fix shape: delete the test or re-aim it at story #3's page, and correct the route tree line.

**Pointer:** engineering-team/stories/tapestries/9-tapestries-under-another-authors-concept.test-plan.md, Verification
