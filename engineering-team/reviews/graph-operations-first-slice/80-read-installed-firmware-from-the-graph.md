# Review: Story 80, read installed firmware from the graph

**Reviewer:** a Claude agent acting as Reviewer. It wrote none of the diff.
**Date:** 2026-12-10
**Diff:** `git diff origin/staging..HEAD` at `88a3e1a6f`, three commits: the design (`629a30c1a`), the failing tests (`b692a6d21`) and the code (`88a3e1a6f`). 14 files, 1,725 lines added, 35 removed.

## Quality gates

- [ ] `npm test` and `node test/operations.test.js`: not run here, as asked. The pull request's CI runs them.
- [x] `test/operations/installed-firmware.test.js`: 22 passed. `test/operations/installed-firmware-readers.test.js`: 6 passed. `test/operations/firmware-files-readers.test.js`: 2 passed.
- [x] Every suite under `test/operations/import/` and `test/operations/export/`, each run alone: all passed (import 92 passed and 6 skipped, export 83 passed and 6 skipped; the skipped ones are the two live suites).
- [x] `scripts/harness-lint.sh`: clean, 0 violations.
- [x] `~/.tapestry` doesn't exist after any run. `git status` in the worktree was empty before this file and after each mutation.
- [x] The reviewer read the whole diff, the story, ADR 0080, the test plan, `AGENTS.md`, `src/api/normalize/firmware.js`, `installedGraphOf`, `seeded` and the write of the installed-firmware graph in `lifecycle/_seed.js`, step 1b of `src/firmware/install.js`, `firmware/active/manifest.json`, `uncarried` in `export/_letters.js`, both operations' `run`, `_rho.js`, and ADR 0034's Amendment 1.
- [x] 75 mutation runs, one at a time in the worktree, each file put back with `git checkout` and `git status` checked empty before the next. Section Mutations lists them.
- [x] Four probes outside the suites, from a scratch folder:
  - **Seed-firmware's own graph.** After `lifecycle seed-firmware` installs `firmware/active` on an empty graph, F1 finds 14 elements and the installed list names all 14, the three of the `nostr` category included. The list has 460 nodes and 936 relationships, and its JSON is 409,030 characters.
  - **Another author's element.** Finding 1.
  - **The existing suites with the firmware folder set to an empty one.** The eight import suites that run pass as before, apart from one test of `nostr-own` that runs `graph` writes, which still read the files. So no path of `import nostr` those suites take reads a firmware file. The export suites fail in their fixture's `graph create-concept`, which is out of this story's scope, so they show nothing either way.
  - **A text search.** Under `src/operations/catalog/import/` and `export/`, the only modules required outside the two folders are `lib/`, `utils/`, `api/publish-policy`, the operations' own seams, `graph/_nodes` (`factsOf`) and `graph/_concepts` (`headersByKey`). Neither of those two functions reads a firmware file.

## Spec and ADR adherence

- [x] **AC1, one reader.** The exports are as the ADR lists them, plus `MAX_AGE_MS` (finding 9). The module requires Node's own modules at load and nothing else. IF14 holds that neither the files module nor anything under `src/firmware/` is loaded.
- [x] **AC2, the kernel table.** Fourteen types and sixteen slugs, frozen at every level, equal to the helper's tables and to the element files (R9 to R13, R41, H1, H5).
- [ ] **AC3, relationship types from the graph.** Held for a graph with a list. With no list, an element another author signed counts as firmware's (finding 1).
- [x] **AC4, what is installed.** The mark check agrees with `_seed.js` over every state the suite has. One state it lacks is in finding 11.
- [x] **AC5, fresh.** Five seconds, `invalidate()`, one load for calls that overlap, no statement from a getter. Gaps in finding 5.
- [ ] **AC6, both operations on the reader.** They are on it, and both work with an empty firmware folder. "Their answers are as today" is false for one report of `export nostr` (finding 2), and `ensure` is not first in `run` (finding 6).
- [x] **AC7, the list.** 26 requirers on `staging`, 23 on this branch, and the test's list is those 23.
- [x] **AC8, the helper.** It requires nothing of the server and reads no firmware file.
- [x] **Protected paths.** `git diff --stat origin/staging..HEAD` over `src/firmware/`, `firmware/`, `src/operations/rules/`, `docs/GRAPH_RULES.md` and `src/operations/catalog/lifecycle/_seed.js` is empty.
- [x] **Hard rules.** No person's name, task id or private path is in the added lines or the three commit messages.
- [x] **The slug and address assumption.** In the five moved files no code builds a firmware address or names a slug other than `conceptAddress('graph')`. The `39998` and `39999` left in them are event kinds. Inside the reader the rule is written twice (finding 9).

