# ADR 0050: `rules check` answers `notRun` and `complete`, from the rulebook's element files

**Status:** Accepted (by Avi, 2026-12-02; David reviews it in the pull request)
**Date:** 2026-12-02
**Story:** `engineering-team/stories/graph-operations-first-slice/50-check-says-which-rules-it-didnt-run.md`
**Amends:** ADR graph-operations-first-slice/0045 Decision 5 (the answer)
**Amended by:** ADR graph-operations-first-slice/0053 Decision 5 (2026-12-03): `complete` is false on every page that has a cursor, which changes Decision 3.

## Context

1. **The check runs each rule that has a scan** (`_rules.js`, `rulesNamed`). Its answer's `rules` names those it ran.
2. **The code knows 10 of the 12 rules.** Rules 1 and 9 have no file, so `loadRules` can't name them. A file that fails to load is left out, with a warning in the log and an entry in `loadRules().problems`.
3. **The rulebook's text isn't read by the server.** `node src/firmware/graph-rules.js` makes one element file for each entry, in `concepts/graph-rule/elements/` of the firmware, with its number, name and status. A test fails while they differ from the rulebook (ADR 0041).
4. **`lifecycle seed-firmware`** calls `rulesNamed` and the rules themselves, and builds its own answer (`_seed.js:740`). `rules repair` answers nothing about which rules ran.

## Options considered

### Option A — The list from the element files the firmware holds
*Pros:* Every instance has them, a test keeps them equal to the rulebook, and they hold the number and the status. *Cons:* A check reads 12 small files, once for each process.

### Option B — The installed elements in the graph
ADR 0041 pictured list-rules reading them. *Cons:* They are as old as the last reinstall, so a rule added since would be missing from the list that says what is missing.

### Option C — A list in the code
*Cons:* A second copy of the rulebook, kept by hand.

## Decision

We chose **Option A**.

1. **`rulebook()`** (`src/operations/catalog/rules/_rules.js`) reads the element files of the active firmware (`firmware.firmwareDir()`), by `readBook(dir)`, once for each process that finds some → `[{ number, name, status }]`. A file whose JSON can't be read is there by its file's name, with no number. A folder that can't be read gives `[]`.
2. **`coverageOf({ ran, book, loaded, problems })`** is pure → `{ notRun, known }`. The rules it counts are those of the book, retired ones left out, and any the code holds that the book doesn't. For each that didn't run:
   - `not-loaded`, when its file is among the loader's problems;
   - `no-code`, when the code doesn't hold it;
   - `no-scan`, when its code declares no scan;
   - `not-asked`, otherwise: the call named other rules.

   By number, those with none last, then by name. `known` is false when the book gave no rule.
3. **`completeOf(coverage, notJudged)`** is pure too. **The answer gains** `notRun: [{ rule, number, why }]` and `complete`, both required. `complete` is true when `known` is true and `notRun` and `notJudged` are empty. Both are the same on every page.
4. **Nothing else changes:** which rules run, the findings, the cursor and its fingerprint, the refusals, `rules repair` and `lifecycle seed-firmware`.

## Consequences

- An answer with no findings says what it doesn't cover. Today `complete` is always false.
- A rule that gains a scan leaves `notRun` by itself.
- `complete` doesn't count what a rule leaves out without saying so. The description says this.
- `complete` trusts the element files. A firmware that held only some of them, with every rule on it run, would answer true. The test that holds the files to the rulebook (ADR 0041) guards what ships.
- A reader that refuses unknown fields would refuse the answer. None is known.
- **Firmware reinstall required?** No.

## Implementation notes

- `src/operations/catalog/rules/_rules.js`: `readBook`, `rulebook`, `coverageOf`, `completeOf`, `NOT_RUN`.
- `src/operations/catalog/rules/check.js`: the two fields, the schema and the description.
- `docs/GRAPH_OPERATIONS_CATALOG.md`: the `check` row.

## Out of scope

- Any scan, and `rules list-rules`.

## Amendment 1 (2026-12-10, story graph-operations-first-slice #101) — a fifth reason

`notRun`'s `why` gains `retired`: a rule the firmware's rules dropped, which `rules check` doesn't run though its rule file has a scan. `set-has-a-parent` is the one such rule today (ADR graph-operations-first-slice/0101 Decisions 12 and 14). The text above stays as it was written.

## Amendment 2 (2026-12-11, story graph-operations-first-slice #106): five rules are `retired`

`retired` is now the reason for five rules: `field-mark-allowed`, `concept-slug-unique`, `class-thread-acyclic`, `set-has-a-parent` and `property-has-one-parent` (ADR graph-operations-first-slice/0106 Decisions 1 to 3). `coverageOf` asks `retired` before `no-scan`, so the three of them whose files declare no scan are `retired` where they were `no-scan`; `not-loaded` and `no-code` still come first. A check that names no rule runs `word-types-hold-concept-keys` and has eleven rules in `notRun`. The text above stays as it was written.
