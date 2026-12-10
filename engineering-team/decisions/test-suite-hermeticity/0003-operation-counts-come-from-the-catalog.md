# ADR 0003: One parser reads the operation counts from the catalog's rows; a guard suite holds the stated counts and the registry to them

**Status:** Accepted
**Date:** 2026-12-09
**Story:** `engineering-team/stories/test-suite-hermeticity/5-operation-counts-come-from-the-catalog.md`

## Context

The story asks for these:
- No test states the catalog's total or a group's count as a number (AC1).
- The catalog's stated counts match its rows, and each group's listed names match its section (AC2).
- The two-branch merge is caught, and each replaced assertion is shown to fail on a broken copy (AC3).
- Every registered operation has a row (AC4).
- Each of the six suites keeps its own purpose (AC5).

At planning the owner chose to add rows for the three backup-file operations rather than name them as exceptions.

**The catalog's shape** (`docs/GRAPH_OPERATIONS_CATALOG.md`, at `origin/staging` `3992ff5b2`):
- `## At a glance (68 operations)` (`:41`) is followed by one top-level bullet per group: `- **Graph reads (11):** orient, search, …, history.`
- Graph writes lists its names on five indented sub-bullets, each with a label: `  - concepts: create-concept, …, delete-concept;`.
- Raw's bullet reads `**Raw (6, owner only):**`. Lifecycle's runs on past its names: `… wipe, status. The ones built are …`.
- The groups' sections are `## 1. Graph reads` through `## 8. Lifecycle` (`:57`–`:206`). Two headings carry a parenthetical: `## 5. Import (outside data coming in)` and `## 6. Export (outside data going out)`.
- Each operation is one table row starting `` | `name` | ``. Graph writes' rows sit under five bold sub-headings. Rows in §9 and §10 start `` | `normalize/…` `` and the like; they are routes, not operations.
- A name is unique within a group, not across groups: `delete-node` is a row in §2 and in §3, and `nostr`, `file`, `check` and `status` are rows in two groups each.
- Today there are 68 rows: 11, 30, 6, 4, 4, 4, 3 and 6 by section, which match every stated count.

**The registry.** `src/operations/index.js`'s `loadOperations(dir)` loads each kebab-case `.js` file under `src/operations/catalog/<group>/` and returns `{ operations, problems }`. Each operation carries `group` and `name`.
- Loading has no side effects: ADR `graph-operations-foundation/0001` Decision 10, held by `test/operations.test.js` L4.
- It loads 51 operations today. 48 have a row. `lifecycle list-backups`, `download-backup` and `upload-backup` have none.
- 20 rows have no registered operation, and they must keep counting (story, The catch).
- A section maps to a group by its heading's first word, lowercased: Graph → `graph` (§1 and §2), Raw → `raw`, then `rules`, `import`, `export`, `cache`, `lifecycle`. The loader refuses `raw` (`src/operations/groups.js`), so no registered operation is ever in §3.

**The six suites today:**
- Each reads the catalog with `fs.readFileSync` and pins `/At a glance \(68 operations\)/`.
- Some pin a group count as well. DS14 and AD40 pin `Graph writes \(30\)`, and LM23 pins `Graph reads \(11\)`. CB15 pins the whole rules line, `/\*\*Rules \(4\):\*\* list-rules, check, check-brain, repair\./`.
- Beside the pins, each checks its own operations' rows. DS14 checks the "concepts" sub-line, and EN29 and MF15 the "properties and schema" one.
- Their test titles and header comments state the numbers too. Examples: EN29's title, '"At a glance" counts 68 and lists unenumerate'; DS14's header, `(65 operations, 66 since …)`.

**How suites run.** Every `*.test.js` under `test/operations/` is found and run by `test/operations.test.js`, and the gate expands it into one suite per file (`test/helpers/discoverSuites.js`). A suite there is built with `test/helpers/graphOpsSuite.js`'s `makeSuite(name)`. So a new suite under `test/operations/` needs no line in `test/registry.js`.

**The process rule this story falls under.** The ADR template's carve-out applies to a story whose deliverable is a test change (ratified at this epic's #1, OPEN.md row 167):
- The Tester writes a new guard suite that fails against the suites under repair.
- Phase 4 edits those suites, and may not touch the guard.

The story's Linked artifacts said Test Design would be skipped. Under the carve-out it isn't, and Phase 3 updates that line.