## Findings

### Blocking

1. **With no installed list, another author's element counts as firmware's and can rename firmware's relationship types. Severity: high.** F1 walks from the relationship-type concept's superset to every element, whoever signed it. With no list, `isFirmware` asks only whether the element's `relationshipType.slug` is one of the kernel's. `import nostr` gives any author's letter with a `z` tag for `39998:<assistant>:relationship-type` a `HAS_ELEMENT` from that superset. So one imported letter is enough.

   The probe: a graph seeded with the helper and no list, then `import nostr` of one letter from another key with that `z` tag and the JSON `relationshipType: { slug: 'CLASS_THREAD_TERMINATION', alias: 'EVIL', category: 'nostr' }`. The letter is recorded. With the author's pubkey above the assistant's, the reader reports `duplicate-type` ("Firmware has 2 relationship-type elements") and keeps `HAS_ELEMENT`. With a pubkey below the assistant's, which takes a few tries to generate, `rel().TERM` is `EVIL`. The probe stopped at the reader's answer. By the code, from that load on `import nostr` writes `EVIL` for every `z` and `n` claim and no longer has `HAS_ELEMENT` in `structureTypes()`, and `export nostr` walks `EVIL` to decide what a graph element is. `problems()` reports it, and nothing shows `problems()` to a person. With a list the same letter is ignored, as IF9 holds.

   Every deployment today has no list (ADR Context 5), so this is the case that ships.

   Fix: F1 also returns the element's author (`e.pubkey AS author`). With no list, an element is firmware's when the assistant signed it and the kernel holds its slug. ADR Decision 3's "Which elements are firmware's" and AC3 gain that clause. Tests: a new IF case, with no list, seeds a second element for `CLASS_THREAD_TERMINATION` by another key whose address sorts below the assistant's (the helper's `extra` takes an `author`); the kernel's alias answers and `problems()` is empty. A new IR case imports that letter, then imports an element letter in a second call more than five seconds of `now` later or in a second child, and the `z` claim is recorded as `HAS_ELEMENT`.

2. **The ADR says no answer changes, and one does (deviation 1). Severity: medium; the code is right and the documents are wrong.** `firmware/active/manifest.json` lists eleven `relationshipTypes`. The three of the `nostr` category have element files only. Today's install makes them in its step 1b, which reads every `concepts/<slug>/elements/*.json`, and seed-firmware lists them. `allRelationshipTypes()` answers the manifest's eleven. Before this story `import/_letters.js` read the element files as well, so its `nostr` set was the three. `export/_letters.js` read `allRelationshipTypes()` alone, so `nostrTypes()` was empty. On the reader it is `AUTHORS`, `HAS_TAG` and `REFERENCES`.

   What changes: `export nostr`'s `uncarried-relationship` no longer reports a relationship of those three types between two nodes the call sends. In practice that is `REFERENCES` between two own nodes, since `HAS_TAG` and `AUTHORS` never join two nodes a call sends.

   The new answer is the right one. ADR 0034's Amendment 1, item 1, says the report leaves out the `nostr` category's types, "which a letter's tags make themselves", and names the three. The earlier code never did that. A `REFERENCES` between two own nodes is made by `import nostr`, `graph declare-shared` and `graph wire-to-shared`, each from a `b` tag, and `graph add-relationship` refuses the type as reserved. The letter carries that `b` tag.

   The tests hold the new answer. IR3 asserts that none of the three is reported for a state with Rex `REFERENCES` Tom, and putting `nostrTypes()` back to empty fails it (E1). IR5 holds that the category drives it. What IR1, IR3 and IR4 call "the same as with `firmware/active`" compares two runs of the new code, so it says nothing about the answers before this story (finding 4).

   Fix, all text:
   - **ADR Context 4.** Add: the manifest's `relationshipTypes` lists eleven; the three `nostr` types are element files only, installed by the install's scan of the elements folder and listed by seed-firmware; the files module's `allRelationshipTypes()` answers the eleven.
   - **ADR Decision 9.** Replace "On firmware 1.0.0 every answer is the same as today's. The relationship-type element files and the manifest's list name the same fourteen types." with: `structureTypes()` answers the same set, since it read the element files. `nostrTypes()` was empty, since it read the manifest's eleven, and is now the three. So `uncarried-relationship` stops reporting a relationship of a `nostr` type between two sent nodes, which is what ADR 0034 Amendment 1 item 1 says and the code didn't do.
   - **ADR Consequences.** "Changes an answer? No." becomes "Yes, one", with that sentence. "On firmware 1.0.0 they agree" becomes: the files module answers eleven types and the reader fourteen.
   - **ADR Out of scope.** "Any change to what `import nostr` or `export nostr` accept or answer" gains "apart from the report above".
   - **Story.** Background: `nostrTypes()` took the types from the manifest alone. AC6: "they answer as they do today, apart from `uncarried-relationship`, which leaves out the `nostr` types as ADR 0034 Amendment 1 says".
   - **Test plan.** IR3: name `REFERENCES` with `HAS_TAG` and `AUTHORS`, and say it was reported before this story. IR1, IR3 and IR4: say the comparison is between two runs of this code with different folders.

