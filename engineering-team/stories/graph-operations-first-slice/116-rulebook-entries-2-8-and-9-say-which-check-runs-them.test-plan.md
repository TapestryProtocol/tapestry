# Test Plan: Story 116, the rulebook's entries 2, 8 and 9 say which check runs each rule

**Story:** `engineering-team/stories/graph-operations-first-slice/116-rulebook-entries-2-8-and-9-say-which-check-runs-them.md`
**Date:** 2026-12-10

Stack-free, files only. One new suite, `test/operations/graph/rulebook-entries-2-8-9.test.js`, found by `test/operations.test.js`. It reads the rulebook, firmware's graph-rule elements and two rule files.

| Case | What it holds | Why it fails before the change |
|---|---|---|
| **RB1** [AC1] | The preface names `rules check`'s scans and `rules check-brain` with `src/operations/brain-rules/`, and says no check "will call" a rule. | The preface says `rules check` will call it. |
| **RB2** [AC2] | Entry 2's Check names `rules check-brain`'s R2, says it judges the types in use, not each relationship, and that `rules check` has no scan for it. | The Check promises a `rules check` run. |
| **RB3** [AC3] | Entry 8's Check names R1 and says `rules check` has no scan for it; its Says has no board id. | Both. |
| **RB4** [AC4] | Entry 9's Check and Enforced by name `rules check-brain` and ADR graph-operations-first-slice/0063; its Status is proposed. | Both fields promise a `rules check` run. |
| **RB5** [AC5, AC6] | The preface and entries 2, 7, 8 and 9 hold no "will run" or "will call" promise and no board id (any capital letter, a number, a dot, a number). | The preface and entries 2, 7, 8 and 9 hold both. |
| **RB6** [AC7] | `node src/firmware/graph-rules.js --check` answers 0, and the elements of entries 2, 7, 8 and 9 hold no board id. | The elements hold the old words. |
| **RB7** [AC8] | The headers of `element-fits-schema.js` and `node-has-a-concept.js` name no board task and say no `rules check` "will". | Both do. |
| **RB8** [AC8] | The headers of the suites of rules 2 and 7 name no board task and say no `rules check` "will"; `element-fits-schema.js` no longer says the property operations call its node form. Added after review. | Each header promises a run with a board id. |

After review, RB2 to RB4 hold the exact sentences that carry each limit (R2's, R1's codes and what it leaves out, entry 9's three scopes), and RB5's promise pattern also catches "is to judge" and "to come".

## Run

- `node test/operations/graph/rulebook-entries-2-8-9.test.js`, `node test/graph-rules-builder.test.js`, the rule suites under `test/operations/rules/`
- `npm test`, in the background: the only failures allowed are P1 to P3 of `test/router-stream-limit-on-connect.test.js` on a Mac
- `bash scripts/harness-lint.sh`