## Options considered

### Option A — One shared parser, a guard suite, and the six suites calling the parser

- A pure helper, `test/helpers/operationsCatalog.js`, parses the catalog's text into its rows and its "At a glance" claims, and reports every disagreement as a sentence.
- A new guard suite, `test/operations/catalog-counts.test.js`, holds three things to the catalog's rows: the doc's stated counts, the registry, and the test tree.
- Each of the six suites swaps its literal for one call to the helper. That call checks the counts agree and that its own operations are counted.

*Pros:*
- One parse of the catalog's shape. A change to that shape is fixed in one place.
- Each suite, run alone, still proves "At a glance counts my operation". That is the case when a story adds an operation and runs its own suite before the full gate.
- The registry check and the test-tree scan live in one suite, with fail-first tests.

*Cons:*
- One slip in the doc turns seven suites red with the same sentence.

### Option B — Each suite derives the counts inline

- Each of the six counts the `` | `name` | `` rows between two headings with its own regex, and compares the total.
- No shared helper.

*Pros:*
- No new file outside the six.

*Cons:*
- Six parsers of a shape with real wrinkles, which would drift apart: sub-bullet lines, Raw's "(6, owner only)", Lifecycle's trailing sentence, names shared across groups.
- Nothing checks the registry or the test tree.
- A new operation's suite copies one of six variants.

### Option C — The guard suite only; the six keep only their own rows and names

- The guard suite holds the counts.
- The six drop every count assertion, and check only that their operations have rows and appear in "At a glance".

*Pros:*
- One red suite per doc slip.

*Cons:*
- A suite run alone no longer catches a stale total. The guard catches it only when `operations.test.js` or the full gate runs.
- The pattern a new operation's suite copies would no longer check the count it changes.

## Decision

We chose **Option A**.
- It keeps each suite's own claim whole, run alone or in the gate (AC5).
- It puts the catalog's format in one place.
- It gives the test-tree scan and the registry check (AC1, AC4) a fail-first home under the carve-out.

The noise of seven red suites for one slip is the price, and the sentence each gives is the same, so the fix is plain.

### Decisions

1. **The parser reads text and does no I/O,** apart from one convenience, `readCatalog()`.
   - Its functions take the catalog's text.
   - So the guard can feed it changed copies without touching the file or the environment, which this epic's #4 forbids a suite to leave changed.
2. **A row is a line starting `` | `name` | ``** in one of the sections `## 1.` to `## 8.`, with `name` kebab-case.
   - A section's group is its heading's first word, lowercased. Its "At a glance" label is the heading with any trailing parenthetical removed: `Import (outside data coming in)` → `Import`.
   - A row is identified by `(section, name)`, since names repeat across groups (Context).
   - A section 1–8 that is missing, or a ninth numbered section before `## 9. Today's routes`, is reported, not skipped.
3. **"At a glance" is read like this:**
   - The total comes from `## At a glance (N operations)`.
   - Each top-level bullet `- **<Label> (<N>[, …]):**` gives a group's stated count.
   - Its names come from two places. On the bullet's own line they are the comma-separated list up to the first sentence end (`. ` or a line-final `.`). On each indented sub-bullet they follow its first `: `, with a trailing `;` or `.` dropped.
   - A list item that isn't a kebab-case name is reported, so prose can never pass for a name.
4. **`countProblems(text)`** returns a list of sentences, empty when all agree:
   - the stated total against the number of rows;
   - each bullet's stated count against its section's rows;
   - each bullet's names against its section's rows, naming what is missing and what is extra, and any name listed twice;
   - a section with no bullet, and a bullet with no section.
5. **`countedProblems(text, label, ops)`** is what the six suites call. It returns `countProblems(text)`, plus a sentence for each of `ops` that has no row in the section labelled `label`, or that its bullet doesn't list.
   - `label` is the bullet's label: `Graph reads`, `Graph writes`, `Rules`.
   - Its sentences name the numbers, never a pinned value.
6. **The registry check uses the loader itself,** `loadOperations()` from `src/operations`, not a second reading of the folder.
   - Each loaded `(group, name)` needs a row in a section of that group.
   - It never compares how many are loaded with how many rows there are (AC4).
   - It ignores the loader's `problems`, which `operations.test.js` L1 holds.
