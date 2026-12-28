# Review: Story 135 — an element becomes a concept, and stays the same node

**Reviewer:** Claude (acting as Reviewer)
**Date:** 2026-12-27
**Diff:** `git diff origin/staging...HEAD` (commit 90c2e6c96; base 17852499b)
**Round:** 1

A second reviewer that had not written the code read the diff first. Both blocking findings are its own; the Reviewer reproduced each on a real Neo4j.

## Quality gates

- [ ] `npm test`: `20261227T054944Z-22126-2d1b [story-135-final] … on 3878aaf9 — FAIL, exit 1, 15279 passed, 2 failed, 670 skipped, 857/857 suites; failed: sign-in-handshake`. No code or test has changed since `3878aaf9`, so it was not run again for this round.
  - `sign-in-handshake` is not this story's: on `staging` at `17852499b`, 24 of 40 runs failed the same two tests with eight running at once (OPEN.md row `2026-12-27-sign-in-suite-log-race`).
- [x] The checks the test plan leaves to review, on Neo4j Community 5.26.10 (the version in the Dockerfile), with the instance's constraints, through the real driver, write path and stored-JSON refresh. The scene was the suite's own, 3,860 nodes and 4,397 relationships.
  - A dry run answered `would-promote` and changed no node. The real call answered `promoted`; the same call again, `already-concept`.
  - The promoted graph had 3,946 nodes and 4,502 relationships, as the stand-in's had. They differed only in the history entry (non-blocking 1, and the caller's key, which this run left out) and in the key order of three ENUMERATES relationships' properties, which means nothing.
  - `check-concept` passed, and `create-element` made an element of the new concept.
  - Decision 5's scan took 0.11 to 0.26 seconds over 104,802 nodes. None had JSON kept in the LMDB, so reading those is not timed.
- [x] The Explorer in a browser, over that promoted graph: the concept's Graphical View draws it with its core nodes and three properties; its Overview opens; *rabbit breed* still lists its 21 elements. No request failed. The overall Graphical View was not opened; PR3 covers the read behind it.

## Spec adherence
- [ ] Every acceptance criterion has a passing test. **AC2 is not met in two cases** (blocking 1 and 2), which no test covers.
- [x] No criterion is silently dropped.
- [x] No behavior added that isn't in the story, but for non-blocking 6.

## ADR adherence
- [x] Files changed match the ADR and its Amendment 1. No new dependency.
- [ ] Decision 5 is broken by blocking 2, and Decision 7 by blocking 1.

## Concept-graph integrity
- [x] Handles are in `kind:pubkey:slug` form; no assistant key is hardcoded.
- [x] No firmware definition changed, so no reinstall is needed.

## Things tests can't catch
- [x] No secrets, debug logging or commented-out code.
- [ ] Concurrency: blocking 1.
- [x] Labels and relationship types never come from input.

## House rules check
- [x] No new lint, typecheck or build tooling.

## Findings

### Blocking
1. **`src/operations/catalog/graph/promote-to-concept.js`, step 7 (`W.planOf`) and step 9 (`F.writeCopies`)** — another person's edit can be lost without a word. The text of each other node that names the old address is read without a lock on that node, and written back whole after the concept is made. An edit saved in between is overwritten.
   - Reproduced on Neo4j 5.26.10: Clover, an element of *rabbit*, held the address. `graph update-node` on Clover answered `updated` after the scan; the promotion then answered `promoted`, and Clover's new description was gone.
   - Asked change: lock each node to be readdressed, in tapestryKey order, and read its text again under the lock before deciding or writing. Add a test whose holder shares no concept with the promoted node.
