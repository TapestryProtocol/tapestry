# Review: Story 64, `rules check-brain` says what each form of `lifecycle seed-firmware` puts back

**Reviewer:** a Claude agent acting as Reviewer. It wrote none of the diff.
**Date:** 2026-12-09
**Diff:** `git diff 7386869f6..d17c6e3b3` (three commits on `rules-check-brain-seed-texts`).

## Quality gates

- [ ] `npm test`: not run here. The pull request's CI runs it.
- [x] `test/operations/rules/check-brain.test.js`: 66 passed, 0 failed.
- [x] The old rulebook's suites (`rules-suites.sh`): `firmware-element-sync` 23, `list-rules` 8, `check-not-run` 8, `rules-agent-through-cli` 2, `check` 11, `repair` 16. All passed.
- [x] `scripts/harness-lint.sh`: clean, 0 violations.
- [x] `check-brain.test.js`, required in a fresh process, leaves `process.env` as it found it at load and after `run()`. It also loads under `env -i`. `~/.tapestry` doesn't exist after the runs.
- [x] The reviewer read the diff, the story, its test plan, ADR 0064, `_seed.js`'s `plan` (lines 315 to 446), `seed-firmware.js`'s inputs, `cli.js`'s `parseFlags`, `http.js`, `inputs.js`, `_rho.js`'s `declared`, `_thread.js`'s `cannotRun`, R9's `canRun` and R5's `wayOf` and codes.
- [x] 22 mutations, one at a time, each file restored by `git checkout` after its run. All 22 were killed. `git status` afterwards shows this file and nothing else.
- [ ] Nothing was run against Neo4j by the reviewer, and no Docker. ADR 0064's Measured is the builder's.

## Spec and ADR adherence

- [x] The builder's six facts hold in `plan`. An edited node is `kept` unless `taken.has(address) || all` (lines 358 to 372), then `changed`. A node the graph lacks is `added` (351), and a link with an end in `made` is `added` (422). A link gone between two nodes that are there is `kept, missing` (429) unless `all` (424); `take` isn't read in the links' loop at all. A link the firmware doesn't make is `others` (445) and nothing removes it. A graph-rule item (`updateElements`) is `put-back` on every run (362, 370). The nine supersets have no membership in the target, so no outcome adds one.
- [x] The flags. `seed-firmware.js` declares `take` (an array of up to `MAX_TAKE` refs) and `takeAll` (a boolean). `cli.js` turns each input's name into `--name`, a flag with no value into `true` and a repeated flag into a list, and `inputs.js` coerces a single `--take` to an array. Over HTTP the same two names go in the POST body of `/api/tapestry/lifecycle/seed-firmware`.
- [x] Which cases reach each text.
  - `_thread.js` and R1's `cannot-run`: `present` asks for a `TapestryNode` with the uuid and an `IS_THE_CONCEPT_FOR` link. A header gone is a plain run's; the link gone is `--takeAll`'s. Both clauses are true. R9 reaches the shared text only with the node there and the link gone (its `canRun` answers `no-set-concept` first), so its first clause never applies and its second does.
  - R2's `NO_CONCEPT` and R8's `no-concept`: `declared` gives `found: false` only when no `TapestryNode:ConceptHeader` is at ρ's address. A plain run makes it.
  - R8's `not-an-instance`: ρ is there, no readable element names the type. The node gone, the node edited and the membership cut each have a clause.
  - R1's two firmware texts: an R1 finding is a membership missing, and a fresh install has none, so `--takeAll` is the form.
  - R3, R5's `not-a-set` and R6: a link taken out (`--takeAll`) or a link added since (no run). Both are named.
  - R5's `many-supersets`: always a link added. R5's `no-superset`: the link cut or the superset gone, both named.
  - R7's two and R9's: stated as what each form does, which is true of any node that reaches them.
  - `enumerated-value-allowed`: firmware v1.0.0 makes no ENUMERATES link, so a finding on a firmware node is an edited value or a value its file holds. Both are named.
- [x] No bare text is left. A search of `src/operations/brain-rules/` and `catalog/rules/` for "install… the firmware" finds R0's `no-node` ("Install the firmware: lifecycle seed-firmware.", true of an empty graph), R4's and R7's `validates-many` ("keeps … added since", true of every form), and nothing else.
- [x] Only strings moved. R5's `wayOf` lost `|| FIRMWARE`; all four codes R5 gives (lines 110 to 113) now have a `firmware` text, so no finding gets `undefined`. R8's `choice` became a function of the code and is called with the code of the finding it sits on. No Cypher, item, count or order line is in the diff. `CURSOR_VERSION` is `brain-rules-7`.
- [x] The tests would catch a regression. Each changed text put back to its wording at `7386869f6` fails CB66 (13 mutations; R2's also fails CB24, R5's `superset-not-in-superset-concept` also CB47). Nine more: R5's `no-superset` firmware text removed, `many-supersets` told to say `--takeAll` puts it back, `not-a-set`'s and R6's no-run clause cut, R8's two codes swapped, R8's `--take` turned into a plain run, R9's `--takeAll` into `--take`, the cannot-run's `--takeAll` clause cut, R3's `--takeAll` into a plain run. All failed CB66, and the R5 ones CB47 too.
- [x] Hard rules. `git diff --stat` over `src/operations/rules`, `src/firmware`, `firmware`, `docs` and `catalog/lifecycle` is empty. No person's name, task id or private path is in the added lines or the three commit messages.