7. **The guard suite's tests.** The exact ids and messages are the Tester's.
   - **The repo's catalog.** `countProblems` is empty, and the parser finds 8 sections. Passes before Phase 4.
   - **Every registered operation has a row.** Fails before Phase 4, naming the three backup-file operations.
   - **No test states a count.**
     - Every `*.test.js` under `test/`, the guard itself excepted, is scanned for an "At a glance" label followed by an opening bracket and digits, `/\b(At a glance|Graph reads|Graph writes|Raw|Rules|Import|Export|Cache|Lifecycle)\s*\\?\(\s*\d/`.
     - It is also scanned for prose that states the total: "At a glance" followed by `counts` or a bracket and a number.
     - Each hit is named by file and line. Fails before Phase 4 on the six suites.
     - The Tester confirms the patterns match nothing else in `test/` today. A false positive is fixed in the pattern, not by an allowlist.
   - **The merge.** A copy of the catalog as two branches would merge it, given to `countProblems`:
     - two new rows in §2 under different sub-headings;
     - each name added to its own sub-bullet;
     - the total and Graph writes' count each raised by one.

     It reports the total and Graph writes, with both numbers. A second copy adds two reads on separate lines of a one-line group. It is a conflict in git, but it must still be reported if resolved wrong.
   - **Broken copies.**
     - For each operation the six suites guard, a copy with its row removed gives a sentence from `countedProblems`, and so does a copy with its name dropped from "At a glance".
     - A copy with a prose word in a names list gives a parser sentence.
8. **The six suites (Phase 4).** Each replaces its literal assertions with one assertion on `countedProblems(catalog, <label>, <its ops>)`:
   - DS14: Graph writes, the three sharing operations;
   - EN29: Graph writes, `unenumerate`;
   - MF15: Graph writes, its three;
   - LM23: Graph reads, `list-misfits`;
   - CB15: Rules, `check-brain`;
   - AD40: Graph writes, `adopt`.

   They keep their sub-line checks: DS14's "concepts" line, and EN29's and MF15's "properties and schema" line. CB15 keeps its four rules names as a membership check of the Rules bullet. Titles and header comments stop stating numbers: "counts 68" becomes "counts it".
9. **The catalog (Phase 4)** gains three rows in §8, after `restore`.

   | Row | What it says | Takes → returns | Today |
   |---|---|---|---|
   | `list-backups` | The backups the instance holds, newest first | `limit?`, `before?` → `{ backups, next }` | Built (ADR `graph-operations-foundation/0002`), at `GET /api/tapestry/lifecycle/list-backups` |
   | `download-backup` | One backup as a tar file | `backup` → the file | Built (ADR `graph-operations-foundation/0002`), at `GET /api/tapestry/lifecycle/download-backup` |
   | `upload-backup` | Keep a backup uploaded as that tar | the tar as the body → the backup kept | Built (ADR `graph-operations-foundation/0002`), at `POST /api/tapestry/lifecycle/upload-backup` |

   The wording follows each declaration's `summary`. "At a glance" becomes `(71 operations)`, with `**Lifecycle (9):** backup, restore, list-backups, download-backup, upload-backup, seed-firmware, migrate, wipe, status.`, its trailing sentence unchanged.

## Consequences

- **What this enables.**
  - A branch that adds an operation changes the catalog's rows and its stated counts, and nothing in `test/`. Two such branches that merge cleanly into a miscount go red in the guard and in every suite that calls `countedProblems`.
  - A registered operation with no row goes red too.
  - The Explorer branch's LC20 fails the test-tree scan when it next merges staging, until it calls the helper. Its "At a glance" line conflicts with this one, and the right total there is 72.
- **What this constrains.**
  - The catalog's "At a glance" keeps the shape Decision 3 reads.
  - A reworded bullet that breaks it is reported as a parser sentence, so a doc edit may need a parser edit, made in Phase 3's file.
- **New debt.** None intended.
  - Beside the new rows, §8's `backup` and `restore` rows still say "New" in their Today column, though both are built (ADR `graph-operations-foundation/0002`). That is out of scope here; Phase 4 records it as an OPEN.md row rather than fixing it.
- **Firmware reinstall required?** No. No concept definition changes.

## Implementation notes

