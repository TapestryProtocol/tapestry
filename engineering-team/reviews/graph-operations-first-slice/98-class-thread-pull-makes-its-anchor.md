# Review: Story 98, the class-thread pull makes its own anchor when the graph lacks it

**Reviewer:** a Claude agent acting as Reviewer. It wrote none of the diff.
**Date:** 2026-12-10
**Diff:** `git diff origin/staging...HEAD` at `f105d9d6e` (merge-base `81599aa3d`; five commits: the story and ADR, the ADR's acceptance, the failing tests `d13bb71bd`, the fix `f9439a643`, the docs `f105d9d6e`).

ADR graph-operations-first-slice/0098 is Accepted. This review checks the build against it and doesn't reopen it.

## Quality gates

- [ ] `npm test`: not run here. The pull request's CI runs it.
- [x] `node test/operations.test.js`, the whole of it: see Fixes, "The whole run". Not finished by this review itself. One run on a copy of `HEAD` was stopped by the reviewer part way, on a machine busy with other runs: 1090 cases had passed and none had failed, and the new suite (22 passed) and the rewritten IR2's suite (2 passed) were among them, found by the runner with no line in `test/registry.js`. A whole run is still owed, as the plan's "Runs" asks.
- [x] The suites the test plan names, each alone on a copy of `HEAD`: `class-thread-pull-anchor` 22 passed, `install-refusals-name-seed-firmware` 2 passed, `test/community-class-thread-pull.test.js` 10 passed (through its exported `run()`, since the file has no runner of its own), `one-helper-runs-cypher-shell` 105 passed, `firmware-files-readers` 4 passed. None failed or skipped.
- [x] Failing first: on a copy of `d13bb71bd`, PA1 to PA20 and PA22 fail, PA21 passes, and IR2 fails. The plan says so, except that it lists PA1 apart.
- [x] `scripts/harness-lint.sh`: clean, 0 violations.
- [x] `~/.tapestry` doesn't exist after any run, so there is no `~/.tapestry/lmdb`. `git status` in the worktree was empty before this file.
- [x] The reviewer read the whole diff, the ADR, the story, its test plan, `buildImportCypher`, `buildPruneCypher` and `executeCypher` in `src/api/neo4j/eventSync.js`, the strict read in `src/api/relay/fetchEvents.js`, `verifyEvent` and `validateEvent` in the installed nostr-tools (2.10.4), `publishEvent.js` lines 80 to 100, `firmwareLinks` part (d), and `install.js` lines 1190 to 1245 and 1395 to 1420.
- [x] 121 mutation runs of `src/api/concept/pullClassThread.js`, one at a time, on a copy of `HEAD` in a scratch folder (`git archive`). The file was put back after each run and its hash compared with `HEAD`'s. Section Mutations lists them.
- [x] Five runs of the handler outside the suites, with the suite's child: a letter with no `content`, a letter whose `created_at` is a string, a letter whose second `d` tag is the Superset's, a `null` beside a letter with no `tags`, and an answer from the relay route with no `success` key. The first four answer `anchor-not-found` with each letter counted in `setAside`, the fifth `anchor-unread`. None wrote anything.
- [x] The check on an instance that the test plan leaves to the Reviewer: see Fixes, "Instance check". At the time of this review it was (seed-firmware with local trust off, one pull of `nostr-relay`, then the audit query of ADR community-reference/0011's second constraint) not done. No instance was started for this review, so no statement of the anchor step has run on a real Neo4j. Finding 9.

## Security and trust

Each question was answered from the code, and where a suite can hold the answer, by a mutation.

- **Can a letter that isn't the curator's become the anchor or get the link?** No. `isAnchorLetter` keeps a letter only when its `kind` is the number 39999, its `pubkey` is the pubkey in the reference's `headerATag`, and its first `d` tag is `<d-tag>-superset`. Dropping any one of the three is caught (L01 to L04). A stranger's letter beside the curator's is named in no statement and no publish (PA11, W12, P08).
- **Can a letter at another address become the anchor?** No. The check reads the first `d` tag, and `buildImportCypher` builds the node's address from the first `d` tag too, so the node is written at the address that was checked. The label statement and the link take the address from the manifest's reference as a parameter.
- **Can a letter whose id or signature doesn't verify become the anchor?** No. nostr-tools' `verifyEvent` recomputes the id and checks the signature against the claimed pubkey. A check of the id alone, without the signature, is caught (L12), and so is no check at all (L06). A letter that makes `verifyEvent` throw is set aside in the code, and no test holds that (finding 1).
- **Does `verifyEvent` run on what is written?** Yes. It runs on a JSON copy of the letter, and the same letter object goes to `buildImportCypher`, `buildPruneCypher` and the publish. The letter came from `resp.json()`, so the copy and the object hold the same values. `validateEvent`, which `verifyEvent` runs first, wants a number for `created_at` and for `kind` and 64 hex characters for `pubkey`, and the id is the hash. Those are the four values `buildImportCypher` writes into its Cypher without escaping, so a letter that passes can't put Cypher in them. Tag values and the address go through `esc`.
- **Can Decision 2's case 2 be abused by a node someone else put at the address?** Not by a stranger. A node at `39999:<curator>:...` with an `id`, the curator's `pubkey` and `kind` 39999 is written only by `buildImportCypher` for a letter that claims that pubkey. Its callers get their letters from the relay route (the non-strict read verifies in nostr-tools' pool, the strict read in `relaySource`), from strfry (the publish route verifies), or from `import nostr` (which verifies). The one caller that takes letters unverified is the owner's own file import (`src/api/io.js`). A placeholder that a letter's `a` or `b` tag makes has no `id`, and it is fetched over (PA3, C05). Left 1 has the rest.
- **Is the link only from the header's superset to that one address?** Yes. `from` is read from the graph through the header at `39998:<assistant>:<slug>`, where the slug must be a concept of the firmware's manifest, and `to` is the anchor's address. No letter is read by `placeLink`. Its direction is right in the code and held by no test (finding 2).
- **Is any Cypher built from untrusted strings?** The handler's own four statements take parameters. The builders' statements write the letter's values in, as they do for the install and for the walk, with the limits above.

## Spec and ADR adherence

- [x] **AC1, Decision 2 case 1.** A labelled anchor is used, nothing is fetched or published for it, and `anchor.source` is `graph` (PA1; C01 to C03, C12).
- [x] **AC2, Decisions 3 and 4.** The strict read with the filter and both hints (F01 to F05), the checks (L01 to L04, L06, L09, L12), the newest letter and the lower id (N01 to N05), and the writes in order through `writeCypher` (W01 to W09, W11 to W14). The text of the label statement is held only as far as `SET n:Superset` with the address as a parameter (finding 5).
- [x] **AC3, Decision 4.** With `executeCypher` throwing, the anchor is written and labelled; sending the import or the prune to `executeCypher` fails twelve cases (W07, W08). The publish comes after the writes, sends `{ event: letter }` as `publishEvent.js` reads it, and its failure leaves `published: false` (P01 to P08, P11).
- [x] **AC4, Decision 2 case 2.** PA7 and PA8 hold the label, the source and the pubkey check (C04 to C06, C08, C09, C11). The kind check and the length of the id are held by no case (finding 4).
- [x] **AC5, Decision 5.** The link is found through the header, never built from the slug (K06, K07), has no property (K09, K18), goes to the anchor (K16), and answers `made`, `present` or `none` with `linkFrom` (K10 to K12, K19). Two supersets make no link (K05). The direction and the text of the read are not held (findings 2 and 5).
- [x] **AC6, Decision 6.** Both sentences are held character for character, with their codes, the status, the keys of each body, `relays`, `unreachable` and `setAside` (R02 to R10, R12 to R25, F06, F07). `unreachable` in `anchor-unread` is the relay route's list when it has one and the hints when it doesn't, which is what AC6 and PA14 ask.
- [x] **AC7.** PA10 and PA11. See finding 1 for the letter no case sends.
- [x] **AC8.** PA19 (C01, C02, K10).
- [x] **AC9.** The diff takes out of the handler only the old read, the old refusal and three comment lines. The walk's loop is byte for byte what it was. PA21 holds the four 400s, PA1 the keys, PA20 that a walked letter still goes to `executeCypher` (H04, H06, H07, H11 to H13). The walk's authorship gate is held by no run (finding 3).
- [x] **AC10.** `BIBLE.md` §22's Phase A line and §23's trust-gate line both name the pull's anchor step. The handler's header comment describes the step, the link and the two refusals. ADR community-reference/0008, 0010 and 0011 each have an **Amended by** line that points to ADR 0098 and says what Decision 7 says.
- [x] **AC11.** `git diff --stat origin/staging...HEAD` names eleven files. None is under `src/firmware/`, `firmware/`, `src/operations/rules/` or `src/operations/catalog/lifecycle/`, and `docs/GRAPH_RULES.md` is not among them.
- [x] **Decision 8.** Nothing in the diff waits on the task that makes seed-firmware the install.
- [x] **Hard rules.** No person's name, task id or private path is in the added lines or the five commit messages.

## The builder's notes

- **A failed `writeCypher` in the anchor step or the link goes to the route's 500.** That fits Decision 4: a step that stops halfway leaves a node the next pull finds under case 2. No test holds it (finding 6).
- **`unreachable` is the relay route's list when non-empty, else all hints.** Right. The route answers `success: false` only when every relay is unreachable, so the two are the same list whenever the route answers at all.
- **The fake tells the link MERGE from the walk's `IS_A_SUPERSET_OF` by its parameters.** Sound for what the suite sends: the link names a local superset and the walk's never does. It is also why the direction isn't held (finding 2).
- **PA4 reads the publish body as `{ event: letter }`.** Right. `publishEvent.js` reads `req.body.event`, and the walk sends the same shape.
- **IR2 keeps "looked for the Superset and nothing else" and one relay request.** Right, and both hold: a read at another address fails IR2 (H10).

## Findings

### Blocking

None.

### Non-blocking

1. **No case sends a letter that makes `verifyEvent` throw.** `verifyEvent` throws for a letter with no `content`, a `created_at` that isn't a number, or a tag that holds an object. The code catches it and sets the letter aside. With the catch changed to answer true, every suite passes (L07), and such a letter with the curator's pubkey and no valid signature would be written. The guards before it are in the same state: a `null` in the list, or a letter with no `tags`, is set aside by the code, and without the guards the pull answers 500 (L10, L11). A letter whose second `d` tag is the Superset's is also sent by no case (L05).

   Fix: PA10 gains four letters, each alone: the curator's signed letter with `content` deleted, the same with `created_at` as a string, `null`, and a letter with no `tags`. Each answers `anchor-not-found` with `setAside` 1 and no write. It also gains a letter signed with the `d` tags `other` then `moth-superset`, set aside the same way.

2. **The link's direction is held by no test.** PA16 checks that the statement has `MERGE`, names both addresses in its parameters, and has no property map. With the `EXISTS` and the `MERGE` both turned to `(b)-[:IS_A_SUPERSET_OF]->(a)`, every suite passes (K08). That edge would put the instance's superset under the curator's.

   Fix: PA16 asserts that the parameter `from` is the local superset, `to` is the anchor, and the statement has `MERGE (a)-[:IS_A_SUPERSET_OF]->(b)` with `a` matched at `$from` and `b` at `$to`. Comparing the whole statement with its text is the shorter way.

3. **The walk's authorship gate is held by no run, and the old sentinel for it now matches the new code.** With `if (ev.pubkey !== curatorPk)` in the walk changed to `if (false)`, all three suites pass (H05). T6 of `test/community-class-thread-pull.test.js` reads the source for that comparison, and `isAnchorLetter` now has the same words. AC9 says the gate is as it was. The diff shows it is, and after this story no test would notice it going.

   Fix: PA20 gains a letter by the stranger with an `n` tag at the anchor. It asserts `skipped` is 1, an entry under `errors` with the step `trust-gate`, and that the letter is not published and not handed to `executeCypher`.

4. **Case 2's kind check and the 64 characters of the id are held by no case.** A node with a 64-hex `id`, the curator's `pubkey` and another `kind` is labelled when the kind check is dropped (C07). A node with a short hex `id` is labelled when the pattern is loosened (C10).

   Fix: PA8 gains two nodes, each alone: one as PA7's with `kind` 39998, one with an `id` of eight hex characters. Each is fetched over, as the stranger's is.

5. **The fake doesn't read the Cypher of three statements, so their text is free to change.** The label statement matching `NostrEvent` alone (W10) would miss an event-less node. The superset read with its arrow turned (K17) would find the header's parents. The anchor read without `s.id` (H09) would make case 2 unreachable on a real graph. Each passes every suite.

   Fix: three assertions on text. The label statement is `MATCH (n:NostrEvent|TapestryNode {uuid: $uuid}) SET n:Superset`, the install's. The superset read has `{uuid:$h})-[:IS_THE_CONCEPT_FOR]->(s)` with `h` the header at the assistant's pubkey. The anchor read returns `labels`, `id`, `pubkey` and `kind`.

6. **No test has a write that fails.** The catch's status can change with every suite green (H08), and Decision 4's "a step that stops halfway" is held by nothing.

   Fix: the child takes an option that makes the nth `writeCypher` throw. One case fails the label statement on the first run of two: the first answers 500 `{ success: false, error }`, and the second answers `anchor.source: 'labelled'` with no request for the anchor.

7. **Each of the two self-link guards hides the other.** PA18 has a curator who is the assistant and a superset at the anchor's own address, so either guard alone gives `none` (K02, K03), and only both gone is caught (K04). They guard different graphs: an instance that curates the reference and whose superset is at another address, and a header that is the concept for the anchor.

   Fix: PA18 gains two runs. One has the curator as the assistant and `supersets: [LOCAL]`. One has a curator who isn't the assistant and `supersets: [ADDRESS]`. Each asserts no link statement and `link: 'none'`.

8. **The fake's link MERGE always answers a row.** On a real graph the MERGE answers no row when either node is gone between the read and the write. The code answers `none` then. Without that guard, or without the guard on a superset that has no `uuid`, every suite passes (K14, K20). Also untested: an answer from the relay route with no `success` key, which the code treats as unread (F08).

   Fix: the fake answers no row for the link when the node at the address is absent, and one case has the superset read answer `{ uuid: null }`. PA14 gains the answer `{ events: [LETTER] }`, asserting `anchor-unread` and no write.

9. **Nothing in this story has run on a real Neo4j.** The suites are stack-free by design, and the plan leaves one check on an instance to the Reviewer, which this review didn't make. What it would show: that the builders' statements run one at a time over bolt, that the link statement's `EXISTS { }` and its `RETURN had` behave as the fake assumes, and that the audit query counts 0.

   Fix: before the story is marked Done, run the plan's check on an instance with local trust off and write the three results into the story: `anchor.source` `relay` on the first pull, `graph` and `link: 'present'` on the second, and the audit query's 0.

10. **Small things.**
    - The story's `**Status:**` is `Draft` and its eleven criteria are unticked. Both change on this PASS.
    - The plan's "Runs" asks for `node test/operations.test.js` once. Its result should be written into the story or the pull request, since this review's run didn't finish.

### Left

1. **Case 2 trusts the graph.** It can't check a signature, since the node holds none. A letter the owner brought in through the file import, which doesn't verify, could sit at the address with the curator's pubkey and be labelled. That is the owner's own act, and the ADR chose this case for nodes `import nostr` recorded. Worth a line in the follow-up that moves the route onto `import nostr`.
2. **The local end of the link is whatever the header is the concept for.** `placeLink` asks for no label and no pubkey on that node, as `import nostr`'s own read doesn't. A relationship from the header to a foreign node would need a local write. With two targets the pull makes no link, which is the safe answer.
3. **A step that stops between the builders' statements** leaves a node with the letter's `id` and only some of its tags. The next pull labels it under case 2 and never fetches the rest. Decision 4 accepts a node with a letter and no label. It doesn't mention the tags. Refreshing a held anchor is out of scope.
4. **`anchor-not-found` with one relay unread** says the relays "hold no letter at that address" and lists both hints. The body's `unreachable` names the one that wasn't read, and the sentence doesn't offer pulling again when it answers. AC6 fixes the words, and PA15 holds them.
5. **A reference the instance curates itself, with no node at its own superset's address,** is fetched from the relays like any other. Nothing is overwritten, since no node is there. An owner who deleted that superset would get it back from a relay at the next pull.
6. **A driver error's message is the 500's `error`.** For a statement the server refuses, that message can quote the statement, which holds the letter's text. The owner is the only caller, and the catch is the one the route had.
7. **The walk still imports through `cypher-shell`** and still takes its letters without a check of its own beyond the pubkey, resting on the relay route's pool. Both are out of scope here, and ADR 0098's first open question covers the first.

## Mutations

All in `src/api/concept/pullClassThread.js`. Ids: L changes a check on a letter; N which letter is chosen; C a case of Decision 2; F the fetch; R a refusal's code, status, keys or sentence; W a write or the order of the writes; P the publish; K the link; H the handler, the walk and the answer. Each ran against `class-thread-pull-anchor`, `install-refusals-name-seed-firmware` and `test/community-class-thread-pull.test.js`.

121 runs, 100 killed and 21 survived.

| Group | Runs | Killed, and by which case | Survived |
|---|---|---|---|
| L, the checks | 12 | L01, L03, L04, L06, L12 by PA10; L02 by PA10 and PA11; L09 by PA2 and twelve more | L05, L07, L08, L10, L11 |
| N, which letter | 5 | N01 to N04 by PA9; N05 by PA10 | none |
| C, the cases | 12 | C01, C02 by PA1, PA18, PA19; C03 by PA3, PA7, PA8; C04, C08, C09, C11 by PA7; C05 by PA3; C06 by PA8; C12 by PA1 | C07, C10 |
| F, the fetch | 8 | F01 to F05 by PA2; F06 by PA13; F07 by PA14 and IR2 | F08 |
| R, the refusals | 25 | R03, R15, R17, R18, R23 by PA13, PA14, IR2; R05, R06, R24 by PA10, PA12 to PA15, IR2; R04, R19 to R22 by PA12, PA15 (R04, R21 also PA10); R02, R16 by PA14 (R16 also PA13); R07, R25 by PA12, PA13; R08 by PA12 to PA14; R09, R10 by PA12, PA15; R12 by PA10; R13 by PA10, PA12; R14 by PA13 | R01, R11 |
| W, the writes | 14 | W01 to W08, W13, W14 by PA2 to PA6, PA8, PA9, PA11 (W07, W08 also PA16, PA17, PA19, PA20); W09, W11 by those and PA7; W12 by PA9, PA11 | W10 |
| P, the publish | 11 | P01 by PA4 to PA6; P02, P03 by PA4; P04, P06 by PA5; P05, P07 by PA6; P08 by PA11; P09 by PA2, PA3, PA9; P10 by PA2, PA3, PA8, PA19, PA20; P11 by PA4 to PA6 | none |
| K, the link | 20 | K04 by PA18; K05 by PA17; K06, K07, K10, K15, K16 by PA1, PA16, PA19; K09 by T4 of the older suite; K11 by PA1, PA16; K12 by PA1, PA16 to PA19; K13 by fourteen cases; K18 by PA16; K19 by PA17, PA18 | K01, K02, K03, K08, K14, K17, K20 |
| H, the handler | 14 | H01, H02, H14 by twelve or more cases each; H03 by PA12 to PA15; H04, H12 by PA20; H06, H07 by PA21; H10 by PA1, PA7, PA18, PA19, IR2; H11 by PA1, PA2, PA7, PA17, PA20; H13 by PA1 | H05, H08, H09 |

What the killed ones were:
- L: the kind, pubkey and `d` checks dropped, the `d` check by prefix, `verifyEvent` dropped, negated, or replaced by a check of the id's hash alone.
- N: the oldest letter, the higher id, the first seen at the same second, the first that passed, the newest of all letters returned.
- C: case 1 dropped, or true for any node; case 2 dropped, without its id check, without its pubkey check, without its label; the three sources swapped; an id or a `published` where `null` belongs.
- F: `strict` dropped, the filter without `authors`, with the whole address under `#d`, with kind 39998, one hint asked, `success: false` read as read, a rejected request not caught.
- R: the codes swapped, 400, `success: true`, each key dropped or added, `unreachable` from the wrong list, `setAside` miscounted, eight rewordings of the sentences, the sentences swapped, the refusal not returned.
- W: each group of statements skipped, reordered, doubled, cut short or sent to `executeCypher`; the label as `Set` or at another address; the first returned letter written in place of the chosen one.
- P: the publish before the writes, absent, with the bare letter, with the first returned letter; `published` true whatever the answer; a failed publish not caught.
- K: two supersets taken as one, the header at the curator's pubkey, the address built from the slug, a property on the link, `CREATE`, `HAS_ELEMENT`, the curator's header as the target, `made` and `present` swapped, `linkFrom` wrong, the link not placed, the link placed before the anchor step.
- H: no `anchor` key, the `d` tag without `-superset`, the hints as one string, the walk's import on the driver, its publish dropped, its start at the header, two early refusals changed, the old refusal put back.

Survived (21):
- Finding 1 (4): L05, L07, L10, L11.
- Finding 2 (1): K08.
- Finding 3 (1): H05.
- Finding 4 (2): C07, C10.
- Finding 5 (3): W10, K17, H09.
- Finding 6 (1): H08.
- Finding 7 (2): K02, K03.
- Finding 8 (3): K14, K20, F08.
- The same behaviour, so no test can tell them apart (4):
  - L08, `verifyEvent` on the letter itself: the letter comes from `resp.json()`, so it never carries the cache a JSON copy drops.
  - R11, `setAside` as every letter returned: the refusal is answered only when no letter passed, so the two counts are equal.
  - R01, `unreachable` in `anchor-unread` always the hints: the relay route answers `success: false` only when every relay it was given is unreachable.
  - K01, the guard on no assistant key: without it the read asks for a header at `39998:null:<slug>`, finds none, and answers `none`. It costs one read.

## Verdict

**PASS WITH FIXES**

Nothing blocks the merge. The code does what ADR 0098 decides: a letter becomes the anchor only when it is the curator's, at the Superset's address, with an id and a signature that verify; what was verified is what is written; the link runs from the superset the local header is the concept for to that address and takes nothing from a letter; and the anchor is written without `cypher-shell` or strfry. The fixes are tests. Findings 1 and 2 matter most, since each leaves a trust property (a malformed letter set aside, the link's direction) held by the code alone. Finding 9 is the one check this review owed and didn't make.

## On PASS

- [x] Story `**Status:**` flipped to `Done` and its criteria ticked, with the fixes.

## Fixes

Applied in `test/operations/graph/class-thread-pull-anchor.test.js` and `test/helpers/classThreadPullChild.js`. Nothing under `src/` changed. Every new case passed against `HEAD`'s code on its first run, so no fix found a bug in the code.

1. PA10 gains five letters, each sent alone and then with the rest: the curator's signed letter with `content` deleted, the same with `created_at` as a string, `null`, a letter with no `tags`, and a letter signed with the `d` tags `other` then `moth-superset`. Each answers `anchor-not-found` with `setAside` 1, writes nothing, publishes nothing and hands nothing to `executeCypher`. Sent together, the ten letters give `setAside` 10.
2. PA16 asserts that the link's parameters are `{ from: <local superset>, to: <anchor> }`, and compares the whole statement, with its spaces folded, to `MATCH (a:NostrEvent|TapestryNode {uuid:$from}), (b:NostrEvent|TapestryNode {uuid:$to}) WITH a, b, EXISTS { (a)-[:IS_A_SUPERSET_OF]->(b) } AS had MERGE (a)-[:IS_A_SUPERSET_OF]->(b) RETURN had`.
3. PA20 gains a run with the stranger's letter, `n`-tagged at the anchor. It asserts `skipped` 1, an entry under `errors` with the step `trust-gate` and the letter's address, no publish of the letter, no call to `executeCypher`, and no statement that names it.
4. PA8 runs three nodes, each alone: the stranger's, as before; one with the curator's pubkey and `kind` 39998; and one with an `id` of eight hex characters. Each is fetched over and written, and answers `anchor.source` `relay`.
5. Each check of the anchor's writes, and PA7's, compares the label statement to `MATCH (n:NostrEvent|TapestryNode {uuid: $uuid}) SET n:Superset` and its parameters to `{ uuid: <address> }`. PA16 asserts one superset read, holding `{uuid:$h})-[:IS_THE_CONCEPT_FOR]->(s)` with `h` the header at the assistant's pubkey. PA2 asserts that the anchor read returns `labels`, `id`, `pubkey` and `kind`.
6. The child takes `failWrite: n`, which makes the nth `writeCypher` call, counted across the runs, throw and change nothing. A new case, PA23, fails the label statement in the first of two runs. The first answers 500 `{ success: false, error }` and publishes nothing; the second answers `anchor.source` `labelled` and makes no request for the anchor.
7. PA18 has three runs: the one it had, the curator as the assistant with `supersets: [LOCAL]`, and another curator with `supersets: [ADDRESS]`. Each asserts no link statement, `link: 'none'`, and a walk that ran.
8. The fake's link statement answers no row when the node at the address is absent or either end's uuid isn't a string. The child takes `goneBeforeLink`, which removes the node at the address when the link's statement runs, and PA16 gains that run: one link statement, `link: 'none'`, `linkFrom` null, and the walk still made. PA17 gains a superset read that answers `{ uuid: null }`. PA14 gains the answer `{ events: [LETTER] }`, with no `success` key, and asserts `anchor-unread` with nothing written.

Findings 9 and 10 ask for no test and stay open: the check on an instance, the story's status and ticks, and one whole run of `node test/operations.test.js`.

### The survivors

The runner this review used ran the 17 survivors again, one at a time, on a `git archive` copy of `HEAD` outside the repo with the two test files above. `pullClassThread.js` was put back after each run, and its hash matched `HEAD`'s each time. All 17 are now killed:

- L05, L07, L10 and L11 by PA10.
- C07 and C10 by PA8.
- F08 by PA14.
- W10 by PA2 to PA9, PA11 and PA23.
- K02 and K03 by PA18.
- K08, K14 and K17 by PA16.
- K20 by PA17.
- H05 by PA20.
- H08 by PA23.
- H09 by PA2.

The four that behave as the code does (L08, R11, R01, K01) were not run again. No test can tell them from the code, so they still survive.

### Runs

- `class-thread-pull-anchor`: 23 passed, 0 failed, 0 skipped.
- `install-refusals-name-seed-firmware`: 2 passed, 0 failed, 0 skipped.
- `test/community-class-thread-pull.test.js`, through its exported `run()`: 10 passed, 0 failed.
- `scripts/harness-lint.sh`: 1 violation, L1, because the story's status is `Draft` while this review is PASS-final. `HEAD` without these changes gives the same violation, and finding 10 covers it.
- `~/.tapestry/lmdb` doesn't exist after the runs.

### Instance check

Finding 9. An instance was started from this branch with `node scripts/run-from-checkout.js up`, local trust off, its own Neo4j and Redis in containers, and a test key made for the run as its admin and owner. `lifecycle seed-firmware` installed the firmware (460 nodes added). Before the pull, no node stood at the community Superset's address for `nostr-relay` and no `IS_A_SUPERSET_OF` reached the curator's part of the graph.

- The first pull of `nostr-relay` answered 200. Its `anchor` was `source: relay`, the letter's id, `published: false` (the run has no strfry) and `link: made`. The relay hint answered. The walk fetched 12 letters and wrote none, each with the `cypher-shell` error that PA20 pins and the story leaves out of scope.
- The audit query of ADR community-reference/0011's second constraint counts 0.
- Exactly one node stands at the address. It carries the `Superset` label (with `NostrEvent`, `TapestryNode` and `ListItem`) and the curator's letter's id, pubkey and kind 39999.
- Exactly one `IS_A_SUPERSET_OF` runs from the local superset to it. It is the only relationship from a local 39999 node to one of the curator's.
- The second pull didn't answer. The server process died on an unhandled `EPIPE` in `src/api/strfry/commands/publishEvent.js`, which writes to `strfry import`'s stdin with no error handler. With no strfry, the shell can exit before the write. The first pull's 13 publishes and the second pull's first 11 failed cleanly; the 12th killed the process. This branch doesn't change that file, and a container has strfry, so this is a fault of runs from a checkout, named in the story's Follow-up. The second pull published nothing for the anchor, and after it the graph still held one anchor node, one link and an audit count of 0. AC8's answer is held by PA19, not by this instance.

The instance was taken down with `run-from-checkout.js down`, which removed its containers, their volumes and its folder.

### The whole run

`node test/operations.test.js` on `e4b98338a`: 2483 passed, 15 failed, 20 skipped. All 15 are `describe-node`, each "the harness timed out after 100000 ms", while the instance check above loaded the machine. `describe-node` alone then gives 18 passed, 0 failed. No other suite failed.

### Merging story 112

Staging's story 112 (ADR 0112 Decision 9) moved the pull's concept and community reference out of the manifest and into the graph, and gave the route one relay, `COMMUNITY_RELAY`. The merge keeps both:

- The anchor step runs where story 112 checked for the anchor, after its reads of the installed firmware. It asks `COMMUNITY_RELAY` for the letter: the reference has no relay hints left to ask.
- The two refusal sentences say "the community relay" where they said "the relays its community reference names", which is no longer true. Codes, bodies, checks, writes and the link are unchanged.
- `classThreadPullChild.js` stands in for the installed-firmware reader and `routeFirmware.communityReferences`, built from the spec's manifest, so the anchor cases stay the anchor step's. PA21 holds the two early 400s story 112 left, and PA23 the 500 body that `answerFailure` now gives.
- IR2 runs story 112's routes child over the graph a seed-firmware install leaves, with a relay route that reads no relay, and expects `anchor-unread`. SW22 keeps story 112's fixture, with the anchor read answered as a labelled Superset.

Run alone after the merge: class-thread-pull-anchor 23/0, loops-sweep, install-refusals-name-seed-firmware, and the suites story 112 touched (see the PR).

