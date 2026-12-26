# Review: Story 2 — Create a word's Atoms

**Reviewer:** Claude (acting as Reviewer)
**Date:** 2026-12-22
**Diff:** `git diff origin/staging...HEAD` at `5833de402` (merge base `bd3c2a18f`; story `812feb461`, ADR `aae573410`, tests `17cc0d83d` and `d08f7effa`, implementation `073627e18`, staging merged in as `d8410b4d1`)
**Story:** `engineering-team/stories/done/node-reduction-verdict/2-create-a-words-atoms.md`
**ADR:** `engineering-team/decisions/done/node-reduction-verdict/0002-create-a-words-atoms.md`
**Test plan:** `engineering-team/stories/done/node-reduction-verdict/2-create-a-words-atoms.test-plan.md`

## In short

The write itself is sound. It makes the right Atoms for an ordinary word, all or none, and changes nothing about the word. No finding is about losing or changing a word's data.

Six things need fixing first. Two are in the check and the read-back, for unusual words. Two are operations that can still break the owner's rule about the two concepts. Two are in the Explorer's lists and Concepts card. None of the six stops a word of one concept, such as Holland Lop, from getting its Atoms.

**How it was reviewed.** The session that wrote the code also wrote this review. So three reviewers with no part in the work each took one part of the diff: the write and the check, every other operation, and the Explorer with the documents. Each blocking finding was then reproduced again for this review, on the test suites' stand-in graph or the rendered page, but for Blocking 5's two Nodes lists. There the tapestry's list was checked by script, and the Nodes tab's by reading.

## Quality gates (run by reviewer, not trusted)

- [ ] `npm test`: **not run**, by rule. The Docker stack on this Mac is the owner's live instance, and a full run writes to it. There is no `gate:status` line for this commit. CI runs the full gate on the pull request.
- [x] **Scoped run at `5833de402`:** 390 suites, each alone, through the safe wrapper (curl and docker stubbed). **390 of 390 exit 0, 5,867 tests passed, no stubbed call.** They are every suite under `test/operations/` for the graph, rules and lifecycle, every Explorer suite, and the others the change affects.
- [x] **The red run is true.** 34 suites the test plan lists as red were run again on a copy of `17cc0d83d`, the commit before the code. Every count is the one the plan records.
- [x] **The Implementer didn't touch the tests.** `git diff d08f7effa 073627e18 -- test/` is empty. The two older tests changed in `d08f7effa`, at the owner's word.
- [x] **The merge brought in staging's work alone,** and `SetsList.jsx` keeps both sides.
- [ ] `npm run test:playwright`: not run, by rule. The tab has a rendered-page suite, and the story records a look in a real browser.
- [x] _Lint and typecheck not configured — skipped._ The UI was built after the merge.

## Spec adherence
- [ ] Every acceptance criterion has a passing test. **AC1, AC3, AC6 and AC10 have cases with no test that the code gets wrong** (Blocking 1 to 4).
- [x] No criterion is silently dropped.
- [x] No behavior added that isn't in the story.

| AC | Result |
|---|---|
| AC1, a word gets its Atoms | Met for a word of one concept, and for most of several. **Not met** for the words of Blocking 1 |
| AC2, one value, one node | Met, for odd values too: spaces, emoji, a null character, `__proto__`, and the keys of a tag, an Atom or a header |
| AC3, each is what its concept says | Met by the write. **Not met** once another operation runs (Blocking 3, 4) |
| AC4, the word is unchanged | Met |
| AC5, the Atoms hold the same data | Met |
| AC6, the tab says when they differ | Met, but for one state where it fails instead (**Blocking 2**) |
| AC7, again changes nothing | Met, apart from that same state |
| AC8, refused with the tab's reasons | Met. One reason is worded wrongly (Non-blocking 2) |
| AC9, a word with Atoms can't be deleted | Met: all four deletes refuse, and the dry run answers `blocked` |
| AC10, never a word for being one | Met on a graph nobody has linked by hand. **Not met** after Blocking 4's links |
| AC11, an instance that isn't ready | Met |