**Phase 3 (Tester), under the carve-out.**
- `test/helpers/operationsCatalog.js`, new and pure. It exports:
  - `readCatalog()`, which reads `docs/GRAPH_OPERATIONS_CATALOG.md` from the repo root;
  - `catalogRows(text)` → `[{ section, group, label, name }]`;
  - `atAGlance(text)` → `{ total, bullets: [{ label, stated, names }], problems }`;
  - `countProblems(text)` → `string[]`;
  - `countedProblems(text, label, ops)` → `string[]`.
- `test/operations/catalog-counts.test.js`, new, built with `makeSuite('operations: the catalog\'s counts')`, with the tests of Decision 7.
- The story's Linked artifacts line for the test plan points to `5-operation-counts-come-from-the-catalog.test-plan.md`.
- Committed failing: the registry test and the test-tree scan red, the rest green.

**Phase 4 (Implementer).**
- The six suites, as Decision 8: `test/operations/graph/declare-shared.test.js`, `enumerate.test.js`, `mark-field.test.js`, `list-misfits.test.js`, `adopt.test.js` and `test/operations/rules/check-brain.test.js`. Each requires `../../helpers/operationsCatalog`.
- `docs/GRAPH_OPERATIONS_CATALOG.md`, as Decision 9.
- Phase 4 may not touch `test/helpers/operationsCatalog.js` or `test/operations/catalog-counts.test.js`. If either is wrong, that is a kick-back to Phase 3.
- **AC3's broken copies of the real suites.** Before keeping each of the six edits, the Implementer breaks the working tree's catalog and runs that suite alone through the safe wrapper. They do it twice: once with its operation's row removed, once with its name dropped from "At a glance". They record the failing sentence, then restore the file with `git checkout -- docs/GRAPH_OPERATIONS_CATALOG.md`. The record goes in the review's evidence.
- **The scoped gate.** Its list is derived from the final diff at gate time:
  - CI's operations entries: `operations.test.js` (expanded), `external-cli`, `openapi-coverage`, `admin-action-sweep`, `schema-save-finds-the-right-header`;
  - `gate-result-record`, since test files change;
  - `harness-lint`, since a story, an epic and an ADR change;
  - any registered suite whose source names a changed file.

  It runs through the safe wrapper (curl and docker stubbed, a dead `BRAINSTORM_CONF_PATH`, `TAPESTRY_CONTAINER` unset), never `npm test`.

## Out of scope

- The other literals in the six suites (page sizes, rule counts, firmware counts).
- The Today column of the `backup` and `restore` rows (Consequences).
- Whether the catalog keeps planned operations.
- Any change to the loader, the routes, `/docs` or the external CLI.
- The Explorer branch's LC20 (story, Out of scope).

## Amendment 1 (2026-12-09, at review round 1; the owner chose to fix the review's non-blocking findings before the pull request): what the scan catches, what the parser reports, and one sentence once

Review round 1 (`engineering-team/reviews/test-suite-hermeticity/5-operation-counts-come-from-the-catalog.md`) found eight non-blocking things. Where a finding left the fix open, the Architect chose it here, for the owner to ratify at the next gate.

1. **CC4's patterns (Decision 7; findings 1 and 2).** The scan's files are unchanged: every `.js` under `test/` that names `GRAPH_OPERATIONS_CATALOG` or `operationsCatalog`, the guard and the parser left out. Every pattern is case-insensitive, and each accepts up to two backslashes before a bracket, as a `new RegExp` string has them. There are five patterns:
   1. an "At a glance" label and a bracketed number: `Graph writes \(30`, `Graph writes \\(30`, `graph writes (30`;
   2. "At a glance" with a number after it: `"At a glance" counts 71`, `At a glance (71`;
   3. `counts <n> operations`;
   4. `<n> graph reads`, `<n> graph writes`, `<n> rules operations`;
   5. in a file that requires the parser, a number compared with its `total` or `stated`, or with the length of its `rows`, `names` or `bullets`, either way round: `OC.atAGlance(c).total === 71`, `30 === b.stated`.

   This replaces pattern 3, `\b\d+ (operations|graph (reads|writes)|rules operations)\b`, which flagged prose such as "the loader registers 51 operations". A bare `<n> operations` is no longer a pin unless "counts" comes before it. On 2026-12-09 the five matched nothing in the 32 files the scan reads.
2. **Every table line in sections 1 to 8 is a row, a header or a separator (Decision 2; finding 3).**
   - A row's first cell is a backticked name with any spacing around it: `` | `walk` | `` and `` |  `walk`| `` both count, since Markdown renders them alike.
   - A header's first cell is `Operation`. A separator holds only `|`, `-`, `:` and spaces.
   - Any other line starting with `|`, such as an unquoted `| walk |`, is reported with its section, line number and text.
