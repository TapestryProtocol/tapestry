# Build Audit: Node reduction, can this word be reduced?

**Book:** `engineering-team/audits/node-reduction-verdict/book.md`
**Date:** 2026-12-26
**Branch / commit range:** five merges to `staging`, 2026-12-22 to 2026-12-25 (UTC)

| Pull request | Merge | What | Size |
|---|---|---|---|
| TapestryProtocol/tapestry#582 | `cbfda2bae` | Story 1 | 24 files, +2,738 −115 |
| #611 | `632cd9f1e` | Story 2 | 153 files, +6,350 −640 |
| #616 | `92cce0f8b` | A fix to story 2, after it shipped | 10 files, +227 −14 |
| #619 | `3ce8a8ff6` | Story 3 | 43 files, +2,995 −139 |
| #647 | `82cb7a0ab` | Story 5 | 22 files, +1,250 −140 |

Records only: #585 (story 1 on production) and #653 (what staging was given).

**Provenance:** Acceptance-frame, confirmed by the owner at story 1's Planning gate. He added a bullet with story 3 and one with story 5.
**Confidence:** high. The owner answered every gate, everything is merged, and words on two instances have real Atoms.

> The as-built record. It proposes nothing; `prd-seed.md` does that.
>
> **Added to on 2026-12-26, after the close.** Two sessions wrote this close at the same time (§ 7, F13). What only the second had came in through TapestryProtocol/tapestry#657: the look of 2026-12-25 in § 5, four items and two details in § 6, and F7 to F13 in § 7, with a note on F3.

## 1. What shipped

- **The tab "Node reduction" says whether a word can be reduced,** at the top and in words. When it can't, it gives each reason and names the fields behind it. The two property tree rows that step 1 left as placeholders give real results. *`stories/node-reduction-verdict/1-can-this-word-be-reduced.md`*
- **A word that can be reduced can be given its Atoms,** with its value nodes and the relationships between them. The owner or an admin asks for it, one word at a time, after a card that counts what will be made. Nothing is stripped from the word. *`2-create-a-words-atoms.md`*
- **The tab compares a word's Atoms with its data,** and names the fields that differ. *Story 2.*
- **Atoms and value nodes aren't counted or shown as words,** and a word that has Atoms can't be deleted. What its Atoms point to can still be changed, and the tab then says what differs. *Story 2.*
- **A word's page draws its Atoms** on a tab "Graphical View", beside the property tree of the one concept it is seen from. The Atoms a word would get are drawn dashed. *`3-the-picture-of-a-words-atoms.md`*
- **The Atoms can be created from that picture too.** For a word of several concepts, the card says that they are made for all of them. *`5-create-atoms-from-the-picture.md`*

## 2. Epics & stories rolled up

### Epic: `node-reduction-verdict`

| Story | Delivered | Status | Review |
|---|---|---|---|
| #1 can-this-word-be-reduced | The verdict and its reasons | Done | `reviews/node-reduction-verdict/1-can-this-word-be-reduced.md`: passed in round 3, and again in round 4 |
| #2 create-a-words-atoms | `graph create-atoms`, and the tab's button | Done | `2-create-a-words-atoms.md`: three rounds asked for changes, then it passed. `tapestry-value-page-caption.md` for the fix |
| #3 the-picture-of-a-words-atoms | `graph describe-atoms`, and the picture | Done | `3-the-picture-of-a-words-atoms.md`: passed once round 1's nine findings were fixed |
| #4 names for Atoms, and a page for a value node | Nothing. It was proposed with story 3 and never planned | Carried forward (§ 6) | — |
| #5 create-atoms-from-the-picture | The button on the picture's tab | Done | `5-create-atoms-from-the-picture.md`: passed in round 2 |

## 3. As-built inventory