2. **`src/operations/catalog/graph/_readdress.js:31` (`names`), used by `follow` and `change`** — an address right after a line break or tab in a JSON text is missed: neither changed nor refused. In JSON text a line break is written `\n`, so a letter seems to stand before the address.
   - Reproduced on Neo4j 5.26.10: with a line break, and with a tab, the call answered `promoted` and the old address stayed; with a space it was refused `named-by-address`, as it should be.
   - Asked change: decide on the parsed strings, values and keys, not on the escaped text. Cover another node's JSON, the promoted node's own, and JSON kept in the LMDB. Add line-break and tab cases.

### Non-blocking
1. **`promote-to-concept.js:89`** — on a real Neo4j the history entry holds whole numbers as `{"low":39999,"high":0}`. `graph delete-node` does the same, because `toJS` (`src/lib/neo4j-driver.js:207`) leaves a node's own properties unconverted. The value can be recovered. OPEN.md row `2026-12-27-history-numbers-as-driver-objects`.
2. **`src/api/concept-graph/index.js:61`, `ui/src/utils/conceptCounts.js:49`, `src/api/brain/index.js:77`** — these older counts take only elements labelled `NostrEvent` or `ListItem`, so a promoted node drops out of its breed's count there. The graph operations and the Explorer still count it. Any concept header with no event has this gap today. OPEN.md row `2026-12-27-old-counts-miss-header-elements`. The ADR's statement that promotion leaves no reader to change is therefore wrong, and should be corrected with the fix round.
3. **`_readdress.js:113`** — the promoted node's own `tapestryOwnSections` is neither followed nor refused. It takes an odd or imported node. Best fixed along with blocking 2.
4. **`_concepts.js` (`renameRows`)** — a node whose `name` and `tapestryValue` differ is promoted under the second, and a later rename then moves neither.
5. **`_elements.js:573`** — the comment says an element's address never changes; now it can.
6. **`_concepts.js` (`renameRows`)** — any header whose name differs from its concept's only by case now follows a rename, not only a promoted one. An improvement, noted because it reaches past the story.
7. **`promote-to-concept.js`, step 6** — `invalid-fields` also refuses when a concept's fit could not be judged before and fails now. The ADR says only "fits before".

### Harness friction
1. The test plan said a real Neo4j could not be run on this machine. It can: Maven Central has the server's own packages, and a few lines of Java start it.

## Verdict of round 1
**CHANGES_REQUESTED**

---

# Round 2 (2026-12-27)

**Diff:** `060737aba`, on `staging` as merged at `d5aed5aa` (reviewed at e7acc7a77). The same second reviewer read it first; the Reviewer reproduced its blocking finding.

## Quality gates
- [ ] `npm test`: `20261227T171641Z-20957-a8ff [story-135-round-2b] … on d5aed5aa — FAIL, exit 1, 15397 passed, 1 failed, 670 skipped, 863/863 suites; failed: sign-in-handshake`. The one failure is the log race of OPEN.md row `2026-12-27-sign-in-suite-log-race`; alone the suite passed 3 of 3. No code has changed since.
- [x] Neo4j 5.26.10, as in round 1. A promotion ran four times against a steady stream of edits, 61 in all, to two nodes that named the address. Each time it answered `promoted`, each node's last edit was kept and no old address was left; one transaction a round was tried again.

## Round 1's findings
- [x] **Blocking 1, the lost edit: fixed.** What is written always comes from a read made under that node's lock. A holder deleted, changed, made unsafe to change, or added meanwhile is handled.
- [x] **Blocking 2, the line break and tab: fixed.** The asked change was to decide on the parsed strings; the fix widens the pattern on the escaped text instead. That does what was asked, and also sees JSON held inside a string.
- [x] Non-blocking 3 and 5: fixed.
- [ ] Non-blocking 7: its fix is the new blocking finding. The finding itself misjudged what "could not be judged" means for *word*.
- Non-blocking 1 and 2 are in the ledger; 4 and 6 stand as noted.

With each fix taken out in turn, PR27, PR28 and PR29 fail. PR27 with no locks at all fails on an address left behind, not on the lost edit; with locks and no second read it fails on the lost edit.

## Findings

