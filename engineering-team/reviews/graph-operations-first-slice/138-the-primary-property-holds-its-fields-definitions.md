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

# Round 2

**Diff:** `git diff origin/staging HEAD` (commit 0b1f2e8a1; the fixes are 4979008de). Reviewed by a second independent agent; both blocking findings were reproduced again by the Reviewer.

- **Gate:** started as `review138c`, stopped unfinished once the findings below showed the code must change.
- **Round 1:** findings 1 to 6 are fixed for the scenes they describe. Finding 1's fix left finding 9 open.

### Blocking

9. **`src/operations/catalog/graph/_properties.js`, `leftAlone` in `commit`.** Where the tree right under another author's object property is behind the schema, every property write was still refused, `align-properties` too, although that node's own list already agreed with the schema; staging lets the write through. Asked change: also let the write through when the list that node holds already says the fields and types wanted, and test it.
10. **`_properties.js`, `listsBehind` and `renamedTree`.** A field the schema has and no node holds was taken for a leftover. So a rename emptied the primary property's list on a concept with no property nodes, and recorded that as a repair; and 40 of the 41 concepts in the firmware fixture reported `definitions-behind`, against Amendment 1 item 3. Asked change: a leftover is a field that neither the nodes nor the schema has; a rename keeps the rest.

### Non-blocking, to fix in the same round

11. **`describe-concept.js`.** It promised that `align-properties` would bring a concept in line where its schema can't be read, and `align-properties` refuses such a concept. Asked change: name `set-schema` there.
12. **Tests.** Four parts of the round 1 fixes could be broken with PD13 to PD18 still passing: the order a rename follows, a rename naming a list that was only out of order, an order wrong further down, and a foreign node whose tags disagree with its JSON.
13. **ADR 0138 Amendment 2, item 1.** The rule for a field right under another author's property was called a clarification. It is an exception to what the owner accepted, and needs the owner's yes.

## Verdict (round 2)

**CHANGES_REQUESTED**

# Round 3

**Diff:** `git show 1404711e0`, by the same agent as round 2. Findings 9, 11, 12 and 13 are fixed; 10 is fixed at the top level only.

- **Gate:** started as `review138d`, stopped unfinished once the finding below showed the code must change.

### Blocking

14. **`src/operations/catalog/graph/_properties.js`, `listedAs` and `listOf`.** Finding 10 one level down. A field the schema has and no node holds, inside a child, still made the parent's copy count as behind, and a rename wrote it into that copy although the child's own list lacked it, and recorded a repair. Asked change: judge a copy from the nodes alone at every depth; a rename keeps such a field only where the copy already has it.

### Non-blocking, to fix in the same round

15. **`describe-concept.js`.** The promise about `align-properties` should say that it is refused where it would have to change another author's node.
16. **ADR 0138 Amendment 2, item 4.** Its last clause should say when a rename takes the schema's definition for such a field: when the list is rebuilt.

## Verdict (round 3)

**CHANGES_REQUESTED**

# Round 4

**Diff:** `git diff origin/staging HEAD` (commit 5ba03eef1). The fixes since round 3 were checked by the same agent as rounds 2 and 3, which found nothing blocking.

## Quality gates

- [x] `npm test`: `20261229T200628Z-16781-cc10 [review138e]` on 5ba03eef: 15,918 passed, 2 failed, 683 skipped, 877 of 877 suites. Neither failure comes from this story:
  - `brains-launcher-service`, "with a registry it can't write": it needs a user that file modes bind, and this container runs as root.
  - `sign-in-handshake`, "the first step asks the settings reader for nothing": it now and then reads another request's log lines (ledger row `2026-12-27-sign-in-suite-log-race`). Run alone three times on the same commit, it passed 15 of 15 each time.
- [ ] `npm run test:playwright`: not run. The story changes no page.

## Findings

- **Rounds 1 to 3:** findings 1 to 6 and 9 to 16 are fixed. PD13 to PD23 hold them, and the parts broken on purpose made them fail, but for the one in finding 19.
- **AC1 to AC9 and AC11** have passing tests. **AC10** is answered in the ADR, under "The relationship".

### Blocking

None. The owner accepted the exception in ADR 0138 Amendment 2 item 1 on 2026-12-29, which settles finding 13.

### Non-blocking, recorded for later in ledger row `2026-12-29-small-gaps-in-definition-copies`

17. **`describe-concept.js`.** The warning about another author's node is missing when that node is the primary property.
18. **`_properties.js`, `listOf`.** A rename can keep a field inside the copy of a property whose node isn't an object, where the copy was edited by hand.
19. **PD23.** Nothing fails if a copy is judged against the schema's text for a field with no node.

## Verdict (round 4)

**PASS**

## On PASS (same commit)
- [x] Story `**Status:**` flipped to `Done` in place.
- [x] Completion detection performed.
