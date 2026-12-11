# Test Plan: Story 97, the rulebook's rules 7 and 10 say how each is checked over the whole graph

**Story:** `engineering-team/stories/graph-operations-first-slice/97-rules-7-and-10-say-how-they-are-checked.md`
**Date:** 2026-12-10

Stack-free, files only. One new suite, `test/operations/graph/rules-7-10-check-fields.test.js`, found by `test/operations.test.js` (ADR graph-operations-foundation/0001 Decision 12). It reads the rulebook, firmware's two element files and `graph list-misfits`' declaration.

| Case | What it holds | Why it fails before the change |
|---|---|---|
| **RC1** [AC1] | Rule 7's Check field names `graph list-misfits` with a concept named and with none, every node a concept's class thread reaches, ADR graph-operations-first-slice/0078 and ADR dlist-watchlist/0003, firmware's own nodes in a list of their own, and that neither `rules check` nor `rules check-brain` runs it; it no longer says "judges one concept's elements now". | The field says list-misfits judges one concept, and cites no ADR 0078. |
| **RC2** [AC2] | Rule 10's Check field holds the same of list-misfits, says `rules check-brain` runs firmware's own copy of the rule over the whole graph, and that `rules check` doesn't run it. | As RC1, and the field names no rules check-brain. |
| **RC3** [AC3] | Neither field says "will run it" or "not built yet, and report", or names a board task (a block letter and number, a dot, a number). | Both promise a `rules check` run, and both name a board task. |
| **RC4** [AC4] | `node src/firmware/graph-rules.js --check` answers 0, and each element file carries ADR 0078 and not the old sentence. | With the rulebook changed alone, `--check` answers 1; on staging the files carry the old sentence. |
| **RC5** [AC5] | `graph list-misfits`' description says rules check has no scan for either rule, that neither check judges element-fits-schema, and that rules check-brain runs enumerated-value-allowed over the whole graph. | Passes before and after: it holds the code's side of AC5, so a later change to the help fails it until the rulebook follows. |

| **RC6** [AC7] | Rule 10's Enforced by field says `graph list-misfits` and `rules check-brain` find a value two writes let through at once, not `rules check`, and firmware's copy says so. | The field says `rules check` will find it. |

LM23 (`list-misfits.test.js`) keeps its checks, which ask only that each Check field and each element names `graph list-misfits`. Its failure message is brought up to date (AC6). EV15 (`test/operations/rules/enumerated-value-allowed.test.js`) asked rule 10's entry to say `rules check` and a board id; it now holds the new Check field's three checks. CI found it after the PR opened.

## Run

- `node test/operations/graph/rules-7-10-check-fields.test.js`
- `node test/operations/graph/list-misfits.test.js`, `node test/graph-rules-builder.test.js`
- `bash scripts/harness-lint.sh`
