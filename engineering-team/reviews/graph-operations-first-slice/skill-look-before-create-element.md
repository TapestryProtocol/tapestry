# Review: doc lane — the CLI skill says to look a name up with graph resolve before graph create-element

**Reviewer:** Claude (acting as Reviewer)
**Date:** 2026-12-14
**Diff:** `git diff origin/staging...HEAD` on `docs/skill-look-before-create-element`: one commit, `8fcceae93`, over `71578853f` (`origin/staging`, also the merge base). One file, `clients/cli/skill/SKILL.md` (+1 −0): line 180, a continuation line under the "An element" bullet of § "Make".
**Lane:** doc lane, a non-numbered review with no story, test plan or ADR of its own (`engineering-team/workflows/0-intake.md` step 3). Template: the docs-mode variant of `templates/review-checklist.md`, a claims table, one row per changed claim.
**Spec:** the commit message's why. `graph create-element`'s repeat check covers only the concept named, so a node of that name under another concept, or by another author, gets a second node. The skill should say to resolve first, to use `graph add-to-concept` when the node found is the same thing, and that `graph batch`'s steps behave the same way.
**Filed under:** graph-operations-first-slice, whose stories 9 (`graph resolve`), 20 (`graph create-element`) and 22 (`graph add-to-concept`) define the three operations the line names.

## Quality gates (run by reviewer, not trusted)

- [x] `git diff --check origin/staging...HEAD`: no output, exit 0. One file, 1 insertion.
- [x] **The suites that read a `SKILL.md`**, the 33 `.test.js` files `git grep -l "SKILL.md" -- test` lists, `test/operations.test.js` not among them, each run as its own process by the book's guarded runner (docker and curl stubbed to fail, no container, no server conf), two at a time. Result: `SUITES 33  FAILED 1`. 32 suites exit 0, `test/external-cli.test.js` among them, the suite whose SK tests read `clients/cli/skill/SKILL.md` (`test/external-cli.test.js:41`).
- [x] **The one failure is the runner's, not the diff's.** `test/safe-to-merge-check.test.js` ends `9 passed, 8 failed`. All eight failures are its B tests, which run `scripts/check-safe-to-merge.sh` against a fake server. That script fetches its answer with `curl` (`scripts/check-safe-to-merge.sh:69`), which the runner stubs to fail, so every attempt reads as unusable and the script exits 2 where a test expects 0 (B1 says `got 2`), or runs out its default bound and times out (B9). The suite reads only `.claude/skills/cycle-staging/`, `cycle-prod/` and `cycle-full/SKILL.md` (`test/safe-to-merge-check.test.js:55-57`), never the file this diff changes, and its seven C tests, which read those docs, all pass. No test can change outcome on a one-line change to `clients/cli/skill/SKILL.md` other than through `external-cli`, which passes.
- [ ] `npm test`: **not run, on purpose.** The brief rules out a bare `npm test` on this machine, so there is no gate run and no `npm run gate:status` line to quote. CI's stack-free job runs it on the pull request.
- [x] `bash scripts/harness-lint.sh`, before this file was written: last line `harness-lint: clean (0 violations)`, exit 0. With this file in place: the same, exit 0.
- [ ] Playwright: not applicable (no UI change).
- [ ] _Lint / typecheck / build not configured: skipped._
- [ ] Independent checker (`workflows/5-review.md`, "Optional: an independent check before the commit"): not applied in this session. The session that commits this review can run one first.
- **Sources.** Each claim is checked against the operations' declarations and their code in this worktree. No live graph was read.

## Claims adherence (doc-lane variant)