## Findings

### Blocking

None.

### Non-blocking (fixed in `18f965caf`)

1. **`--takeAll` does more than put a link back, and no text says so.** In `plan`, `all` also makes `pick` true for every firmware node (line 358), so each node edited since the install is written again as its file says, and each link whose properties were changed is brought in line (420). Fourteen texts now send the owner to `--takeAll` for one link or membership. An owner who kept an edit to a firmware node on purpose loses it. Fix: one sentence in `check-brain.js`'s description, where the cannot-run forms are named: "`--takeAll` also writes every firmware node edited since the install again as its file says." A clause in each text would be heavier than the case needs.

   Fixed, with the clause as well, as the coordinator asked: `check-brain.js`'s description says, beside the cannot-run forms, that `--takeAll` also writes every firmware node edited since the install again as its file says and brings each firmware link whose properties were changed back in line, so an edit kept on purpose is lost. Each of the fourteen texts that sends the owner to `--takeAll` says right after the flag "(it also rewrites every firmware node edited since)", the same everywhere; R5's `many-supersets` ("with --takeAll or without") offers no form and has none. CB66 pins the clause through `TAKE_ALL`, checks that every `--takeAll` in `src/operations/brain-rules/` is followed by it or by " or without", that fourteen are, and that the description holds the sentence. `--take` naming both ends of a cut link left it missing in ADR 0064's run, so no text offers it. Removing the clause from R9's text fails CB66. ADR 0064's Decision and Consequences say the same.

2. **Three texts name the firmware node's kind and leave out a link added to it since.** R5's `no-superset` says "one of firmware's own concepts", and a firmware element put in κ's set by hand reaches it. R5's `superset-not-in-superset-concept` says "one of firmware's own supersets", and any firmware node a hand-made `IS_THE_CONCEPT_FOR` link ends at reaches it. For both, no run takes the link out, and the text offers only `--takeAll`. R3, R6 and R5's `not-a-set` have the "No run … added since" clause; these two don't. No graph operation makes either link, so only a hand edit in Neo4j gets there. Fix: add the same clause to each, or leave it and say so in the ADR's Consequences.

   Fixed: `no-superset`'s firmware text adds "No run of lifecycle seed-firmware takes it out of the concept for concepts if it was put there since", and `superset-not-in-superset-concept`'s adds "No run of lifecycle seed-firmware takes out an IS_THE_CONCEPT_FOR link added since that ends at it". CB47 and CB66 pin both. ADR 0064's "A link added since" names the two, and that only a hand edit in Neo4j makes them.

3. **R5's `not-a-set` and R6 say "a plain run leaves it out" of a link that a plain run sometimes puts back.** When the header or parent set at the link's other end was deleted, the link went with it, and a plain run adds that node with its links. `--takeAll` mends this case too, so the advice works; it sends the owner to the wider form (finding 1). Fix: none needed if finding 1's sentence goes in.

   Fixed anyway, as the coordinator asked: both texts now say a plain run of `lifecycle seed-firmware` puts the link back only when the node at its other end is gone too, and makes that node again, and that `--takeAll` puts it back either way. CB47 (R5) and CB66 (both) pin it and refuse "where a plain run leaves it out" for these two; putting R6's old wording back fails CB66. The other texts that say a plain run leaves a link out are about cases this review didn't raise and are unchanged.

### Left

1. CB66 reads the texts that CB4 to CB63 recorded in `SEED_WAYS`, so it fails when run without them. Its first assertion says which kinds are missing. The suite has no filter today.
2. A concept header without its `TapestryNode` label is `cannot-run`, and neither clause of the reason fits it. ADR 0064 says this wasn't tried.

## Verdict

Approve. The texts are true for the cases that reach them, the tests hold them, and nothing but strings moved. Finding 1 is worth its one sentence before merge.

## On PASS

- [x] Story `**Status:**` flipped to `Done`, findings 1 to 3 fixed as above. Left 1 and 2 stand as the review wrote them. After the fixes: `check-brain.test.js` 66 passed, 0 failed; runops 133 of 133 files, 1840 passed, 0 failed, 20 skipped; `rules-suites.sh` passed; harness-lint clean; the forbidden paths unchanged. The fixes haven't been read by a second reviewer, and the pull request's CI is still to come.
