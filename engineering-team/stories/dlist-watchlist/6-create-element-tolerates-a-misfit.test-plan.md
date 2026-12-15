# Test Plan: Story 6 — `graph create-element` tolerates a misfit

**Story:** `engineering-team/stories/dlist-watchlist/6-create-element-tolerates-a-misfit.md`
**ADR:** `engineering-team/decisions/dlist-watchlist/0006-create-element-tolerate.md`
**Date:** 2026-12-15

## Coverage map

Every test is in `test/operations/graph/create-element-tolerate.test.js`, a stack-free suite that `test/operations.test.js` finds under `test/operations/`, so it needs no line in `test/registry.js`. Each test failed against the source before the change: `tolerate` was refused as `unknown-input`, and a misfit's refusal didn't name it.

| Criterion | Test | Level |
|---|---|---|
| AC3 | CT1: without `tolerate`, or with `tolerate: false`, a misfit is refused `invalid-fields` as today, nothing is made, the refusal names `tolerate`, and its `input` is still `fields` | integration (fake graph) |
| AC1 | CT2: with `tolerate: true`, Widget Four is made in gadget without the size gadget requires, and none is made up | integration |
| AC1 | CT3: the answer lists every problem in `tolerated`, none of its words ending "Nothing changed.", and its verdict for gadget says the element doesn't fit | integration |
| AC4 | CT4: the entry has one `misfit-tolerated` change with the answer's problems; `graph history` finds it by the concept and by the element | integration |
| AC1 | CT5: a wrong type is tolerated too: a beagle whose description isn't text | integration |
| AC3 | CT6: `tolerate` on an element that fits makes it as today: `tolerated` is `[]`, no `misfit-tolerated` change | integration |
| AC3 | CT7: a tolerated element, made again, is `already-exists`: no entry, `tolerated` `[]` | integration |
| AC3 | CT8: `tolerate` never lets through `no-schema`, `bad-fields`, `made-elsewhere`, or a `tolerate` that isn't a boolean | integration |
| AC1, AC3 | CT9: a value an enumerated field doesn't allow is tolerated, alone and beside a schema misfit, rule 7's first; without `tolerate` its refusal names `tolerate` and still says nothing changed | integration |
| AC2 | CT10: a batch whose second step is a tolerated misfit runs both, the step's `data` listing what was tolerated; the same batch without it is refused at step 1 and writes nothing | integration |
| AC5 | CT11: the command takes `--tolerate true` with no sign-in, and its entry is the command's (`local`); nothing is signed | integration (CLI) |
| AC5 | CT12: it is listed with `tolerate`, a boolean, `false` by default, not required, `repeatKey` unchanged; the description and `/docs` say what tolerate does, naming both rules | integration |
| AC1, AC4 | CT13: every answer validates against the declared result, which requires `tolerated` | unit (schema) |
| AC5 | CT14: BIBLE §10's Intentional Violations and the catalog's create-element row name `tolerate` | doc check |

AC3's last item, adopt, is covered by the existing adopt suites under `test/operations/graph/`, which run unchanged. The help checks of `test/operations/help-matches-answers.test.js` read the new input and result field with every other operation's.

## Edge cases

- A misfit of both rules is listed and recorded in rule order, rule 7's first (CT9).
- A batch step that tolerates sits beside a step that fits, which tolerates nothing (CT10).
