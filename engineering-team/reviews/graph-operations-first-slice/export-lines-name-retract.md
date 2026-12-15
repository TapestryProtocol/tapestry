# Review (doc lane): the letters texts say what mends each kind of letter

**Reviewer:** Claude (acting as Reviewer)
**Date:** 2026-12-14
**Diff:** `git diff origin/staging...HEAD` on `fix/export-lines-name-retract`: two commits, `2355702d6` (the tests) and `d030ad3a9` (the texts), over the merge base `6fa2aaff2`, which is also where `origin/staging` is now. 9 files, +39 −12. No pull request yet.
**Lane:** doc lane (`engineering-team/workflows/0-intake.md` step 3, "Doc / one-liner": Implementer, then Reviewer; a non-numbered review, no story, no test plan, no book). This file is the lane's record. Template: the docs-mode variant of `templates/review-checklist.md`.
**Filed under:** graph-operations-first-slice, the epic whose stories 22, 23 and 28 wrote these texts. It takes up non-blocking finding 5 of `no-task-ids-in-operation-texts.md`, which asked that the letters pointer be split: export nostr for the node's own letter, export retract for a relationship event.
**Files:** `src/operations/catalog/graph/_memberships.js`, `_sets.js`, `move-element.js`, `remove-from-concept.js`, `unlink-set.js`, and four suites under `test/operations/graph/`.

## The lane fits

The doc lane fits. The five source files change in words agents read: the `letters` result descriptions, each letter's `says`, and the answer's note. One structural change comes with it, and it is wording too: a shared sentence.

- **Mechanical check.** A throwaway script outside the repo, built on the TypeScript parser in `node_modules`, printed each changed source file's syntax tree at `origin/staging` and at HEAD, with the text of string and template literals blanked and comments dropped. `_sets.js` (4,391 nodes) and `unlink-set.js` (1,036) match node for node. `_memberships.js` gains exactly one `const MENDS = <string>` and its entry in `module.exports`. In `move-element.js` and `remove-from-concept.js`, one template span in the note changes: the `letters.length === 1 ? … : …` choice between "one that matches" and "ones that match" goes, and `${M.MENDS}` comes at the end. No input, result field, refusal code, status, branch or require changes, as the commit says.
- **Tests first.** At `2355702d6`, the tests-only commit, the four changed suites each fail one test, the one that commit changed, and no other: MS25, ME4, RM5 and UL6 (26/1, 44/1, 35/1, 21/1 passed/failed). At HEAD all four pass. So the new assertions pin the new words, not words that were already there.

## Quality gates (run by reviewer, not trusted)

Every suite ran stack-free, one process each, two at a time, through a local runner that stubs docker and curl. It also unsets the container variable and points the server's config at a file that doesn't exist, so a suite that wants a live stack skips, as it does in CI. Logs went to a scratch folder outside the repo. `test/operations.test.js` ran on its own, after the other runs had finished. `test/safe-to-merge-check.test.js` was left out: it needs a real curl.

- [x] **The changed suites and their neighbours** (31 files: 29 under `test/operations/graph/`, namely add-to-concept, batch, create-element, create-set, delete-concept-agent-through-cli, delete-concept, delete-node-dry-run, delete-set, enumerate-agent-through-cli, firmware-from-list, firmware-guards-over-today, header-as-element, install-refusals-name-seed-firmware, link-set, list-misfits, loops-sweep, loops, memberships-agent-through-cli, memberships-shared, move-element-agent-through-cli, move-element, names-from-reader, protected-concepts, remove-from-concept, sets-agent-through-cli, sets-reached, unlink-set, word-link and writes-refuse-set-links; and `no-task-ids-in-operation-texts`, `help-matches-answers` under `test/operations/`): last line `SUITES 31  FAILED 0`. Every log ends in a result line with 0 failed and 0 skipped. The four changed suites:
  - `operations: what add-to-concept and remove-from-concept share: 27 passed, 0 failed, 0 skipped`
  - `operations: graph move-element: 45 passed, 0 failed, 0 skipped`
  - `operations: graph remove-from-concept: 36 passed, 0 failed, 0 skipped`
  - `operations: graph unlink-set: 22 passed, 0 failed, 0 skipped`
  - and the two text guards: `operations: no task-board ids in the operations' texts: 3 passed, 0 failed, 0 skipped`, `operations: help matches answers: 24 passed, 0 failed, 0 skipped`