## ADR adherence
- [x] Files changed match the ADR's notes, with the additions the story's Deviations name. One more isn't named: `src/operations/brain-rules/r2.js`, which is harmless.
- [x] Layering respected. No new dependency.
- **Decision 1:** met but for "no word should reach" `atoms-would-differ` (Blocking 1).
- **Decisions 2, 4, 6, 7 and 9:** met as written. The ADR's words in Decision 9 are the same in the code and the guide.
- **Decision 3:** its rule on the property node above conflicts with Decision 2's "first concept counts" (Blocking 1).
- **Decision 5:** partly met. "Nothing is added to or taken out of the two concepts by hand" doesn't hold (Blocking 4). "No list offers a take-out that would be refused" doesn't hold on the Concepts card (Blocking 6). `_removal.js` skips too much (Blocking 3).
- **Decision 8:** "a value node shows its value as its name" isn't true of the filters (Blocking 5).
- **Docs:** the counts, `SKILL.md` and the design handoff are right. Three rows lag (Non-blocking 4).

## Concept-graph integrity
- [x] No assistant key is hardcoded; both concepts' addresses are built at run time.
- [x] No concept definition changes and nothing under `firmware/` changes, so no firmware reinstall. `graph-rules.js --check` finds its 12 items current.
- [ ] The two concepts can be deleted or linked in ways their definitions rule out (Blocking 3, 4).

## Things tests can't catch
- [x] No secrets, emails or 64-character keys, no debug logging, no TODO, no commented-out code.
- [ ] Error paths and edge cases: Blocking 1 and 2.
- [x] Concurrency: locks are taken in order, and two calls for one word or two words with a shared value were tried on a real Neo4j. One small window is left (Non-blocking 1).
- [x] Security: owner and admins only, protected concepts hold for an admin, and every query takes parameters.
- [x] Cost: each new statement starts from an indexed key, and the walks are bounded.

## House rules check
- [x] Concept Graph API authority respected.
- [x] No new lint, typecheck or build tooling.
- [x] Architecture invariants: the match is worked out on each read and stored nowhere. Nothing authored in the graph is lost.

## Findings

### Blocking

1. **`src/operations/catalog/graph/_atoms.js:138` and `:209`** — **the check can say yes to a word the write always refuses.**
   - **State:** a word of two concepts that have one key. Each has an object field `size`, and one names `size.weight` where the other names `size.length`.
   - **Result:** "This node can be reduced.", and then 409 `atoms-would-differ` for the dry run and the write, every time. Nothing changes. The object's Atom points to the first concept's property node, so the field under the other concept's finds no place when read back.
   - **The same split** comes from a property node with two parents. One in two concepts' trees was refused in 2 of 6 runs, by chance of the Atoms' random keys. One at two levels of a tree was refused in the one run made.
   - **Reach:** narrow. `create-concept` refuses a second concept with a key one of the instance's own has, and rule `property-has-one-parent` reports the other state. Whether any word of david.tapestry.ninja is like this wasn't checked.
   - **Asked change:** the check and the write give the same answer for every word. Two concepts that share a key should work, since ADR 0001 Amendment 2 allows a field's node in any of their trees. A property node with two places can be a reason the word can't be reduced yet. ADR 0002 and the test plan's "No word can reach that refusal" need the correction too.

2. **`src/operations/catalog/graph/_atoms.js:187-190`** (`rebuilt`) — **the read fails instead of saying the Atoms differ.**
   - **State:** after the Atoms are made, a property node moves under a new object inside a field whose Atom holds a text (`origin` to `ears.kind.origin`).
   - **Result:** `check-reduction-readiness` and `create-atoms` both answer 500, "Object.defineProperty called on non-object", so the tab shows an error. AC6 wants it to name the difference.
   - **Reach:** narrow. No graph operation was found that moves a property node, so it takes an import, a firmware change or a raw route.
   - **Asked change:** the walk stops at a place that holds a text, and the answer is `differs`.

3. **`src/operations/catalog/graph/_removal.js:416`** — **the concept *atom* can be deleted while it holds Atoms.**
   - **State:** `delete-concept` on *atom* when every element left in it is an Atom.
   - **Result:** 200 `deleted`, and the Atom is an element of nothing. The same call with an ordinary node in the Atom's place answers 409 `not-empty`. This diff brought it in: the new line skips every relationship with an Atom at its other end, so the superset's `HAS_ELEMENT` to the Atom isn't counted either.
   - **Asked change:** only a relationship that runs from an Atom into the node is skipped.

