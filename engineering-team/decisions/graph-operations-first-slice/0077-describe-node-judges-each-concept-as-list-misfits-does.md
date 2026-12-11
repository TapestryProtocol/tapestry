# ADR 0077: `graph describe-node` judges each of a node's concepts as `graph list-misfits` does

**Status:** Accepted (owner, Architecture gate, 2026-12-10)
**Date:** 2026-12-10
**Story:** `engineering-team/stories/graph-operations-first-slice/77-describe-node-says-whether-a-node-fits.md`
**Builds on:** ADR graph-operations-first-slice/0066 (`describe-node`; its Decision 8, what is wrong is reported, never refused), 0072 (Question 4, a node fits every concept that reaches it, reported), 0021 Decision 17 (the element writes' `concepts` entries), 0042 Decision 3 (graphContext set aside in a write's check); ADR dlist-watchlist/0003 (`list-misfits`, its judge)

## Context

1. **What is asked.** Each entry of `describe-node`'s `concepts` says whether the node fits that concept: `true`, `false`, or `null` when the concept has no readable schema. For `false`, the first problems, each the field and what is wrong, at most five, then how many more. It judges as `list-misfits` judges, so the two agree, and reuses its code.
2. **Three judges exist.**

   | Judge | Reads | Rules | Graph context |
   |---|---|---|---|
   | The element writes' `concepts` report (`Sch.fits`, `add-to-concept.js:135`, `create-element.js`) | The JSON the write is about to store | Rule 7's check only | Set aside; with nothing else wrong, `fits: null` and `waiting: true` |
   | `list-misfits` (`_misfits.js`'s `judgeChunk`) | The node's JSON as the writes read it, `nodesWithJson` then `jsonFrom` with the letter, never the cache | Rule 7 in its write form, then rule 10, from the owner's point of view | Set aside; with nothing else wrong, no finding, so it fits |
   | Rule 7's check form, `{ node }` | `tapestryJson`, the derived cache | Rule 7 | Not set aside |

3. **`judgeChunk` judges one concept.** It takes a concept and rows, reads the rows' JSON in one read, runs rule 7 and rule 10 over the items in one call each, and matches each finding back by its item. A no-schema finding throws `no-schema`, which refuses `list-misfits`. It isn't exported.
4. **What a finding holds.** Rule 7's `invalid-fields` finding holds every problem, each `{ path, message }` from ajv's errors (`_schemas.js`'s `problemOf`). Rule 10's finding is about one field; `toleratedOf` turns it into one problem, `{ path: field, message }`. Rule 7's refusal words list at most 20 problems, then "and N more" (`listProblems`).
5. **`describe-node` never refuses for what a node holds** (ADR 0066 Decision 8): what is wrong comes back in `problems`, and a part it can't read is null or empty. It lists at most 50 concepts (`MAX_CONCEPTS`), and reads the node's JSON with `readNode` and `jsonRead`, which return why the JSON can't be read instead of throwing.
6. **Story 78 changes the same file.** `list-misfits` over the whole graph judges each node against every concept that reaches it, which is the same many-concepts judge.

## Options considered

### Which judge

- **A. The element writes' report.** `Sch.fits` for each concept. It runs no rule 10, so a value an enumerated field doesn't allow is `fits: true` here and a misfit in `list-misfits`. Its `waiting` makes a node that lacks only graphContext `fits: null`, where `list-misfits` passes it over. Two verdicts for one node.
- **B. Rule 7's check form.** Reads the derived cache, which lags the graph until the derive step runs again. A section given a moment ago would still read as missing.
- **C. `list-misfits`' judge (chosen).** The same JSON, the same two rules, the same set-asides. The verdicts agree by construction.

### How the judge is shared

- **A. Call `judgeChunk` once for each concept.** No change to `_misfits.js` but an export. It reads the node's JSON once for each concept, up to 50 times, and its no-schema throw would have to be caught and turned back into a verdict.
- **B. Pass `describe-node`'s own read of the JSON in.** Saves one read. It would be a second way to the JSON that is judged, so agreement rests on two readers staying the same.
- **C. A judge of pairs, with `judgeChunk` over it (chosen).** `judgePairs(read, pairs)`, each pair `{ row, concept }`: one read of the JSON for all the nodes, rule 7 over every pair in one call, rule 10 over every pair in one call, each finding matched back to its pair. A no-schema finding is that pair's outcome, not a throw. `judgeChunk(read, concept, rows)` becomes `judgePairs` over the rows with one concept, and throws no-schema as it did. Story 78 can call `judgePairs` for every concept that reaches a node.

### How many problems

- **A. All of them.** A node can be in 50 concepts, each schema can find many problems, and rule 7's own words stop at 20.
- **B. Twenty, as the refusal words do.** Up to 1,000 problems in one answer whose other lists stop at 25 or 50.
- **C. Five, then how many more (chosen, as the epic's breakdown asks).** Enough to see a missing section or a wrong value. `graph list-misfits` on the concept gives every finding.

## Decision

### Decision 1. `judgePairs` in `_misfits.js`, which both reads call

`judgePairs(read, pairs)` → one entry for each pair, in order: `{ row, concept, keptIn, outcome, findings, problem }`, or `{ row, concept, gone: true }` for a node that went between reads.

- `outcome` is `null` for a node that fits, `misfit`, `no-json`, `unreadable-json`, or `no-schema`.
- `findings` are `toleratedOf`'s, rule 7's first, then rule 10's, as now. Empty unless a misfit.
- `problem` is the words for `no-json`, `unreadable-json` and `no-schema`, as `judgeChunk` writes them today for the first two and as rule 7 writes the third.
- A pair whose concept has no schema gets `no-schema` and none of rule 10's findings: with no schema, no verdict is given.

`judgeChunk` is `judgePairs` over its rows with its one concept, throwing `no-schema` for the first pair that has it, as before. `list-misfits`' answers don't change.

### Decision 2. Each concept entry gains four fields

| Field | Value |
|---|---|
| `fits` | `true` for outcome `null`; `false` for `misfit`; `null` for `no-schema`, `no-json`, `unreadable-json`, or a node gone |
| `problems` | The first five of the findings' problems, in order, each `{ path, message }`; empty unless `fits` is false |
| `problemsMore` | How many problems past those five; 0 when none |
| `problem` | Why `fits` is null: `judgePairs`' words for `no-schema`, `no-json` and `unreadable-json`, or `describe-node`'s own for a node gone; null otherwise |

Rule 7's problems keep the dotted field path and ajv's words, as the element writes' `concepts` entries give them (`X.PROBLEM`). Rule 10's one problem is its field and its finding's words. Each `path` and `message` is cut at `MAX_VALUE` (2,000 characters), as the read cuts a tag's value: an `enum`'s message lists every allowed value, and a key can be any length. `graph list-misfits` gives them whole.

### Decision 3. Which concepts, which JSON

Only the concepts listed are judged: the first 50 by name, as before. One `judgePairs` call judges them all, after `conceptsOf`. JSON over the 1,000,000 characters `fields` answers is still judged whole: `fields.json` is then null with `json-too-large`, and the verdicts stand beside it. The JSON judged is `judgePairs`' read, so `fields.json` and the JSON judged come from two reads. A write between them can make the two differ, as it can between any two of `describe-node`'s parts.

### Decision 4. Refuse nothing new

A concept with no usable schema gets `fits: null` and rule 7's no-schema words. The read goes on. `list-misfits` still refuses that concept `no-schema`, in the same words.

### Decision 5. Point of view

The judging doesn't turn on `pov`: rule 10 judges from the owner's point of view, as it does in `list-misfits`. A node the point of view leaves out is still judged; `node.counts` already says so.

## Consequences

- An agent sees a missing section on the node itself, after a link, with the field named.
- `describe-node` and `list-misfits` can't disagree on a node's fit, short of a change between the two reads.
- **Cost.** One more read of the node's JSON, then for each concept listed rule 7's schema read and rule 10's read of its enumerated properties. When a listed concept has an enumerated field, rule 10 adds one read for all the values, with the owner's point of view and the headers read beside it. A node in one concept adds three reads, in three adds seven, in 50 adds 101.
- **Compiling.** Each call compiles the schema of every concept listed, with nothing kept between calls. Fifty schemas of about 1,000 characters took about 90 ms on the fake. A schema with a 20,000-value `enum` took one describe from 0.3 s to 2 or 3 s.
- **A warning per describe.** Ajv warns at each compile of a schema with a format it doesn't know (`unknown format "email" ignored`), as the writes and `list-misfits` already do. A describe of such a concept's element now prints it too. Quieting it is a story of its own.
- **Where the two reads part.** A node the point of view leaves out is judged here, and `list-misfits` names it only with `pov=everyone`. The description says so.
- **`waiting` is not given.** A node that lacks only graphContext is `fits: true` here, as `list-misfits` passes it over, where the element writes say `fits: null, waiting: true`.
- **Debt.** None new. The cache stays unread; keeping it fresh is the cache rebuild's work.
- **Firmware reinstall required?** No. No firmware file changes.

## Implementation notes

- `src/operations/catalog/graph/_misfits.js`: add and export `judgePairs`; `judgeChunk` calls it. Keep the module's opening comment true.
- `src/operations/catalog/graph/describe-node.js`: `conceptsPart` calls `judgePairs` over the listed concepts with `{ tapestryKey: key }` as the row; the entry schema gains the four fields; the description's concepts sentence says what `fits` judges and points to `graph list-misfits`.
- `test/operations/graph/describe-node.test.js`: DN5's two whole-entry comparisons with `conceptsOf` compare key and name only.
- A new suite, `test/operations/graph/describe-node-fits.test.js`, holds AC1 to AC6.
