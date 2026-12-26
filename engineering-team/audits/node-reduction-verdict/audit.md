# Build Audit: Node reduction, can this word be reduced?

**Book:** `engineering-team/audits/node-reduction-verdict/book.md`
**Date:** 2026-12-25
**Branch / commit range:** seven merges to `staging`: TapestryProtocol/tapestry#582 (`cbfda2bae`), #585 (`31b2f0e53`, records), #611 (`632cd9f1e`), #616 (`92cce0f8b`), #619 (`3ce8a8ff6`), #647 (`82cb7a0ab`) and #653 (`23f7828de`, records)
**Provenance:** Acceptance-frame
**Confidence:** high. The owner confirmed the frame and each addition to it. The work is merged, and was seen on two instances after it arrived there

> The as-built record. It proposes nothing.
>
> **Where it is:** all of it is on `staging` and on david.tapestry.ninja. Production has story 1 alone (#582, through #583). Stories 2, 3 and 5 wait there at the owner's word of 2026-12-23: "But we can wait to advance it to production."

## 1. What shipped

| Frame bullet | How it is met |
|---|---|
| The two property tree rows give real results | "It has a property tree" passes when one primary property is joined to the JSON Schema. "Its property tree and it match" compares fields, places and types, and lists each difference (story 1) |
| The tab says whether the word can be reduced, at the top | "This node can be reduced." or "This node can't be reduced yet. {n} of {m} checks don't pass." (story 1) |
| When it can't, each reason, with the fields behind it | Rows about the word's own data beside those about its JSON Schemas: five from story 1 and a sixth, "Every value can be a value node", from story 2. "Show details" names the fields |
| That check changes nothing | `graph check-reduction-readiness` is a read (story 1) |
| A word that can be reduced gets its Atoms, and nothing is stripped | "Create its Atoms…" asks first, with three counts, then makes them all or none. The word stays as it was (story 2) |
| A word's page draws its Atoms beside one concept's property tree | The tab "Graphical View", which follows "Seen from". Atoms that exist are solid, and proposed ones dashed (story 3) |
| They can be created from that picture too, and the confirmation says for all of the word's concepts | The same button and card there, with "This makes the Atoms for all of its concepts, not only **{concept}**." (story 5) |

Stories are in `stories/done/node-reduction-verdict/`.

**The words with Atoms today:** "Holland Lop, from 81b2ba84" on david.tapestry.ninja has nine (2026-12-23), and "nostr.wine" on staging has six (2026-12-25). The owner said yes to the first and made the second himself. Of Holland Lop's he said, "Holland Lop's atoms look right."

## 2. Epics & stories rolled up

### Epic: `node-reduction-verdict`
| Story | Delivered | Status | Review |
|---|---|---|---|
| #1 can-this-word-be-reduced | The two property tree rows, the word's own rows and the answer at the top | Done | `reviews/done/node-reduction-verdict/1-can-this-word-be-reduced.md` (PASS, four rounds) |
| #2 create-a-words-atoms | The write, the two rows about Atoms, and the rules that keep Atoms and value nodes together | Done | `reviews/done/node-reduction-verdict/2-create-a-words-atoms.md` (PASS, three rounds, the last checked again) |
| #2, a fix after staging | *tapestry value*'s Elements tab no longer calls value nodes words | Done | `reviews/done/node-reduction-verdict/tapestry-value-page-caption.md` (PASS, two rounds) |
| #3 the-picture-of-a-words-atoms | The word's tab "Graphical View" and its read | Done | `reviews/done/node-reduction-verdict/3-the-picture-of-a-words-atoms.md` (PASS, two rounds) |
| #5 create-atoms-from-the-picture | The button and the card on that tab | Done | `reviews/done/node-reduction-verdict/5-create-atoms-from-the-picture.md` (PASS, two rounds) |

ADRs 0001 to 0004 are in `decisions/done/node-reduction-verdict/`, with six amendments the owner accepted. There is no story file 4: the number was kept for "names for Atoms in lists, and a page for a value node", which was proposed and never planned (§ 6).

The epic is Done and its folders are under `done/` since this close.

## 3. As-built inventory

From the seven merges, each against its first parent: 13,627 lines added and 1,056 removed.

- **User-facing:**
  - `/explorer/node/…?advanced=reduction`: the answer, the word's own rows, "Its Atoms · {n}" and "Create its Atoms…".
  - `/explorer/node/…/graphical`: a word's new tab "Graphical View".
  - An Atom and a value node have kinds of their own in the Explorer's lists. A value shows as plain text and opens nothing.
  - The commands `tapestry graph create-atoms` and `tapestry graph describe-atoms`.
- **Operations** (`src/operations/catalog/graph/`):
  - New: `create-atoms` (a write) and `describe-atoms` (a read), both for the owner and admins.
  - `check-reduction-readiness` also answers `reducible`, `data` and `atoms`.
  - The shared rules are in `_reduction.js`, `_readiness.js`, `_atoms.js` and `_atomPlaces.js`.
  - `create-atoms` refuses with `not-ready` (the instance lacks something it needs), `not-reducible` or `atoms-would-differ`.
  - A word with Atoms can't be deleted (`has-atoms`). The operations that add to a concept, take out of one, or change relationships refuse *atom*, *tapestry value* and an Atom's relationships. A few other ways are still open (§ 6). What an Atom points to can still be deleted.
- **Contracts:** `POST /api/tapestry/graph/create-atoms` and `GET /api/tapestry/graph/describe-atoms`. New members on other reads: `atomsOnly` (`list-concepts`), `counts` (`list-node-concepts`), `linkRefused` (`list-set-links`), `isWord` (`list-validation-nodes`), and `kind` for an Atom or a value node (`list-elements`, `list-concept-relationships`).
- **Stored shapes:** an Atom, with a tapestryKey of its own and no name. A value node, whose tapestryKey is the value itself and which carries the label `TapestryValue`. The relationship types `IS_ATOMIZED_INTO`, `IS_AN_ATOM_OF` and `HAS_TAPESTRY_VALUE`. No verdict is stored.
- **Domain:** no concept definition in `firmware/` changed, so no reinstall is needed. The concepts `39998:<SBA>:atom` and `39998:<SBA>:tapestry-value` and the three types are in two instances' graphs, put there by the owner.
- **Screen code:** new, `src/lib/explorerWordAtoms.js`, and `CreateAtoms.jsx`, `WordGraphical.jsx` and `WholePicture.jsx` in `ui/src/pages/explorer/`. A concept's Graphical View now draws through `WholePicture.jsx` too, so story 3 also changed `ConceptGraphical.jsx`, which its records don't name.
- **Words and design:** X283 to X303, K28, K29, NW9, NW10, CH360 to CH369 and AT1 to AT15; section 5.24 of the words file; the tab in the design guide.
- **Tests:** eight new suites. Six are in `test/operations/graph/`; the others are `test/word-atoms-lib.test.js` and `test/word-atoms.test.js`.
- **Dependencies:** none added.

## 4. Deviations from intent

| # | Specified (anchor) | Built | Type | Rationale (source) | Product impact | Carry-forward |
|---|---|---|---|---|---|---|
| 1 | "A word that can be reduced gets its Atoms" | One word at a time, when the owner or an admin presses the button | interpretation | Story 2, Out of scope: "One word first, checked with the owner" | Nothing makes Atoms by itself | § 6, other words |
| 2 | The same | Only on an instance that has the two concepts and the three relationship types. Any other refuses, and names what is missing | constraint-discovered | No operation an admin may call makes a concept without a JSON Schema (epic, Key facts) | Works on two instances today | § 6, other instances |
| 3 | The same | A word can't be reduced when a field is a list, is too long to be a key, or isn't a text | deferred | Owner, 2026-12-21; story 2, Out of scope | On 2026-12-22 about 38 of david.tapestry.ninja's 3,041 words could be reduced | § 6, lists and long values |
| 4 | "Nothing is stripped from it" | Met. Also, nothing takes the Atoms out again, so a word with Atoms can't be deleted | intentional-change | Owner, 2026-12-22: "We will refuse for now." | A mistake takes restoring a backup | § 6, reversing |
| 5 | The same | A word edited later keeps its old Atoms, and both tabs say they differ | intentional-change | Owner's answer, 2026-12-22 (story 2, "An edited word") | The two copies of the data can part | § 6, edited words |
| 6 | "The tab says whether the word can be reduced" | The row for the word's nostr facts always reads "Not checked yet, and not counted above." | deferred | Owner, 2026-12-21: "For now, let's ignore data that lives as properties in a word" | The answer doesn't cover a word's author, date or address | § 6, stripping |
| 7 | The property tree and the JSON Schema match | Fields inside a list aren't compared, and a tree of over 1,000 fields can't be checked | interpretation | Story 1, AC4; ADR 0001, Amendment 2 | None on the graphs seen so far | none |
| 8 | "Its Atoms, existing or proposed" | Proposed Atoms are drawn for a word that can't be reduced too, for each field that could have one | interpretation | Story 3, question 2 | The tab isn't empty for most words | none |
| 9 | Story 3: nothing in the picture's tab changes the graph | Story 5 put "Create its Atoms…" there | intentional-change | Owner, 2026-12-25 | The tab isn't read only any more | none |
| 10 | "Its Atoms", in the Explorer | In lists an Atom reads "no name of its own", and a value node has no page | deferred | Story 3, question 3 | *atom*'s Elements tab is a list of nameless rows | § 6, story 4 |
| 11 | Not in the frame | About forty other operations and lists now know that an Atom or a value node is no word | added-beyond-scope | ADR 0002, Decisions 5 and 6: without it, every Atom would count as a word | Counts of words stay right | § 6, ways round the rules |

**Undocumented work:** nothing without a source. Story 2 changed 14 code files that no story, ADR, plan or review names: `explorerSetsWorkspace.js`, `export/_scope.js`, `_tapestry.js`, `_walk.js`, `enumerate.js`, `unenumerate.js`, `update-property.js`, and `AdvancedPage`, `ConceptPage`, `ListPanel`, `RelationshipsTable`, `SetWhere`, `SetsWorkspace` and `WordConcepts` in the Explorer. Read at this close, each applies one of ADR 0002's decisions to one more place: Decisions 5 to 8, Amendment 1's points 4, 7 and 8, or Amendment 2's point 3.

## 5. Quality state at close

- **Test gate over the closed tree:** no `gate:status` line. `npm test` is never run on this Mac, whose local instance holds live agent memory. In its place:
  - **The last full run of this book's code:** `20261225T045234Z-1754-b9ef` on 6c10dde2e, PASS, 14751 passed, 0 failed, 665 skipped, 814/814 suites (story 5's review, round 2).
  - **CI** passed on each story's pull request before its merge.
  - **This close's own runs,** over the closed tree through the safe wrapper: 27 suites, 657 passed, 0 failed.
    - Sixteen are the book's own: its eight new suites, and `check-reduction-readiness`, `catalog-counts` and six of the Explorer's.
    - Eleven read the records and documents a close changes, `harness-lint`, `ledger-row-ids`, `session-start` and `rollup-scanners` among them. `scripts/harness-lint.sh` is clean.
    - No product or test code changed in the close.
  - **CI on the close's pull request** is the full run over the closed tree.
