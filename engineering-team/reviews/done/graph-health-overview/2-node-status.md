# Review: Story 2 — The whole graph's Node Status

**Reviewer:** Claude (acting as Reviewer), with an independent reader who saw the diff, the story, the ADR and the plan, and not this review
**Date:** 2026-12-25
**Diff:** `git diff origin/staging...HEAD`. Round 1 at `2f90cb87`; round 2 at `c7d92ff49`, with the fixes (`bcb360028`) and staging (`76edcab1c`) merged in

## Quality gates (run by reviewer, not trusted)

- `npm test`, on `c7d92ff49`: `20261225T021122Z-9249-f19c [node-status-final-2] PASS, exit 0, 14705 passed, 0 failed, 665 skipped, 814/814 suites`
- An earlier full run, on `d493c9505`, failed 1 test: HW8 in `mcp-server-http`, which this story doesn't touch. The cause was in the test. It was reproduced under load, fixed and recorded (ledger row `2026-12-25-hw8-write-on-leftover-connection`), and the gate was run again in full.
- `npm run test:playwright`: not applicable, no suite covers the Explorer's Health Audit
- By eye and by script in Chromium, on the built app over the owner's real rows
- Lint, typecheck, build: not configured. `vite build` succeeds

## Spec adherence
- [x] Every acceptance criterion has a passing test. Round 1 found gaps in AC2 and AC4; NL15, NU11 and NU12 fill them.
- [x] No criterion is silently dropped.
- [x] No behavior added that isn't in the story.

## ADR adherence
- [x] Files changed match the implementation notes, but for `explorerTable.js` and `JsonSchemasAudit.jsx`: the count line is one change in `ExplorerTable.jsx` for every table with a panel. Simpler, same result.
- [x] Layering respected. `_readiness.js`'s moved step gives the same answers (`check-reduction-readiness` passes).
- [x] No new dependencies.

## Concept-graph integrity
- [x] No concept definition changed; no firmware reinstall. The assistant's key is resolved at runtime.

## Things tests can't catch
- [x] No secrets, debug logging or commented-out code.
- [x] Error paths and edge cases: round 1's findings are fixed.
- [x] Races: unmounting, a refusal, a retry and late answers are handled in `useNodeStatus.js`.
- [x] Security: owner and admins only, read statements only, keys passed as parameters.

## Findings (round 1, all fixed in round 2)

### Blocking
1. **`ui/src/pages/explorer/NodeStatus.jsx:118`**: with "Don't validate" or "Can't be checked" chosen, the table changes while validation runs.
   - The page in the address is lost: on the owner's rows, `?choice=fails&page=3` became `?choice=fails` at once.
   - Rows move: the first row changed three times before the end. AC4 lets the table be used meanwhile, with the final order taken once.
   - Before the first failure arrives, it can say "No node fits these filters.", which isn't known yet, with no button pressed.
   - `ElementsTable.jsx:255` meets the same case with `holdChoice`.
   - Asked change: hold those two choices until the state is `in`, keep the chosen button in place, settle what a stopped run shows, and test each.

2. **`src/lib/explorerNodeStatus.js:138`**: a node that a concept reaches but that is no word, listed for its missing or shared tapestryKey, says "Outside every concept" beside Orphan "No". AC2 gives those words to nodes no concept reaches. Asked change: don't say it of such a node, and test it.

### Non-blocking
None of these states is on either instance today.
1. **`src/lib/explorerNodeStatus.js:177`**: a concept header whose tapestryKey is empty makes the empty filter value a concept, so the table opens filtered.
2. **`src/operations/catalog/graph/check-validation.js:69`**: a key over 1,000 characters is refused with its whole batch, and "Try again" sends it again. ADR Decision 4 means one odd key not to do that.
3. **`src/operations/catalog/graph/list-node-status.js:69`**: a word with a tapestryKey but without the label TapestryNode counts as a word, and `check-validation` doesn't find it, so it says "No JSON Schema to check against". It should say it can't be checked. The operation's description of `words` leaves it out too.
4. **`ui/src/pages/explorer/NodeStatus.jsx:153`**: the end of validation isn't announced to a screen reader. The focus lost at "Try again" is ledger row `2026-12-24-try-again-loses-keyboard-focus`.

### Harness friction
1. The loops sweep's list (SW24) was left out of the test plan, as in three earlier stories, and cost a full run.

## Round 2: the fixes

The owner approved fixing all six. ADR Amendment 1 records what they decide. The session that wrote the fixes also made this re-check; the independent reader saw round 1 only.

| Finding | Now | Test |
|---|---|---|
| Blocking 1 | The two choices that read validation wait while it runs, with no count. The address keeps its choice and page, and no row moves. After a stop they work over what is known. | NL9, NU11 |
| Blocking 2 | "Outside every concept" stands only under a node no concept reaches. | NL15 |
| Non-blocking 1 | A concept with an empty tapestryKey is no choice. | NL15 |
| Non-blocking 2 | A key over 100 characters isn't sent, and its word says why it can't be checked. | NL15 |
| Non-blocking 3 | A key that is no word's says `no-word`, and the page says it can't be checked. The operation's description is right. | CV4, NL15 |
| Non-blocking 4 | A status region says Validation's sentence when it is done. | NU12 |

- Each fix was undone in turn, ten changes in all, and a test failed each time.
- In Chromium over the owner's rows, `?choice=fails&page=3` kept its page and first row until the end, then showed 51 to 75 of 562.

**Not checked:** a real screen reader. The states of blocking 2 and non-blocking 1 to 3 were seen in tests only, since neither instance has them.

## Verdict

**PASS**

## On PASS (same commit)

- [x] Story `**Status:**` flipped to `Done`, its criteria ticked, and its "Review:" link filled in.
- [x] Completion detection. The book's third story, Node Status's summary on the Overview, is still to do, so the book isn't complete.