### Non-blocking

3. **With no list, the element with the lowest address wins over firmware's own. Severity: medium.** After finding 1's fix, an element the assistant signed for a kernel slug still replaces firmware's when its d-tag sorts lower, since both count as firmware's. That is an admin's act and Decision 5 reports it, but nothing shows the report.

   Fix: when several elements hold one kernel slug and there is no list, use one whose alias and category are the kernel's when there is one, and still report `duplicate-type`. Say so in Decision 5. Test: IF5c's case with no list and the differing element at the lower address.

4. **Nothing checks that the empty folder was in force. Severity: medium.** `runImport` dropping its new `env` option survives (H6), and so does `folder('empty')` answering `firmware/active` (T1). Either way every IR test passes with the real folder, and the suite stops showing that the operations read no file.

   Fix: each empty-folder child also makes one request that must fail on the files, such as `graph create-concept`, and the test requires its 500 to name the manifest. Then IR1 to IR5 mean what their names say.

5. **Freshness: one case untested and three small holes. Severity: low.**
   - A load after a failed one. With the `try`/`finally` around the load removed, a failed load stays as the load in flight and every later `ensure` rejects until the process restarts. That survives (R45). Fix: IF13 clears the failure and calls `ensure` again, and it loads.
   - `invalidate()` during a load in flight. `ensure` returns the load that started before the `invalidate()`. The caller reads the older answers, and the load after that corrects them. No writer calls `invalidate()` yet. Fix: when the generation moved while waiting, load again; a test starts a load, invalidates, awaits a second `ensure` and sees the new value.
   - A clock set back keeps the snapshot for the size of the step. Fix: treat `t < snapshot.at` as stale.
   - The getters read the process's newest snapshot, so a long `import nostr` in a server can see firmware's names change between two events when another call's `ensure` loads. Accept it and say it in Decision 6, or have `run` hold the snapshot it loaded.
   - `now` given as a function is never used by a test (R39), and neither is a load at exactly 5,000 ms (R2). Add both to IF13.

6. **`ensure` runs after the input checks (deviation 2). Severity: low.** Accept. Nothing before it in either `run` reads the graph or uses a firmware answer: `import nostr` parses its source and resolves the relay's host, and `export nostr` reads the form and the relays. A call refused for its inputs then costs no read, and the suites that count a refusal's reads stay as they were. The ADR and the story say "first".

   Fix: ADR Decisions 4 and 9 and AC6 say "after its input checks, before its first read of the graph and before any firmware answer is used". IR6 looks only for the call within 2,000 characters of `run`; have it also require that the call comes before `refOf(` in export and before `_relay').open(` in import.

7. **The reader's suite runs each test in a child (deviation 3). Severity: low.** Accept. The assistant key's cache, the LMDB store and the environment are per process, and the suites under `test/operations/` share one. The cost is seven seconds for 22 tests. Fix: the test plan's "calls the reader in the test's own process" and "delete it from `require.cache`" are replaced by the suite's header text.

8. **The helper has options the test plan doesn't list (deviation 4). Severity: low.** Accept `inSet`, `extra[].d`, `list.references` and `list.relationships`; IF7, IF5c and IF10 need them. `extra[].json` has no user: remove it or use it. The helper leaving the references out of `graph.nodes` survives (H3), because IF10 checks only that the reference is absent from `nodes`. Fix: the test plan's helper section lists the options, and IF10 also reads the list's JSON from the state and requires the reference in `graph.nodes`.