4. **`src/operations/catalog/graph/link-set.js:187`, `create-set.js:195`** — **sets can still put things in the two concepts, or take the two into others.** Neither operation was changed, and the ADR doesn't name them.
   - ***pet*'s superset linked under *tapestry value*'s:** every pet is then an element of *tapestry value*, without the label or a `HAS_TAPESTRY_VALUE`. That breaks the owner's "if and only if". Under *atom*'s, every pet is an element of *atom*.
   - ***tapestry value*'s superset linked under *pet*'s:** value nodes become words (`list-words` goes from 31 to 40). With *atom*'s, Atoms do (31 to 47).
   - **`create-set` under either superset** goes through, and such a set can then carry the same links.
   - **Reach:** one call by the owner or an admin, or a drag or "New set" on the Sets tab. `unlink-set` puts it back.
   - **Asked change:** both refuse with `made-elsewhere` when either end is in one of the two concepts, and the Sets tab doesn't offer it there.

5. **`ui/src/pages/explorer/SetsList.jsx:99`, `src/lib/explorerTapestry.js:62`, `src/operations/catalog/graph/list-nodes.js:175`** — **a name filter misses a value node by the name it shows.**
   - **State:** the Sets tab of *tapestry value* with more than ten values. Type "pointer", which is one of them.
   - **Result:** "No element here has “pointer” in its name.", though that row was in the list. A tapestry's Nodes list and the Nodes tab have the same gap, and sort value nodes as nameless.
   - **Asked change:** each filters and sorts by the name it shows.

6. **`src/lib/explorerChange.js:1332`** (`lineStates`) — **the Concepts card offers a removal the server always refuses.**
   - **State:** an ordinary word whose key is another word's value, so its concepts are *dog* and *tapestry value*.
   - **Result:** "Remove Rover from tapestry value" shows. A press gives the general refusal, and the button stays. "Remove Rover from dog" shows too, though *dog* is its last real concept, so the sentence that says so doesn't.
   - **Asked change:** *atom* and *tapestry value* count on the card as *word* does. `list-node-concepts` has to say which concepts those are.

### Non-blocking

1. **`create-atoms.js:101-105`, `_atoms.js:254`** — if *tapestry value* is deleted between the readiness step and the lock, the write goes through and its value nodes are elements of nothing. The window is very small. Ask: check that the membership was made, as is done for an Atom.
2. **`create-atoms.js:47`** — a word with no Tapestry JSON is refused with "the word doesn't fit all its JSON Schemas". Agents read this text; the tab has its own.
3. **`src/lib/explorerReduction.js:137`** — a word with Atoms but no JSON Schema reads "0 of its 0 JSON Schemas could not be checked."
4. **Texts that lag the code:**
   - `docs/GRAPH_OPERATIONS_CATALOG.md:91` still counts five rows about the word's own data, not six. The deletes' rows don't mention `has-atoms`.
   - `list-node-relationships.js:207`, `:255` and catalog row `:100` leave out the kinds `atom` and `tapestry-value`, and say "sixteen". `list-nodes.js:200` leaves them out too.
   - `src/operations/changes.js:86` and `:91` don't describe `from` and `field` as `atom-created` uses them.
   - `src/operations/catalog/lifecycle/_edits.js:57` cites ADR 0002 Decision 3, which says nothing of it. The story's Deviations do.
5. **Ways in that the ADR's Consequences doesn't name:** `import file` can restore a word's membership in *tapestry value* without the label or an Atom, and `import nostr` lets a letter's `z` tag join either concept. By reading only, so can the raw routes in `src/api/normalize/`. Ask: name them there. Closing them is a story of its own.
6. **`add-relationship`** takes an Atom as either end of a `CITES`. The pairing holds, but Decision 5 says no other operation changes an Atom.
7. **`find-relationship-record.js`** (about line 120) doesn't use `isReachedWord`, so a record that only *tapestry value* reaches would count as found. By reading only.
8. **`src/lib/explorerNonWord.js:69`** — where a read gives no kind, a value whose text is a UUID reads as nameless.
9. **`NodeReductionTab.jsx:88-93`** — after "Created", focus probably goes to a button the next read takes away. By reading only.
10. **`src/lib/explorerWords.js:319`** (X196) — "The Explorer only reads." stands above a button that writes. The owner was told, and hasn't said what it should read.

