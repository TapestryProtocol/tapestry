# Review: Story 2 — Create a word's Atoms

**Reviewer:** Claude (acting as Reviewer)
**Date:** 2026-12-22
**Diff:** `git diff origin/staging...HEAD` at `5833de402` (merge base `bd3c2a18f`; story `812feb461`, ADR `aae573410`, tests `17cc0d83d` and `d08f7effa`, implementation `073627e18`, staging merged in as `d8410b4d1`)
**Story:** `engineering-team/stories/node-reduction-verdict/2-create-a-words-atoms.md`
**ADR:** `engineering-team/decisions/node-reduction-verdict/0002-create-a-words-atoms.md`
**Test plan:** `engineering-team/stories/node-reduction-verdict/2-create-a-words-atoms.test-plan.md`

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