3. **Every non-blank line in "At a glance" is a bullet or a sub-bullet (Decision 3; finding 4).** Any other line is reported, such as a wrapped continuation of a bullet.
4. **One sentence for one fault (Decision 5; finding 8).**
   - `countedProblems` adds "doesn't list X" only when `X` has no row in the section. When it has one, `countProblems` already says so.
   - It adds "has no row for X" whenever the row is missing, so a suite's own sentence names its operation.
5. **What the parser exports (Implementation notes; finding 5).**
   - `catalogRows(text)` returns `{ rows, sections, problems }`: `rows` as Decision 2 lists them, `sections` with each one's line range, and the parser's own `problems`.
   - It also exports `CATALOG`, the catalog's path, and `unlistedOperations(text, operations)` (test plan, "What CC4 scans").
6. **The test plan's example (finding 6).** "A UI test's 'Cache (3)'" was invented. The plan now says the filter keeps the scan to files that can pin the catalog.
7. **Finding 7 is recorded, with no change.** Four of the Implementer's row-removed runs stop at an older assertion. AC3 holds through the name-dropped runs, CC7 and the reviewer's merge runs.

The parser and the guard are Phase 3's files. So this round's failing tests (CC9 to CC12) and the fixes to the parser and to CC4's patterns are the Tester's. No suite of the six changes, and neither does the catalog.

The owner ratified Amendment 1 at review round 2's gate (2026-12-09), choosing to fix round 2's findings before the pull request.

## Amendment 2 (2026-12-09, at review round 2; the owner chose to fix the review's non-blocking findings before the pull request): pins tied to the parser, the heading's own form, and tables as GFM reads them

Review round 2 (the same review file, "Round 2") found six non-blocking things. The Architect chose each fix here, for the owner to ratify at the next gate. This amendment replaces Amendment 1.1's fifth pattern and adds to its list; the rest of Amendment 1 stands.

1. **The heading's own form (round 2, finding 1).** A sixth pattern catches `(<n> operations)` with no label before it, up to two backslashes before each bracket, case-insensitive: `/\(71 operations\)/`, `new RegExp('\\(71 operations\\)')`. It needs the closing bracket, so "(50 operations per page)" stays prose.
2. **A pin is tied to the parser (round 2, findings 1 and 2).** Pattern 5 judged any `.total` or `rows.length` in a file that requires the parser, so an operation's own answer (`answer.total === 3`) or an emptiness check (`rows.length === 0`) would have failed the guard. Now, in a file that requires the parser:
   - **What a pin compares.** A pin compares a number with a count: `total` or `stated` (as a property or as a name of its own), or the length of `rows`, `names` or `bullets`. It does so with `===`, `!==`, `==` or `!=`, either way round, or as `assert.equal`, `strictEqual` or a similar call, with the number as either argument.
   - **The line must be tied to the parser.** The line calls `atAGlance(` or `catalogRows(`, or it names a variable bound to the parser's results. A variable is bound when it is declared from such a call (destructuring included), or from another bound variable, followed as far as the file's declarations go. `const g = G.bullets.find(…)` is bound when `G = OC.atAGlance(c)` is.
   - **Sentences are no count.** `problems.length`, and the length of what `countProblems` or `countedProblems` returns, matches nothing the pattern counts, so the six suites' `counted.length === 0` is never a pin.
   - **Case.** These patterns are case-sensitive, as JavaScript names are. Patterns 1 to 4 and the sixth stay case-insensitive.
3. **Each promised feature has a sample only it catches (round 2, finding 3).** CC13 holds each of these to a line that no other pattern catches:
   - case-insensitivity in patterns 2 and 3;
   - `!==` and `==`;
   - `names.length` and `bullets.length`;
   - the assert-call forms;
   - a destructured `total`.
4. **Tables as GFM reads them (round 2, finding 4).** In sections 1 to 8, a table starts at the line before a delimiter row and runs to the next blank line.
   - A delimiter row holds `-` cells, which may carry a `:`, separated by at least one `|`.
   - A row may be indented up to three spaces, and inside a table it needs no leading pipe.
   - The header line before the delimiter must have `Operation` as its first cell.
   - Inside a table, any line that is not the header, the delimiter or a row with a backticked name is reported. So is any line outside a table that starts with `|`. GFM would render such a line as a row, so it can't go uncounted unseen.
   - A line indented four spaces or more outside a table is a code block, and is left alone.
