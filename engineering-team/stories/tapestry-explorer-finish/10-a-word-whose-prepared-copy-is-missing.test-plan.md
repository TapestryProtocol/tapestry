# Test Plan: Story 10, A word whose prepared copy is missing says so in plain words

**Story:** `engineering-team/stories/tapestry-explorer-finish/10-a-word-whose-prepared-copy-is-missing.md`
**ADR:** `engineering-team/decisions/tapestry-explorer-finish/0006-words-for-a-missing-prepared-copy.md`
**Date:** 2026-12-30
**Status:** Waiting for the owners' approval

## Coverage map

| Criterion | Test | Before the change |
|---|---|---|
| The reason, its date, its line, CH258, and the line of other reasons | WL25 in `test/tapestry-explorer-word-lib.test.js` | fails |
| The sentences equal the words file | WL20 in the same suite | passes, and guards the new rows |
| The reason on the page, the checks, the fields and the tables | `test/tapestry-explorer-word.test.js`, `-validation.test.js`, `-fields.test.js`, `-marks.test.js`, which read the sentences from the words file | pass, and follow the new rows |
| The preview panel's two sentences | CGV-U15 in `test/concept-graphical-view.test.js` | fails |
| The head of Advanced | RP30 in `test/tapestry-explorer-node-reduction.test.js` | fails |
| The mark is still "Fails" | WL3 in `test/tapestry-explorer-word-lib.test.js` | passes |

## Not covered
- A running instance in the minutes after an install.

## How to run

Each suite by itself, for example:

```
node test/tapestry-explorer-word-lib.test.js
node test/concept-graphical-view.test.js
node test/tapestry-explorer-node-reduction.test.js
```