| # | Claim (SKILL.md:180) | Source checked | Holds? |
|---|---|---|---|
| 1 | Before `graph create-element`, look the name up with `graph resolve` | `graph resolve` reads a ref that is not a key or an address as a name and "names every node whose name it is, without regard to case" (`src/operations/catalog/graph/resolve.js:28`), across concepts; it is a read and writes nothing (`:4-5`) | Yes. See N1 for what its answer does not carry |
| 2 | create-element's own check covers only the concept named: when this instance's own element of that concept already has the name, it makes nothing and answers `already-exists` | Declaration `create-element.js:38` ("this instance's own element of the concept, anywhere in its class thread, has the name ... changes nothing, records nothing and answers `already-exists`"); result enum `:52`. Code: `findRepeat` at `:138` with `ta`, the assistant, as the only author; `repeatsOf` matches from the named concept's header down its class thread only, `e.pubkey IN $authors`, by lowercased name or the name's address (`src/operations/catalog/graph/_elements.js:307-331`). On a repeat `apply` returns with `changes: []` (`create-element.js:139-152`) | Yes |
| 3 | A node of that name under another concept, or another author's, doesn't stop it, and it makes a second, separate node | Another author: `create-element.js:38` ("Another author's element with the name isn't a repeat"), and `_elements.js:325` (`e.pubkey IN $authors`, the assistant alone). Another concept: the class-thread match at `_elements.js:324` reaches only the named concept's elements. A second node: its address is `39999:<assistant>:<childDTag(name, header)>` (`create-element.js:137`, `:157`), keyed by the named concept's header, so it never collides with a node under another concept or by another author | Yes, with one edge the wording passes over (N2) |
| 4 | When resolve answers a node that is the same thing, make no second one: put it into the concept or set with `graph add-to-concept` | `add-to-concept.js:51`: "Any node is taken: one of this instance's own, one that came from another author's event, a person node, a placeholder ..., or one of firmware's own elements"; inputs `node`, `concept`, `set`, `fields` (`:57-63`). Another author's letter is never written: the section is kept beside it (`:52`) | Yes |
| 5 | ... and read "A node in more than one concept", below | The section exists (SKILL.md, "## A node in more than one concept") and says how `graph add-to-concept` gives a node its section, with `fields` fitting the concept's schema | Yes. The pointer is the right one: a concept made by `graph create-concept` asks for a `description` in `fields`, which that section says |
| 6 | When it answers a node that only shares the name (a city and a person both named Paris), make the element, and tell the person there are now two nodes of that name | Follows from claim 3: create-element makes the second node. Telling the person is guidance, not a claim about code. "your person" is the skill's usual word (SKILL.md:23, :53, :111) | Yes |
| 7 | The create-element steps of `graph batch` check names the same way | `batch.js:33`: "Each step runs as its own call runs: its inputs pass its operation's input check, then its guards and its write run in the batch's transaction"; `batch.js:9`: the step's "whole apply". The step's declaration is create-element's own (`_batch.js:33-34`). `batch.js:34`: a `create-element` step "that answers `already-exists`" names the element that was there | Yes |

## ADR adherence

Not applicable as such: the lane has no ADR. ADRs graph-operations-first-slice/0009, 0020 and 0022 stand behind the declarations used as sources. The diff adds no code, no dependency and no layering.

## Concept-graph integrity

- [x] No concept definition or handle is touched, so no firmware reinstall is needed.
- [x] No new code, so nothing has to orient via `/summaries`.

## Things tests can't catch

- [x] No secrets, no debug output, no commented-out text.
- [x] Scope: one line, in the bullet it qualifies. It follows the bullet's own indented-continuation form, as the property bullet's second line does.
- [x] It names only operations the catalog has: `graph resolve`, `graph create-element`, `graph add-to-concept`, `graph batch`.

## House rules check

- [x] Concept Graph API authority: the line says nothing the operations' declarations don't.
- [x] No new lint, typecheck or build tooling.

## Product-guide adherence

Not applicable: no PRD-traced copy.

## Findings

### Blocking

None.

### Non-blocking

1. **`clients/cli/skill/SKILL.md:180`: the line asks the agent to judge whether the node resolve answers "is the same thing", but resolve's answer gives no concepts or fields to judge by.** A candidate is `{ tapestryKey, name, address, author, own }` with `kind` and `matched` (`src/operations/reads.js:199-208`, `src/operations/resolve.js:84-96`). The Find section's line on resolve (SKILL.md:158, not in this diff) says to "read each answer's concepts before you pick one", which the answer doesn't hold either. Optional improvement: name the read, such as "read each candidate with `graph describe-node`, its concepts and fields, to tell". Resolve also reads from the owner's point of view by default, so a name held only by an author the owner's web of trust doesn't score is counted in `leftOut`, not listed (`resolve.js:30`); that is likely what the agent wants, and needs no change.
2. **`clients/cli/skill/SKILL.md:180`: "A node of that name under another concept ... doesn't stop it" has one exception.** An element of a narrower concept whose superset is linked under the named concept's superset is in the named concept's class thread, so the check does find it (`_elements.js:324`, `-[:PROP*0..]->`), and create-element answers `already-exists`. The sentence before it ("this instance's own element of that concept") already covers the case, so nothing is wrong to act on. Optional: "under a concept that doesn't reach it".

### Harness friction

1. The book's guarded runner stubs `curl`, and `test/safe-to-merge-check.test.js`'s B tests need `scripts/check-safe-to-merge.sh` to reach their local fake server with `curl`, so that suite fails 8 of 17 under the runner on any diff. It is one of the suites `git grep -l "SKILL.md" -- test` lists only because it reads the cycle skills. A suite list built from that grep should leave it out, or the runner should let curl reach loopback.

## Verdict
**PASS**
