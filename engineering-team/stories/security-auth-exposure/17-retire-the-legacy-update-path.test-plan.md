# Test Plan: Story 17: Retire the legacy update path, and the docs stop showing a password on a command line

**Story:** `engineering-team/stories/security-auth-exposure/17-retire-the-legacy-update-path.md`
**ADR:** none
**Book:** none yet
**Date:** 2026-12-10
**State:** written. `test/legacy-update-path-retired.test.js`, registered after story 16's suite.

## Coverage map

All automated tests are in `test/legacy-update-path-retired.test.js`. The suite reads the tree with `git ls-files`
and `fs`. It runs no script.

| Criterion | Test name | Level |
|---|---|---|
| AC-1 | `AC-1 bin/update.js is gone` | scan |
| AC-2 | `AC-2 package.json has no script that runs bin/update.js, and no "update" script` | scan |
| AC-3 | `AC-3 no tracked file outside the history names bin/update.js or tells an operator to npm run update` | scan |
| AC-3 | `AC-3 the files under bin/ name no update.js` | scan |
| AC-3 | `AC-3 the searches catch the forms they are for` | scan (control) |
| AC-4 | `AC-4 the legacy update instructions say the path is retired and no longer show it run` | scan |
| AC-5 | `AC-5 story 13's scan allows no line of bin/update.js` | scan |
| AC-6 | `AC-6 no Markdown file outside engineering-team/ shows cypher-shell given a password flag` | scan |
| AC-6 | `AC-6 the doc scan catches the forms it is for` | scan (control) |
| AC-7 | each new doc command run in a container of the current image, with process lists sampled | live, evidence in the review |
| AC-7 | `AC-7 a doc that has a password typed at the cypher-shell prompt says to delete its history file` | scan |
| AC-8 | the whole registry, read with `npm run gate:status` | gate, evidence in the review |
| AC-9 | `git diff --name-only` against the base names nothing under the protected paths | manual, evidence in the review |

## Edge cases

- [x] **`-p` joined to its value** (`-psecret`, `-p"$NEO4J_PASSWORD"`) and **`--password`** are caught by AC-6, and
      a placeholder (`-p <password>`, `-p '<OLD>'`) is caught too, since docs use placeholders.
- [x] **No false hits.** `cypher-shell -u neo4j`, `cypher-shell --format plain …`, and prose that names
      `cypher-shell` pass AC-6's pattern.
- [x] **The control.** AC-6's pattern is run against the four lines it replaced and must flag each, so a pattern
      that matches nothing can't pass.
- [x] **History.** `engineering-team/` keeps every mention; `OPEN.md` keeps its row, which now says the file was
      deleted; `docs/legacy/UPDATE_INSTRUCTIONS.md` names the script to say it is retired.
- [x] **`public/`.** The built UI bundles hold the word `update` in unrelated code and are skipped.
- [x] **`src/api/dlist-curation/update.js`** shares the file name. AC-3's search is for the path `bin/update.js`,
      and the `bin/` check looks for `update.js` only in files under `bin/`.

## Known limits

The review ran 80 mutations; these are the cases the suite still passes after its fixes.

- **A password on a second line.** AC-6 reads one line at a time, so a doc that writes `cypher-shell -u neo4j \`
  and `-p <password>` on the next line passes.
- **A pipe inside a quoted argument.** AC-6's flag pattern stops at a `|` or a backtick, so `cypher-shell "a|b" -p x`
  passes.
- **Other programs.** AC-6 looks at `cypher-shell` only. A doc that shows `neo4j-admin … <password>` or a `curl -u`
  with a password passes.
- **Prose that names the flag.** A sentence such as "cypher-shell with the -p flag" is flagged; write the flag in
  backticks or reword.
- **Other ways to run the script.** AC-3 looks for the path `bin/update` and for `npm run update` and
  `npm run-script update`. `yarn update`, or `cd bin && node update.js` in a file outside `bin/`, passes. A copy of
  the script under a new name is caught by story 13's scan, which reads `bin/` and refuses its `--neo4jPassword`
  line.
- **Untracked files.** Every scan reads `git ls-files`, so a file not added to git is not read.
- **The registry line.** Removing this suite from `test/registry.js` fails nothing.
- **Docs in history** (`engineering-team/`, `ledger/`, `OPEN.md`) are not read.