### Harness friction
1. none

## Verdict
**CHANGES_REQUESTED**

Six blocking findings. Blocking 1 and 4 also need an amendment to ADR 0002, and each fix needs a test that fails first.

## Round 2

**Date:** 2026-12-22
**Diff:** `git diff origin/staging...HEAD` at `3ce0a5c94`. The fixes since round 1 are `bfde682ad` and `97d365b0d` (ADR Amendment 1), `a6c16b184`, `eca4844a7` and `3ce0a5c94` (tests), and `3285ebd35` (code).

### In short

Fifteen of round 1's sixteen findings are fixed. The sixteenth, the sets of the two concepts, is fixed but for one view.

Three things need fixing. One is what is left of that finding. The other two are new: a way for the tab to say "matches" when a value is gone, and a way for Atoms to count as words on an instance whose two concepts were made with `create-concept`. None of the three changes or loses a word's data, and none is the case on david.tapestry.ninja today: both concepts were read there on 2026-12-22, and neither sits under another.

**How it was reviewed.** The session that wrote the fixes also wrote this round. Three new reviewers with no part in the work took the same three parts as before. The three blocking findings were then run again for this review.

### Quality gates (run by the reviewer)

- [ ] `npm test`: **not run**, by rule. CI runs it on the pull request.
- [x] **Scoped run at `1fee1b2e1`:** 403 suites, each alone through the safe wrapper, 6,234 tests passed. Two suites needed a second run, for the reasons in the test plan. `relationship-primitives` skipped its live probe, which the wrapper refuses.
- [x] **A fresh throwaway instance** (real Neo4j, real Tapestry LMDB): round 1's 54 checks, and 28 more for the fixes, all pass. The new walk of `list-set-links` answers in 27 ms over about a million crossing paths.
- [x] **By eye in a browser:** the tab's head line, making the Atoms (focus lands once, on "Its Atoms · 10"), the Sets tab of *tapestry value* and of an ordinary concept, the filters, and the Concepts card of a word that is also a value.
- [x] `harness-lint` clean; `src/firmware/graph-rules.js --check` current; UI built.
- [ ] Playwright: not run, by rule.

### Round 1's sixteen findings

| Finding | Now |
|---|---|
| Blocking 1, a yes the write refused | Fixed. 246,821 words the check passed all matched, circles and lists among them. One far-fetched case is left (Non-blocking 1) |
| Blocking 2, a 500 after a property node moved | Fixed: no throw in 987,284 changed states |
| Blocking 3, a delete that ignored an Atom | Fixed |
| Blocking 4, sets into and out of the two concepts | Fixed in the operations and the Tree view. **The Table view still offers "New set" at first** (Blocking 3) |
| Blocking 5, filters and sorts | Fixed. Two lists of relationships are left (Non-blocking 5) |
| Blocking 6, a take-out always refused | Fixed |
| Non-blocking 1 to 10 | Fixed. Three texts of the kind in 4 were missed (Non-blocking 9), and what 8 found holds on one more tab (Non-blocking 5) |

### New findings

#### Blocking

1. **`src/operations/catalog/graph/_atoms.js:197`** (`matchOf`): **the read says the Atoms match when a value is gone and the word's field is null.**
   - **Cause:** `null` stands both for "this Atom has no value node" and for the field's own null, so the two compare as equal. `rebuilt` leaves the field out.
   - **State:** a field holds the key of another word. The Atoms are made, the field is edited to null (its JSON Schema allows null), and the other word is deleted.
   - **Result:** after the edit the tab names the field, as it should. After the delete it says "matches". `create-atoms` answers the same. AC6 isn't met.
   - **Asked change:** a field that is no object, and whose Atom has no value, differs.