9. **`KERNEL`'s shape, `MAX_AGE_MS` and `now` (deviation 5). Severity: low.** Accept all three. Decision 2 says the table holds the address rule; the code holds its kind in `KERNEL.headerKind` and writes the rule out twice, in `conceptAddress` and in `load` for the relationship-type concept, where the slug is a literal. Fix: one `addressOf(ta, slug)` beside the table that both use. Decision 1's table gains `MAX_AGE_MS`, `KERNEL`'s three keys, and `now` as a number or a function.

10. **F1's path has no upper bound (deviation 6). Severity: low.** Accept, with one check to make. The walk starts at one header found by address and follows `IS_A_SUPERSET_OF` down through the concept's sets. Firmware 1.0.0 gives the relationship-type concept no sets, and an admin adds few. Neo4j uses each relationship once per path, so a loop ends the walk. It runs at most once in five seconds per process, and only while an import or export runs. The graph group's walks (`_walk.js`, `_elements.js`, `_removal.js`) are unbounded in the same way. `_rho.js` stops at 12 sets and `export/_scope.js` at 6, so an element deeper than that is firmware's type to the reader and unseen by them; a bound of 12 here would trade that for a type the reader misses without a word. Keep it unbounded and say why in Decision 3.

    Not checked here: the plan Neo4j picks for `(h:NostrEvent|TapestryNode {uuid: $handle})`. `NostrEvent` has a uniqueness constraint on `uuid` and `TapestryNode` an index, and `_seed.js` already uses the same pattern. Fix: run `PROFILE` on F1 and F2 once on the scratch stack and record the plan in the ADR's "Not checked" list or strike the line.

    F1 also writes `HAS_TAG` out, where the kernel table holds it. That is one of Decision 2's leaks inside the reader itself. Take it from the table or add it to the leaks list.

11. **The mark check has two states no test holds. Severity: low.** `_seed.js` calls a list unreadable when its LMDB entry is text; the reader's `text: false` does the same, and flipping it survives (R19). With an unreadable list, which elements count falls back to the kernel's slugs; treating it as an empty list survives (R42). Fix: IF12a gains "offloaded, the entry is the JSON's text"; IF11's last case also seeds a changed alias and requires it to be used.

12. **`conceptAddress` for a slug outside the kernel is untested. Severity: low.** The branch that answers an address the list names can answer null always and nothing fails (R34). It also searches an array of 460 addresses on each call. Fix: a test with a list naming `39998:<TA>:dog-breed` expects that address, and null without the list. Keep a `Set` in the snapshot.

13. **The form of `relationshipTypes()` is held by three fields. Severity: low.** The ADR says "in `allRelationshipTypes`' form". Answering `{ relationshipType: { slug, alias, category } }` alone, with the element's `word` and other fields dropped, survives (R43). A kernel entry has no `word` section at all, which later callers of this form may read. Fix: IF5 requires an element's `word.slug` and `relationshipType.name` in the answer, and the ADR says what a kernel entry lacks.

14. **Small things.**
    - The ADR's cost line says the list's JSON is about 100 KB. On firmware 1.0.0 seeded on an empty graph it is 409,030 characters.
    - A slug that fails the name pattern (R8), a missing category (R46), an alias a `nostr` type shares with another (I2), and a `nostr` type whose alias differs from its slug (E2) have no test. One listed element each would do.
    - FL1 sees a `require` of the files module. It doesn't see a file that reads `TAPESTRY_FIRMWARE_DIR` or a path under `firmware/` itself. `src/api/firmware/index.js` does today and is on the list. A second pattern would hold that.
    - The story's status and criteria change on a PASS.

### Left

1. A hand-built firmware, and a live instance with `firmware/active` moved aside, as the test plan's "Not covered here" says. No container was started.
2. Five survivors change nothing a caller sees: the boundary at exactly 5,000 ms (R2, in finding 5), F1 without its `ConceptHeader` test (R15) or its `DISTINCT` (R16), the choice among an element's rows (R30), and `structureTypes()`' own pattern test, which the reader has already applied (I4).
3. The reader and the files module answer different sets until the other 23 readers move: `relName('REFERENCES')` answers on the reader, and the files module doesn't hold the type.

## Mutations

Ids: R in `src/lib/installedFirmware.js`; I in `import/_letters.js` and `import/nostr.js`; E in `export/_letters.js`, `export/_scope.js` and `export/nostr.js`; H in `test/helpers/installedFirmwareGraph.js` and `test/helpers/importFixtures.js`; T in the readers' suite itself. R and H ran against the two new suites. I ran against the readers' suite and four import suites (`nostr-record`, `nostr-graph`, `nostr-own`, `nostr`). E ran against the readers' suite and three export suites (`nostr-links`, `nostr`, `nostr-letters`).