- [x] **`test/operations.test.js`**, on its own: last line `SUITES 1  FAILED 0`. The suite's own total: `operations: 3726 passed, 0 failed, 20 skipped`. The 20 skips are in four suites this diff doesn't touch. Three need a scratch stack and skip without one, as in CI: export nostr (6), import nostr (6) and lifecycle seed-firmware (4). The fourth is lifecycle migrate's shared-keys check, with 9 passed and 4 skipped.
- [x] **`bash scripts/harness-lint.sh`**: last line `harness-lint: clean (0 violations)`, before this review was written and again with it in place.
- [x] `git diff --check origin/staging...HEAD`: no output, exit 0. `git merge-tree --write-tree origin/staging HEAD`: clean.
- [ ] `npm test`: not run, on purpose. On this Mac the full suite can reach a live instance; the stack-free runs above stand in for it, and CI runs `npm test` on the pull request.
- [ ] Playwright: not applicable (no UI).
- [ ] _Lint / typecheck / build not configured: skipped._
- [ ] Independent checker (`workflows/5-review.md`): not applied.

## Claims adherence (doc-lane variant)

Each row is a claim the diff makes, checked against the code or the operation's declaration. "C" is a commit message, "T" a changed text in the code.

| # | Claim | Where | Evidence | Holds? |
|---|---|---|---|---|
| 1 | export nostr sends a letter that matches for a node's or set's own letter when the assistant signed it | C `d030ad3a9`; T `_memberships.js:224`, `:227`, `:644`; `_sets.js:458`; `move-element.js:176`, `:347`; `unlink-set.js:16`–`:17`, `:38` | `export/_letters.js:57`–`:69` (`classOf`) returns null, so signable, only for a 39998 or 39999 node whose key is the assistant's. Its letter is built from the node as the graph holds it now (`export/nostr.js:111`): its tags from its tag nodes, so a membership's or a move's `n` tags, and a set's `s` tags from its parent links, "less its s tags" (`_letters.js:12`, `:152`–`:156`). A node whose graph differs from its letter is `changed` and signed again (`nostr.js:75`) | Yes |
| 2 | For the owner's letter export nostr answers owner-signed and leaves it as it is | same lines | `classOf` returns `owner-signed` for the owner's key when it isn't the assistant's (`_letters.js:61`); `nostr.js:75` says the assistant can't sign it, `nostr.js:111` that the owner's node "is named by its address and never signed or sent". The owner's node can reach these texts: `keptIn` keeps any node whose `own` is true in its json tag (`_memberships.js:246`–`:249`), and own covers the owner's key (`_nodes.js:37`–`:39`); `_sets.js:427`–`:431` lists both keys | Yes |
| 3 | A relationship event is not mended by export nostr; export retract takes it back | C `d030ad3a9`; T `_memberships.js:224`, `:227`, `:650`; `move-element.js:176` | The relationship event's tags still name the removed pair, and export nostr builds a letter from the tags the graph holds, so at most it answers it unchanged. The catalog's export retract asks relays to delete letters your keys signed (`docs/GRAPH_OPERATIONS_CATALOG.md:225`) | Yes |
| 4 | export retract is "(to come)" | the same lines | `src/operations/catalog/export/` declares only `file` and `nostr`; the catalog marks retract "New." (`GRAPH_OPERATIONS_CATALOG.md:225`) | Yes |
| 5 | This is "as delete-node and unenumerate already say" | C `d030ad3a9` | `delete-node.js:145`, `:162`, `:260`, `:334`; `unenumerate.js:14`, `:40`; `_enumerations.js:790` all name export retract (to come) for taking a letter back. The new relationship-event `says` (`_memberships.js:650`) uses `_enumerations.js:790`'s words | Yes |
| 6 | The two notes share one sentence, MENDS | C `d030ad3a9`; T `move-element.js:359`, `remove-from-concept.js:221` | Both end in `${M.MENDS}`; the mechanical check shows that is the only structural change there. `_memberships.js:50` lists MENDS among the module's exports; `:659` exports it | Yes |
| 7 | `move-element`'s `letters` description spreads `M.LETTERS` and overrides only its description | T `move-element.js:176` | The spread is unchanged; the new description ends in the same two clauses as `M.LETTERS`'s (`_memberships.js:227`) | Yes |
| 8 | No refusal code, status, input or result name changes | C `d030ad3a9` | The mechanical check: no identifier changes outside MENDS | Yes |
| 9 | ME4, RM5, UL6 and a new MS25 ask for the words, and fail on the old texts | C `2355702d6` | Run at `2355702d6`, each of the four suites fails that one test and no other. ME4 and RM5 check the node's own `says`, the relationship event's `says` (export retract, and not export nostr), and the note; UL6 checks each letter's `says`, the owner's among them, and the declaration; MS25 checks `M.LETTERS` and move-element's description. MS25 is listed in the suite's header (`memberships-shared.test.js:56`) | Yes |
| 10 | ME4's old note check is replaced, not dropped | T `move-element.test.js:351`–`:354` | The old `/export nostr/i` on the note becomes a stricter check that it names export nostr, owner-signed and export retract (to come) | Yes |