2. **`src/operations/catalog/graph/_atoms.js:39`** (`instanceOf`): **on an instance whose two concepts were made with `create-concept`, every Atom and value node is a word.**
   - **Cause:** `create-concept` puts each new concept's superset under *word*'s, and the two get the very addresses `create-atoms` looks for. The readiness step doesn't ask where they sit.
   - **Result:** `list-words` went from 31 to 47 after one word's Atoms. `unlink-set` refuses that link (`word-link`), and once there are Atoms, neither the concept nor the Atoms can be deleted. AC10, Decision 6 and Amendment 1 point 4 aren't met.
   - **Reach:** not david.tapestry.ninja, whose two were imported from files. But the refusal tells an owner of any other instance that "the concept atom" is missing, and this is the ordinary way to add one.
   - **Asked change:** `create-atoms` refuses while either superset sits under another set, and says so.

3. **`ui/src/pages/explorer/SetsTable.jsx:77`, `:429`**: **the Sets tab's Table view offers "New set" on both concepts until `list-set-links` answers,** and keeps offering it when that read fails. A form opened meanwhile stays open. The operation refuses, so nothing changes. Amendment 1 point 4 says the tab offers no "New set" there. **Asked change:** go by a fact the page has before a tab draws. ST2 wants the control on ordinary concepts while that read is out.

#### Non-blocking

1. **`_atoms.js:111`:** a property node that also sits under eight nested pairs of property nodes outside the word's concepts uses up the 1,000 steps. The check then passes and the write refuses. No operation is known to give a property node a second parent. Ask: follow the word's own concepts first, or say it in the ADR.
2. **Rules no suite notices when taken out:** `_atoms.js:160` (the word's own fields first), `:133` (the re-matching), `:119` (the fallback to another concept's places), `:111` (the limit); `create-atoms.js:56` (causes that are `unchecked`); `NodeReductionTab.jsx:102` (focus once).
3. **`create-atoms.js:141`:** a word whose Tapestry JSON holds only `graphContext` passes, and each call answers `created` with 0 Atoms.
4. **`_atoms.js`:** when two Atoms' property nodes later come to stand in the same two sections, the answer can depend on the Atoms' keys (3 cases in 987,284).
5. **Values in two lists of relationships:** `list-concept-relationships` gives no `kind`, so a value that looks like a tapestryKey reads as nameless there; `list-node-relationships` sorts values by code point ("Dutch, Lop, dutch"), where point 7 says "wherever a list sorts".
6. **`ElementsTable.jsx:278`:** "New element" shows on both concepts, and `create-element` always refuses. When empty, the tab asks the reader to press it.
7. **`NodeReductionTab.jsx:281`:** "Check again" with the card open moves focus to a button that then goes.
8. **`graph adopt`** is another way into the two concepts, through import's code. Amendment 1 point 10 names only `import nostr`.
9. **Texts that lag:** `describe-non-word.js:43`, `lookup-name.js:84` and catalog rows `:76` and `:99` leave out the two kinds. In the words guide, row K26 gives X196 for all of Advanced, and 5.22's introduction doesn't say where X301 and X302 come from.
10. **A set linked under *tapestry value* before this story** still takes nodes through `create-element` and `add-to-concept`. `unlink-set` clears such a link. No instance is known to have one.

### What else was checked and found right

- **Every operation that writes a membership, a set link or a relationship** was tried against the two concepts and an Atom. Each refuses, and changes nothing.
- **On a graph without the two concepts,** 353 answers of 12 reads are as they were before this story, but for the new members. Every answer fits its declared shape.
- **The fixes' tests hold.** With a fix undone or weakened, its own test fails, but for the rules in Non-blocking 2.
- **The words** are the same in the code, the ADR and the guide.
- **The authors' random check** claims what it covers, but it changes nothing after the Atoms are made, so it says nothing of AC6. Blocking 1 lies there.

### Could not verify

- The write's locks with two calls at once, beyond the throwaway instance's own trial.
- `create-concept` and then `create-atoms` as one chain. The two halves were run apart, since the stand-in graphs each lack a piece.
- Screen readers. `map-fields`, `mark-field`, `add-property`, `rules repair` and the tapestry operations against the two concepts.

### Verdict (round 2)

**CHANGES_REQUESTED**

Three blocking findings, each needing a test that fails first. Blocking 2 needs a line in ADR 0002, since it adds a reason `create-atoms` refuses.

---

## Round 3 (2026-12-23)

