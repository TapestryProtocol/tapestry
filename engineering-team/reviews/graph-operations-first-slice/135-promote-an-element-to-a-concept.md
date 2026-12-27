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

## Verdict
**CHANGES_REQUESTED**