## ADR adherence

The lane has no ADR of its own. The texts it rewords carry these decisions:

- [x] ADR `graph-operations-first-slice/0034` (export nostr): `owner-signed` is the outcome for the owner's node (`:130`, `:309`), so the new words match its Decision 3.
- [x] ADR `graph-operations-first-slice/0028` (D2, `:245`) says export nostr is what sends unlink-set's set a new letter. That still holds for the assistant's set; the texts add what happens to the owner's (N3).
- [x] No dependencies, no layering change, no new tooling.

## Concept-graph integrity

- [x] No concept definition, handle or firmware file changes, so no reinstall is needed.
- [x] No new code that would need to orient via `/summaries`.

## Things tests can't catch

- [x] No secrets: the diff changes prose and test assertions.
- [x] No debug output and no commented-out code.
- [x] Scope: what the commits say, and nothing else.
- [x] Merge: staging has moved no further than the merge base; `merge-tree` is clean.

## Findings

### Blocking

None.

### Non-blocking

1. **`remove-from-concept.js:74`, `move-element.js:177` (`letterOutOfDate`), and `add-to-concept.js:96`, `:287`.** The sibling field in the same results still says the letter differs "until export nostr sends a new one". For an owner's node in its json tag, `letterOutOfDate` can be true, and export nostr never sends one (claim 2). So one answer now says two things about the owner's letter. The same phrase is in other operations' `letterOutOfDate` texts (update-node, update-concept, declare-shared, wire-to-shared, defer-sharing, `_properties.js`, rules repair), so it fits a sweep of its own better than this diff. Optional, for a follow-up: give `letterOutOfDate` MENDS's split, or point it at `letters`.
2. **`_memberships.js:644`, `_sets.js:458`, `move-element.js:347`; the notes at `move-element.js:359`, `remove-from-concept.js:221`.** Each own letter's `says` gives both cases ("when the assistant signed this one, and … when the owner did"), though the code holds the node's author (`facts.author`, and `setNode.pubkey` in `_sets.js`). And MENDS opens "For the node's own letter" even when `letters` lists only relationship events. Both are true as written. Optional: name the case that applies to this letter, and say MENDS's relationship-event half alone when no own letter is listed.
3. **`engineering-team/decisions/graph-operations-first-slice/0028-link-set-and-unlink-set.md:245`, and `engineering-team/stories/graph-operations-first-slice/28-link-set-and-unlink-set.md:88`.** Both still say export nostr is what sends a new letter, with no word on the owner's. Docs keep their wording by design, and no decision changes. Optional: say in the pull request's body that the texts now split the case the ADR gives as one.

### Harness friction

1. The doc lane's review template asks for a `gate:status` line, which a stack-free per-suite run doesn't produce. As in the earlier doc-lane reviews, the gates above quote each run's own last line instead.

## Verdict

**PASS**
