# Review: Story 2, A node that is not a word

**Date:** 2026-12-13
**Story:** `engineering-team/stories/tapestry-explorer-nodes/2-a-node-that-is-not-a-word.md`
**ADR:** `engineering-team/decisions/tapestry-explorer-nodes/0002-a-node-that-is-not-a-word.md`

## Quality gates & test coverage

- Backend read declarations (`src/operations/catalog/graph/describe-non-word.js`, `lookup-nodes.js`, shared `_nonWord.js`) pass schema, `help-matches-answers`, `reads`, `catalog-counts`, and `loops-sweep`.
- Pure CommonJS module (`src/lib/explorerNonWord.js`) has zero `require`/`import` dependencies and matches `product-team/guides/tapestry-explorer-design-words.md` (`K21`–`K24`, `NW1`–`NW7`, `X162`–`X167`) dynamically in `test/tapestry-explorer-non-word-lib.test.js` (`7/7` passing).
- JSX render tests in `test/tapestry-explorer-non-word.test.js` (`10/10` passing) cover tag nodes (`json` and non-json, 300-char preview toggle, `Belongs to` trail link, `HAS_TAG` incoming tab), change entries (standalone plain-text `Advanced` with no tab row, `X163`/`X164`/`X165`, `Nodes it touched` lookup loading/failure/missing states, `What changed` HTML table, `/relationships` redirect), person nodes (`X166` 8-char prefix + `NW7`, no pubkey leak, cursor-paged `FOLLOWS` tab), placeholders (`cutAddress`, `NW6` linking concept header, `REFERENCES` incoming tab), trail rule F (`Whole graph › Nodes › {workedOutName}`), outside preservation, and error/refusal forwarding.
- Existing Explorer suites (`trail`, `wiring`, `word-lib`, `word`, `fields`, `nodes`, `word-relationships`, `tokens`, `concept`, `picture`, `relationship`, `links`) and `stack-free-npm-test` + `npm --prefix ui run build` + `bash scripts/harness-lint.sh` (`0` violations) pass with zero failures; `~/.tapestry/lmdb` confirmed absent.

## Findings

No blocking findings. Public-repo hygiene verified: zero internal paths, personal names, or protected firmware edits.

**Verdict: PASS**
