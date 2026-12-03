# Test Plan: Story 1 — Firmware knows external sources

**Story:** `engineering-team/stories/external-sources/1-firmware-knows-external-sources.md`
**ADR:** `engineering-team/decisions/external-sources/0001-firmware-external-sources.md` (with Amendment 1)
**Date:** 2026-12-03

## Coverage map

| Criterion | Test name | Test file | Level |
|---|---|---|---|
| AC-1 | XF1 source-type: folder, names, keys, normative description, schema section, manifest entry | `test/external-sources-firmware.test.js` | unit (files) |
| AC-1 | XF2 nostr-event is an element of source-type: existing-nodes, and `sourceType` in its word types | same | unit (files) |
| AC-1 | XF8 today's install routes sign source-type's header and make nostr-event its element | same | integration (routes from source, sandboxed) |
| AC-1 | FN3 re-aimed: nine wired headers, nostr-event with `sourceType` | `test/firmware-nodes-hold-their-concepts-keys.test.js` | unit (files) |
| AC-2 | XF3 external-source: folder, names, keys, normative description | `test/external-sources-firmware.test.js` | unit (files) |
| AC-2 | XF4 its schema: `sourceType` enum `[nostrEvent]`, `bTag` string with no pattern, `bTagType` the `b` registry, required fields | same | unit (files) |
| AC-2 | XF5 the manifest's source-types enumeration of `externalSource.sourceType` | same | unit (files) |
| AC-2 | XF8 save-schema signs external-source's schema with the enum | same | integration (routes) |
| AC-2 | XF9 `enumerationEnds`: both ends by address, under the instance's assistant; hyphen and space alike; existing targets unchanged | same | unit |
| AC-2 | XF10 `enforcesWordTypeConditionals` by slug | same | unit |
| AC-2 | XF11 Pass 1d¾ uses `enumerationEnds` and matches by uuid, never by name; normalize's switch delegates | same | structural |
| AC-3 | XF6 `sourced-from.json`: alias, category `provenance`, from word to externalSource; alias table keeps eleven | same | unit (files) |
| AC-3 | XF7 import's `structureTypes()` holds `SOURCED_FROM` | same | unit |
| AC-3 | XF8 Pass 1b signs the SOURCED_FROM element | same | integration (routes) |
| AC-3 | R8 (unchanged) reserves every firmware element alias, SOURCED_FROM included | `test/operations/rules/relationship-type-allowed.test.js` | unit |
| AC-4 | XS1 a foreign author's SOURCED_FROM letter between her own two nodes yields the relationship | `test/operations/import/nostr-sourced-from.test.js` | integration (import over the Cypher engine and a fake relay) |
| AC-4 | XS2 her letter to another author's node yields nothing (guard; XS1 shows the gate ran) | same | integration |
| AC-5 | XS3 her external source's inherit `b` yields INHERITS_FROM to the original; her element none (guard) | same | integration |
| AC-6 | XF12 reinstall over a hand-made external source: create-concept re-signs only the concept's own nodes; importEventDirect leaves elements, HAS_ELEMENT, SOURCED_FROM, INHERITS_FROM (guard) | `test/external-sources-firmware.test.js` | integration (route from source + importEventDirect over the Cypher engine) |
| Decision 3 | XF13 the changelog's first entry, 1.0.0, names the additions | same | unit (files) |
| Decision 3 | GF8 re-aimed: the graph-rule entry found by date and words, not as `changelog[0]` | `test/graph-rule-firmware.test.js` | unit (files) |

## Edge cases
- [x] A header named with a space and a manifest entry with a hyphen resolve to one address (XF9, XF10).
- [x] Another instance's assistant gives its own address — no literal key (XF9).
- [x] A SOURCED_FROM letter across two authors yields nothing (XS2).
- [x] The alias table stays at eleven, so RI1 is untouched (XF6).
- [ ] A same-named header by another author is never picked by Pass 1d¾: held by XF11's structural check (it matches by uuid only). Running Pass 1d¾ itself needs the whole of Pass 1 in a child; not done here.
- [ ] A live reinstall on a scratch container (ADR Implementation notes §9): the Implementer's local check, not a suite.

## Test infrastructure
- Node's runner through `node test/test.js`; the result read with `npm run gate:status`.
- No live stack: every new test is stack-free. The shared `tapestry` dev container is not used.
- Firmware state: none required; the suites read `firmware/versions/v1.0.0` and `firmware/active`.
- Fixtures: `test/helpers/importFixtures.js` (keys, letters, `ownConcept`, `runImport`), `test/helpers/todaysFirmwareRoutes.js`, `test/helpers/todaysCreateConcept.js`.

## How to run

```
npm test
node test/external-sources-firmware.test.js
node test/operations/import/nostr-sourced-from.test.js
```

## Verification
The new tests fail with the current code, for the reason the feature isn't built. Confirmed on 2026-12-03 on
`feat/external-sources` at 840d6dca2 plus this phase's changes.

The full gate (run `20261203T185639Z-322289-bdbf`) answered FAIL: 9184 passed, 443 failed, 249 skipped. Apart from this
story's three suites, every failure is this machine's environment, not this change:
- the live-stack suites (profile-tags, tag-detail, goals, information-for-agents, …) found an unrelated strfry relay on
  `localhost:7778`, which answers HTML, and the local dev container serving another branch's code;
- the export suites lacked `micromark` in a borrowed `node_modules`; after `npm ci` in this worktree they pass;
- container-apt-refresh refuses to run its deploy scripts where `docker` is NixOS's, not its stub.

The suites this change could touch, run one by one after `npm ci`:

```
operations/export/* (8 suites)                all pass (82 tests)
operations/import/nostr-record                15 passed, 0 failed
operations/import/nostr-own                   7 passed, 0 failed
operations/rules/relationship-type-allowed    10 passed, 0 failed
community-reference-nostr-relay-stub          4 passed, 0 failed (RI1 untouched)
graph-rule-firmware                           13 passed, 0 failed, 4 skipped (GF8 re-aimed, passes)
firmware-nodes-hold-their-concepts-keys       10 passed, 1 failed — FN3: nostr-event not yet wired into source-type
operations/import/nostr-sourced-from          2 passed, 1 failed — XS1: "SOURCED_FROM from her element to her external
                                              source … got 0"; XS2, XS3 pass (guards)
external-sources-firmware                     1 passed, 12 failed — XF1–XF11, XF13: no source-type / external-source
                                              folders or entries, no sourced-from.json, SOURCED_FROM not in
                                              structureTypes(), no src/firmware/enumerations.js, Pass 1d¾ doesn't
                                              call it; XF12 passes (guard, AC-6)
```
