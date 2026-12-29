# Review: Story 136 — a property names the format of its enumerated values

**Reviewer:** Claude (acting as Reviewer)
**Date:** 2026-12-28
**Diff:** `git diff origin/staging...HEAD` (commit a2b8e5c5a)
**Round:** 1 (rounds 2 and 3 follow)

## Quality gates

**Gate: not finished.** The full `npm test` run `20261228T222927Z-3530-d6a9 [review136]`, on a2b8e5c5, was at 4 of 871 suites when this was written. It was stopped, unfinished, when the code changed for round 2. The blocking findings didn't depend on it.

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

---

# Round 2

**Date:** 2026-12-28
**Diff:** `git diff origin/staging...HEAD` (commit f9ca81c91, which merges origin/staging and fixes round 1's findings)

## Quality gates

**Gate: not finished.** The full `npm test` run `20261228T224840Z-28816-8537 [review136b]`, on f9ca81c9, was at 15 of 871 suites when this was written. It was stopped, unfinished, when the code changed for round 3. The verdict didn't wait for it: both blocking findings stand whatever it says, and a pass by `enumerate-format` in that run wouldn't settle blocking 2.

Run by the reviewer:

- [ ] `enumerate-format`: **EF7 failed in 3 of 5 runs** on the same commit; the other 2 runs were 17 passed, 0 failed (blocking 2).
- [x] `tapestry-explorer-edit-word`: 34 passed. `tapestry-explorer-new-element`: 18 passed.
- [ ] `npm run test:playwright`: not run. No browser and no real Neo4j was used.

## Round 1's findings
- [x] **1, taking the format out through `update-property`: fixed.** Both of round 1's cases are EF15's, and are refused `enumerated-field`. A property that can hold a reference still lets the format go. EF15 fails without the fix.
- [x] **2, a stranger's element naming a saved value: fixed.** `choicesQuery` asks from the owner's point of view with a format, and from everyone's without one, as before. The edit form's names use the same query. EP21 and NE17 fail without the fix.
- [x] **3, a cut read of the holders: fixed.** `holdersOf` reads on in tapestryKey order until the last, and the end check gives no limit. EF16 fails without the fix. It uses a stand-in read, so the case at full size was not run.
- [x] **`_removal.js`, the other caller, finds what it found before** (by reading). It still passes its limit and reports a cut. The new `e.tapestryKey > $after` starts from an empty string, so it drops only a node with no text key, which this caller dropped already.
- [x] EP22 and NE17, for the chooser that picks several, each fail when its part of the change is taken out.

## The merge
- [x] The six conflicts: both sides' changes are kept.
- [x] Rule 10's reads, `rules/check-brain`'s list of concepts, `describe-concept`, `list-node-fields` and `_removal.js` take staging's new top of a property tree. `formats.js` doesn't (blocking 1).
- [x] Retired properties: a field with a format, changed here and then retired by its weft's next version, was still judged, and `enumerate` with `tapestryKey` and `unenumerate` both still worked. Run. Forms don't offer it.
- [x] Retired concepts and the new `not-in-schema` refusal: `create-element`, `add-to-concept` and the property writes declare both sides' refusals. By reading.

## Findings

### Blocking

1. **`src/operations/formats.js:46`: the end check never finds who holds a value in a concept that came from a file, so AC4's last point fails there.**
   Staging now lets a file's concept have no primary property. Its fields hang from its JSON schema node, and "every read and write of a tree starts there" (ADR fibercode-v2/0007 Decision 1, `_tops.js`). `FORMATTED` still looks only for a primary property. For such a concept it finds the property but not its concept, so there are no holders to look for, and nothing is refused.
   - Run, on firmware v2 with the dogs weft of `firmware-v2.test.js`: a field `coat` added to *dog*, a file's concept, and one added to *cat*, made here. Both took the format `coatKind.slug`. A wrong slug was refused `value-not-allowed` on *dog*, so the format is in use there.
   - Renaming Wavy while Rover, a dog, held `wavy` answered **200**. Renaming Curly while Tom, a cat, held `curly` was refused `value-in-use`.
   - **Asked change:** find the property's concept as `_removal.js:520-523` does, with `topOf` and `isTop`. Add a test with a file's concept. Tried in a copy, with `isTop` alone: both renames were then refused, naming the holder.

2. **`test/operations/graph/enumerate-format.test.js:320`: EF7 fails at random.**
   Linking Flop's set breaks three properties, not two: `breed`, `kin` and `tag` all have a format, and Flop has neither a slug nor a code. The check names the first by tapestryKey, which is random in each run. The test accepts `breed` and `tag` only, so it fails whenever `kin` comes first: about one run in three, and 3 of 5 here. The operation is right; the test isn't. The comment above it and the test plan's correction to EF7 say "both" and "either" too.
   - **Asked change:** accept `kin` as well, and correct the comment and the test plan.

### Non-blocking

1. **`ui/src/pages/explorer/Chooser.jsx`, `ListChooser`'s `nameOfValue`:** it reads `known[v]` from a plain object. A readable value such as `constructor` finds what every object has instead of a name. Before this story every value began with `tapestry:`, so it couldn't happen. `EditWordFields.jsx` already uses `Object.hasOwn`. By reading.

## Verdict
**CHANGES_REQUESTED**

---

# Round 3

**Date:** 2026-12-28
**Diff:** `git diff origin/staging...HEAD` (commit 1e77384e4, which fixes round 2's findings)

## Quality gates

**Gate: finished, with two failures, neither from this story.** `20261228T231923Z-13688-939f [review136c]`, on 1e77384e: FAIL, exit 1, 15,685 passed, 2 failed, 683 skipped, 871 of 871 suites. The commits since change this file alone.

- **`brains-launcher-service`**, "with a registry it can't write, the launcher exits and answers nothing": it fails here because the container runs as root, which can write any file. It passes as another user.
- **`sign-in-handshake`**, "the first step asks the settings reader for nothing": a race in the test, already recorded in `ledger/2026-12-27-sign-in-suite-log-race.md`. It reads lines an earlier test caused, when they arrive late. On plain staging (c1accac4), eight copies at a time, it failed 3 runs of 24. With a second's wait before the test clears the log, it passed 24 of 24. This story changes nothing in the suite or in signing in.

Run by the reviewer:

- [x] FV65: passed. With `formats.js` as it was in round 2, it fails.
- [x] EF7: passed in 6 runs of 6. It failed in 3 of 5 in round 2.
- [x] `tapestry-explorer-edit-word`: 34 passed, 0 failed. `tapestry-explorer-new-element`: 18 passed, 0 failed.
- [x] The changed read of the end check, on a real Neo4j 5.26 holding a firmware v2 graph with the dogs weft: it finds each property's concept, and a rename of a held value is refused `value-in-use`. Its time at staging's size was not measured again.
- [ ] `npm run test:playwright`: not run. No browser was used.

## Round 2's findings
- [x] **1, holders in a concept that came from a file: fixed.** `FORMATTED` now takes the top of the tree as `_tops.js` defines it. A concept made here without its primary property still has no top, as everywhere else.
- [x] **2, EF7 failing at random: fixed.** The test accepts `breed`, `kin` and `tag`, which are the three with a format, and its comment and the test plan say so.
- [x] **The note on `ListChooser`: fixed.** It reads a name only when the object has one of its own. By reading.

## Other shapes staging allows
Run on firmware v2 with the dogs weft, in probes outside the repository:

- [x] **A file's concept holds the values:** a field added here, a list inside a section added here, and a field of the file's own. A wrong value is refused, a rename is refused naming the holder, and one batch renames and corrects.
- [x] **A file's concept is the source,** with `unique` said by its text file or set here with `set-schema`. Taking `unique` out is refused `format-in-use`.
- [x] **Reads:** `describe-concept` gives the format, and `list-elements` with `valuesFor` gives each value, for a file's concept on either side.
- [x] **Deleting or renaming the source's element as a concept** is refused while a thing in a file's concept holds its value.
- [x] **A newer version of the weft** keeps the format, and the file exports unchanged. With the source concept retired, or the holders' concept retired, a rename of a held value is still refused, and `unenumerate` still works.
- [x] **A file's field with no schema** can't take a format: `not-in-schema`.
- [x] `lockSources`, `holdersOf`, `formatProblem`, `enumerate` and `unenumerate` find fields through `enumeratedFieldsOf` or the property writes' own `load`, both of which start at `_tops.js`'s top. No other read in this story's code looks for a primary property. By reading.

## Findings

### Blocking
None.

### Non-blocking
None new. Those of rounds 1 and 2 that were left stand as written.

## Verdict
**PASS**

The reviewer found nothing that blocks. The gate's two failures were looked at afterwards, as above, and neither comes from this story.