75 runs, 57 killed and 18 survived.

| Id | Change | Result | First test to fail |
|---|---|---|---|
| R1 | `MAX_AGE_MS` 50,000 | killed | IF13 |
| R2 | fresh while younger than, in place of no older than, 5,000 ms | survived | |
| R3 | `invalidate()` has no effect | killed | IF13 |
| R4 | two calls at once each load | killed | IF13 |
| R5 | the snapshot dropped when a load starts | killed | IF13 |
| R6 | a name of 65 characters allowed | killed | IF5d |
| R7 | an alias not tested against the pattern | killed | IF5b |
| R8 | a slug not tested against the pattern | survived | |
| R9 | kernel alias `ENUMERATE` | killed | IF1 |
| R10 | kernel `REFERENCES` in category `custom` | killed | IF1 |
| R11 | kernel slug `graph-rule` dropped | killed | IF2 |
| R12 | `headerKind` 39999 | killed | IF2 |
| R13 | `MEMBER` and `ENUM` swapped | killed | IF1 |
| R14 | F1 starts one set down (`*1..`) | killed | IF8 |
| R15 | F1 without `WHERE h:ConceptHeader` | survived | |
| R16 | F1 without `DISTINCT` | survived | |
| R17 | a list without the `installed` property accepted | killed | IF11 |
| R18 | a list without the `installedFirmware` section accepted | killed | IF11 |
| R19 | a list whose LMDB entry is text accepted | survived | |
| R20 | references kept in `nodes` | killed | IF10 |
| R21 | a relationship with an end missing kept | killed | IF10 |
| R22 | `at` always null | killed | IF10 |
| R23 | `unreadable-list` not reported | killed | IF11 |
| R24 | with a list, a kernel slug also counts | killed | IF9 |
| R25 | with no list, every element counts | killed | IF6 |
| R26 | of two, the higher address used | killed | IF5c |
| R27 | `duplicate-type` not reported | killed | IF5c |
| R28 | a differing category not reported | killed | IF5a |
| R29 | `unreadable-type` not reported | killed | IF5b |
| R30 | no preference for an element's row that has a json tag | survived | |
| R31 | `no-assistant` not reported | killed | IF4 |
| R32 | an alias no longer answered as given | killed | IF1 |
| R33 | an unknown name answered, no throw | killed | IF1 |
| R34 | `conceptAddress` never answers from the list | survived | |
| R35 | `conceptAddress` answers any slug | killed | IF2 |
| R36 | `installed().nodes` an array | killed | IF1 |
| R37 | a listed type outside the kernel dropped | killed | IF8 |
| R38 | LMDB references not resolved | killed | IF12 |
| R39 | `now` as a function ignored | survived | |
| R40 | a snapshot's load time recorded as 0 | killed | IF13 |
| R41 | `KERNEL` not frozen | killed | IF3 |
| R42 | an unreadable list read as an empty list | survived | |
| R43 | a type answered as slug, alias and category alone | survived | |
| R44 | F2 not run | killed | IF4 |
| R45 | a failed load stays as the load in flight | survived | |
| R46 | a missing category read as `nostr` | survived | |
| R47 | `conceptAddress` without its no-assistant check | killed | IF2 |
| R48 | a relationship's type taken from `nodeTo` | killed | IF10 |
| R49 | the version a constant | killed | IF10 |
| R50 | of two elements with one slug, the last replaces the first unreported | killed | IF5c |
| I1 | `structureTypes()`: the `nostr` category not set apart | killed | IR4 |
| I2 | `structureTypes()`: an alias a `nostr` type shares kept | survived | |
| I3 | the editorial types dropped | killed | IR4 |
| I4 | `structureTypes()` without its own pattern test | survived | |
| I5 | `supersetsOf` walks `PROP` for `INIT` | killed | `nostr-record` IR9 |
| I6 | `record`'s `TERM` another name | killed | `nostr-record` IR9 |
| I7 | import's `ensure` removed | killed | IR5 |
| I8 | import's `ensure` given a read that answers nothing | killed | IR5 |
| I9 | `structureTypes()` from `KERNEL`, never the snapshot | killed | IR5 |
| E1 | `nostrTypes()` empty, the answer before this story | killed | IR3 |
| E2 | `nostrTypes()` holds slugs in place of aliases | survived | |
| E3 | `_scope.js`'s `INIT` another type | killed | IR2 |
| E4 | the graph concept's address is `set`'s | killed | IR2 |
| E5 | the graph concept's address null | killed | IR2 |
| E6 | export's `ensure` removed | killed | IR5 |
| E7 | export's `ensure` given a read that answers nothing | killed | IR5 |
| E8 | `nostrTypes()` from `KERNEL`, never the snapshot | killed | IR5 |
| E9 | export's `ensure` after the ref is resolved, and skipped for `graph` | killed | IR5 |
| H1 | the helper's `REFERENCES` in category `custom` | killed | IF1 |
| H2 | the helper lists an admin's elements too | killed | IF8 |
| H3 | the helper leaves references out of `graph.nodes` | survived | |
| H4 | the helper's list without the `installed` property | killed | IF8 |
| H5 | the helper's `SLUGS` one fewer | killed | IF3 |
| H6 | `runImport` ignores its `env` option | survived | |
| T1 | the suite's empty folder is `firmware/active` | survived | |

