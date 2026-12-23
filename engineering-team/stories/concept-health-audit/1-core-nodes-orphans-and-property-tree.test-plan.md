# Test Plan: Story 1 — A concept's Health Audit tab, with its first three checks

**Story:** `engineering-team/stories/concept-health-audit/1-core-nodes-orphans-and-property-tree.md`
**ADR:** `engineering-team/decisions/concept-health-audit/0001-one-read-checks-a-concept.md` (Amendment 1 holds the small points these tests settle)
**Date:** 2026-12-23
**Approved:** by the owner, 2026-12-23, with HA24: "Approve and build"

## Coverage map

Three new suites: the read (HC, `test/operations/graph/check-concept.test.js`), the words and rows (HL, `test/concept-health-audit-lib.test.js`), and the drawn tab (HU, `test/concept-health-audit.test.js`).

| Criterion | The read | Words and rows | The drawn tab |
|---|---|---|---|
| AC1, the tab, by tapestryKey | HC3 (two concepts named "twin"), HC13 (a name is refused) | HL1 | HU1, HU2 |
| AC2, the answer first | HC1, HC2 (recounted for 26 concepts) | HL3, HL4 | HU3 |
| AC3, Core nodes | HC4 | HL5 | HU4 |
| AC4, Orphans | HC5, HC6, HC7, HC8 | HL6 | HU4, HU5 |
| AC5, JSON Schema and property tree | HC9, HC10, HC11 (against `check-reduction-readiness`), HC12 | HL7 to HL11 | HU4, HU6 |
| AC6, where to go | | HL5 to HL9 | HU4, HU9 |
| AC7, reading, failing, again | HC14 (reads only, the store included) | HL12 | HU2, HU5, HU7, HU8, HU9 |
| ADR Decision 6, the words | | HL2 | |

**Existing tests that change.** For the ninth tab: `tapestry-explorer-concept-lib` CA1, `tapestry-explorer-concept` CG1, `tapestry-explorer-concept-pictures-lib` CP-L1, `concept-graphical-view-lib` CGV-L1 and `concept-graphical-view` CGV-U1. The last two now say that "Graphical View" is eighth, and no longer that it is last. For the new read: `catalog-counts` GUARDED and `tapestry-explorer-wiring` S4.

## Names this plan fixes

- The read's answer is ADR Decision 1's, with `pov` (Amendment 1).
- `src/lib/explorerConceptHealth.js` exports `healthOf(answer, WORDS)`, which gives `{ verdict: { mark, line }, more, rows }`. A row is `{ id, label, mark, entries }`, and an entry `{ schema, lines, details, links }`. The lib suite's header says what each holds.
- `ui/src/pages/explorer/ConceptHealthAudit.jsx`, the tab.

## Edge cases

- [x] The superset is also one of the concept's sets, and the primary property one of its properties. Each counts once.
- [x] A set 14 sets down in another concept, past where rule R1 stops; two sets that hold each other; a set with no tapestryKey, or keyed `{}`.
- [x] A set that only the concept **atom** holds is no orphan. One in **word** and another concept isn't "in **word** alone".
- [x] 620 orphans: counted past the 500 a statement takes, and 200 listed.
- [x] A concept with no element; one with no name; one another author made; a role held twice.
- [x] Two JSON Schema nodes, one that can't be used and one whose fields differ: the fault that is certain wins.
- [x] A json tag that says the same in another order, points into the Tapestry LMDB, has no `jsonSchema`, or doesn't parse.
- [x] No bold mark (`**`) reaches the page.
- [ ] **By eye, at implementation:** the look in light and dark, at 760 px, and where the keyboard focus is after "Check again". No test holds these. Done on 2026-12-23 without a browser (see the review). A look in a real browser is still to do, on staging.
- [ ] **On a real graph, before the review:** every concept of an instance, read-only, with the time each takes and how many statements it sends, **word** above all. Done on 2026-12-23 on a scratch Neo4j with firmware 1.0.0 and made-up nodes (ADR Amendment 2). The owner's own graph is still to do, on staging.
- [ ] **Not covered:** a json tag node held twice. The read takes the first, as the other reads do.

## Test infrastructure

- Node's built-in runner; no new tooling. The read's suite is found by `test/helpers/discoverSuites.js`; the other two have lines in `test/registry.js`.
- Stack-free: `test/helpers/graphFake.js`, an LMDB in a temporary folder, and `test/helpers/jsxRender.js`. No instance and no firmware install.

## How to run

```
node test/operations/graph/check-concept.test.js
node test/concept-health-audit-lib.test.js
node test/concept-health-audit.test.js
```

Never the full `npm test` on the owner's Mac, whose local instance is the agent-memory instance.

## Verification

Red on 2026-12-23, over staging `aef784ae4` merged into this branch, each for the read, the words, the module or the tab that doesn't exist yet:

```
check-concept: 0 passed, 14 failed
concept-health-audit-lib: 0 passed, 12 failed
concept-health-audit: 0 passed, 9 failed
tapestry-explorer-concept-lib: 29 passed, 1 failed            red: CA1
tapestry-explorer-concept: 29 passed, 1 failed                red: CG1
tapestry-explorer-concept-pictures-lib: 4 passed, 1 failed    red: CP-L1
catalog-counts: 14 passed, 1 failed                           red: CC7
tapestry-explorer-wiring: 10 passed, 1 failed                 red: S4
concept-graphical-view-lib: 24 passed, 0 failed
concept-graphical-view: 11 passed, 0 failed
```

**How they were run.** In a cloud session without the project's packages. `lmdb` was a stand-in that keeps a JSON file, `ajv` 8.18 and `express` 5 came from the machine's own tools, and the rest were inert objects. Under them `check-reduction-readiness-verdict` passes 25 of 25 and `list-core-nodes` 13 of 13, so the harness can be trusted for these suites. The full `npm test` was not run. **The Implementer runs all ten suites again with the real packages first.** Done on 2026-12-23, after `npm ci` in the root and in `ui/`: the same tests fail for the same reasons, and none had to change.

**The hand answers can be met.** A throwaway build outside the repository, kept out of this branch, passes all ten suites. It was then broken 42 ways, one rule at a time. Forty were caught at once. One was not (a node in **word** and elsewhere counted as in **word** alone), so HC7's seed gained that case, and it is caught now. The last changes no answer: a JSON Schema that can't be used already stops the match row.

**What else the build turned red.** Of the 107 Explorer suites, `tapestry-explorer-lib` W2, until the words file has its rows (ADR Amendment 1, point 6). `tapestry-explorer-appearance-a11y` fails here with or without the build, for want of `nostr-tools`.

## Added in the review (approved by the owner, 2026-12-23, with ADR Amendment 2)

- **HC14** lists `changeRefused` among `propertyTree`'s members. This is the one change to an approved test.
- **HC15** (new): each reason no property change would be taken, on four concepts, and null elsewhere.
- **HL13** (new): the tab reads HA21 there, and HA22 where a change would be taken.