- **Seen at this close,** 2026-12-25, in a signed-in Chrome, in Dark, changing nothing:

| | What it shows |
|---|---|
| david.tapestry.ninja, Holland Lop, "Node reduction" | "This node can be reduced.", "Its Atoms · 9", both checks pass |
| david.tapestry.ninja, Holland Lop, "Graphical View" | "6 of its 9 Atoms belong to **external source**. The others belong to **word**." Six solid Atoms, each under its property and beside its value |
| david.tapestry.ninja, *tapestry value*, "Elements" | "The concept **tapestry value** has no JSON Schema, so nothing checks its elements from here." Nine values, and no marks column |
| staging, "nostr.wine", "Graphical View" | "3 of its 6 Atoms belong to **nostr relay**. The others belong to **word**." |
| staging, "wot.grapevine.network", "Graphical View" | Dashed Atoms and the button. The card says 6 Atoms, 6 value nodes and 0 shared, with the sentence about all of its concepts. After "Cancel" and a reload it still has no Atoms |

  This closes most of what story 3's review and story 5's Evidence list as not seen on a live instance.
- **Not verified:**
  - on a live instance: two Atoms that share a value node, a word edited after its Atoms were made, and the picture drawn again as the Atoms are made. Suites cover all three, and a scratch instance the first two;
  - on a live instance: Light, and a narrow window. Both were seen on local builds;
  - screen readers, and browsers other than Chromium;
  - `npm run test:playwright`, which covers none of it.
