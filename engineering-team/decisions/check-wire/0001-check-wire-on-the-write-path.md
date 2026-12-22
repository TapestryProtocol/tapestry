# ADR 0001: The check wire on the write path

**Status:** Proposed
**Date:** 2026-12-18
**Story:** `engineering-team/stories/check-wire/1-check-wire-on-the-write-path.md`

## Context

Every graph operation's write runs in one transaction that `src/operations/write.js` opens. The firmware's rules are JavaScript here, in guards and in `rules check-brain`. Fibercode (`github.com/vcavallo/fibercode`) states R1 to R11 as Datalog in one file, `rules.dl`, with an evaluator in Python and one in JavaScript that a parity test holds to the same answers. Real graphs already break some of the rules, so a write can't be asked to leave none broken.

## Options considered

### Option A: port the evaluator to JavaScript and read the shared rules
One rulebook for any app. As first vendored, the evaluator compared facts pair by pair, so its time grew faster than the graph; since fibercode `4eeb6b7` it looks facts up by index.

### Option B: keep writing the rules in JavaScript and Cypher
Fast, since each rule is its own query. The rules are then written again in each app, and can drift apart.

## Decision

We chose **Option A**, the owner's choice of 2026-12-18.

1. **Vendored.** `checkwire.mjs` and `rules.dl` are copied unedited, with their commit and sums in the folder's README and a test on the sums. The server is CommonJS, so the module is loaded with `import()`.
2. **Bindings.** Each `#const` in `rules.dl` is given this instance's tapestryKey for the firmware node it names, through the installed-firmware reader: a concept by its slug, a relationship type by its slug through the new `typeAddress(slug)`. Nothing is hardcoded. A name with no single node skips the check, with a log line, since a graph with no firmware has nothing to judge by.
3. **Snapshot.** The nodes are the ones R1 of `rules check-brain` judges: no tags, change entries, people, placeholders or trust-pipeline cards. Every write makes a change entry, which is in no concept, so counting those would refuse every write. The triples are the links of firmware's relationship types, with the type's own node in the middle, but not links to tags, which no rule reads.
4. **Before and after.** `attempt` takes one snapshot before the write's first statement and one after its last. In `enforce`, a finding there after and not before refuses the write `broken-end` (409), with `brokenEnds`; in `report` it is logged. The ones there before are logged. A batch runs inside one attempt, so it is judged once.
5. **Fewer runs.** Findings are kept for the last four graphs, by hash. A write usually starts from the graph the last one left, so it runs the evaluator once. A write that changes nothing the rules read runs it not at all.
6. **Setting.** `CHECK_WIRE` is `report` (the default), `enforce` or `off`. Default report until the app runs firmware v2; decided by Vinney 2026-12-18.

## Consequences

- By default a write that adds a broken end is kept, and the log names it. The three consequences below about refusals hold in `enforce` only.
- In `enforce`, a write can't add a broken end through this path, whichever operation makes it.
- A new element of a firmware concept that word's class thread doesn't reach, such as dog, tag or graph rule, is refused by R10 on firmware 1.0.0.
- On a graph the older install made (`POST /api/firmware/install`), `graph create-concept` is refused, with nine new R10 findings: its core nodes join firmware concepts that word doesn't reach there. Such an instance needs its firmware repaired before it uses `enforce`.
- The evaluator runs on the server's one thread, inside the transaction. While it runs, the server answers nothing else. `report` pays this cost too; only `off` avoids it. With the per-position indexes of fibercode `4eeb6b7`, one check took 69 ms on fresh firmware (461 nodes) and 175 ms with 2,000 more elements, on a busy machine (2026-12-18).
- The guards and scans here state some of the same rules. Retiring them is a later story.
- **Firmware reinstall required?** No.

## Implementation notes

- `src/operations/checkwire/`: `index.js` and the vendored files.
- `src/operations/write.js`: `attempt` calls `begin` and `finish`.
- `src/lib/installedFirmware.js`: `typeAddress(slug)`. `src/operations/brain-rules/r1.js`: `JUDGED`.
- `src/operations/declaration.js` and `refusal.js`: `broken-end`, a built-in refusal of every write with `apply`, and its `brokenEnds`.

## Out of scope

Writes outside `write.js`, and two writes at once that break a rule only together.

## Amendment 1 (2026-12-22): off by default on firmware v1, and report never fails a write

From Avi's review of PR 570. It changes Decisions 4 and 6. Vinney, who chose `report` on 2026-12-18, agreed on 2026-12-22.

- **Off on v1.** `CHECK_WIRE` not set is `off` on firmware v1 and `enforce` on v2. Each write read every TapestryNode and every link between two of them twice. The timings here stop at about 2,500 nodes, and a v1 instance can hold millions.
- **Report stands outside.** In `report` both snapshots are read outside the write's transaction, the second after its commit, and an error in either is logged. Before, a timeout or an out-of-memory in those reads rolled the write back. The cost: another write between the two reads can be named in this one's log line.