### Blocking
1. **`src/operations/catalog/graph/promote-to-concept.js:266`** — `before.fits === true` turns off the `invalid-fields` refusal for *word*. An element with no event has no `graphContext`, so its check against *word* answers `fits: null, waiting: true`, which means that everything else fits. *word* is also where a promotion changes the most.
   - Reproduced on Neo4j 5.26.10: with *word*'s schema allowing three `wordTypes` at most, Holland Lop had three and fitted. The call answered `would-promote`, with *word* `fits: false`. (Corrected in round 3's fix: the Reviewer's first run allowed two, which Holland Lop never fitted, so it did not show the fault. The second reviewer's case did, and so does this one, run on `5ec4a9b2b`.)
   - It breaks AC2 and Decision 6. It needs a *word* schema tighter than firmware's, and the answer does say the node doesn't fit, but nothing turns a concept back.
   - Asked change: refuse when it fails now and before it either fitted or was only waiting for `graphContext`. Add a test on *word*; PR14's case uses another concept.

### Non-blocking
1. **`_readdress.js:37`** — an address with a letter right against it is still missed without a word, as in Chinese or Japanese text, which has no spaces: `参照39999:…`. Only a digit before the address could make it another one, so letters and `_` before it can count as naming it. Best fixed with the blocking one. What follows an address can't be told from a longer address, and PR26 leaves that alone on purpose.
2. **`promote-to-concept.js:290`** — sections that don't parse are refused with the wrong reason; `beside.why` holds the right one.
3. **ADR 0135** — three statements to put right. A node that starts naming the address after the last scan keeps the old one, which Neo4j has no lock for. The scan runs at least twice when any node names the address; at 0.13 to 0.25 seconds each over 103,860 nodes that is no cost to worry about. And more than three older readers skip a promoted node; `ui/src/pages/concepts/ConceptList.jsx:26` and `src/api/normalize/index.js:2102` do too.

## Verdict of round 2
**CHANGES_REQUESTED**

---

# Round 3 (2026-12-28)

**Diff:** `b30702dd0`, with `staging` merged at `772fc5d6` (reviewed at 986d4a695). The same second reviewer read it first.

## Quality gates
- [x] `npm test`: `20261227T184920Z-1228-4fe7 [story-135-round-3] started 2026-12-27T18:49:20.306Z on 772fc5d6 — PASS, exit 0, 15426 passed, 0 failed, 670 skipped, 864/864 suites`. Only the two lines that record the owner's approvals have changed since.
- [x] Neo4j 5.26.10, on the fixed code: the *word* case of round 2 is refused `invalid-fields`; the line-break, tab and space cases are refused; four promotions against 58 edits to two nodes that named the address each answered `promoted`, with each node's last edit kept.

## Round 2's findings
- [x] **Blocking 1, *word*'s check: fixed.** The second reviewer ran each combination of fitting before and after, in a dry run and for real; each gave the outcome Decision 6 asks for.
- [x] Non-blocking 1, 2 and 3: fixed.

With each fix taken out in turn, only its own test fails, for the right reason: PR30, PR28 and PR29.

## Every criterion
- [x] AC1 to AC5 each have passing tests (the test plan's table), and Amendments 1 to 3 of the ADR and of the test plan are approved by the owner.

## Findings

### Blocking
None.

### Non-blocking
1. **`promote-to-concept.js:290`** — when only the node's `tapestryOwnSections` is in the way, the reason says "its JSON". The refusal itself is right.
2. **ADR 0135, Amendment 3** — "at least twice when one does" isn't so for a call refused at its first scan, which scans once.
3. Round 1's non-blocking 4 and 6 stand as noted; 1 and 2 are in the ledger.

### Not checked
- How long the scan takes when many nodes keep their JSON in the LMDB.
- The overall Graphical View in a browser. PR3 covers the read behind it, and the concept's own Graphical View was opened in round 1.

## Verdict
**PASS**