- **Known faults:** rows `2026-12-23-marks-strip-outlives-new-read` (older than this book) and `2026-12-22-definition-property-node-lacks-word`. The small points the reviews left are in § 6.

## 6. Carry-forward register

- [ ] **Names for Atoms in the Explorer's lists, and a page for a value node.** This was to be story 4. It needs a new epic in a new book, since this epic is retired. An Atom can be named by its field, as the picture does (ADR 0003, Consequences)
- [ ] **Stories 2, 3 and 5 on production,** at the owner's word. To create Atoms there, it also needs the two concepts, the three relationship types and the corrected *word* (row `2026-12-22-corrected-word-not-in-firmware`)
- [ ] **Atoms for other words.** Each run is a write, and needs the owner's yes
- [ ] **Why so few words can be reduced.** Many concepts have no property nodes (story 1, Out of scope; *word* itself has them since, on two instances). Others have a JSON Schema that doesn't fit one of its own JSON Schemas (story 2, Out of scope). Each is a repair to the graph
- [ ] **Reversing a reduction:** taking a word's Atoms out again, and with it deleting such a word (owner, 2026-12-22: "In the future we will devise a method")
- [ ] **Bringing the Atoms of an edited word back into step** (§ 4 #5)
- [ ] **Stripping a word,** which makes it *Reduced*. Three things are settled first: where its nostr facts go; whether an element the software itself reads, such as a relationship type, may be stripped (story 1, Out of scope); and what happens to an Atom whose value is the key of another node when that node is deleted (story 2, Out of scope). It is checked against BIBLE §30: moved, never dropped
- [ ] **Saying whether a word is reduced.** Nothing can be yet, since nothing is stripped
- [ ] **Lists, long values and values that aren't texts** (the LMDB handoff's Q7 and Q10), and how an Atom for a list is drawn
- [ ] **Which copy wins** when a word's JSON and its Atoms disagree. The short answer is the Atom; the general one is open (the handoff's Q9)
- [ ] **Other instances.** The two concepts and three types aren't in firmware, so each instance needs the import first. On staging the two concepts lack the placeholder validation nodes david.tapestry.ninja's have, and their descriptions aren't the owner's own
- [ ] **What the two placeholder validation nodes check.** Until they check something, rule R7 names both concepts as not validated
- [ ] **A tapestry file leaves Atoms out,** since they have no address. Only a backup keeps them (ADR 0002, Consequences)
- [ ] **Ways round the rules** that keep Atoms, value nodes and the two concepts together: some raw routes in `src/api/normalize/`, `import file`, `import nostr` and `graph adopt` (ADR 0002, Consequences and Amendments 1 and 2). #632 to #635 have since put locks on several raw routes, so start by looking at what is left
- [ ] **Atoms across the whole graph:** the Health Audit's sub-tab "Node Reduction" (row `2026-12-22-health-audit-tab-holds-placeholder`)
- [ ] **Small points the reviews left:**
  - "Restore firmware's version…" could close an open "Create its Atoms" card as it opens, not once it has answered (review 5, round 2, non-blocking 1);
  - when a change's answer is lost and the word is read again, the tab can say its Atoms are not created though they were. "Try again" counts first, and clears it (the same, 3);
  - a press that waits for an older count still asks for its own after the reader has left (the same, 2), and "Node reduction" can show a count from before "Check again" (the same, 4);
  - a change entry's page names the Atoms it made, not the value nodes (ADR 0002, Consequences);
  - after making a concept at *atom*'s or *tapestry value*'s address, the form sends the focus to a button that isn't there (review 2, round 3, finding 10);
  - a property tree that is too large through several nodes for one field says so in the picture, where "Node reduction" doesn't (review 3)
