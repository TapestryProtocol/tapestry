# Review: Story 136 — a property names the format of its enumerated values

**Reviewer:** Claude (acting as Reviewer)
**Date:** 2026-12-28
**Diff:** `git diff origin/staging...HEAD` (commit a2b8e5c5a)
**Round:** 1

## Quality gates

**Gate: pending.** The full `npm test` run `20261228T222927Z-3530-d6a9 [review136]`, on a2b8e5c5, was still RUNNING when this was written (4 of 871 suites finished). Its final `gate:status` line goes here. The verdict below doesn't wait for it: the blocking findings stand whatever it says.

Run by the reviewer meanwhile, in a separate copy of a2b8e5c5a:

- [x] `enumerate-format`: 15 passed, 0 failed.
- [x] `tapestry-explorer-edit-word`: 32 passed, 0 failed. `tapestry-explorer-new-element`: 16 passed, 0 failed.
- [ ] `npm run test:playwright`: not run. No browser was opened; the Explorer was checked through the suites' rendered page.
- [ ] The timings in the test plan were not measured again.

## Spec adherence
- [ ] Every acceptance criterion holds. AC1 to AC3 do. **AC4 fails in one case** (blocking 3) and **AC5 in one** (blocking 2). No test covers either.
- [x] No criterion is silently dropped.
- [x] No behavior added beyond the story and the ADR's amendments.

## ADR adherence
- [x] Files changed match the implementation notes and Amendments 1 and 2. No new dependency.
- [ ] Decision 6 keeps `enumerated-field` for a property with no format. Blocking 1 gets past it.

## Concept-graph integrity
- [x] No hardcoded assistant key. Handles are unchanged in form.
- [x] No concept definition changes. Rule 10's firmware element does, and the ADR calls out the later install.

## Things tests can't catch
- [x] No secrets, debug output or commented-out code in the diff.
- [x] Locks: the element writes and the end check take the source header's lock before they read, and property writes already hold their concept's header. Read, and EF12 run. No real Neo4j was used.
- [x] Dry runs: the check runs before the rollback.
- [x] Batches: judged once, at the end, and each step's work after the commit runs.
- [x] `lmdb:` tags: with the JSON of a breed, a rabbit, the three properties and the source's schema all moved to LMDB references, the format was read, a wrong slug refused, and `value-in-use`, `value-taken` and `format-in-use` given. Blocking 3 is the exception.
- [x] Odd input: an empty format is `invalid-input`; `rabbitBreed..slug`, `rabbitBreed.__proto__`, `rabbitBreed.constructor`, a trailing dot and `word.slug` are `unknown-format`. A `valuesFrom` that isn't text, or an unreadable source schema, didn't break a write or answer 500.

## House rules check
- [x] No new lint, typecheck or build tooling.
- [x] Changed older tests were extended, not weakened: each pinned list or count gains only what Amendments 1 and 2 name. `link-set` leaves the new read out of one filter, but asserts there is exactly one.

## Findings

### Blocking

1. **`src/operations/catalog/graph/update-property.js:126`: dropping the format gets past `enumerated-field`, and leaves a linked property that no value can fit.**
   When the new schema has no format, the older check runs, but it asks whether the old schema accepted a *reference*. A property with a readable format often doesn't, so `wasOk` is false and the change passes.
   - Run: *rabbit*'s `breed`, with format `rabbitBreed.slug`, takes `pattern: ^[a-z-]+$` (200). Then `schema: {"x-tapestry": {"note": "mine"}}` answers 200 `updated`. After that `dutch` is refused `value-not-allowed`, and Dutch's key is refused `invalid-fields`. `graph enumerate` refuses the same state, `refuses-references`.
   - Run: `tag`, with format `rabbitBreed.code`, takes `maxLength: 4`. Then `type: number` with `x-tapestry: null` answers 200, so a linked property holds a number. Without the `maxLength` step it is refused `enumerated-field`, as it should be.
   - **Asked change:** when the old schema had a format and the new one has none, refuse unless the new schema can hold a reference, as `graph enumerate` with `format: tapestryKey` does. Add a test for both cases.

