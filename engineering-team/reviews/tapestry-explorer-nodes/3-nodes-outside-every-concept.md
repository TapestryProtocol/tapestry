# Review: Story 3, Nodes outside every concept

**Date:** 2026-12-13
**Story:** `engineering-team/stories/tapestry-explorer-nodes/3-nodes-outside-every-concept.md`
**ADR:** `engineering-team/decisions/tapestry-explorer-nodes/0003-nodes-outside-every-concept.md`

## Quality gates & test coverage

- `src/operations/catalog/graph/describe-non-word.js` returns `outside: { isHeader, names, description }` for `kind === 'outside'` (`headersByKey` for `ConceptHeader`/`ListHeader`, `:HAS_TAG {type: 'description'}` for non-headers), passing `test/operations/graph/describe-non-word.test.js`, `help-matches-answers`, `reads`, and `catalog-counts`.
- `src/lib/explorerWords.js` holds `K4`, `K27`, `NW8`, `X101`, `X178`, `X242` verbatim against `product-team/guides/tapestry-explorer-design-words.md`, and `src/lib/explorerNonWord.js` includes `'outside'` as the fifth non-word kind while keeping `relationshipQuery('outside') === null` (`test/tapestry-explorer-outside-lib.test.js` `2/2` passing).
- Rendered UI suite `test/tapestry-explorer-outside.test.js` (`8/8` passing) verifies Concepts table links for both superset and no-superset headers (hidden authorship), P6/B30 no-superset concept pages (`K4`, `X100`, `X101`, `X178` tabs, `Names`/`Description`, plain-text `0` counts, `X242` link, unsupported sub-tab redirects, `list-node-relationships` tab), P10/B20 outside-every-concept node pages (`K27`, own name title, `NW8`, `Names`/`Name` + `Description` with `X83` fallback, `X126` tabs, B26 `Relationships` tab), `NodesTable` `route: false` links (`Whole graph › Nodes › {name}`), loading/failure/refusal states, and `T8` dark-mode selector rules.
- All Explorer suites, `stack-free-npm-test`, `npm --prefix ui run build`, and `bash scripts/harness-lint.sh` pass with zero violations, and `~/.tapestry/lmdb` is absent.

## Findings

No blocking findings. Public-repo hygiene verified: zero internal paths, personal names, or protected firmware edits.

**Verdict: PASS**