- **Operations:** two new ones. `graph create-atoms` is a write for the owner and admins, with a dry run. `graph describe-atoms` is a read that places a word's Atoms, made or proposed. `graph check-reduction-readiness` also answers whether the word can be reduced (`reducible`, `data`), and how its Atoms compare with it.
- **Refusals:** `has-atoms` on every operation that would delete a node with Atoms of its own. `made-elsewhere` on changing an Atom, or adding to or taking out of the two concepts, by hand. `not-ready` where the instance lacks what Atoms need.
- **Pages:** the "Node reduction" tab's answer, its rows and "Its Atoms"; the tab "Graphical View" on a word; and Atoms and values named or marked as such in the Explorer's lists.
- **Main code:** `src/operations/catalog/graph/_reduction.js`, `_readiness.js`, `_atoms.js`, `_atomPlaces.js`, `create-atoms.js` and `describe-atoms.js`; `src/lib/explorerReduction.js` and `explorerWordAtoms.js`; `ui/src/pages/explorer/NodeReductionTab.jsx`, `WordGraphical.jsx`, `WholePicture.jsx` and `CreateAtoms.jsx`.
- **Domain, in the graph and not in firmware:** the concepts *atom* (`39998:<SBA>:atom`) and *tapestry value* (`39998:<SBA>:tapestry-value`), and the relationship types `IS_ATOMIZED_INTO`, `IS_AN_ATOM_OF` and `HAS_TAPESTRY_VALUE`. The owner put them on david.tapestry.ninja on 2026-12-21 and 2026-12-22, and on staging on 2026-12-25.
- **Data & contracts:** node labels `Atom` and `TapestryValue`. A value node's tapestryKey is the value itself. The change entries `atom-created`, `value-node-created` and `value-node-shared` are new. No event kind, no firmware file and no dependency changed, and no reinstall is needed.

**Where it is, on 2026-12-26:**

| Instance | Story 1 | Stories 2 and 3 | Story 5 | Words with Atoms |
|---|---|---|---|---|
| staging | yes | yes | yes | "nostr.wine": 6 Atoms, made by the owner from the picture on 2026-12-25 |
| david.tapestry.ninja | yes | yes | with its next nightly update | "Holland Lop, from 81b2ba84": 9 Atoms, made on 2026-12-23 |
| production | yes | no | no | none |

## 4. Deviations from intent

| # | Specified (anchor) | Built | Type | Rationale (source) | Product impact | Carry-forward |
|---|---|---|---|---|---|---|
| 1 | Story 3's AC8 and its "Out of scope": the picture's tab changes nothing | The tab can create the word's Atoms | intentional-change | The owner's ask of 2026-12-25 (story 5; ADR 0004) | The Atoms are made where they are seen | — |
| 2 | Story 4, listed in the epic | Not built | deferred | The owner took story 3's pick that it could wait (story 3, question 3), and agreed on 2026-12-26 to close with it as future work. It was never a bullet of the frame | Atoms read "no name of its own" in lists, and a value has no page | § 6 |
| 3 | The epic: the tab will say whether a word **is** reduced, and reduce it if not | It says whether a word **can** be, and stops at Pre-reduced | deferred | "Nothing is stripped yet" (owner, 2026-12-21). The frame says the same | A word with Atoms has its data in two places | § 6 |
| 4 | Stories 2 and 3: putting the two concepts and the three types on another instance is out of scope | The owner imported them on staging | added-beyond-scope | He asked for it, to try story 5 (story 5, Evidence) | Atoms can be made on staging | Row `2026-12-26-atoms-need-owner-import` |
| 5 | The two concepts as on david.tapestry.ninja | On staging, neither has a placeholder validation node, and the descriptions are not the owner's own | interpretation | The file was made for staging without a copy of his (story 5, Evidence) | None seen. No JSON Schema checks the two concepts' elements on either instance | § 6 |
| 6 | ADR 0002 as first accepted | Two amendments, with 29 points between them | constraint-discovered | Reviews 1 and 2 of story 2 found cases it left open, each put to the owner | None left but the known limits (§ 5) | — |
| 7 | Story 2, AC10: a value node is never shown as a word | The page of *tapestry value* first said "The words that belong to…" over its values | constraint-discovered | Seen on the first real Atoms, and fixed the same day (#616; story 2, "After staging") | Fixed | — |

**A correction.** Story 2's evidence said the tab draws for "Rover" and for "wot.grapevine.network", "which can be reduced". Only the second can. "Rover" had three rows not passing after *word* was fixed, all of them *dog*'s (`stories/word-property-nodes/3-fix-word-on-staging.md`). The sentence was misread that way on 2026-12-25, so this close makes it plain.

**Undocumented work:** none. Fifteen changed files under `src/` and `ui/` aren't named in a story, ADR, plan or review. Each was read against the diff, and follows from ADR 0002's Decisions 5 to 8 or its amendments, or from ADR 0003's shared drawing.

## 5. Quality state at close

- **Test gate over the closed tree:** `20261226T020204Z-28523-f436` on `6d66427f1`, PASS, 15111 passed, 0 failed, 657 skipped, 843/843 suites. Only this line had changed when the close merged. #657 then added records only, and its CI is the full run over them.
- **At the last review** (story 5, round 2): `20261225T045234Z-1754-b9ef` on `6c10dde2`, PASS, 14,751 passed, 0 failed, 665 skipped, 814/814 suites. CI passed on each of the five pull requests before its merge.
- **On a real instance, read back after each write:** the JSON rebuilt from the Atoms matches the word's own and fits each of its JSON Schemas, for both words. A second run is refused or changes nothing. "Holland Lop" was also compared before and after, and is unchanged.
- **Seen by the owner:** "Holland Lop's atoms look right" (2026-12-23), and story 5's button, sentence and redrawn picture on staging (story 5, Evidence).
- **Looked at on 2026-12-25,** signed in, in Chrome, changing nothing: on david.tapestry.ninja, both of "Holland Lop"'s tabs and *tapestry value*'s Elements tab; on staging, "Graphical View" for "nostr.wine" and "wot.grapevine.network". Each showed what its story says. For the last, the card counted 6 Atoms, 6 value nodes and 0 shared. After "Cancel" and a reload the word still had no Atoms.
- **Not seen on a live instance:** two Atoms that share one value node (story 2, AC2), and a word edited after its Atoms were made (AC6). No live word has met either case. The suites and a scratch instance cover both.
- **Not tried:** a graph of millions of nodes, a screen reader, and browsers other than Chromium.
- **Known limits, all accepted:**
  - Nothing takes Atoms out again, so a run made by mistake takes a restored backup.
  - The raw routes, `import file`, `import nostr` and `graph adopt` can still break the pairing of a value node's label, membership and Atom (ADR 0002, Consequences; Amendment 1, point 10; Amendment 2, point 8).
  - After property nodes have moved, the read can name a field or two more than it must. It never says "matches" wrongly.
  - A card open on the picture can hold old counts if "Create its Atoms" is pressed while a restore of the word's firmware version is still out, or if that restore's answer is lost. The review marked closing this as optional, and the owner chose on 2026-12-26 to leave it.
- **Epic close-out:** the epic is Done. Its folders stay outside `done/`, since the headers of eleven test files, two open ledger rows and the design handoff cite them (§ 7, F2).

## 6. Carry-forward register

- [ ] Names for Atoms in the Explorer's lists, and a page for a value node (§ 4 #2; was story 4).
- [ ] Saying whether a word **is** reduced, and stripping it, when the owner asks for it. Where a word's nostr facts go is settled first, so that nothing of the self is lost (the epic's guardrails; story 1, Out of scope). Two more things are settled first:
  - whether an element the software itself reads, such as a relationship type, may be stripped (story 1, Out of scope);
  - what happens to an Atom whose value is another node's key, when that node is deleted (story 2, Out of scope).