Survived (18), by finding: 4 (H6, T1); 5 (R2, R39, R45); 8 (H3); 11 (R19, R42); 12 (R34); 13 (R43); 14 (R8, R46, I2, E2); Left 2 (R15, R16, R30, I4).

## Verdict

**CHANGES_REQUESTED**

Two things block. With no installed list, which is every deployment today, a letter from any author can make its element count as firmware's and rename a class-thread type for `import nostr` and `export nostr` (finding 1). The fix is one more column in F1, one clause in `isFirmware`, a sentence in Decision 3 and AC3, and two tests. And the ADR, the story and the test plan say no answer changes when `export nostr`'s `uncarried-relationship` does (finding 2). There the code is right, it does what ADR 0034's Amendment 1 asked for, and the tests hold it; the six passages listed need the true account.

The rest is sound. The reader requires nothing of the firmware's files, its mark check agrees with `_seed.js` on every state tried, the kernel table matches the element files, and both operations run with an empty firmware folder. The builder's other departures from the ADR and the test plan are accepted, each with a line of text to bring the documents in step (findings 6 to 10).

## On PASS

- [ ] Story `**Status:**` flipped to `Done` and its criteria ticked. Left to the developer after the fixes; this review changed no file but itself.

## Review round 1

The developer's answer to each finding, in three commits: the failing tests, the code fixes and the documents.

**The verdict above, CHANGES_REQUESTED, stands until the next round's review.**