**Diff:** `362ae573d..02b2b0f76`, the fixes to round 2's thirteen findings. Two fresh reviewers read it, one on how Atoms are read and made, one on the other operations, the Explorer and the texts. The lead ran each finding's proof again where one is given below.

### Quality gates (run by the reviewer)

- [ ] `npm test`: **not run**, by rule. CI runs it on the pull request.
- [x] **Scoped run:** 415 suites, each alone through the safe wrapper, 6,535 tests passed. What changed after that touches 19 suites, which passed again at `02b2b0f76`.
- [x] **A fresh throwaway instance:** the checks of rounds 1 and 2 passed again, with new ones for these fixes. Taken down since.
- [x] **By eye in a browser:** *tapestry value* offers neither "New set" nor "New element", with its links read held back too.
- [x] `harness-lint` clean; UI built.
- [ ] Playwright: not run, by rule.

### Round 2's thirteen findings

| Finding | Now |
|---|---|
| Blocking 1, a false "matches" | Fixed: none in 273,735 reads after changes |
| Blocking 2, the two concepts under another set | Fixed. It refuses wherever a set holds either, and not where both stand alone, as on david.tapestry.ninja |
| Blocking 3, "New set" while a read is out or failed | Fixed |
| 1, other trees over a property node | **Not wholly** (finding 2) |
| 2, rules no test noticed | Fixed, but for one line (finding 9) |
| 3, a word with no data | Fixed, but for one kind (finding 5) |
| 4, several places for one Atom | **Not wholly** (findings 2 to 4) |
| 5, values in two more lists | Fixed |
| 6, "New element" | Fixed |
| 7, "Check again" and the focus | The focus stays, but **the page now scrolls** (finding 1) |
| 8, `graph adopt` | Fixed |
| 9, texts that lag | Fixed, but for one row (finding 7) |
| 10, a set linked before the story | Fixed. The advice is wrong for a nested set (finding 8) |

### New findings

#### Blocking

1. **`ui/src/pages/explorer/NodeReductionTab.jsx:276`: "Check again" scrolls the answer off the screen.** The fix gives the focus back to the button, and the browser scrolls to it. In Chromium at 1280×760 the verdict's top is 169 px above the window for a short checklist and 1,231 px for a long one. Before the fix it stood in view. It happens on every press where the button is below the fold. **Asked change:** give the focus without scrolling.
2. **`src/operations/catalog/graph/_atoms.js:112`** (`placesOf`): **the check can still pass a word that `create-atoms` refuses, and a dry run can say yes and the next call no.** The walk down also goes under lists and under a second node of the same name, which the check skips, and those can use up its steps. The order depends on the Atoms' random keys: eight dry runs of one word gave six yeses and two noes. It takes nine or more nested pairs of property nodes under a list, so no word known is touched. But Amendment 2 point 4 says neither can happen. **Asked change:** follow the places the word has first, all of them.

#### Non-blocking

Findings 3 and 4 need a property node with two parents, which firmware's rule `property-has-one-parent` reports, and which came after the Atoms were made.

3. **`_atoms.js:153`** (`settle`): where two Atoms can each stand in two places and one field is edited, the read can name both fields as different. An Atom takes a place that another holds rightly, with a free one beside it.
4. **`_atoms.js:188`** (`holds`): an object's Atom counts as fitting any object, so two objects can be read the wrong way round, and the read says they differ when nothing was edited.
5. **`_reduction.js:304`:** a word that holds only `word.wordTypes` and `word.coreMemberOf` has no data of its own either, but is told that `word` can't be a value node. It is refused, as it should be.
6. **`_atoms.js:184`, `:196`:** each Atom's places are worked out twice.
7. **`docs/GRAPH_OPERATIONS_CATALOG.md:91`:** the causes leave out `no-data`.
8. **`_elements.js:219`:** the refusal says `unlink-set` takes the set out from under the concept. For a set nested in another there, it is the other set's link that has to go.
9. **`NodeReductionTab.jsx`:** no test notices when the line that forgets a press is taken out.
10. **`NewConceptForm.jsx:124`** (by reading only): after making a concept that takes *atom*'s or *tapestry value*'s address, the form sends the focus to "New element", which isn't there.

### What else was checked and found right