- [ ] Why so few words can be reduced. On 2026-12-22 about 38 of david.tapestry.ninja's 3,041 words could be (story 2). What held the rest back, as counted on 2026-12-21 (story 1, What real words look like):
  - 1,187 words are part of a concept's structure, which can't be reduced for now;
  - of the 1,718 plain elements, 1,287 have a list and 72 have a value too long to be a key. Only 279 met every rule on their own data;
  - 43 of 92 concepts had no property nodes though their JSON Schema has fields (*word* has them since), and others have a JSON Schema that fails one of its own JSON Schemas (story 2, Out of scope). Repairing these in the graph could raise the 38 to about 279, and no further.
- [ ] Taking a word's Atoms out again, and having them follow an edit. Until then a word with Atoms can't be deleted, and one that is edited stays out of step (story 2, Out of scope; ADR 0002, Consequences).
- [ ] Atoms for lists, for long values and for values that aren't texts, and for many words at once (story 2, Out of scope).
- [ ] The two concepts and the three types on other instances, or in firmware: row `2026-12-26-atoms-need-owner-import`. An instance also needs the corrected *word*: row `2026-12-22-corrected-word-not-in-firmware`.
- [ ] Production has story 1 alone. The rest goes there at the owner's word: "we can wait to advance it to production" (2026-12-23).
- [ ] What *atom* and *tapestry value* are checked by. The placeholder validation nodes on david.tapestry.ninja check nothing yet, and staging has none (story 2, Out of scope).
- [ ] The other ways that can break the pairing of a value node (§ 5, known limits).
- [ ] A tapestry file leaves Atoms out, since they have no address, and lists each link it leaves out. A backup keeps them (ADR 0002, Consequences). So a word moved by file arrives without its Atoms.
- [ ] The marks' failure strip that outlives a new read, found in this book's review: row `2026-12-23-marks-strip-outlives-new-read`.
- [ ] The property node `definition`, which says nothing of its type: row `2026-12-22-definition-property-node-lacks-word`.
- [ ] Small points the reviews left, none of them blocking:
  - when a change's answer is lost and the word is read again, the tab can say "The Atoms of {name} are not created" over Atoms that were made. "Try again" counts first, and clears it (review 5, round 2, non-blocking 3);
  - a press that waits for an older count still asks for its own after the reader has left the tab. It makes nothing (the same, 2);
  - "Node reduction" can show a count asked for before "Check again" (the same, 4);
  - a change entry's page names the Atoms it made, and not the value nodes (ADR 0002, Consequences);
  - after making a concept at *atom*'s or *tapestry value*'s address, the form sends the focus to a button that isn't there. Found by reading only (review 2, round 3, finding 10);
  - a property tree that is too large through several nodes for one field says so in the picture, where "Node reduction" doesn't. Found by reading only (review 3, Left as they are).
