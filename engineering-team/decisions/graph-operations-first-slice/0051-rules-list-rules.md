# ADR 0051: `rules list-rules` reads the firmware's graph-rule files, and compares the graph's elements with them

**Status:** Proposed (Avi approved building it on 2026-12-03; David reviews the decision in the pull request)
**Date:** 2026-12-03
**Story:** `engineering-team/stories/graph-operations-first-slice/51-rules-list-rules.md`
**Builds on:** ADR graph-operations-first-slice/0050 (`rulebook`)
**Differs from:** ADR graph-operations-first-slice/0041, which pictured list-rules answering from the graph's elements

## Context

1. **Four places hold the rules:** the rulebook, the rule files, the firmware's element files made from those two, and the elements a firmware install puts in the graph. A test holds the element files to the rulebook. Nothing holds the graph's elements to it until the next install.
2. **ADR 0050** made `rulebook()` read the element files, for `rules check`'s `notRun`.
3. **Whether the check runs a rule** is in the code alone: a rule with a `scan`. **Whether the repair fixes one** is in no declaration: only rule 11's findings carry a fix.

## Options considered

### Option A — The element files, with the graph's elements compared
*Pros:* The answer is what this instance's code holds, and says where the graph's copy is out of date. *Cons:* Two sources are read.

### Option B — The graph's elements, as ADR 0041 pictured
*Pros:* An agent walking the graph and one calling the operation see the same. *Cons:* The answer is as old as the last install, and a rule added since is left out of it, while `rules check` names that rule in `notRun`.

### Option C — `docs/GRAPH_RULES.md`, parsed at each call
*Pros:* One source. *Cons:* A second reader of the rulebook beside ADR 0050's, and a parse of prose at run time.

## Decision

We chose **Option A**.

1. **`src/operations/catalog/rules/list-rules.js`:** a read, `access: 'owner-and-admins'`, no inputs, no refusals.
2. **`bookItems(dir)`** (`_rules.js`) is `readBook` with each file's JSON kept → `[{ number, name, status, json }]`. `readBook` and `rulebook` answer what they did.
3. **The rules** are the book's, retired ones too, and any the code holds that the book doesn't. By number, those with none last, then by name.
4. **`fixes: true`** is a rule's optional declaration that `rules repair` makes a fix for some of its findings (`src/operations/rules/index.js`). `property-has-one-parent` has it. `repaired` answers it.
5. **`installed`** is what the next firmware install would do with the rule's file: `same` (nothing), `differs` (sign it again as the file has it: the element holds other JSON, or JSON that can't be read), `missing` (make it) or `blocked` (nothing, since only another author's element has the name). It is install's own comparison (`planElement`, ADR 0041 Decision 6) over install's own lookup: the elements with the name install gives the file's element (`installName`), in the class thread of the instance's own graph rule concept, each with its `json` tag, by the labels install's read uses. `null` when there is nothing to compare: no file that can be read, or no SBA key.
6. **The answer:** `{ bookRead, rules: [{ number, name, says, kind, refusesOrReports, enforcedBy, status, source, refuses, refusals: [{ code, status, when }], checked, repaired, installed }] }`. A rule with no words (its file can't be read, or the book lacks it) has null for each. `bookRead` is whether any file could be read.

## Consequences

- An agent that reads `notRun` can read what each rule it names asks for.
- A brain that hasn't reinstalled firmware since a rule changed sees `differs` or `missing`. Which words differ isn't said.
- An element for a rule that left the rulebook isn't listed.
- `planElement` has a second caller: a change to what install compares changes `installed` with it.
- The rulebook's words say "A10.31 will run it" for some rules. `checked` is what the code does.
- **Firmware reinstall required?** No.

## Implementation notes

- `_rules.js`: `bookItems`. `list-rules.js`: the operation. `rules/index.js` and `property-has-one-parent.js`: `fixes`.
- `docs/GRAPH_OPERATIONS_CATALOG.md`: the row.

## Amendment 1 (2026-12-03, from the pull request's review)

1. **One lookup.** Decision 5's lookup was a copy of install's. `elementsNamed` (`src/firmware/element-sync.js`, beside `planElement`) is now the one both use: a read function, the header's address and the names → the rows by name. Install calls it with one name, through the driver as before. It answers what install's own did, checked on a throwaway Neo4j. A name that isn't text is an error before anything is read, as the database's refusal of it was. `src/firmware/target.js` looks nothing up, so it doesn't change, and ST33's digest of install's pass 1 is updated.
2. **The instance's key is the SBA's** in the operation's description (ADR assistant-terms/0001 Decision 3).
3. **The rules suites say how many rules there are in one place,** `test/helpers/rulebook.js`.

## Amendment 2 (2026-12-11, story graph-operations-first-slice #106): `retired`

Each rule gains `retired`, a boolean, required, placed before `checked`: true for a rule on `RETIRED` in `catalog/rules/_rules.js`, the rules the firmware's rules dropped. `checked` is false for a retired rule, as ADR graph-operations-first-slice/0101 Decision 16 made it, and `repaired` is now false for one too, whatever its file's `fixes` says, since `rules repair` refuses it (ADR graph-operations-first-slice/0106 Decision 8). The rulebook's words and the file's `refuses` and `refusals` stay as they are. The text above stays as it was written.

## Out of scope

- Any scan or repair.
