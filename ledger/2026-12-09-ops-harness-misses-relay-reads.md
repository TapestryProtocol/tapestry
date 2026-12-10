# The operations harness's spy cannot see a relay read, so a read's "no relay read" check passes by default

**Id:** 2026-12-09-ops-harness-misses-relay-reads
**Type:** cleanup
**Opened:** 2026-12-09 (tapestry-explorer-read #1, Test Design)
**Status:** OPEN
**Done:** —

`test/helpers/operationsHarness.js` records publishes and graph writes when a suite sets `spec.spy`, and nothing that reads a relay. So a test that says a read "makes no relay read" holds whatever the operation does. Two suites rest on it: `graph list-concepts`'s LC15 and `graph describe-concept`'s DC15.

LC15 stands in with a source check: `list-concepts.js` and `_conceptParts.js` require no `nostr-tools`, no `ws`, no module whose path names a relay or strfry and nothing under `src/operations/catalog/import/`, and open no `WebSocket`. That is a denylist of direct requires. It misses a require by a computed name and a module that reads a relay without naming one in its path (for example `src/api/profiles/fetchProfiles.js`). It cannot follow requires further, because the reference build's own chain reaches `nostr-tools` through `utils/assistantKeys`.

Fix shape: when `spec.spy` is set, the harness also records a relay connection: a connect through `src/operations/catalog/import/_relay.js`, a nostr-tools `SimplePool` or a `ws` or global `WebSocket`. LC15 and DC15 then check the record, and the source check can go.

**Pointer:** `test/helpers/operationsHarness.js` (the spy); `test/operations/graph/list-concepts.test.js` LC15; `test/operations/graph/describe-concept.test.js` DC15; test plan `engineering-team/stories/tapestry-explorer-read/1-open-the-explorer-and-see-every-concept.test-plan.md`, LC15.
