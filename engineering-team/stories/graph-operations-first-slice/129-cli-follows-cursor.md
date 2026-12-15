# Story 129: the external CLI follows `cursor` with `--all-pages`

**Status:** In Progress
**Created:** 2026-12-14
**Type:** Feature

## Background

Many operations page their answers. A read that answers a list takes an input `cursor` and answers `data.cursor`: a string to pass back for the next page, or null on the last one (`src/operations/reads.js`, C1 and `CURSOR_INPUT`). Sixteen operations of the catalog declare it, among them `graph list-misfits`, `graph search`, `graph walk`, `rules check` and `rules check-brain`, and each answers its cursor at `data.cursor`.

The external CLI (`clients/cli`, the `tapestry` command) makes one call per run, so it gives one page. For `graph list-misfits` over the whole graph, and for `rules check`, the counts run on from page to page and the totals are only on the last page. An agent that wants the totals writes a loop: call, read `data.cursor`, call again with `--cursor`, until it is null. A fresh agent given only the CLI and its skill paged `graph list-misfits` by hand in both of its runs and lost calls to the loop each time: in one run a page's file was lost and every page fetched again, in the other a version of the loop read the wrong file (`engineering-team/audits/skills-layer/fresh-agent-test.md`, B6 and S2).

This story gives the CLI a flag that runs that loop for the agent, one call per page as the agent would make them, and prints every page in one answer. The server, its page limits and every operation stay as they are.

Who it is for: an instance's owner and admin agents, who call paged operations through the CLI.

## User-facing description

As an owner or admin agent, I want to put `--all-pages` before a paged operation's command, so that one CLI call gives me every page of its answer, in order, with the totals on the last one, and I don't have to script the loop.

## Acceptance criteria

- [ ] AC1. Every page, in order. Given an operation whose entry in the instance's list of operations has an input named `cursor`, when `tapestry --all-pages <group> <operation> [inputs]` runs, then the CLI calls it with the inputs given, and calls it again with the same inputs and `cursor` set to the answer's `data.cursor` while the answer is a success and `data.cursor` is a non-empty string. It sends one request per page, in order, each after the last one's answer. Stdout is one JSON document, `{ "success": true, "pages": <n>, "data": [ <page 1's data>, …, <page n's data> ] }`, each page's `data` whole, as the instance gave it. The exit code is 0. An operation that answers one page gives `pages: 1`.
- [ ] AC2. A given cursor starts the loop. `tapestry --all-pages <group> <operation> --cursor <c>` sends `<c>` with the first request, and follows from there.
- [ ] AC3. Only an operation that pages. `--all-pages` with an operation whose entry has no `cursor` input exits 2, says that the operation does not page, and sends nothing to its route. With one of the CLI's own commands (`whoami`, `login`, `logout`, `use`, `key …`, `help`, `--version`, `tapestry` alone, or a group's listing) it exits 2 too. The CLI keeps no list of paged operations of its own.
- [ ] AC4. A page refused or failing. When a page after the first is refused or fails, stdout holds that page's answer as a single call would print it, the exit code is the single call's (1 refused, 3 failed), and stderr says which page it was and how many pages were read before it. The pages already read are not printed.
- [ ] AC5. A repeated cursor. When the instance answers a cursor that the loop has already sent, the call ends as a failure: exit 3, nothing on stdout, and stderr says the instance repeated a cursor.
- [ ] AC6. A bound on pages. `--max-pages <n>` goes with `--all-pages`; it is a whole number from 1, and 1000 when it is left out. When the loop has read `<n>` pages and a cursor is still to follow, the call ends as a failure: exit 3, nothing on stdout, and stderr gives the count and says to raise `--max-pages`. A value that isn't a whole number from 1, `--max-pages` with no value, `--max-pages` without `--all-pages`, and `--all-pages` with a value, each exit 2 and send nothing to the operation's route.
- [ ] AC7. Nothing else changes. Without `--all-pages`, a paged operation's call sends one request, and stdout is the instance's answer as it came, its `cursor` included.
- [ ] AC8. The whole graph's misfits in one call. Over a graph whose whole-graph `graph list-misfits` takes more than one page at a small `limit`, served by the real catalog, one CLI call with `--all-pages` returns every page, and its last element's counts equal those a loop of single calls reaches; each page equals that loop's page.
- [ ] AC9. The help names the flags. `tapestry help`, and the set-up page it shows before a key or an instance is set, name `--all-pages` and `--max-pages <n>`. An operation's `--help` names `--all-pages` when the operation takes a cursor. The CLI's README names both flags.
- [ ] AC10. The server stays as it is. Nothing under `src/` or `bin/` changes: no operation, route or page limit, and not the command inside the instance. `parseFlags` and `resolveValues` in `clients/cli/src/flags.js` stay as they are, so tests K10 and K13 still hold them to the internal command's copies.

## Concepts touched

None. The CLI reads each operation's entry in the instance's list (`GET /api/tapestry/operations`); no concept, schema or firmware file changes.

## Out of scope

- Merging the pages by each answer's shape (`elements` joined, counts taken from the last). The CLI knows no answer's shape (ADR graph-operations-foundation/0006); ADR graph-operations-first-slice/0129 says why.
- Fetching pages in parallel, or resuming a loop that stopped partway. A loop that stops prints the answer of the page that stopped it, so the agent can go on by hand from the last cursor it holds.
- The command inside the instance (`src/operations/cli.js`) gaining the same flag.
- The skill's sentence on the flag (`clients/cli/skill/SKILL.md`, "Answers, refusals and exit codes" and the Check section's lines on `graph list-misfits`). Another open change edits the same file, so the sentence comes in a change of its own after that one merges. SK3 in `test/external-cli.test.js` holds the skill to the CLI's global flags; it gains the paging flags with that change.

## Open questions

None.

## Linked artifacts

- ADR: `engineering-team/decisions/graph-operations-first-slice/0129-the-cli-follows-cursor-and-returns-the-pages.md`
- Test plan: `engineering-team/stories/graph-operations-first-slice/129-cli-follows-cursor.test-plan.md`
- Review: `engineering-team/reviews/graph-operations-first-slice/129-cli-follows-cursor.md`