- **Without such trees,** each of 71,959 words the check passed was made and matched. 1,000 flat fields take 15 ms and three statements.
- **`atomsOnly`** is true for the two concepts alone, and adds no query. **On an instance with the two concepts and on one without,** 67 answers each are as they were, but for that one new member.
- **No ordinary set is refused** by `create-element` or `add-to-concept`. `move-element` refuses too.
- **The two relationship lists** page to the same rows as a whole read. The two queries added to `list-concept-relationships` take the page's keys alone; `list-node-relationships` gained a line in one it had.
- **The tests hold:** of 21 rules broken on purpose by the two reviewers, 18 were noticed. One of the others changes nothing, one is finding 9, and one is the order of what an object's Atoms say, which goes with finding 4.

### Could not verify

- Query plans and timings on a graph of millions of nodes.
- Screen readers, and browsers other than Chromium.

### Verdict (round 3)

**CHANGES_REQUESTED**

Two blocking findings. Both are in fixes the owner already asked for ("Fix all thirteen"), so they go back to be finished, with a test that fails first for each.

## Round 3, checked again (2026-12-23)

**Diff:** `065c2fba5..d4f71817c`, the fixes to round 3's findings, and `3635fb9e8`, which finishes the eight small points below. The same two reviewers went over the first, each with its own checks. The lead made and checked the second.

### Quality gates (run by the reviewer)

- [ ] `npm test`: **not run**, by rule. CI runs it on the pull request.
- [x] **Scoped run:** the 65 suites these fixes touch, 1,554 tests, passed after the last change to the code. The one suite whose scenes changed after that ran again, and passed.
- [x] `harness-lint` clean; UI built.
- [x] **In Chromium:** "Check again" leaves the verdict in view and keeps the focus, by keyboard and by mouse, at six window sizes. The old code, built the same way, scrolls it away.
- [ ] **A real Neo4j:** not run again. No query changed since the check in round 3; what changed is worked out from the answers.
- [ ] Playwright: not run, by rule.

### Round 3's findings

| Finding | Now |
|---|---|
| Blocking 1, "Check again" scrolls the answer away | Fixed |
| Blocking 2, the check passes what the write refuses; answers that hang on a key | Fixed: 187,010 words the check passed were each made and matched, and none of 561,030 reads after changes hung on a key |
| 3, two fields named for one edit | Fixed |
| 4, two objects read the wrong way round | Fixed, and since for objects that are half edited too |
| 5, a word with only its word types | Fixed |
| 6, places worked out twice | Fixed: the worst case went from 3.2 s to 1.6 s |
| 7, a catalog row | Fixed |
| 8, whose link to take out | Fixed, since the advice was still wrong for a set nested in one that stands nowhere else |
| 9, the line that forgets a press | Fixed: RP33 notices |
| 10, a form's focus | Left as it is, by reading only; a follow-up |

### What the reviewers asked for, all done

None was blocking.

1. **The readiness suite could fail whole beside other suites,** as in CI: its scenes' 3,682 entries were written one at a time. They are written at once now.
2. **Two objects, half of each edited,** could be read the wrong way round. An object's Atom goes where most of it holds.
3. **An Atom that hangs from two others** is read by its key. No operation makes one. The ADR says so.
4. **No test held that an empty `word` is a field.** RA27 does.
5. **The advice on `unlink-set`** (finding 8). AK15 now follows it, and the set takes a node.
6. **Finding 5's fix also lets a word pass** whose `word` section holds only word types, beside other data. That is right, and now the ADR says it and RA27 holds it.
7. **Six sentences** in the ADR, the story, the test plan and this review said more than was so. They are corrected, three of them above.
8. **Two scenes shared a key** in the tests' store. No answer changed; they have their own now.

### What is left, and known

- After property nodes have moved, so that some Atoms fit nowhere, the read can name a field or two more than it must, about once in 2,900 changed words. It never says "matches" wrongly.
- Query plans and timings on a graph of millions of nodes, screen readers, and browsers other than Chromium weren't tried.

### Verdict (round 3, checked again)

**PASS**

Nothing blocking is left, and each acceptance criterion holds. One sentence was new to the owner: X303, "It has no data of its own.", approved on 2026-12-23 with shipping to staging. The first write on david.tapestry.ninja, the acceptance criterion's own proof on a real word, comes after staging and needs the owner's yes.