2. **`ui/src/pages/explorer/Chooser.jsx:159`, used at `Chooser.jsx:164` and `ui/src/pages/explorer/EditWordFields.jsx:104`: a stranger's element can give a saved value its name.**
   With a format, the list is still read with `pov: 'everyone'`, and the first row with the saved value names it. An element that doesn't count may share a counted one's value; EF5 allows that on purpose. A tapestryKey could never be shared, so this is new.
   - Run: in the test scene the list for `tag` gives Shadow, by an author nobody trusts, before Dutch, both with `DU`. With EP19's stand-in given such an element, the edit form showed Rover's `golden-retriever` as "Buy my coins".
   - AC5 asks that a saved `holland-lop` shows as Holland Lop. The chooser also marks the wrong row, and offers values the save then refuses.
   - **Asked change:** with a format, read the list from the owner's point of view, the one rule 10 judges by. Leave the request with no format as it is. Add a test with an uncounted element that shares the value and comes first.

3. **`src/operations/formats.js:150`: a cut read of the holders is taken as "nobody holds it".**
   `holdersOf` answers `more` when it stopped at 10,000 rows (`_enumerations.js:601`, `:625`), and this caller drops it. The rows are narrowed by text in Neo4j only when the tag is inline and the value is plain ASCII. Over `lmdb:` tags, or for a value such as `Löwenkopf`, every element is a row, so on a concept with more than 10,000 elements a holder past the cut isn't seen and the change is saved. `_removal.js:544`, in this same diff, reports the cut instead.
   - Run, with the limit scaled down to 1 in the copy and the rabbits' tags as `lmdb:` references: renaming Dutch and Holland Lop both answered 200, and Clover and Thumper became misfits. At the real limit the same two calls were refused `value-in-use`. The case at full size was not run.
   - **Asked change:** read on until a holder is found or the elements end, or refuse when the read was cut and none was found. Add a test.

### Non-blocking

1. **The item the Implementer states openly: `update-property` or `set-schema` replacing `x-tapestry` without `valuesFrom` drops the format with no refusal.** Accepted under the ADR once blocking 1 is fixed: the setting lives in the property's schema, these operations replace what they are given, the change is recorded, and no decision asks for a refusal. But it is quiet. Run: after either, Clover and Thumper are misfits and `dutch` is refused, while the answer's report says nothing stopped fitting, since it judges rule 4 only. Worth a sentence in both operations' help, and the owner may prefer a refusal that points to `graph enumerate`.
2. **`src/operations/formats.js:150`: another author's rabbit can hold up the owner's rename.** Run: with Clover by an author nobody trusts, renaming Dutch is refused `value-in-use`, and the batch the refusal suggests is refused `not-own-node`. AC4 and Decision 6 say "elements of the property's concept" without asking whether they count, and delete's check counts everyone's too, so the code is as approved. The way through `format: tapestryKey` remains. Whether an uncounted holder should count is the owner's call; the words should at least not promise a batch that can't work.
3. **`graph create-atoms` and `graph unenumerate` don't declare the four refusals.** Both can add elements to other concepts (Atoms and their values; property nodes made while catching up), which is why `create-concept` declares them. An undeclared refusal answers 500. By reading only: no firmware concept was found whose field makes this reachable today.
4. **`graph delete-concept` doesn't lock the source before it looks for holders,** so a delete and a new rabbit naming that value can pass each other. By reading. It is the same for a tapestryKey today.
5. **`ui/src/pages/explorer/RenameConceptForm.jsx:122`:** renaming Holland Lop as a concept shows the general refusal panel, not CH455. By reading. Amendment 1 gives CH455 to the edit form only.

### Harness friction
1. None.

## Verdict
**CHANGES_REQUESTED**
