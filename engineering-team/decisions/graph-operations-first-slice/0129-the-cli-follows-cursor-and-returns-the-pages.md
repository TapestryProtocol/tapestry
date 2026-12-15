# ADR 0129: The CLI follows `cursor` and returns the pages

**Status:** Proposed. The owner accepts it by merging the pull request that holds it.
**Date:** 2026-12-14
**Story:** `engineering-team/stories/graph-operations-first-slice/129-cli-follows-cursor.md`
**Builds on:** ADR graph-operations-foundation/0006 (the external CLI, made from the operations list: it defines no operation and knows no answer's shape); ADR graph-operations-first-slice/0011 (the read conventions: a list pages by `limit` and `cursor`); ADR graph-operations-first-slice/0078 (`graph list-misfits` over the whole graph, whose counts run on from page to page)

## Context

1. **How a paged operation answers.** A read that answers a list takes `limit` and `cursor` and answers `data.cursor`, a string for the next page or null on the last (`src/operations/reads.js`, C1, `CURSOR_INPUT`). Sixteen operations of the catalog declare an input named `cursor`, and each answers its cursor at `data.cursor`: graph history, list-concept-relationships, list-concepts, list-core-nodes, list-elements, list-misfits, list-properties, list-relationships, list-sets, list-tapestries, resolve, search and walk; lifecycle auto-adopt-results; rules check and check-brain. `graph list-nodes` pages by `offset` and has no cursor.
2. **Where the totals are.** Most pages are a slice of one list, with counts that are the same on every page. `graph list-misfits` with no concept, `rules check` and `rules check-brain` instead count as they go: `judged`, `misfits` or `found`, and `notJudged` run on from page to page, and only the last page holds the totals. A page may hold no items and still have a cursor.
3. **What an agent does today.** The external CLI (`clients/cli`) makes one call per run. An agent that wants every page, or the totals, writes a loop around it. A fresh agent with only the CLI and its skill did that for `graph list-misfits` in both runs of the skills-layer audit and lost calls each time (`engineering-team/audits/skills-layer/fresh-agent-test.md`, B6 and S2).
4. **What the CLI knows.** Every group, name, route and input it uses comes from the instance's list of operations (`GET /api/tapestry/operations`), once per run. An entry's `inputs` names each input, so the CLI can see whether an operation takes `cursor` without a list of its own (ADR graph-operations-foundation/0006, Decision 6).
5. **The CLI's flags.** Flags before the command words are the CLI's own, read by `parseGlobal` (`clients/cli/src/flags.js`). `GLOBAL_FLAGS` (`clients/cli/src/commands.js`) holds `--instance`, `--key-file` and `--profile`, each with a value, and choose where to call and with which key. Two tests read that table: SK3 holds the skill to name each one, and SK4 holds help's "Before the command" line to give each as `<flag> <value>`. `--version` and `--help` are parsed there too and are in neither table. The flags after `<group> <operation>` are the operation's inputs, read by `parseFlags`, which K10 holds equal to the internal command's.

## Options considered

### Option A — Follow the cursor and return the pages as a list

The CLI calls the operation, then calls it again with each answer's `data.cursor`, and prints `{ success, pages, data: [ … ] }`, each page's `data` whole. Pros: the CLI learns nothing about any answer's shape, so it works for every paged operation the day it lands, and for one whose shape changes. The last element holds the totals where the operation put them, so no count is ever summed wrong. Cons: the agent reads a list of pages and joins the items itself; the answer is larger than a merged one.

### Option B — Merge the pages by each answer's shape

The CLI joins each page's list (`elements`, `matches`, `violations`, …) and keeps the last page's counts. Pros: the answer looks like one big page. Cons: the CLI would need to know, operation by operation, which field is the list and which counts run on and which repeat, which is knowledge of operations the CLI does not hold (ADR graph-operations-foundation/0006). It would be wrong for an operation whose shape it guessed, and silently: a running count summed, or a second list (`firmware.elements` beside `elements`) dropped.

### Option C — A per-operation hint from the server

Each paged declaration gains a field saying how its pages join, the list shows it, and the CLI merges by it. Pros: the knowledge stays with the operation. Cons: it changes every paged declaration, the declaration's validator and the list, which this story leaves alone; and `graph list-misfits` over the whole graph already answers two lists on a page, `elements` and `firmware.elements`. It can come later on top of Option A, if merging is wanted.

## Decision

We chose **Option A** because it needs no knowledge of any operation, keeps every page as the instance gave it, and changes nothing on the server.

1. **The flags.** `--all-pages` takes no value. `--max-pages <n>` goes with it: a whole number from 1, 1000 when it is left out. Both come before the command words, as `--instance` does, and `parseGlobal` reads them. They are in a table of their own in `commands.js`, `PAGING`, not in `GLOBAL_FLAGS`: those choose the instance and the key, and each takes a value, which SK3 and SK4 hold them to. `--all-pages` given a value (`--all-pages=yes`), `--max-pages` with no value or a value that isn't a whole number from 1, `--max-pages` without `--all-pages`, and `--max-pages` given twice with two values are usage errors (exit 2). A usage error sends nothing to an operation's route.
2. **Which operations.** Only an operation whose entry in the instance's list has an input named `cursor`. For any other operation, `--all-pages` is a usage error that says the operation does not page, raised after the list is read and before any file form is read or the operation is called. For the CLI's own commands (`whoami`, `login`, `logout`, `use`, `key …`, `help`, `--help`, `--version`, `tapestry` alone) and a group's listing, it is a usage error too, raised before anything is read or sent. An operation's `--help` with `--all-pages` prints the help as it always does, since it calls nothing.
3. **The loop.** Call the operation with the inputs given; a `--cursor` given (typed or from a file) is sent with the first request. While the answer is a success and `data.cursor` is a non-empty string, call again with the same inputs and `cursor` set to it. One request per page, in order, each after the last one's answer.
4. **The answer.** Stdout holds one JSON document, `{ "success": true, "pages": <n>, "data": [ <page 1's data>, …, <page n's data> ] }`, indented as a single call's answer is, and the exit code is 0. Each element is that page's `data` whole, its own `cursor` included. The CLI does not merge pages.
5. **A page refused or failing.** Stdout holds that page's answer as a single call prints it, the exit code is the single call's (1 refused, 3 failed), and stderr has the single call's lines and then one that names the page and how many pages were read before it. The same holds when the call doesn't reach the instance (it can't be reached, or times out): the CLI's message for that, then the page line. The pages already read are not printed.
6. **A repeated cursor.** A cursor the loop has already sent, the one given with `--cursor` included, ends the call as a failure: exit 3, nothing on stdout, and stderr says the instance repeated a cursor on that page.
7. **The bound.** Reading `--max-pages` pages with a cursor still to follow ends the call as a failure: exit 3, nothing on stdout, and stderr gives the count and says to raise `--max-pages`. The CLI holds the pages in memory until it prints them, so the bound also bounds that.
8. **The help.** The help of `tapestry` and the set-up page give both flags on a line of their own, after "Before the command". An operation's `--help` gives a line on `--all-pages` when the operation takes a cursor. The README and the skill name both.
9. **Not changed.** The server, its page limits, every operation and declaration, the command inside the instance (`src/operations/cli.js`, `bin/tapestry.js`), and `parseFlags` and `resolveValues` in `clients/cli/src/flags.js`. A run without `--all-pages` sends and prints what it did before.

## Consequences

- An agent gets every page of a paged operation in one call, and reads the totals from the last element of `data`.
- The answer's shape differs from a single call's: `data` is a list of pages, not one page. An agent that passes `--all-pages` reads it that way; one that doesn't sees no change.
- A long walk is one long run. Each page waits for the last, as an agent's own loop would, so a call over many pages takes as long as those many calls.
- The skill names both flags, in "Answers, refusals and exit codes" and in its Check lines on following `cursor`. SK3 holds it to `PAGING` as it does to `GLOBAL_FLAGS`, and steps over `--all-pages`, which takes no value, in a command the skill shows.
- Option C stays open: a hint from the server could later let the CLI merge, beside this list.
- **Firmware reinstall required?** No: no concept changes.

## Implementation notes

- `clients/cli/src/commands.js`: `PAGING`, frozen: the flag `--all-pages`; the flag `--max-pages`, its value word `n` and its default, 1000. Exported beside `GLOBAL_FLAGS`.
- `clients/cli/src/flags.js`: `parseGlobal` reads the two flags into `allPages` and `maxPages`, with the usage errors of Decision 1. `parseFlags` and `resolveValues` are not touched.
- `clients/cli/src/main.js`: `run` refuses `--all-pages` for the CLI's own commands. `operation` refuses it for a group's listing and for an operation with no `cursor` input (after help, before `resolveValues`). The single call's answer handling moves into one function, used by the single call and by each page of the loop, which sits beside it in `operation`.
- `clients/cli/src/operations.js`: `ownCommands` gives the paging line; `helpFor` gives the `--all-pages` line for an operation with a `cursor` input.
- `clients/cli/README.md`: the flags under "Use", and "Output" says what stdout holds with `--all-pages`.
- `clients/cli/skill/SKILL.md`: a sentence in "Answers, refusals and exit codes", and a clause in each Check line that says to follow `cursor`; SK3 in `test/external-cli.test.js` learns `PAGING`.
- Tests: `test/external-cli.test.js` against the stand-in server, with a fixture operation that pages; `test/operations/all-pages-agent-through-cli.test.js` against the real catalog over the misfits graph.

## Out of scope

- Merging pages, by shape or by a hint (Options B and C).
- The command inside the instance gaining the flag.
- Fetching pages in parallel, and resuming a loop that stopped.
