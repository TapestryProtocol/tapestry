# Test Plan: Story 51 — `rules list-rules`

**Story:** `engineering-team/stories/graph-operations-first-slice/51-rules-list-rules.md`
**ADR:** `engineering-team/decisions/graph-operations-first-slice/0051-rules-list-rules.md`
**Date:** 2026-12-03

Stack-free. The whole catalog runs in a child process over a fake graph.

| Criterion | Tests |
|---|---|
| AC1 | **LR1** the rulebook's rules, by number, each field equal to the rulebook's own text, parsed in the test |
| AC2 | **LR2** refuses, refusals, checked and repaired, against the loaded rules; null for the two with no file. **LR3** what `repaired` says is what `rules repair` can do: only rule 11's findings carry a fix |
| AC3 | **LR4** `same` (in any key order, one in a set, one whose JSON is in the store, one beside another author's by its name), `differs` (a changed word, JSON that can't be read), `missing` (none, and one by that name under another concept) and `blocked`. **LR5** no SBA key: null |
| AC4 | **LR6** no folder: the code's rules, no words, `bookRead: false`; a folder with files that can't be read; one with one that can, looked for by install's name. **LR7** a file that isn't JSON, a retired rule and one the book lacks, in the pure part; `fixes` declared wrong |
| AC5 | **LR8** callers 401 and 403, no inputs, the list, /docs, the command, the catalog's row. **LR9** an admin agent through the external CLI, beside XR1 |
| Amendment 1 | `test/firmware-element-sync.test.js`: **ES12** the one lookup, its statement and its rows; **IS11** install and `list-rules` both use it. **IS4 to IS10** run install's Pass 1 over it. **ST33** (`seed-firmware-target.test.js`) its digest of pass 1. **LR8** the description says SBA. `test/helpers/rulebook.js` holds the number of rules |
| Nothing else | `check`, `check-not-run`, `repair` and the rule suites, unchanged |

Not covered: a live instance. The operation reads the graph once.
