# Test Plan: Story 22, Bars and threads on the remaining lists

**Story:** `engineering-team/stories/tapestry-explorer-finish/22-bars-and-threads-on-the-remaining-lists.md`
**ADR:** `engineering-team/decisions/tapestry-explorer-finish/0014-remaining-lists-and-several-choice-controls.md`
**Date:** 2026-12-31
**Status:** Proposed, waiting for the owners' approval

## Coverage map

The LC tests are in `test/tapestry-explorer-lists-and-choices.test.js`. Each test compares the threads given to `Loom` with the words the rendered rows show, not with the fixture data. Each test is written before the code it covers and confirmed to fail first.

| Criterion | Test | What it checks |
|---|---|---|
| AC1, AC2 | LC1 | Pure rules in `src/lib/threads.js`: `coreNodeThreads`, `wordRelationshipThreads`, `nonWordRelationshipThreads`, `schemaFieldThreads`, `reductionReasonThreads`, including empty inputs, missing fields, both threads on one row, and always-under behaviour |
| AC1, AC2, AC3, AC5 | LC2 | Core nodes: left thread over rows naming a node (including "no name of its own"), under "Not set"; dark bar on open preview; fold at 320 and 860, columns at 861 and 1440; repeated "Labels" heading |
| AC1, AC2, AC3, AC4 | LC3 | Word Relationships (both tables, plus a concept with no superset): left over "word", right over "set" or "superset"; move card excluded via `data-row` and `moves`; fold at 320 and 860, columns at 861 and 1440; repeated "The other node" and "Its kind" headings |
| AC1, AC2, AC3 | LC4 | Non-word Relationships (`person-node`): plain `ScrollBox` with `explorer-woven`, both threads under every row (`always: true`); fold at 320 and 860, columns at 861 and 1440 |
| AC1, AC2, AC3 | LC5 | JSON Schema "Fields it names": left over "Yes" under "Required", right over "Yes" under "Has a property node", both threads allowed on one row; fold at 320 and 860, columns at 861 and 1440; repeated "JSON type", "Required", and "Has a property node" headings |
| AC1, AC2, AC6 | LC6 | Node Reduction "What is in the way": wrapped in `explorer-scroll explorer-woven`, left over 1+ under "Words with no other reason", under "None"; separate layer from the words table below; does not fold at 390 |
| AC1, AC2, AC6 | LC7 | Concept Health Audit checks: `markThreads` over `ol > li`, left over "Passes", right over "Fails", under unbuilt checks; "Show details" open keeps layer aligned; one-column CSS stacking rule in narrow single-column tabs |
| AC1, AC2 | LC8 | Health Audit Overview checks: `markThreads` over `ol > li`, each row answers independently as reads arrive or fail; verdict line stays outside the woven wrapper |
| AC1, AC2 | LC9 | Node Status checks: `markThreads` over `ol > li`, Validation under rows while pending and over once settled; separate layer from the shared table below |
| AC1, AC2, AC6 | LC10 | Word "Validation nodes": `markThreads` over `ul > li`, under rows while "Checking…" and for "No mark", left over "Passes", right over "Fails"; reasons stay inside the row bar |
| AC8 | LC20 | Under 1024 px the controls' cell has the lane before it in both stylesheets, and that rule outweighs each narrow-box rule for a row's last cell |
| AC9 | LC18 | `typeSegments` on names with, without, doubled, leading and trailing underscores and on no name; a hidden break after each underscore in both tables and on the type buttons of a concept, a word and a picture, with the text whole |
| AC9 | LC19 | Stylesheets: the heading on one line, no rule that keeps a name on one line, the lane beside the first column and not in it, and a first grid track under 1024 px that is the same in every row |

## Guard suites
- `test/brain-threads.test.js` (`TH15`): strict allowlist of components that may render `<Loom>`.
- `test/tapestry-explorer-kilim.test.js` (`KM1`–`KM17`): selector parity between `kilim.css` and `linen.css`, contrast, focus rings, border radii.
- `test/tapestry-explorer-linen.test.js`: scoping, fonts, contrast.
- `test/tapestry-explorer-tokens.test.js`, `test/tapestry-explorer-wiring.test.js`, `test/tapestry-explorer-appearance-a11y.test.js`.

## Checks only a browser can verify
- Whether every bar fits its row cleanly without clipping or extra line wraps in both Kilim and Linen, Light and Dark, at 320, 390, 860, 861, and 1440 px.
- Whether the threads stand beside the right rows visually, including when a move card or "Show details" expands or when rows change height as checks arrive.
- Whether row heights in Kilim at 1440 px grow beyond bar padding compared with before.
- Whether any list scrolls sideways unexpectedly at 320 or 390 px.
- Whether "Move" stands clear of the drawn threads at every width from 861 to 1023 px, with the preview open and closed.
- Where `IS_THE_JSON_SCHEMA_FOR` and `IS_THE_PROPERTY_TREE_GRAPH_FOR` break with the preview open at 1024, 1280, 1366 and 1440 px, what room "The other node" keeps, and the name the browser gives assistive technology.