5. **The parser's header comment (round 2, finding 5)** gives `catalogRows`'s `{ rows, sections, problems }` and Amendment 1.4's rule for `countedProblems`.
6. **"Every pattern is case-insensitive" (round 2, finding 6)** was true of patterns 1 to 4 only, and item 2 here says which are which. The test plan's sentence is corrected.

The parser and the guard are Phase 3's files, so this round's failing tests (CC13, CC14, and CC9 rewritten to give each sample a file's context) and its fixes are the Tester's. No suite of the six changes, and neither does the catalog.

The owner ratified Amendment 2 at review round 3's gate (2026-12-09), choosing to fix round 3's finding 1 only.

## Amendment 3 (2026-12-09, at review round 3; the owner chose to fix finding 1 only): a pipe line outside a table is reported, never counted

Review round 3 (the same review file, "Round 3") found three non-blocking things.

1. **A pipe line outside a table is reported, never counted (R3-1).** Amendment 2.4 said such a line is reported, and the parser counted it when it was row-shaped. Now:
   - Outside a table, a line that starts with `|`, row-shaped or not, is reported as "a line that starts with "|" outside a table, which GFM renders as no row".
   - A fenced code block's lines are outside any table. A fence is a line of ```` ``` ```` or `~~~` with at most three spaces before it, and the next fence line closes it. A pipe line inside the fence is reported the same way.
   - A table ends at a blank line, at a fence, or at the start of another block: a heading, a quote or a list item. That is how GFM ends one, and it corrects 2.4's "runs to the next blank line".
2. **The scan's limits are recorded, not changed (R3-2 and R3-3).** Scanning source text line by line can't follow a count stored under another name, a second declarator, an assignment, a loop variable, a filtered length, or a call split across lines or holding a comma inside an assert call. Nor can it tell a name's scope, so a name bound in one test is bound in all of them. Pattern 6 would also flag a bracketed count in a comment.
   - None of this happens in `test/` today.
   - On the reviewer's recommendation, the owner chose to leave CC4 as it is. A pattern changes when it misfires on a real line, or misses one.
   - CC4 guards how tests are written. CC1, which holds the real catalog's stated counts to its rows, is what catches a wrong merge.
   - The test plan lists these limits.

This round's failing test (CC15) and its fix are the Tester's, as before. No suite of the six changes, and neither does the catalog.

The owner ratified Amendment 3 at the merge check's gate (2026-12-09), choosing to open the pull request.

## Amendment 4 (2026-12-09, at the merge with staging; for the owner's ratification at the next gate): a seventh pin, AA13

While this story was in review, staging gained dlist-watchlist #5, which added lifecycle `auto-adopt` and `auto-adopt-results`. It raised the six suites' literal counts from 68 to 70, and its new suite pinned the same numbers: `test/operations/lifecycle/auto-adopt.test.js` AA13, "At a glance (70 operations)" and "Lifecycle (8)". Merging staging into this branch (commit `5bc45e2b3`) is the case this story exists for: two branches that each add operations.

1. **The catalog takes both sides.** "At a glance (73 operations)" and "Lifecycle (11)", with this branch's three backup rows and staging's two auto-adopt rows in §8. The six suites take this branch's side, since staging changed nothing else in them. CC4 caught AA13 at once, and the merged catalog shows its literal is wrong.
2. **AA13 is converted as Decision 8 converts the six.** It keeps its own checks: the §8 rows naming ADR dlist-watchlist/0005, the lifecycle group's line and OPERATIONS.md's section. Its two literals become one `countedProblems(catalog, 'Lifecycle', ['auto-adopt', 'auto-adopt-results'])` assertion.
3. **Its broken copies are checked by hand, as the six's are.** AA13 must pass on the real catalog, and fail with `auto-adopt`'s row removed, with its name dropped, and on a merged miscount. CC7's guarded list stays the six's. `countedProblems` is the same call, and CC7 already holds it to failing on broken copies of every kind.

Where this ADR and its test plan say "the six suites", the conversion now covers seven: the six and AA13.

The owner ratified Amendment 4 at the merge check's gate (2026-12-09), choosing to open the pull request.