- [ ] The words file's sections 5.22 and 5.24, which engineering wrote, for the product team to read. The owner approved the text on screen.

## 7. Process findings (harness)

`scripts/harness-stats.sh` at this close: 542 reviews decided, a 2 % kick-back rate, 112 books closed and 18 open, this one counted as closed. Every review of this book passed in the end. Six rounds asked for changes first: two on story 1, three on story 2 and one on story 5.

| # | Finding | Source | Terminal state |
|---|---|---|---|
| F1 | #647 was merged into `staging` without the safe-to-merge check. The session was told to merge once the checks were done, and found the routine only afterwards | Story 5, Evidence | OPEN.md row 340 (meta), occurrence added |
| F2 | The epic's folders can't move to `done/` while tests, open rows and a handoff cite them | This close, § 5 | OPEN.md row `2026-09-20-epic-retirement-breaks-suite-paths` (meta), recurrence added |
| F3 | A Mac that may not run the full gate can't give the `gate:status` line the review template asks for | Story 1's review, harness friction | OPEN.md row `2026-11-16-gate-status-unmet-without-local-gate` (meta), already open; occurrence added |
| F4 | The writer of a story also reviewed it, and an independent reader of the diff found what the writer had not: nine findings on story 3, and story 5's blocking one | Reviews 3 and 5 | Declined: `workflows/5-review.md` already offers an independent check, as `graph-health-overview`'s close also found |
| F5 | Story 5 was built before story 4, so the numbers have a gap | Story 5, Open questions | Declined: three records already called the names for Atoms "story 4", and a gap costs less than a renaming |
| F6 | A sentence in story 2's evidence could be read two ways, and was passed on wrongly to another session | § 4, A correction | Declined: the sentence is corrected, and one case is too little for a rule |
| F7 | A round of fixes needs the independent reader too. In stories 1 and 2, the fixes for one round brought a blocking fault into the next | Reviews 1 (round 2) and 2 (round 3) | OPEN.md row `2026-10-14-self-review-needs-independent-check` (meta), occurrence added |
| F8 | Stories 2 and 3 each left the loops sweep out of the ADR and test plan. Its SW24 found both | Story 2's test plan (SW46); review 3, Quality gates (SW47) | OPEN.md row `2026-12-20-loops-sweep-unnamed-in-harness` (meta), occurrence added |
| F9 | ADR 0002 didn't name two older tests that pinned what it changed, so both went back to Test Design | Story 2, WT1 and FE17 | OPEN.md row `2026-12-06-adr-retest-list-misses-pins` (meta), occurrence added |
| F10 | The epic is retired with a proposed story in it, since a closed book may list only Done epics (L2) | § 4 #2; § 6 | OPEN.md row `2026-12-20-intake-misses-closed-book-epics` (meta), note added |
| F11 | This time each story's screens were looked at before its merge, on a local build, and it found a fault the suites had not | § 5; review 2, round 3 | OPEN.md row `2026-12-21-ui-close-unseen-in-browser` (meta), note added |
| F12 | `docs/STACK.md` says 95 operations are built, and there are 98. This book kept the line right; three later reads didn't | `docs/STACK.md:32`, counted on `f7c8b4788` | OPEN.md row `2026-12-13-stack-md-built-count-unchecked` (meta), occurrence added |
| F13 | Two sessions wrote this close at the same time. Their pull requests opened ten minutes apart, and the second looked for others at its start and not again before it opened | #656 and #657 | OPEN.md row `2026-12-22-red-check-fixed-twice-in-parallel` (meta), occurrence added |