(`scripts/lib/review-verdict.awk` reads the last verdict word on a heading or bold line, and this file's "On PASS" heading read as PASS.)

1. **Done.** F1 returns `e.pubkey AS author`. With no list, or a list that can't be read, an element is firmware's when the assistant signed it and the kernel holds its slug. ADR Decision 3, its Options line and AC3 say so. Tests: IF5e (no list; a `CLASS_THREAD_TERMINATION` element with alias `EVIL` by another key, its address once below the assistant's and once above; `HAS_ELEMENT` answers and `problems()` is empty) and IR7 (the reviewer's probe: a letter from a key whose pubkey sorts below the assistant's is imported and joined to the concept, then a second child imports an element letter and its `z` claim is recorded as `HAS_ELEMENT`, with nothing written as `EVIL`). The helper's `extra` takes an `author`.
2. **Done, all text.** ADR Context 4, Decision 9, Consequences ("Yes, one"; the files module answers eleven types and the reader fourteen) and Out of scope ("apart from the report above"); the story's Background and AC6; the test plan's IR3 (names `REFERENCES` with `HAS_TAG` and `AUTHORS`, and says it was reported before this story) and the note that IR1, IR3 and IR4 compare two runs of this code with different folders.
3. **Done.** With no list, of several elements for one kernel slug, one whose alias and category are the kernel's is used, and `duplicate-type` still names them all. Decision 5 says so. Test: IF5c's second case, the differing `WROTE` element at the lower address `a-authors`.
4. **Done.** Each child with the folder empty also runs `graph create-concept`, and the test requires its 500 to name the manifest (IR1, IR4, IR5, IR7).
5. **Done.** The load's `try`/`finally` stays and IF13b holds the load after a failed one. An `ensure` that waited on a load during which `invalidate()` was called loads again. A `now` earlier than the snapshot's load is stale. IF13b also gives `now` as a function and loads at exactly 5,000 ms (still fresh, as "older than" in Decision 6 says). Decision 6 accepts that the getters read the process's newest snapshot.
6. **Accepted, text and test.** ADR Decisions 4 and 9 and AC6 say "after its input checks, before its first read of the graph and before any firmware answer is used". IR6 requires the call before `refOf(` in export and before `_relay').open(` in import.
7. **Accepted, text.** The test plan's account of the reader's suite is the suite's header: one child process a test.
8. **Accepted, text and test.** The test plan's helper section and ADR Decision 10 list the options (`types`, `change`, `extra` with `d` and `author`, `inSet`, `list` with `references`, `relationships` and `nodes`, `offload`). `extra[].json` is gone. IF10 reads the list's JSON from the state and requires the reference in `graph.nodes`.
9. **Done.** One `addressOf(ta, slug)` beside the table, used by `conceptAddress` and the load. Decision 1's table gains `MAX_AGE_MS`, `KERNEL`'s three keys and `now` as a number or a function; Decision 2 names `KERNEL.headerKind` and `addressOf`.
10. **Accepted, text.** The path stays unbounded; Decision 3 says why. F1 and F2 take `HAS_TAG`'s name from the kernel table. `PROFILE` was not run, since no stack was started; the ADR's "Not checked" list says so.
11. **Done.** IF12a gains an offloaded list whose LMDB entry is the JSON's text. IF11's last case also changes the assistant's `CLASS_THREAD_TERMINATION` alias and requires it used.
12. **Done.** IF10a: a list naming `39998:<TA>:dog-breed` answers that address, null for `cat`, and null with no list. The snapshot keeps the list's nodes in a `Set`.
13. **Done.** IF5 requires each type's `word.slug` and `relationshipType.name`. Decision 1 says a kernel entry has only `relationshipType`, with no `word`.
14. **Done.** The ADR's cost line gives 409,030 characters (460 nodes, 936 relationships). IF5f holds one listed element each for a slug that fails the pattern, a missing category, an alias a `nostr` type shares, and a `nostr` type whose alias differs from its slug (`nostrTypes()` is exported for it). FL3 adds the second pattern: a file under `src/` that names `TAPESTRY_FIRMWARE_DIR` or a path to `firmware/active` or `firmware/versions` is the files module or on the list. The story stays In progress.

**Mutations rerun.** The 18 that survived, against the new tests, one at a time, each file put back and `git status` checked: 14 killed, 4 survived.

| Id | Result | First test to fail |
|---|---|---|
| H6 | killed | IR4 |
| T1 | killed | IR1 |
| R2 | killed | IF13b |
| R39 | killed | IF13b |
| R45 | killed | IF13b |
| H3 | killed | IF10 |
| R19 | killed | IF12a |
| R42 | killed | IF11 |
| R34 | killed | IF10a |
| R43 | killed | IF5 |
| R8 | killed | IF5f |
| R46 | killed | IF5f |
| I2 | killed | IF5f |
| E2 | killed | IF5f |
| R15 | survived | |
| R16 | survived | |
| R30 | survived | |
| I4 | survived | |

The four survivors are those of "Left" item 2, which change nothing a caller sees.

## Round 2

**Reviewer:** the same Claude agent. It wrote none of the fixes.
**Diff:** `git diff 9d44a650f..HEAD` at `17fb81ea2`, three commits: the failing tests (`2de0c7fbc`), the fixes (`ed403f2f8`) and the documents (`17fb81ea2`).

### Gates

- [x] `installed-firmware` 26 passed, `installed-firmware-readers` 7, `firmware-files-readers` 3. Import: `nostr-record` 15, `nostr-own` 7, `nostr-graph` 12, `nostr` 15. Export: `nostr-links` 8, `nostr` 16, `nostr-letters` 12, `nostr-send` 24. Each run alone, none failed.
- [x] `scripts/harness-lint.sh`: clean, 0 violations, before and after this section and the story's change of status.
- [ ] `npm test` and `node test/operations.test.js`: not run here. The pull request's CI runs them.
- [x] `~/.tapestry` doesn't exist after any run. `git status` was empty before this section and after each mutation.
- [x] Two probes rerun from the scratch folder. Round 1's letter from a key below the assistant's, with no list: recorded, `rel().TERM` is `HAS_ELEMENT`, `problems()` is empty. Seed-firmware's own graph with the list's mark taken off: all 14 elements still count under the author rule, each answered with its `word` section, no problem.

### The 14 findings

Each is met as "Review round 1" above says. Read against the diff:

1. F1 returns `e.pubkey AS author`, and with no list `isFirmware` requires the assistant's. IF5e and IR7 hold it (N1, N2, N3, N17, N19). Decision 3, its Options line and AC3 carry the clause.
2. The six passages say what the code does: Context 4, Decision 9, Consequences, Out of scope, the story's Background and AC6, and the test plan's IR notes.
3. With no list, an element that agrees with the kernel is used before a lower address, and `duplicate-type` still names both (N5, N7).
4. Every empty-folder child runs a probe request that must fail on the manifest.
5. A load after a failed one, a wait across `invalidate()`, a clock set back, `now` as a function and the load at exactly 5,000 ms are each in IF13b (N8, N10, N11, N18).
6 to 10. The text is in step with the code. `addressOf` is the one place the rule is written (N12, N13), and F1 and F2 take `HAS_TAG` from the table (N15). `PROFILE` on a real Neo4j is still not run, and the ADR says so.
11 to 14. The new cases are there: IF12a's text entry, IF11's changed alias, IF10a, IF5's `word` fields, IF5f and FL3.

The builder's rerun of the 18 survivors was not repeated here. Its four survivors are the four this review listed as changing nothing a caller sees.

### The builder's two departures

- **`nostrTypes` exported from `export/_letters.js`.** Accepted. IF5f calls it to hold a `nostr` type whose alias differs from its slug. The module's name starts with `_`, so the loader skips it and no caller outside the export folder sees the export. Taking it away fails IF5f (N16).
- **The bold line under "Review round 1".** Accepted. `scripts/lib/review-verdict.awk` takes the last verdict word on a heading or a bold line, and round 1's "On PASS" heading was that word. The line said what was true at the time. This section's verdict now comes after it.

### Findings

None blocking.

Two small gaps, left for whoever next touches the reader:

- With a list, the lower address wins whether or not the other element agrees with the kernel. Preferring the agreeing one with a list too survives (N4), because IF5c's listed pair has the agreeing element at the lower address. One more listed pair, the differing element lower, would hold Decision 5's "with a list".
- Agreement tested on the alias alone survives (N6). A no-list pair that differs only in category would hold it.

### Mutations

Ids: N, all new. N1 to N15, N18 and N19 in `src/lib/installedFirmware.js`, N16 in `export/_letters.js`, N17 in the helper. Each ran against the two new suites.

19 runs, 16 killed and 3 survived.

| Id | Change | Result | First test to fail |
|---|---|---|---|
| N1 | no-list rule without the author clause | killed | IF5e |
| N2 | no-list rule takes any author but the assistant | killed | IF5 |
| N3 | F1 answers the element's name as its author | killed | IF5 |
| N4 | with a list too, the agreeing element is preferred | survived | |
| N5 | the agreeing element never preferred | killed | IF5c |
| N6 | agreement tested on the alias alone | survived | |
| N7 | `duplicate-type` not reported when one agrees | killed | IF5c |
| N8 | a clock set back is still fresh | killed | IF13b |
| N9 | a call in the same millisecond as the load is stale | survived | |
| N10 | a wait across `invalidate()` doesn't load again | killed | IF13b |
| N11 | a waiting call returns before the load ends | killed | IF13 |
| N12 | `addressOf` puts the assistant before the kind | killed | IF2 |
| N13 | the load reads the concept at slug `relationship` | killed | IF5 |
| N14 | the snapshot's `Set` of listed nodes always empty | killed | IF10a |
| N15 | F1 and F2 follow `AUTHORS` for the json tag | killed | IF5 |
| N16 | `nostrTypes` no longer exported | killed | IF5f |
| N17 | the helper signs another author's element as the assistant | killed | IF5e |
| N18 | every waiting call loads again | killed | IF13 |
| N19 | every element's author read as null | killed | IF5 |

Survived (3): N4 and N6 are the two gaps above. N9 costs one extra load and changes no answer.

### Verdict

**PASS**

Round 1's two blockers are closed. A letter from another author no longer counts as firmware's on an instance with no list, by the code, by two tests and by the probe that found it. The ADR, the story and the test plan now say that `uncarried-relationship` changes and why. The twelve other findings are met, and the new code held against 16 of 19 fresh mutations, with the three survivors small.

- [x] Story `**Status:**` set to `Done` and its eight criteria ticked, by this review. Nothing else was changed and nothing was committed.
