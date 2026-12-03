# The stale `public/kg/` bundle, where its assets still resolve, publishes without asking the publish policy

**Id:** 2026-12-03-public-kg-bundle-ignores-publish-switch
**Type:** bug
**Opened:** 2026-12-03 (publish-switch #2 (Loom G6.7), story Out of scope)
**Status:** OPEN
**Done:** —

`public/kg/` is a committed, minified legacy control-panel build that the server still serves. It publishes events straight to relays and never asks `GET /api/publish-policy`, so the owner's switch (publish-switch #1/#2) does not reach it. Found in publish-switch #1's review. Fix shape: stop serving or delete the bundle (see also row 68, which found it calling a deleted route), or gate its publish path.

**Pointer:** engineering-team/stories/done/publish-switch/2-router-and-syncs-obey.md § Out of scope