- [ ] **The words the Implementer wrote** in the words file's sections 5.22 and 5.24, for the product team to read. The owner approved the on-screen text

## 7. Process findings (harness)

| Finding | Source | Terminal state |
|---|---|---|
| **F1. #647 was merged without the safe-to-merge check.** Asked 38 seconds later, before the restart, staging answered safe, so no harm | Story 5, Evidence | OPEN.md row 340, occurrence added |
| **F2. Each story was read by someone with no part in its code, and each first round found blocking faults.** In stories 1 and 2 the fixes for one round brought a blocking fault into the next | Reviews 1, 2, 3 and 5 | OPEN.md row `2026-10-14-self-review-needs-independent-check`, occurrence added |
| **F3. Two stories left the loops sweep's list out of their plans.** Story 3's was found by a full gate run | Story 2's test plan (SW46); review 3, Quality gates (SW47) | OPEN.md row `2026-12-20-loops-sweep-unnamed-in-harness`, occurrence added |
| **F4. ADR 0002 didn't name two older tests that pinned what it changed** (WT1 and FE17), so both went back to Test Design | Story 2, "Two older tests stood in the way" | OPEN.md row `2026-12-06-adr-retest-list-misses-pins`, occurrence added |
| **F5. No `gate:status` line** for stories 1 and 2 or for this close | Reviews 1 and 2; § 5 | OPEN.md row `2026-11-16-gate-status-unmet-without-local-gate`, occurrence added |
| **F6. This time each story's screens were looked at in a browser before its merge,** on a local build, and on live instances before the close. That is the row's fix (a), done by hand | Stories 1, 2, 3 and 5; § 5 | OPEN.md row `2026-12-21-ui-close-unseen-in-browser`, note added |
| **F7. The epic is retired with a proposed story in it,** because L2 lets a closed book list only Done epics | § 2; § 6 item 1 | OPEN.md row `2026-12-20-intake-misses-closed-book-epics`, note added |
| **F8. Eleven test files name the epic's documents by 41 paths that this close moved** | This close | OPEN.md row `2026-11-22-test-headers-cite-moved-docs`, note added |
| **F9. `docs/STACK.md` says 95 operations are built, and there are 98.** This book kept the line right at both of its merges that added one. Three later reads didn't | This close | OPEN.md row `2026-12-13-stack-md-built-count-unchecked`, occurrence added |
| **F10. This audit's first draft had about ten wrong or missing statements.** A reader with no part in the book checked it against the code and records before the owner saw it, and they are corrected. Workflow 6 asks for no such read | This close | OPEN.md row `2026-10-14-self-review-needs-independent-check`, in the same note |
| **F11. The wrong sentence on *tapestry value*'s page got through three review rounds and a look in a browser.** It was seen once the concept had real elements | Story 2, "After staging" | declined: the look after the first real write was planned, and it caught this. MK23 now holds the sentence |
| **F12. Stories 1 and 2 are Done with their criteria unticked,** where 3 and 5 are ticked | The story files | declined: most Done stories are so, and the Status and the review carry the verdict |

F1 to F6 apply to Direction mode as they do here.

`scripts/harness-stats.sh` at this close: 57 phase commits for this epic; 549 reviews in the harness, with a 2 % kick-back rate.
