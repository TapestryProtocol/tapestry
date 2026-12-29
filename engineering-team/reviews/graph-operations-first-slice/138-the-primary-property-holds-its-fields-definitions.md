# Review: Story 138 — the primary property holds its fields' full definitions

**Reviewer:** Claude (acting as Reviewer), with an independent reviewer agent; each blocking finding was reproduced again by the Reviewer
**Date:** 2026-12-29
**Diff:** `git diff origin/staging HEAD` (commit 734fb79f2, staging at ddffd221f merged in)
**Story, test plan, ADR:** `engineering-team/stories/graph-operations-first-slice/138-the-primary-property-holds-its-fields-definitions.md` and its `.test-plan.md`; `engineering-team/decisions/graph-operations-first-slice/0138-a-parent-property-holds-its-properties-definitions.md` with Amendment 1

# Round 1

## Quality gates

- [ ] `npm test` on 734fb79f2: started as `review138b`, stopped unfinished once the findings below showed the code must change. The Implementer's run on 320b2e988, before staging was merged in: `20261229T125807Z-20383-b94f [impl138]`, 15,744 passed, 1 failed (`brains-launcher-service`, which can't pass as root), 874 of 874 suites.
- [ ] `npm run test:playwright`: not run. The story changes no page.

## Spec adherence

- [x] **AC1 to AC6, AC10, AC11.** After add, update, remove, enumerate with and without a format, unenumerate, set-schema, create, promote and rename, every parent's copy says what the JSON Schema says.
- [ ] **AC7, AC8.** Finding 3: one kind of leftover is neither reported nor recorded.
- [ ] **AC9.** Findings 1 and 2: concepts holding another author's property aren't treated "as the property operations do today".

## ADR adherence

- [x] The files match the implementation notes; no dependency added.
- [ ] "Found while building" makes a statement that is wrong for concepts made before this story (finding 1).

## Findings

### Blocking

1. **`src/operations/catalog/graph/_properties.js`, `commit`, the `rewritten` set and the `not-own-node` check.** A concept made before this story, with another author's object property in it, refuses every property write, even on an unrelated field. The write tries to bring that author's copy up to date, and refuses because it may not. Reproduced: the ferret scene, its lists cut to types, `coat`'s author changed; `update-property` on `breed` answers 200 on staging and 409 `not-own-node` here. `align-properties` refuses too, so there is no way out, while `describe-concept` says that the next property write, or `align-properties`, will bring it in line.
   Asked change: where only the copy (`property.properties`) in another author's node would change, leave that node as it is and let the write go on, as a rename does already. Refuse only where the node's own part would change. `describe-concept` must not promise a repair that can't be made. Correct the ADR's paragraph. Test an unrelated write, a write under that property, and `align-properties`. This changes what the ADR says, so it needs an amendment and the owner's yes.
2. **`src/operations/catalog/graph/align-properties.js:51`, `refusals`.** It doesn't declare the four format refusals of `src/operations/formats.js`, as its sibling writes do. Where the schema names a format the source can't give, and the property node lacks it, the call answers 500: "it refused with 'format-in-use', which its declaration doesn't list". Reproduced. Nothing is changed by the failed call.
   Asked change: declare them, say so in the catalog's row, and test this case.

### Non-blocking, to fix in the same round

3. **`_properties.js`, `listsBehind`.** It skips a property with nothing under it, so one whose stored list holds a leftover field isn't reported, and `align-properties` clears it while answering `unchanged`. Judge it when its list isn't empty.
4. **`_properties.js`, `listsBehind` and `commit`.** The ADR and BIBLE say "in order", and the comparison ignores order. After a `set-schema` that reorders `coat`'s fields and changes `breed`, the schema and the primary property hold `under, colour`, and `coat` holds `colour, under`. Reproduced. Compare the order of a list's fields too.
5. **`set-schema`'s help.** The same schema given to a concept that is behind answers `unchanged` with a change entry, and the help says that `change` is null then. Correct the help.
6. **Tests.** With each of these broken, PD1 to PD12 still pass: the lock on the header in `align-properties`; the `not-own-node` check in `commit`; a rename rewriting another author's object property. Add a test for each.

### Non-blocking, recorded for later

7. **`src/firmware/v2/target.js:179` with `src/operations/catalog/lifecycle/_renew.js`.** Loading a newer firmware file over a concept it installed before this story counts an outdated copy as an edit by hand, and keeps it. No firmware file in the repository has a field under a field, so nothing meets this today. Ledger row `2026-12-29-weft-load-counts-list-copies`.
8. `unenumerate` doesn't declare the format refusals either, on staging already (noted in #136's review).

### Harness friction

1. None.

## What was not checked

- A real Neo4j, two writes at the same time, a live instance, and a nostr import that brings another author's property nodes. Findings 1 to 6 were run on the in-memory graph.

## Verdict (round 1)

**CHANGES_REQUESTED**
